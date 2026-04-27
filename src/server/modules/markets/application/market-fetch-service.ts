import type { MarketProvider, FetchRunRepository, MarketUpsertRepository, FetchFilterOptions } from "./ports";
import type { FetchRun, FetchWarning, MarketRecord, MarketSource, ScreenerSettings } from "../domain/market";
import type { QuoteMap, SpreadMap } from "../../polymarket/clob-types";
import { flattenEventsToMarkets, type NormalizeContext } from "./normalize-market";

export interface FetchResult {
  fetchRun: FetchRun;
  marketCount: number;
  warnings: FetchWarning[];
}

export interface MarketFetchServiceDeps {
  provider: MarketProvider;
  fetchRunRepo: FetchRunRepository;
  marketRepo: MarketUpsertRepository;
}

const ENRICHMENT_BATCH_SIZE = 50;

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

function collectNoTokenIds(markets: MarketRecord[]): Map<string, string> {
  const tokenMap = new Map<string, string>();
  for (const m of markets) {
    for (const o of m.outcomes) {
      if (o.label.toLowerCase() === "no" && o.tokenId) {
        tokenMap.set(m.marketId, o.tokenId);
        break;
      }
    }
  }
  return tokenMap;
}

/**
 * Build API-level filter options from screener settings to reduce fetch volume.
 * These filters are applied at the Gamma API level before data reaches our app.
 */
function buildFetchFilters(settings?: ScreenerSettings | null): FetchFilterOptions {
  const filters: FetchFilterOptions = {};

  if (settings?.minLiquidity != null) {
    filters.liquidityMin = settings.minLiquidity;
  }

  if (settings?.expiryAfter != null) {
    filters.endDateMin = settings.expiryAfter;
  }

  return filters;
}

/**
 * Pre-screen markets after normalization but BEFORE CLOB enrichment.
 * This dramatically reduces the number of CLOB API calls by filtering out
 * markets that don't match basic screener criteria.
 *
 * Returns both the markets that pass screening (for enrichment) and the
 * full set (for storage without enrichment).
 */
function preScreenMarkets(
  markets: MarketRecord[],
  settings?: ScreenerSettings | null,
): { candidates: MarketRecord[]; excluded: MarketRecord[]; skippedCount: number } {
  if (!settings) {
    return { candidates: markets, excluded: [], skippedCount: 0 };
  }

  const included = settings.includedCategories.map((c) => c.toLowerCase());
  const excluded = settings.excludedCategories.map((c) => c.toLowerCase());

  const candidates: MarketRecord[] = [];
  const skipped: MarketRecord[] = [];

  for (const m of markets) {
    const cat = m.category?.toLowerCase() ?? "";
    const labelLower = m.labels.map((l) => l.toLowerCase());
    const tagLower = m.tags.map((t) => t.toLowerCase());

    // Check excluded categories first — hard reject
    if (cat && excluded.includes(cat)) {
      skipped.push(m);
      continue;
    }
    // Also check labels and tags against excluded list
    if (labelLower.some((l) => excluded.includes(l)) || tagLower.some((t) => excluded.includes(t))) {
      skipped.push(m);
      continue;
    }

    // If included categories are configured, check for match
    if (included.length > 0) {
      const matchesIncluded =
        (cat && included.includes(cat)) ||
        labelLower.some((l) => included.includes(l)) ||
        tagLower.some((t) => included.includes(t));

      if (!matchesIncluded) {
        skipped.push(m);
        continue;
      }
    }

    // Price range pre-check — skip markets clearly outside the strategy range.
    // Use a wider band than the screener defaults to avoid over-filtering
    // (the dashboard screener will do precise filtering later).
    const noPrice = m.noPrice;
    const yesPrice = m.yesPrice;
    if (noPrice != null && yesPrice != null) {
      // Skip if NO price is clearly out of range (below 0.50 or above 0.99)
      // This is intentionally wider than the 0.80-0.95 screener default
      // to keep borderline markets for manual review
      const noPriceInRange = noPrice >= 0.50 && noPrice <= 0.99;
      const yesPriceInRange = yesPrice >= 0.01 && yesPrice <= 0.50;
      if (!noPriceInRange && !yesPriceInRange) {
        skipped.push(m);
        continue;
      }
    }

    candidates.push(m);
  }

  return { candidates, excluded: skipped, skippedCount: skipped.length };
}

async function enrichWithClobData(
  provider: MarketProvider,
  markets: MarketRecord[],
): Promise<{ enriched: MarketRecord[]; warnings: FetchWarning[] }> {
  const warnings: FetchWarning[] = [];
  const tokenMap = collectNoTokenIds(markets);

  if (tokenMap.size === 0) {
    return { enriched: markets, warnings };
  }

  const allTokenIds = [...tokenMap.values()];

  let allQuotes: QuoteMap = {};
  let allSpreads: SpreadMap = {};

  const chunks = chunkArray(allTokenIds, ENRICHMENT_BATCH_SIZE);
  for (const chunk of chunks) {
    try {
      const quotes = await provider.getBatchNoTokenQuotes(chunk);
      allQuotes = { ...allQuotes, ...quotes };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push({
        code: "CLOB_QUOTE_BATCH_FAIL",
        message: `Failed to fetch batch quotes: ${msg}`,
        context: { batchSize: chunk.length },
      });
    }

    try {
      const spreads = await provider.getBatchSpreads(chunk);
      allSpreads = { ...allSpreads, ...spreads };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push({
        code: "CLOB_SPREAD_BATCH_FAIL",
        message: `Failed to fetch batch spreads: ${msg}`,
        context: { batchSize: chunk.length },
      });
    }
  }

  const enriched = markets.map((m) => {
    const noTokenId = tokenMap.get(m.marketId);
    if (!noTokenId) return m;

    const quote = allQuotes[noTokenId];
    const clobSpread = allSpreads[noTokenId];

    const updated = { ...m };

    if (quote) {
      if (quote.buy != null) updated.bestBid = quote.buy;
      if (quote.sell != null) updated.bestAsk = quote.sell;
    }

    if (clobSpread != null) {
      updated.spread = clobSpread;
    }

    if (!quote && clobSpread == null) {
      warnings.push({
        code: "CLOB_ENRICH_MISS",
        message: `No CLOB data returned for token ${noTokenId}`,
        context: { marketId: m.marketId, tokenId: noTokenId },
      });
    }

    return updated;
  });

  return { enriched, warnings };
}

async function fetchAllEvents(
  provider: MarketProvider,
  apiFilters?: FetchFilterOptions,
): Promise<{ events: import("../../polymarket/gamma-types").GammaEvent[]; warnings: FetchWarning[] }> {
  const warnings: FetchWarning[] = [];
  const allEvents: import("../../polymarket/gamma-types").GammaEvent[] = [];

  let offset = 0;
  let hasMore = true;

  while (hasMore) {
    let page;
    try {
      page = await provider.listActiveEventsOffset(offset, apiFilters);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (allEvents.length > 0) {
        warnings.push({
          code: "PAGINATION_FAIL",
          message: `Pagination failed at offset ${offset}: ${msg}`,
          context: { offset, eventsCollectedSoFar: allEvents.length },
        });
        break;
      }
      throw err;
    }

    allEvents.push(...page.events);
    hasMore = page.hasMore;
    offset = page.nextOffset ?? offset + page.events.length;

    if (allEvents.length > 10000) {
      warnings.push({
        code: "EVENT_LIMIT_REACHED",
        message: "Stopped fetching at 10,000 events safety limit",
      });
      break;
    }
  }

  return { events: allEvents, warnings };
}

export async function executeFetch(
  deps: MarketFetchServiceDeps,
  source: MarketSource,
  settings?: ScreenerSettings | null,
): Promise<FetchResult> {
  const run = deps.fetchRunRepo.createFetchRun(source);
  const warnings: FetchWarning[] = [];

  try {
    // Phase 1: Fetch events with API-level filters
    const apiFilters = buildFetchFilters(settings);
    const { events, warnings: fetchWarnings } = await fetchAllEvents(deps.provider, apiFilters);
    warnings.push(...fetchWarnings);

    // Phase 2: Normalize events into market records
    const now = new Date();
    const ctx: NormalizeContext = {
      source,
      fetchRunId: run.id,
      fetchedAt: now.toISOString(),
    };
    const allMarkets = flattenEventsToMarkets(events, ctx);

    // Drop markets that have already expired — saves CLOB calls and DB space
    const markets = allMarkets.filter((m) => {
      if (!m.expiryTime) return true; // keep markets with no expiry info
      return new Date(m.expiryTime).getTime() > now.getTime();
    });

    if (allMarkets.length !== markets.length) {
      warnings.push({
        code: "EXPIRED_MARKETS_SKIPPED",
        message: `Skipped ${allMarkets.length - markets.length} already-expired markets`,
        context: { total: allMarkets.length, kept: markets.length },
      });
    }

    // Phase 3: Pre-screen to separate candidates from irrelevant markets
    const { candidates, excluded, skippedCount } = preScreenMarkets(markets, settings);

    if (skippedCount > 0) {
      warnings.push({
        code: "PRE_SCREEN_FILTERED",
        message: `Pre-screening filtered out ${skippedCount} of ${markets.length} markets (category/price mismatch)`,
        context: { totalMarkets: markets.length, candidates: candidates.length, filtered: skippedCount },
      });
    }

    // Phase 4: CLOB-enrich only the candidates
    const { enriched, warnings: enrichWarnings } = await enrichWithClobData(deps.provider, candidates);
    warnings.push(...enrichWarnings);

    // Phase 5: Store enriched candidates + excluded markets (without enrichment)
    const allToStore = [...enriched, ...excluded];
    deps.marketRepo.upsertMany(allToStore, run.id);

    deps.fetchRunRepo.completeFetchRun(run.id, "success", allToStore.length, warnings);

    const completedRun = deps.fetchRunRepo.getFetchRunById(run.id)!;
    return { fetchRun: completedRun, marketCount: allToStore.length, warnings };
  } catch (err) {
    const errorText = err instanceof Error ? err.message : String(err);
    deps.fetchRunRepo.completeFetchRun(run.id, "failed", 0, warnings, errorText);

    const failedRun = deps.fetchRunRepo.getFetchRunById(run.id)!;
    return { fetchRun: failedRun, marketCount: 0, warnings };
  }
}
