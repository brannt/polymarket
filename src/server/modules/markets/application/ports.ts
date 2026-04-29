import type { GammaEvent } from "../../polymarket/gamma-types";
import type { QuoteMap, SpreadMap } from "../../polymarket/clob-types";
import type {
  FetchRun,
  FetchWarning,
  MarketRecord,
  MarketReview,
  MarketSource,
  MarketWithReview,
  ReviewPatch,
  ScreenerSettings,
} from "../domain/market";

// --- Provider ports ---

export interface ProviderEventPage {
  events: GammaEvent[];
  hasMore: boolean;
  nextCursor?: string;
  nextOffset?: number;
}

/** API-level filters passed to the Gamma events endpoint to reduce fetch volume. */
export interface FetchFilterOptions {
  /** Minimum event liquidity (Gamma `liquidity_min` param). */
  liquidityMin?: number | null;
  /** Earliest end date to include (Gamma `end_date_min` param, ISO 8601). */
  endDateMin?: string | null;
  /** Tag IDs to exclude (Gamma `exclude_tag_id` param). */
  excludeTagIds?: number[];
}

export interface MarketProvider {
  listActiveEvents(cursor?: string): Promise<ProviderEventPage>;
  listActiveEventsOffset(offset: number, filters?: FetchFilterOptions): Promise<ProviderEventPage>;
  getBatchNoTokenQuotes(tokenIds: string[]): Promise<QuoteMap>;
  getBatchSpreads(tokenIds: string[]): Promise<SpreadMap>;
}

// --- Fetch run repository ports ---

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

// --- Query filter and result types ---

export interface MarketListFilters {
  source: MarketSource;
  fetchRunId?: number | null;
  search?: string | null;
  category?: string | null;
  includedCategories?: string[];
  excludedCategories?: string[];
  minNoPrice?: number | null;
  maxNoPrice?: number | null;
  minYesPrice?: number | null;
  maxYesPrice?: number | null;
  minLiquidity?: number | null;
  maxSpread?: number | null;
  expiryAfter?: string | null;
  expiryBefore?: string | null;
  shortlistedOnly?: boolean;
  hiddenOnly?: boolean;
  excludeHidden?: boolean;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  limit?: number;
  offset?: number;
}

export interface PaginatedMarkets {
  items: MarketWithReview[];
  total: number;
}

// --- Read repository ports ---

export interface MarketReadRepository {
  listMarkets(filters: MarketListFilters): PaginatedMarkets;
  getMarketById(source: MarketSource, marketId: string): MarketWithReview | null;
}

export interface BulkEventHideResult {
  affectedMarketIds: string[];
}

export interface ReviewRepository {
  upsertReview(patch: ReviewPatch): MarketReview;
  setHiddenByEventId(
    source: MarketSource,
    eventId: string,
    hidden: boolean,
  ): BulkEventHideResult;
}

export interface SettingsRepository {
  getSettings(): ScreenerSettings;
  updateSettings(settings: ScreenerSettings): ScreenerSettings;
}
