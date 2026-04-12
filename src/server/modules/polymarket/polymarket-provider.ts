import type { GammaEvent } from "./gamma-types";
import type { ClobPriceResponse, ClobSpreadResponse, QuoteMap, SpreadMap } from "./clob-types";
import type { MarketProvider, ProviderEventPage } from "../markets/application/ports";

export interface PolymarketProviderConfig {
  gammaBaseUrl: string;
  clobBaseUrl: string;
  pageSize?: number;
}

const DEFAULT_PAGE_SIZE = 100;

function buildGammaUrl(base: string, params: Record<string, string>): string {
  const url = new URL("/events", base);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return url.toString();
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}: ${await res.text().catch(() => "")}`);
  }
  return res.json() as Promise<T>;
}

export function createPolymarketProvider(config: PolymarketProviderConfig): MarketProvider {
  const pageSize = config.pageSize ?? DEFAULT_PAGE_SIZE;

  return {
    async listActiveEvents(cursor?: string): Promise<ProviderEventPage> {
      const params: Record<string, string> = {
        active: "true",
        closed: "false",
        limit: String(pageSize),
      };
      if (cursor) {
        params.cursor = cursor;
      }

      const url = buildGammaUrl(config.gammaBaseUrl, params);
      const events = await fetchJson<GammaEvent[]>(url);

      return {
        events,
        hasMore: events.length >= pageSize,
        nextCursor: events.length > 0 ? events[events.length - 1].id : undefined,
      };
    },

    async listActiveEventsOffset(offset: number): Promise<ProviderEventPage> {
      const params: Record<string, string> = {
        active: "true",
        closed: "false",
        limit: String(pageSize),
        offset: String(offset),
      };

      const url = buildGammaUrl(config.gammaBaseUrl, params);
      const events = await fetchJson<GammaEvent[]>(url);

      return {
        events,
        hasMore: events.length >= pageSize,
        nextOffset: events.length >= pageSize ? offset + pageSize : undefined,
      };
    },

    async getBatchNoTokenQuotes(tokenIds: string[]): Promise<QuoteMap> {
      if (tokenIds.length === 0) return {};

      const body = tokenIds.map((token_id) => ({ token_id }));
      const url = `${config.clobBaseUrl}/prices`;

      const raw = await fetchJson<ClobPriceResponse>(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const result: QuoteMap = {};
      for (const [tokenId, prices] of Object.entries(raw)) {
        result[tokenId] = {
          buy: prices.BUY ?? undefined,
          sell: prices.SELL ?? undefined,
        };
      }
      return result;
    },

    async getBatchSpreads(tokenIds: string[]): Promise<SpreadMap> {
      if (tokenIds.length === 0) return {};

      const body = tokenIds.map((token_id) => ({ token_id }));
      const url = `${config.clobBaseUrl}/spreads`;

      const raw = await fetchJson<ClobSpreadResponse>(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const result: SpreadMap = {};
      for (const [tokenId, spread] of Object.entries(raw)) {
        const n = Number(spread);
        if (Number.isFinite(n)) {
          result[tokenId] = n;
        }
      }
      return result;
    },
  };
}
