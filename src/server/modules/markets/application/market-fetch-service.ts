import type { MarketProvider, FetchRunRepository, MarketUpsertRepository } from "./ports";
import type { FetchRun, FetchWarning, MarketRecord, MarketSource } from "../domain/market";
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
): Promise<{ events: import("../../polymarket/gamma-types").GammaEvent[]; warnings: FetchWarning[] }> {
  const warnings: FetchWarning[] = [];
  const allEvents: import("../../polymarket/gamma-types").GammaEvent[] = [];

  let offset = 0;
  let hasMore = true;

  while (hasMore) {
    let page;
    try {
      page = await provider.listActiveEventsOffset(offset);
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
): Promise<FetchResult> {
  const run = deps.fetchRunRepo.createFetchRun(source);
  const warnings: FetchWarning[] = [];

  try {
    const { events, warnings: fetchWarnings } = await fetchAllEvents(deps.provider);
    warnings.push(...fetchWarnings);

    const ctx: NormalizeContext = {
      source,
      fetchRunId: run.id,
      fetchedAt: new Date().toISOString(),
    };
    const markets = flattenEventsToMarkets(events, ctx);

    const { enriched, warnings: enrichWarnings } = await enrichWithClobData(deps.provider, markets);
    warnings.push(...enrichWarnings);

    deps.marketRepo.upsertMany(enriched, run.id);

    deps.fetchRunRepo.completeFetchRun(run.id, "success", enriched.length, warnings);

    const completedRun = deps.fetchRunRepo.getFetchRunById(run.id)!;
    return { fetchRun: completedRun, marketCount: enriched.length, warnings };
  } catch (err) {
    const errorText = err instanceof Error ? err.message : String(err);
    deps.fetchRunRepo.completeFetchRun(run.id, "failed", 0, warnings, errorText);

    const failedRun = deps.fetchRunRepo.getFetchRunById(run.id)!;
    return { fetchRun: failedRun, marketCount: 0, warnings };
  }
}
