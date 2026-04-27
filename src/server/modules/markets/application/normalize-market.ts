import type { GammaEvent, GammaMarket } from "../../polymarket/gamma-types";
import type { MarketOutcome, MarketRecord, MarketSource } from "../domain/market";

export interface NormalizeContext {
  source: MarketSource;
  fetchRunId: number;
  fetchedAt: string;
}

function safeParseJsonArray<T = string>(raw: string | undefined | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseNumber(val: unknown): number | null {
  if (val == null) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function deriveStatus(market: GammaMarket, event: GammaEvent): string {
  if (market.closed || event.closed) return "closed";
  if (event.archived) return "archived";
  if (market.active === false || event.active === false) return "inactive";
  return "open";
}

function deriveExpiry(market: GammaMarket, event: GammaEvent): string | null {
  return market.endDateIso ?? market.endDate ?? event.endDate ?? null;
}

function deriveUrl(event: GammaEvent, market: GammaMarket): string | null {
  if (event.slug) {
    return `https://polymarket.com/event/${event.slug}`;
  }
  if (market.slug) {
    return `https://polymarket.com/event/${market.slug}`;
  }
  return null;
}

/**
 * Known category labels in priority order.
 * Polymarket's Gamma API returns `category: null` on all live events —
 * the only categorisation data lives in `event.tags[].label`.
 * When the explicit category field is empty we scan tags for the first
 * label that matches this list, giving every market a usable category
 * for the screener's include/exclude filters.
 */
const CATEGORY_TAG_PRIORITY: string[] = [
  "Politics",
  "Geopolitics",
  "Elections",
  "Government",
  "War",
  "Sanctions",
  "Diplomacy",
  "Finance",
  "Crypto",
  "Sports",
  "Esports",
  "Weather",
  "Science",
  "Tech",
  "Entertainment",
  "Culture",
  "Business",
  "Economy",
  "Health",
  "AI",
];

const CATEGORY_TAG_SET = new Map(CATEGORY_TAG_PRIORITY.map((c) => [c.toLowerCase(), c]));

function deriveCategory(event: GammaEvent, market: GammaMarket): string | null {
  // Prefer explicit category if the API ever starts populating it
  if (event.category) return event.category;
  if (market.category) return market.category;

  // Fall back to the first tag that matches a known category
  if (event.tags) {
    for (const tag of event.tags) {
      if (!tag.label) continue;
      const match = CATEGORY_TAG_SET.get(tag.label.toLowerCase());
      if (match) return match;
    }
  }

  return null;
}

function deriveTags(event: GammaEvent): string[] {
  const tagSet = new Set<string>();
  if (event.tags) {
    for (const t of event.tags) {
      if (t.label) tagSet.add(t.label);
    }
  }
  return [...tagSet];
}

function deriveLabels(event: GammaEvent): string[] {
  const labelSet = new Set<string>();
  if (event.categories) {
    for (const c of event.categories) {
      if (c.label) labelSet.add(c.label);
    }
  }
  if (event.category) labelSet.add(event.category);
  return [...labelSet];
}

function parseLiquidity(market: GammaMarket, event: GammaEvent): number | null {
  if (market.liquidityNum != null && Number.isFinite(market.liquidityNum)) {
    return market.liquidityNum;
  }
  if (event.liquidity != null && Number.isFinite(event.liquidity)) {
    return event.liquidity;
  }
  return parseNumber(market.liquidity);
}

function parseVolume(market: GammaMarket, event: GammaEvent): number | null {
  if (market.volumeNum != null && Number.isFinite(market.volumeNum)) {
    return market.volumeNum;
  }
  if (event.volume != null && Number.isFinite(event.volume)) {
    return event.volume;
  }
  return parseNumber(market.volume);
}

export interface ParsedOutcomes {
  outcomes: MarketOutcome[];
  yesPrice: number | null;
  noPrice: number | null;
  noTokenId: string | null;
}

export function parseOutcomes(market: GammaMarket): ParsedOutcomes {
  const labels = safeParseJsonArray<string>(market.outcomes);
  const prices = safeParseJsonArray<string>(market.outcomePrices);
  const tokenIds = safeParseJsonArray<string>(market.clobTokenIds);

  const outcomes: MarketOutcome[] = labels.map((label, i) => ({
    label,
    tokenId: tokenIds[i] ?? null,
    price: parseNumber(prices[i]),
  }));

  let yesPrice: number | null = null;
  let noPrice: number | null = null;
  let noTokenId: string | null = null;

  for (const o of outcomes) {
    const lower = o.label.toLowerCase();
    if (lower === "yes") {
      yesPrice = o.price ?? null;
    } else if (lower === "no") {
      noPrice = o.price ?? null;
      noTokenId = o.tokenId ?? null;
    }
  }

  return { outcomes, yesPrice, noPrice, noTokenId };
}

export function normalizeEventToMarkets(
  event: GammaEvent,
  ctx: NormalizeContext,
): MarketRecord[] {
  const markets = event.markets ?? [];
  if (markets.length === 0) return [];

  const category = deriveCategory(event, markets[0]);
  const tags = deriveTags(event);
  const labels = deriveLabels(event);
  const url = deriveUrl(event, markets[0]);

  return markets.map((gm) => {
    const { outcomes, yesPrice, noPrice } = parseOutcomes(gm);

    const rawPayload = {
      event: { ...event, markets: undefined },
      market: gm,
    };

    return {
      marketId: gm.id,
      source: ctx.source,
      eventId: event.id ?? null,
      title: gm.question ?? event.title ?? "Untitled",
      description: gm.description ?? event.description ?? null,
      category,
      tags,
      labels,
      outcomes,
      yesPrice,
      noPrice,
      bestBid: parseNumber(gm.bestBid),
      bestAsk: parseNumber(gm.bestAsk),
      spread: parseNumber(gm.spread) ?? parseNumber(gm.spreadsMainLine),
      liquidity: parseLiquidity(gm, event),
      volume: parseVolume(gm, event),
      expiryTime: deriveExpiry(gm, event),
      status: deriveStatus(gm, event),
      url: url ?? deriveUrl(event, gm),
      fetchedAt: ctx.fetchedAt,
      lastSeenFetchRunId: ctx.fetchRunId,
      rawPayloadJson: JSON.stringify(rawPayload),
    };
  });
}

export function flattenEventsToMarkets(
  events: GammaEvent[],
  ctx: NormalizeContext,
): MarketRecord[] {
  return events.flatMap((event) => normalizeEventToMarkets(event, ctx));
}

export function extractNoTokenIds(markets: MarketRecord[]): Map<string, string> {
  const tokenMap = new Map<string, string>();
  for (const m of markets) {
    const parsed = parseOutcomes({
      outcomes: JSON.stringify(m.outcomes.map((o) => o.label)),
      outcomePrices: JSON.stringify(m.outcomes.map((o) => String(o.price ?? ""))),
      clobTokenIds: JSON.stringify(m.outcomes.map((o) => o.tokenId ?? "")),
    } as GammaMarket);
    if (parsed.noTokenId) {
      tokenMap.set(m.marketId, parsed.noTokenId);
    }
  }
  return tokenMap;
}
