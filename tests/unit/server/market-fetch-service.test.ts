import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { runMigrations } from "../../../src/server/db/migrate";
import { executeFetch, type MarketFetchServiceDeps } from "../../../src/server/modules/markets/application/market-fetch-service";
import * as fetchRunRepoImpl from "../../../src/server/modules/markets/infrastructure/sqlite-fetch-run-repository";
import * as marketRepoImpl from "../../../src/server/modules/markets/infrastructure/sqlite-market-repository";
import type { MarketProvider, ProviderEventPage, FetchRunRepository, MarketUpsertRepository } from "../../../src/server/modules/markets/application/ports";
import type { GammaEvent } from "../../../src/server/modules/polymarket/gamma-types";
import type { QuoteMap, SpreadMap } from "../../../src/server/modules/polymarket/clob-types";
import type { ScreenerSettings } from "../../../src/server/modules/markets/domain/market";

function makeTestEvent(id: string, marketId: string, overrides?: Partial<GammaEvent>): GammaEvent {
  return {
    id,
    slug: `event-${id}`,
    title: `Event ${id}`,
    description: "Test event",
    category: "Politics",
    active: true,
    closed: false,
    archived: false,
    liquidity: 50000,
    volume: 100000,
    endDate: "2026-12-31T23:59:59Z",
    tags: [{ id: "t1", label: "Geopolitics", slug: "geopolitics" }],
    categories: [{ id: "c1", label: "Politics", slug: "politics" }],
    markets: [
      {
        id: marketId,
        question: `Will ${id} happen?`,
        endDate: "2026-12-31T23:59:59Z",
        outcomes: '["Yes","No"]',
        outcomePrices: '["0.10","0.90"]',
        clobTokenIds: `["tok_${marketId}_yes","tok_${marketId}_no"]`,
        liquidityNum: 50000,
        volumeNum: 100000,
        active: true,
        closed: false,
      },
    ],
    ...overrides,
  };
}

function createStubProvider(
  events: GammaEvent[],
  quotes: QuoteMap = {},
  spreads: SpreadMap = {},
  options?: { quoteError?: boolean; spreadError?: boolean },
): MarketProvider {
  return {
    async listActiveEvents(): Promise<ProviderEventPage> {
      return { events, hasMore: false };
    },
    async listActiveEventsOffset(): Promise<ProviderEventPage> {
      return { events, hasMore: false };
    },
    async getBatchNoTokenQuotes(tokenIds: string[]): Promise<QuoteMap> {
      if (options?.quoteError) throw new Error("CLOB quote failure");
      const result: QuoteMap = {};
      for (const id of tokenIds) {
        if (quotes[id]) result[id] = quotes[id];
      }
      return result;
    },
    async getBatchSpreads(tokenIds: string[]): Promise<SpreadMap> {
      if (options?.spreadError) throw new Error("CLOB spread failure");
      const result: SpreadMap = {};
      for (const id of tokenIds) {
        if (spreads[id] !== undefined) result[id] = spreads[id];
      }
      return result;
    },
  };
}

function wrapRepos(db: Database.Database): { fetchRunRepo: FetchRunRepository; marketRepo: MarketUpsertRepository } {
  return {
    fetchRunRepo: {
      createFetchRun: (source, params) => fetchRunRepoImpl.createFetchRun(db, source, params),
      completeFetchRun: (id, status, count, warnings, errorText) =>
        fetchRunRepoImpl.completeFetchRun(db, id, status, count, warnings, errorText),
      getFetchRunById: (id) => fetchRunRepoImpl.getFetchRunById(db, id),
      getLatestSuccessfulFetchRunId: (source) => fetchRunRepoImpl.getLatestSuccessfulFetchRunId(db, source),
      getLatestFetchRun: (source) => fetchRunRepoImpl.getLatestFetchRun(db, source),
    },
    marketRepo: {
      upsertMany: (markets, fetchRunId) => marketRepoImpl.upsertMany(db, markets, fetchRunId),
    },
  };
}

function makeDeps(
  db: Database.Database,
  provider: MarketProvider,
): MarketFetchServiceDeps {
  const { fetchRunRepo, marketRepo } = wrapRepos(db);
  return { provider, fetchRunRepo, marketRepo };
}

describe("MarketFetchService", () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(":memory:");
    db.pragma("foreign_keys = ON");
    runMigrations(db);
  });

  afterEach(() => {
    db.close();
  });

  it("fetches, normalizes, and persists markets from mock provider", async () => {
    const events = [
      makeTestEvent("e1", "m1"),
      makeTestEvent("e2", "m2"),
    ];
    const provider = createStubProvider(events);
    const deps = makeDeps(db, provider);

    const result = await executeFetch(deps, "mock");

    expect(result.fetchRun.status).toBe("success");
    expect(result.marketCount).toBe(2);
    // Warnings are expected: the stub provider returns no CLOB data
    expect(result.warnings.every((w) => w.code === "CLOB_ENRICH_MISS")).toBe(true);

    const listed = marketRepoImpl.listMarkets(db, { source: "mock" });
    expect(listed.total).toBe(2);

    const m1 = marketRepoImpl.getMarketById(db, "mock", "m1");
    expect(m1).not.toBeNull();
    expect(m1!.title).toBe("Will e1 happen?");
    expect(m1!.category).toBe("Politics");
    expect(m1!.lastSeenFetchRunId).toBe(result.fetchRun.id);
  });

  it("enriches markets with CLOB quote and spread data", async () => {
    const events = [makeTestEvent("e1", "m1")];
    const quotes: QuoteMap = { tok_m1_no: { buy: 0.89, sell: 0.91 } };
    const spreads: SpreadMap = { tok_m1_no: 0.02 };
    const provider = createStubProvider(events, quotes, spreads);
    const deps = makeDeps(db, provider);

    const result = await executeFetch(deps, "mock");
    expect(result.fetchRun.status).toBe("success");

    const m = marketRepoImpl.getMarketById(db, "mock", "m1");
    expect(m!.bestBid).toBe(0.89);
    expect(m!.bestAsk).toBe(0.91);
    expect(m!.spread).toBe(0.02);
  });

  it("persists markets even when CLOB enrichment fails partially", async () => {
    const events = [
      makeTestEvent("e1", "m1"),
      makeTestEvent("e2", "m2"),
    ];
    const quotes: QuoteMap = { tok_m1_no: { buy: 0.89, sell: 0.91 } };
    const spreads: SpreadMap = { tok_m1_no: 0.02 };
    const provider = createStubProvider(events, quotes, spreads);
    const deps = makeDeps(db, provider);

    const result = await executeFetch(deps, "mock");

    expect(result.fetchRun.status).toBe("success");
    expect(result.marketCount).toBe(2);

    const m1 = marketRepoImpl.getMarketById(db, "mock", "m1");
    expect(m1!.bestBid).toBe(0.89);

    const m2 = marketRepoImpl.getMarketById(db, "mock", "m2");
    expect(m2).not.toBeNull();
    expect(m2!.bestBid).toBeNull();

    expect(result.warnings.some((w) => w.code === "CLOB_ENRICH_MISS" && w.context?.marketId === "m2")).toBe(true);
  });

  it("records warnings when CLOB batch quote fails entirely", async () => {
    const events = [makeTestEvent("e1", "m1")];
    const provider = createStubProvider(events, {}, {}, { quoteError: true });
    const deps = makeDeps(db, provider);

    const result = await executeFetch(deps, "mock");

    expect(result.fetchRun.status).toBe("success");
    expect(result.marketCount).toBe(1);
    expect(result.warnings.some((w) => w.code === "CLOB_QUOTE_BATCH_FAIL")).toBe(true);

    const m = marketRepoImpl.getMarketById(db, "mock", "m1");
    expect(m).not.toBeNull();
  });

  it("records warnings when CLOB batch spread fails entirely", async () => {
    const events = [makeTestEvent("e1", "m1")];
    const provider = createStubProvider(events, {}, {}, { spreadError: true });
    const deps = makeDeps(db, provider);

    const result = await executeFetch(deps, "mock");

    expect(result.fetchRun.status).toBe("success");
    expect(result.warnings.some((w) => w.code === "CLOB_SPREAD_BATCH_FAIL")).toBe(true);
  });

  it("marks fetch run as failed when event fetch throws", async () => {
    const failProvider: MarketProvider = {
      async listActiveEvents() { throw new Error("Network error"); },
      async listActiveEventsOffset() { throw new Error("Network error"); },
      async getBatchNoTokenQuotes() { return {}; },
      async getBatchSpreads() { return {}; },
    };
    const deps = makeDeps(db, failProvider);

    const result = await executeFetch(deps, "live");

    expect(result.fetchRun.status).toBe("failed");
    expect(result.fetchRun.errorText).toContain("Network error");
    expect(result.marketCount).toBe(0);
  });

  it("creates a fetch run with correct source", async () => {
    const provider = createStubProvider([makeTestEvent("e1", "m1")]);

    const result = await executeFetch(makeDeps(db, provider), "live");
    expect(result.fetchRun.source).toBe("live");

    const result2 = await executeFetch(makeDeps(db, provider), "mock");
    expect(result2.fetchRun.source).toBe("mock");
  });

  it("preserves source isolation between live and mock", async () => {
    const events = [makeTestEvent("e1", "m1")];
    const provider = createStubProvider(events);

    await executeFetch(makeDeps(db, provider), "live");
    await executeFetch(makeDeps(db, provider), "mock");

    const liveMarkets = marketRepoImpl.listMarkets(db, { source: "live" });
    const mockMarkets = marketRepoImpl.listMarkets(db, { source: "mock" });

    expect(liveMarkets.total).toBe(1);
    expect(mockMarkets.total).toBe(1);
  });

  it("updates last_seen_fetch_run_id on re-fetch", async () => {
    const events = [makeTestEvent("e1", "m1")];
    const provider = createStubProvider(events);

    const result1 = await executeFetch(makeDeps(db, provider), "mock");
    const result2 = await executeFetch(makeDeps(db, provider), "mock");

    expect(result2.fetchRun.id).toBeGreaterThan(result1.fetchRun.id);

    const m = marketRepoImpl.getMarketById(db, "mock", "m1");
    expect(m!.lastSeenFetchRunId).toBe(result2.fetchRun.id);
  });

  it("persists warnings on the fetch run row", async () => {
    const events = [makeTestEvent("e1", "m1")];
    const provider = createStubProvider(events, {}, {}, { quoteError: true });
    const deps = makeDeps(db, provider);

    const result = await executeFetch(deps, "mock");

    const run = fetchRunRepoImpl.getFetchRunById(db, result.fetchRun.id);
    expect(run).not.toBeNull();
    expect(run!.warningCount).toBeGreaterThan(0);
    expect(run!.warnings.length).toBeGreaterThan(0);
  });

  it("handles events with no markets gracefully", async () => {
    const events: GammaEvent[] = [
      { id: "e1", title: "Empty", active: true, closed: false, markets: [] },
    ];
    const provider = createStubProvider(events);
    const deps = makeDeps(db, provider);

    const result = await executeFetch(deps, "mock");

    expect(result.fetchRun.status).toBe("success");
    expect(result.marketCount).toBe(0);
  });

  it("handles empty event list", async () => {
    const provider = createStubProvider([]);
    const deps = makeDeps(db, provider);
    const result = await executeFetch(deps, "mock");

    expect(result.fetchRun.status).toBe("success");
    expect(result.marketCount).toBe(0);
  });

  it("skips already-expired markets before enrichment and upsert", async () => {
    const futureEvent = makeTestEvent("e1", "m1");
    const expiredEvent = makeTestEvent("e2", "m2", {
      endDate: "2020-01-01T00:00:00Z",
      markets: [
        {
          id: "m2",
          question: "Already expired?",
          endDate: "2020-01-01T00:00:00Z",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.10","0.90"]',
          clobTokenIds: '["tok_m2_yes","tok_m2_no"]',
          active: true,
          closed: false,
        },
      ],
    });
    const provider = createStubProvider([futureEvent, expiredEvent]);
    const deps = makeDeps(db, provider);

    const result = await executeFetch(deps, "mock");

    expect(result.fetchRun.status).toBe("success");
    expect(result.marketCount).toBe(1);
    expect(result.warnings.some((w) => w.code === "EXPIRED_MARKETS_SKIPPED")).toBe(true);

    const listed = marketRepoImpl.listMarkets(db, { source: "mock" });
    expect(listed.total).toBe(1);
    expect(listed.items[0].marketId).toBe("m1");
  });

  describe("pre-screening with settings", () => {
    const defaultSettings: ScreenerSettings = {
      includedCategories: ["Politics", "Geopolitics"],
      excludedCategories: ["Sports", "Crypto"],
      preferredNoMin: 0.8,
      preferredNoMax: 0.95,
      preferredYesMin: 0.05,
      preferredYesMax: 0.2,
      minLiquidity: 10000,
      maxSpread: 0.1,
      expiryAfter: null,
      expiryBefore: null,
    };

    it("filters out markets in excluded categories before CLOB enrichment", async () => {
      const politicsEvent = makeTestEvent("e1", "m1", { category: "Politics" });
      const sportsEvent = makeTestEvent("e2", "m2", { category: "Sports" });
      const cryptoEvent = makeTestEvent("e3", "m3", { category: "Crypto" });
      const provider = createStubProvider([politicsEvent, sportsEvent, cryptoEvent]);
      const deps = makeDeps(db, provider);

      const result = await executeFetch(deps, "mock", defaultSettings);

      expect(result.fetchRun.status).toBe("success");
      // All 3 stored, but only politics candidate was enriched
      expect(result.marketCount).toBe(3);
      expect(result.warnings.some((w) => w.code === "PRE_SCREEN_FILTERED")).toBe(true);

      const filtered = result.warnings.find((w) => w.code === "PRE_SCREEN_FILTERED");
      expect(filtered!.context!.candidates).toBe(1);
      expect(filtered!.context!.filtered).toBe(2);
    });

    it("only CLOB-enriches candidate markets, not excluded ones", async () => {
      const politicsEvent = makeTestEvent("e1", "m1", { category: "Politics" });
      const sportsEvent = makeTestEvent("e2", "m2", { category: "Sports" });

      // Only provide CLOB data for the politics market
      const quotes: QuoteMap = { tok_m1_no: { buy: 0.89, sell: 0.91 } };
      const spreads: SpreadMap = { tok_m1_no: 0.02 };
      const provider = createStubProvider([politicsEvent, sportsEvent], quotes, spreads);
      const deps = makeDeps(db, provider);

      const result = await executeFetch(deps, "mock", defaultSettings);

      // Politics market should be enriched
      const m1 = marketRepoImpl.getMarketById(db, "mock", "m1");
      expect(m1!.bestBid).toBe(0.89);
      expect(m1!.spread).toBe(0.02);

      // Sports market should be stored but NOT enriched (no CLOB_ENRICH_MISS for it)
      const m2 = marketRepoImpl.getMarketById(db, "mock", "m2");
      expect(m2).not.toBeNull();
      expect(m2!.bestBid).toBeNull();

      // Should NOT have CLOB_ENRICH_MISS for the sports market since we never tried
      const misses = result.warnings.filter((w) => w.code === "CLOB_ENRICH_MISS");
      expect(misses.every((w) => w.context?.marketId !== "m2")).toBe(true);
    });

    it("filters out markets with prices clearly outside strategy range", async () => {
      // YES=0.90, NO=0.10 — this is the opposite of what we want
      const wrongPriceEvent = makeTestEvent("e1", "m1", {
        category: "Politics",
        markets: [{
          id: "m1",
          question: "Wrong price range",
          endDate: "2026-12-31T23:59:59Z",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.90","0.10"]',
          clobTokenIds: '["tok_m1_yes","tok_m1_no"]',
          liquidityNum: 50000,
          volumeNum: 100000,
          active: true,
          closed: false,
        }],
      });
      // YES=0.10, NO=0.90 — good for our strategy
      const goodPriceEvent = makeTestEvent("e2", "m2", { category: "Politics" });
      const provider = createStubProvider([wrongPriceEvent, goodPriceEvent]);
      const deps = makeDeps(db, provider);

      const result = await executeFetch(deps, "mock", defaultSettings);

      expect(result.marketCount).toBe(2);
      const filtered = result.warnings.find((w) => w.code === "PRE_SCREEN_FILTERED");
      expect(filtered!.context!.candidates).toBe(1);
    });

    it("skips pre-screening when no settings provided", async () => {
      const events = [
        makeTestEvent("e1", "m1", { category: "Sports" }),
        makeTestEvent("e2", "m2", { category: "Politics" }),
      ];
      const provider = createStubProvider(events);
      const deps = makeDeps(db, provider);

      const result = await executeFetch(deps, "mock");

      // No pre-screening — all markets treated as candidates
      expect(result.warnings.some((w) => w.code === "PRE_SCREEN_FILTERED")).toBe(false);
    });
  });
});
