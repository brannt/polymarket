import type { GammaEvent } from "../../polymarket/gamma-types";
import type { QuoteMap, SpreadMap } from "../../polymarket/clob-types";
import type { FetchRun, FetchWarning, MarketRecord, MarketSource } from "../domain/market";

export interface ProviderEventPage {
  events: GammaEvent[];
  hasMore: boolean;
  nextCursor?: string;
  nextOffset?: number;
}

export interface MarketProvider {
  listActiveEvents(cursor?: string): Promise<ProviderEventPage>;
  listActiveEventsOffset(offset: number): Promise<ProviderEventPage>;
  getBatchNoTokenQuotes(tokenIds: string[]): Promise<QuoteMap>;
  getBatchSpreads(tokenIds: string[]): Promise<SpreadMap>;
}

export interface FetchRunRepository {
  createFetchRun(source: MarketSource, requestParams?: Record<string, unknown>): FetchRun;
  completeFetchRun(
    id: number,
    status: "success" | "failed",
    marketCount: number,
    warnings: FetchWarning[],
    errorText?: string | null,
  ): void;
  getFetchRunById(id: number): FetchRun | null;
  getLatestSuccessfulFetchRunId(source: MarketSource): number | null;
  getLatestFetchRun(source: MarketSource): FetchRun | null;
}

export interface MarketUpsertRepository {
  upsertMany(markets: MarketRecord[], fetchRunId: number): void;
}
