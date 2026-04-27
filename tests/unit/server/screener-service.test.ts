import { describe, it, expect } from "vitest";
import {
  buildMarketListFilters,
  type ScreenerRequestParams,
} from "../../../src/server/modules/markets/application/screener-service";
import type { ScreenerSettings } from "../../../src/server/modules/markets/domain/market";

const DEFAULT_SETTINGS: ScreenerSettings = {
  includedCategories: ["Politics", "Geopolitics"],
  excludedCategories: ["Finance", "Crypto", "Sports"],
  preferredNoMin: 0.8,
  preferredNoMax: 0.95,
  preferredYesMin: 0.05,
  preferredYesMax: 0.2,
  minLiquidity: 10000,
  maxSpread: 0.05,
  expiryAfter: null,
  expiryBefore: null,
};

function makeParams(overrides?: Partial<ScreenerRequestParams>): ScreenerRequestParams {
  return {
    source: "live",
    ...overrides,
  };
}

describe("ScreenerService - buildMarketListFilters", () => {
  it("applies screener defaults when applyDefaults=true (default)", () => {
    const { filters, appliedSettings } = buildMarketListFilters(
      makeParams(),
      DEFAULT_SETTINGS,
    );

    expect(filters.source).toBe("live");
    expect(filters.minNoPrice).toBe(0.8);
    expect(filters.maxNoPrice).toBe(0.95);
    expect(filters.minYesPrice).toBe(0.05);
    expect(filters.maxYesPrice).toBe(0.2);
    expect(filters.minLiquidity).toBe(10000);
    expect(filters.maxSpread).toBe(0.05);
    // expiryAfter always defaults to today when not set
    expect(filters.expiryAfter).toBe(new Date().toISOString().slice(0, 10));
    expect(filters.expiryBefore).toBeUndefined();
    expect(filters.includedCategories).toEqual(["Politics", "Geopolitics"]);
    expect(filters.excludedCategories).toEqual(["Finance", "Crypto", "Sports"]);
    expect(appliedSettings).toEqual(DEFAULT_SETTINGS);
  });

  it("does not apply defaults when applyDefaults=false", () => {
    const { filters, appliedSettings } = buildMarketListFilters(
      makeParams({ applyDefaults: false }),
      DEFAULT_SETTINGS,
    );

    expect(filters.source).toBe("live");
    expect(filters.minNoPrice).toBeUndefined();
    expect(filters.maxNoPrice).toBeUndefined();
    expect(filters.minYesPrice).toBeUndefined();
    expect(filters.maxYesPrice).toBeUndefined();
    expect(filters.minLiquidity).toBeUndefined();
    expect(filters.maxSpread).toBeUndefined();
    // expiryAfter always defaults to today even with applyDefaults=false
    expect(filters.expiryAfter).toBe(new Date().toISOString().slice(0, 10));
    expect(filters.expiryBefore).toBeUndefined();
    expect(filters.includedCategories).toBeUndefined();
    expect(filters.excludedCategories).toBeUndefined();
    expect(appliedSettings).toEqual({});
  });

  it("explicit params override defaults", () => {
    const { filters } = buildMarketListFilters(
      makeParams({ noMin: 0.7, noMax: 0.99, minLiquidity: 5000 }),
      DEFAULT_SETTINGS,
    );

    expect(filters.minNoPrice).toBe(0.7);
    expect(filters.maxNoPrice).toBe(0.99);
    expect(filters.minLiquidity).toBe(5000);
    // Non-overridden defaults still apply
    expect(filters.maxSpread).toBe(0.05);
  });

  it("explicit category param disables included/excluded category defaults", () => {
    const { filters } = buildMarketListFilters(
      makeParams({ category: "Sports" }),
      DEFAULT_SETTINGS,
    );

    expect(filters.category).toBe("Sports");
    expect(filters.includedCategories).toBeUndefined();
    expect(filters.excludedCategories).toBeUndefined();
  });

  it("passes through search query", () => {
    const { filters } = buildMarketListFilters(
      makeParams({ q: "ukraine" }),
      DEFAULT_SETTINGS,
    );

    expect(filters.search).toBe("ukraine");
  });

  it("applies shortlisted and hidden filters", () => {
    const { filters } = buildMarketListFilters(
      makeParams({ shortlistedOnly: true, includeHidden: true }),
      DEFAULT_SETTINGS,
    );

    expect(filters.shortlistedOnly).toBe(true);
    expect(filters.excludeHidden).toBeUndefined();
  });

  it("excludes hidden by default", () => {
    const { filters } = buildMarketListFilters(
      makeParams(),
      DEFAULT_SETTINGS,
    );

    expect(filters.excludeHidden).toBe(true);
  });

  it("maps sortBy from camelCase to snake_case", () => {
    const { filters } = buildMarketListFilters(
      makeParams({ sortBy: "noPrice", sortDir: "desc" }),
      DEFAULT_SETTINGS,
    );

    expect(filters.sortBy).toBe("no_price");
    expect(filters.sortDir).toBe("desc");
  });

  it("passes through pagination", () => {
    const { filters } = buildMarketListFilters(
      makeParams({ limit: 50, offset: 100 }),
      DEFAULT_SETTINGS,
    );

    expect(filters.limit).toBe(50);
    expect(filters.offset).toBe(100);
  });

  it("scopes to fetchRunId when provided", () => {
    const { filters } = buildMarketListFilters(
      makeParams({ fetchRunId: 42 }),
      DEFAULT_SETTINGS,
    );

    expect(filters.fetchRunId).toBe(42);
  });

  it("handles settings with null optional fields", () => {
    const settingsWithNulls: ScreenerSettings = {
      ...DEFAULT_SETTINGS,
      minLiquidity: null,
      maxSpread: null,
      expiryAfter: null,
      expiryBefore: null,
    };

    const { filters } = buildMarketListFilters(
      makeParams(),
      settingsWithNulls,
    );

    expect(filters.minLiquidity).toBeUndefined();
    expect(filters.maxSpread).toBeUndefined();
    // expiryAfter always defaults to today when settings value is null
    expect(filters.expiryAfter).toBe(new Date().toISOString().slice(0, 10));
    expect(filters.expiryBefore).toBeUndefined();
  });

  it("applies expiryAfter/expiryBefore from params", () => {
    const { filters } = buildMarketListFilters(
      makeParams({
        expiryAfter: "2026-05-01T00:00:00Z",
        expiryBefore: "2026-06-01T23:59:59Z",
      }),
      DEFAULT_SETTINGS,
    );

    expect(filters.expiryAfter).toBe("2026-05-01T00:00:00Z");
    expect(filters.expiryBefore).toBe("2026-06-01T23:59:59Z");
  });

  it("applies expiryAfter/expiryBefore from settings defaults", () => {
    const settingsWithExpiry: ScreenerSettings = {
      ...DEFAULT_SETTINGS,
      expiryAfter: "2026-04-01T00:00:00Z",
      expiryBefore: "2026-12-31T23:59:59Z",
    };

    const { filters } = buildMarketListFilters(
      makeParams(),
      settingsWithExpiry,
    );

    expect(filters.expiryAfter).toBe("2026-04-01T00:00:00Z");
    expect(filters.expiryBefore).toBe("2026-12-31T23:59:59Z");
  });
});
