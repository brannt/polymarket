import type { GammaEvent } from "./gamma-types";
import type { ClobPriceResponse, ClobSpreadResponse, QuoteMap, SpreadMap } from "./clob-types";
import type { MarketProvider, ProviderEventPage, FetchFilterOptions } from "../markets/application/ports";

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

    async listActiveEventsOffset(offset: number, filters?: FetchFilterOptions): Promise<ProviderEventPage> {
      const params: Record<string, string> = {
        active: "true",
        closed: "false",
        limit: String(pageSize),
        offset: String(offset),
      };

      if (filters?.liquidityMin != null) {
        params.liquidity_min = String(filters.liquidityMin);
      }
      if (filters?.endDateMin) {
        params.end_date_min = filters.endDateMin;
      }

      const url = buildGammaUrl(config.gammaBaseUrl, params);

      // exclude_tag_id is an array param — append each value separately
      if (filters?.excludeTagIds && filters.excludeTagIds.length > 0) {
        const urlObj = new URL(url);
        for (const tagId of filters.excludeTagIds) {
          urlObj.searchParams.append("exclude_tag_id", String(tagId));
        }
        const events = await fetchJson<GammaEvent[]>(urlObj.toString());
        return {
          events,
          hasMore: events.length >= pageSize,
          nextOffset: events.length >= pageSize ? offset + pageSize : undefined,
        };
      }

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
