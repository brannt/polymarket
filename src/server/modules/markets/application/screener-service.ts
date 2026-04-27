import type { ScreenerSettings, MarketSource } from "../domain/market";
import type { MarketListFilters } from "../infrastructure/sqlite-market-repository";

export interface ScreenerRequestParams {
  source: MarketSource;
  fetchRunId?: number | null;
  q?: string | null;
  category?: string | null;
  yesMin?: number | null;
  yesMax?: number | null;
  noMin?: number | null;
  noMax?: number | null;
  minLiquidity?: number | null;
  maxSpread?: number | null;
  expiryAfter?: string | null;
  expiryBefore?: string | null;
  shortlistedOnly?: boolean;
  includeHidden?: boolean;
  sortBy?: string | null;
  sortDir?: "asc" | "desc" | null;
  limit?: number | null;
  offset?: number | null;
  applyDefaults?: boolean;
}

const API_SORT_TO_REPO: Record<string, string> = {
  title: "title",
  yesPrice: "yes_price",
  noPrice: "no_price",
  liquidity: "liquidity",
  spread: "spread",
  expiryTime: "expiry_time",
  fetchedAt: "fetched_at",
};

export interface BuildFiltersResult {
  filters: MarketListFilters;
  appliedSettings: Partial<ScreenerSettings>;
}

export function buildMarketListFilters(
  params: ScreenerRequestParams,
  settings: ScreenerSettings,
): BuildFiltersResult {
  const applyDefaults = params.applyDefaults !== false;

  const filters: MarketListFilters = {
    source: params.source,
  };

  if (params.fetchRunId != null) {
    filters.fetchRunId = params.fetchRunId;
  }

  if (params.q) {
    filters.search = params.q;
  }

  // Category: explicit param overrides include/exclude defaults
  if (params.category != null) {
    filters.category = params.category;
  } else if (applyDefaults) {
    if (settings.includedCategories.length > 0) {
      filters.includedCategories = settings.includedCategories;
    }
    if (settings.excludedCategories.length > 0) {
      filters.excludedCategories = settings.excludedCategories;
    }
  }

  // NO price range
  if (params.noMin != null) {
    filters.minNoPrice = params.noMin;
  } else if (applyDefaults) {
    filters.minNoPrice = settings.preferredNoMin;
  }

  if (params.noMax != null) {
    filters.maxNoPrice = params.noMax;
  } else if (applyDefaults) {
    filters.maxNoPrice = settings.preferredNoMax;
  }

  // YES price range
  if (params.yesMin != null) {
    filters.minYesPrice = params.yesMin;
  } else if (applyDefaults) {
    filters.minYesPrice = settings.preferredYesMin;
  }

  if (params.yesMax != null) {
    filters.maxYesPrice = params.yesMax;
  } else if (applyDefaults) {
    filters.maxYesPrice = settings.preferredYesMax;
  }

  // Liquidity
  if (params.minLiquidity != null) {
    filters.minLiquidity = params.minLiquidity;
  } else if (applyDefaults && settings.minLiquidity != null) {
    filters.minLiquidity = settings.minLiquidity;
  }

  // Spread
  if (params.maxSpread != null) {
    filters.maxSpread = params.maxSpread;
  } else if (applyDefaults && settings.maxSpread != null) {
    filters.maxSpread = settings.maxSpread;
  }

  // Expiry date range — always floor to today so expired markets never show
  if (params.expiryAfter != null) {
    filters.expiryAfter = params.expiryAfter;
  } else if (applyDefaults && settings.expiryAfter != null) {
    filters.expiryAfter = settings.expiryAfter;
  } else {
    // Default: hide expired markets even when no explicit expiryAfter is set
    filters.expiryAfter = new Date().toISOString().slice(0, 10);
  }

  if (params.expiryBefore != null) {
    filters.expiryBefore = params.expiryBefore;
  } else if (applyDefaults && settings.expiryBefore != null) {
    filters.expiryBefore = settings.expiryBefore;
  }

  // Shortlist / hidden
  if (params.shortlistedOnly) {
    filters.shortlistedOnly = true;
  }
  if (!params.includeHidden) {
    filters.excludeHidden = true;
  }

  // Sorting
  if (params.sortBy) {
    filters.sortBy = API_SORT_TO_REPO[params.sortBy] ?? undefined;
  }
  if (params.sortDir) {
    filters.sortDir = params.sortDir;
  }

  // Pagination
  if (params.limit != null) {
    filters.limit = params.limit;
  }
  if (params.offset != null) {
    filters.offset = params.offset;
  }

  const appliedSettings: Partial<ScreenerSettings> = applyDefaults ? { ...settings } : {};

  return { filters, appliedSettings };
}
