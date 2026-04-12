import type {
  ManualStatus,
  MarketOutcome,
  MarketSource,
  MarketWithReview,
  ScreenerSettings,
} from "../domain/market";
import type {
  FetchRunRepository,
  MarketReadRepository,
  SettingsRepository,
} from "./ports";
import { buildMarketListFilters, type ScreenerRequestParams } from "./screener-service";

// --- DTOs ---

export interface MarketListItemDto {
  marketId: string;
  source: MarketSource;
  title: string;
  category: string | null;
  yesPrice: number | null;
  noPrice: number | null;
  spread: number | null;
  liquidity: number | null;
  expiryTime: string | null;
  timeToExpiryHours: number | null;
  fetchedAt: string;
  shortlisted: boolean;
  manualStatus: ManualStatus;
  hidden: boolean;
  url: string | null;
}

export interface MarketListResponse {
  items: MarketListItemDto[];
  total: number;
  appliedSettings: Partial<ScreenerSettings>;
  source: MarketSource;
  fetchRunId: number | null;
}

export interface MarketDetailMarketDto {
  marketId: string;
  source: MarketSource;
  title: string;
  description: string | null;
  category: string | null;
  tags: string[];
  outcomes: MarketOutcome[];
  yesPrice: number | null;
  noPrice: number | null;
  bestBid: number | null;
  bestAsk: number | null;
  spread: number | null;
  liquidity: number | null;
  volume: number | null;
  expiryTime: string | null;
  status: string;
  url: string | null;
  fetchedAt: string;
  rawPayloadJson: string;
}

export interface MarketDetailReviewDto {
  shortlisted: boolean;
  hidden: boolean;
  manualStatus: ManualStatus;
  notes: string;
  userTags: string[];
}

export interface MarketDetailResponse {
  market: MarketDetailMarketDto;
  review: MarketDetailReviewDto;
}

// --- Deps ---

export interface MarketQueryDeps {
  settings: Pick<SettingsRepository, "getSettings">;
  fetchRuns: Pick<FetchRunRepository, "getLatestSuccessfulFetchRunId">;
  markets: MarketReadRepository;
}

// --- Helpers ---

function computeTimeToExpiryHours(expiryTime: string | null): number | null {
  if (!expiryTime) return null;
  const expiry = new Date(expiryTime).getTime();
  if (Number.isNaN(expiry)) return null;
  const hours = (expiry - Date.now()) / (1000 * 60 * 60);
  return Math.max(0, Math.round(hours));
}

function toListItemDto(m: MarketWithReview): MarketListItemDto {
  return {
    marketId: m.marketId,
    source: m.source,
    title: m.title,
    category: m.category ?? null,
    yesPrice: m.yesPrice ?? null,
    noPrice: m.noPrice ?? null,
    spread: m.spread ?? null,
    liquidity: m.liquidity ?? null,
    expiryTime: m.expiryTime ?? null,
    timeToExpiryHours: computeTimeToExpiryHours(m.expiryTime ?? null),
    fetchedAt: m.fetchedAt,
    shortlisted: m.review.shortlisted,
    manualStatus: m.review.manualStatus,
    hidden: m.review.hidden,
    url: m.url ?? null,
  };
}

function toDetailDto(m: MarketWithReview): MarketDetailResponse {
  return {
    market: {
      marketId: m.marketId,
      source: m.source,
      title: m.title,
      description: m.description ?? null,
      category: m.category ?? null,
      tags: m.tags,
      outcomes: m.outcomes,
      yesPrice: m.yesPrice ?? null,
      noPrice: m.noPrice ?? null,
      bestBid: m.bestBid ?? null,
      bestAsk: m.bestAsk ?? null,
      spread: m.spread ?? null,
      liquidity: m.liquidity ?? null,
      volume: m.volume ?? null,
      expiryTime: m.expiryTime ?? null,
      status: m.status,
      url: m.url ?? null,
      fetchedAt: m.fetchedAt,
      rawPayloadJson: m.rawPayloadJson,
    },
    review: {
      shortlisted: m.review.shortlisted,
      hidden: m.review.hidden,
      manualStatus: m.review.manualStatus,
      notes: m.review.notes,
      userTags: m.review.userTags,
    },
  };
}

// --- Service functions ---

export function queryMarketList(
  deps: MarketQueryDeps,
  params: ScreenerRequestParams,
): MarketListResponse {
  const settings = deps.settings.getSettings();
  const latestFetchRunId = deps.fetchRuns.getLatestSuccessfulFetchRunId(params.source);

  const scopedParams: ScreenerRequestParams = {
    ...params,
    fetchRunId: params.fetchRunId ?? latestFetchRunId,
  };

  const { filters, appliedSettings } = buildMarketListFilters(scopedParams, settings);
  const result = deps.markets.listMarkets(filters);

  return {
    items: result.items.map(toListItemDto),
    total: result.total,
    appliedSettings,
    source: params.source,
    fetchRunId: latestFetchRunId,
  };
}

export function getMarketDetail(
  deps: MarketQueryDeps,
  source: MarketSource,
  marketId: string,
): MarketDetailResponse | null {
  const m = deps.markets.getMarketById(source, marketId);
  if (!m) return null;
  return toDetailDto(m);
}
