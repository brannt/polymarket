import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { GammaEvent } from "./gamma-types";
import type { QuoteMap, SpreadMap } from "./clob-types";
import type { MarketProvider, ProviderEventPage } from "../markets/application/ports";

export interface MockProviderConfig {
  mockDataPath?: string;
}

const DEFAULT_MOCK_DATA_PATH = resolve(process.cwd(), "data/mock/polymarket-events.json");

function loadMockEvents(path: string): GammaEvent[] {
  const raw = readFileSync(path, "utf8");
  return JSON.parse(raw) as GammaEvent[];
}

function deriveNoTokenQuotes(events: GammaEvent[]): QuoteMap {
  const quotes: QuoteMap = {};
  for (const event of events) {
    for (const market of event.markets ?? []) {
      if (!market.clobTokenIds) continue;
      let tokenIds: string[];
      try {
        tokenIds = JSON.parse(market.clobTokenIds);
      } catch {
        continue;
      }
      let outcomes: string[];
      try {
        outcomes = JSON.parse(market.outcomes ?? "[]");
      } catch {
        continue;
      }
      const noIdx = outcomes.findIndex((o) => o.toLowerCase() === "no");
      if (noIdx >= 0 && tokenIds[noIdx]) {
        const noTokenId = tokenIds[noIdx];
        const bestBid = market.bestBid ?? 0;
        const bestAsk = market.bestAsk ?? 0;
        quotes[noTokenId] = { buy: bestBid, sell: bestAsk };
      }
    }
  }
  return quotes;
}

function deriveSpreads(events: GammaEvent[]): SpreadMap {
  const spreads: SpreadMap = {};
  for (const event of events) {
    for (const market of event.markets ?? []) {
      if (!market.clobTokenIds) continue;
      let tokenIds: string[];
      try {
        tokenIds = JSON.parse(market.clobTokenIds);
      } catch {
        continue;
      }
      let outcomes: string[];
      try {
        outcomes = JSON.parse(market.outcomes ?? "[]");
      } catch {
        continue;
      }
      const noIdx = outcomes.findIndex((o) => o.toLowerCase() === "no");
      if (noIdx >= 0 && tokenIds[noIdx]) {
        spreads[tokenIds[noIdx]] = market.spread ?? 0;
      }
    }
  }
  return spreads;
}

export function createMockMarketProvider(config?: MockProviderConfig): MarketProvider {
  const mockPath = config?.mockDataPath ?? DEFAULT_MOCK_DATA_PATH;

  return {
    async listActiveEvents(): Promise<ProviderEventPage> {
      const events = loadMockEvents(mockPath);
      const active = events.filter((e) => e.active !== false && e.closed !== true);
      return { events: active, hasMore: false };
    },

    async listActiveEventsOffset(): Promise<ProviderEventPage> {
      const events = loadMockEvents(mockPath);
      const active = events.filter((e) => e.active !== false && e.closed !== true);
      return { events: active, hasMore: false };
    },

    async getBatchNoTokenQuotes(tokenIds: string[]): Promise<QuoteMap> {
      if (tokenIds.length === 0) return {};
      const events = loadMockEvents(mockPath);
      const allQuotes = deriveNoTokenQuotes(events);
      const result: QuoteMap = {};
      for (const id of tokenIds) {
        if (allQuotes[id]) {
          result[id] = allQuotes[id];
        }
      }
      return result;
    },

    async getBatchSpreads(tokenIds: string[]): Promise<SpreadMap> {
      if (tokenIds.length === 0) return {};
      const events = loadMockEvents(mockPath);
      const allSpreads = deriveSpreads(events);
      const result: SpreadMap = {};
      for (const id of tokenIds) {
        if (allSpreads[id] !== undefined) {
          result[id] = allSpreads[id];
        }
      }
      return result;
    },
  };
}
