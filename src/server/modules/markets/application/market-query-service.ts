import type {
  ManualStatus,
  MarketOutcome,
  MarketSource,
  MarketWithReview,
  ScreenerSettings,
} from "../domain/market";
import type { MarketType, ScoreGrade } from "../domain/scoring";
import type {
  FetchRunRepository,
  MarketReadRepository,
  SettingsRepository,
} from "./ports";
import { buildMarketListFilters, type ScreenerRequestParams } from "./screener-service";
import { computeTimeToExpiryHours } from "@/shared/lib/formatters";
import { scoreMarkets } from "./scoring-service";
import { CORE_STRATEGY_PRESET } from "../domain/scoring-config";

// --- DTOs ---

export interface MarketListItemDto {
  marketId: string;
  eventId: string | null;
  source: MarketSource;
  title: string;
  category: string | null;
  tags: string[];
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
  scoreTotal: number;
  scoreGrade: ScoreGrade;
  scorePrice: number;
  scoreSpread: number;
  scoreExpiry: number;
  scoreLiquidity: number;
  scoreMarketType: number;
  scoreCorrelationPenalty: number;
  inferredType: MarketType;
  clusters: string[];
  scoreNotes: string[];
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

function toListItemDto(m: MarketWithReview): MarketListItemDto {
  return {
    marketId: m.marketId,
    eventId: m.eventId ?? null,
    source: m.source,
    title: m.title,
    category: m.category ?? null,
    tags: m.tags ?? [],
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
    // Scoring fields - populated by enrichWithScore after batch scoring
    scoreTotal: 0,
    scoreGrade: "F",
    scorePrice: 0,
    scoreSpread: 0,
    scoreExpiry: 0,
    scoreLiquidity: 0,
    scoreMarketType: 0,
    scoreCorrelationPenalty: 0,
    inferredType: "other",
    clusters: [],
    scoreNotes: [],
  };
}

function enrichWithScore(
  dto: MarketListItemDto,
  score: import("../domain/scoring").ScoreBreakdown,
): MarketListItemDto {
  return {
    ...dto,
    scoreTotal: score.total,
    scoreGrade: score.grade,
    scorePrice: score.price,
    scoreSpread: score.spread,
    scoreExpiry: score.expiry,
    scoreLiquidity: score.liquidity,
    scoreMarketType: score.marketType,
    scoreCorrelationPenalty: score.correlationPenalty,
    inferredType: score.inferredType,
    clusters: score.clusters,
    scoreNotes: score.notes,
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

// --- Scoring filter helpers ---

const GRADE_ORDER: Record<ScoreGrade, number> = { A: 5, B: 4, C: 3, D: 2, F: 1 };

function gradeValue(grade: string): number {
  return GRADE_ORDER[grade as ScoreGrade] ?? 0;
}

function needsFullFetch(params: ScreenerRequestParams): boolean {
  return (
    params.sortBy === "score" ||
    params.minScore != null ||
    params.minGrade != null ||
    params.includeMarketTypes != null ||
    params.excludeMarketTypes != null ||
    params.coreStrategyOnly === true ||
    params.shortTermOnly === true
  );
}

function applyScoringFilters(
  items: MarketListItemDto[],
  params: ScreenerRequestParams,
): MarketListItemDto[] {
  let filtered = items;

  if (params.minScore != null) {
    filtered = filtered.filter((item) => item.scoreTotal >= params.minScore!);
  }

  if (params.minGrade != null) {
    const minGradeVal = gradeValue(params.minGrade);
    filtered = filtered.filter((item) => gradeValue(item.scoreGrade) >= minGradeVal);
  }

  if (params.includeMarketTypes != null && params.includeMarketTypes.length > 0) {
    const allowed = new Set(params.includeMarketTypes);
    filtered = filtered.filter((item) => allowed.has(item.inferredType));
  }

  // Merge explicit excludeMarketTypes with coreStrategyOnly preset
  const excludeTypes = new Set<string>(params.excludeMarketTypes ?? []);
  if (params.coreStrategyOnly) {
    for (const t of CORE_STRATEGY_PRESET.excludeMarketTypes) {
      excludeTypes.add(t);
    }
  }
  if (excludeTypes.size > 0) {
    filtered = filtered.filter((item) => !excludeTypes.has(item.inferredType));
  }

  return filtered;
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

  const requestedLimit = params.limit ?? 50;
  const requestedOffset = params.offset ?? 0;
  const fullFetch = needsFullFetch(params);

  if (fullFetch) {
    // Fetch all items for scoring-based operations
    const allFilters = { ...filters, limit: 10000, offset: 0 };
    // When sorting by score, don't apply DB-level sort
    if (params.sortBy === "score") {
      delete allFilters.sortBy;
      delete allFilters.sortDir;
    }
    const result = deps.markets.listMarkets(allFilters);
    const dtos = result.items.map(toListItemDto);

    // Compute scores with full cluster context
    const scores = scoreMarkets(dtos);
    const scoredItems = dtos.map((dto, i) => enrichWithScore(dto, scores[i]));

    // Apply scoring filters
    const filtered = applyScoringFilters(scoredItems, params);

    // Sort by score if requested
    if (params.sortBy === "score") {
      const dir = params.sortDir === "asc" ? 1 : -1;
      filtered.sort((a, b) => dir * (a.scoreTotal - b.scoreTotal));
    }

    const total = filtered.length;
    const paginated = filtered.slice(requestedOffset, requestedOffset + requestedLimit);

    return {
      items: paginated,
      total,
      appliedSettings,
      source: params.source,
      fetchRunId: latestFetchRunId,
    };
  }

  // Standard path: DB handles pagination, scoring computed on page
  const result = deps.markets.listMarkets(filters);
  const dtos = result.items.map(toListItemDto);

  // Compute scores for the current page
  const scores = scoreMarkets(dtos);
  const scoredItems = dtos.map((dto, i) => enrichWithScore(dto, scores[i]));

  return {
    items: scoredItems,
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
