import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { runMigrations } from "../../../src/server/db/migrate";
import * as fetchRunRepo from "../../../src/server/modules/markets/infrastructure/sqlite-fetch-run-repository";
import * as marketRepo from "../../../src/server/modules/markets/infrastructure/sqlite-market-repository";
import * as reviewRepo from "../../../src/server/modules/markets/infrastructure/sqlite-review-repository";
import * as settingsRepo from "../../../src/server/modules/markets/infrastructure/sqlite-settings-repository";
import type { MarketRecord } from "../../../src/server/modules/markets/domain/market";

function makeMarket(overrides: Partial<MarketRecord> = {}): MarketRecord {
  return {
    marketId: "m1",
    source: "mock",
    eventId: "e1",
    title: "Test Market",
    description: "A test market",
    category: "Politics",
    tags: ["Geopolitics"],
    labels: ["Politics"],
    outcomes: [
      { label: "Yes", price: 0.1 },
      { label: "No", price: 0.9 },
    ],
    yesPrice: 0.1,
    noPrice: 0.9,
    bestBid: 0.09,
    bestAsk: 0.11,
    spread: 0.02,
    liquidity: 50000,
    volume: 100000,
    expiryTime: "2026-12-31T23:59:59Z",
    status: "open",
    url: "https://polymarket.com/event/test",
    fetchedAt: "2026-04-10T10:00:00Z",
    lastSeenFetchRunId: 1,
    rawPayloadJson: '{"test":true}',
    ...overrides,
  };
}

describe("Fetch run repository", () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(":memory:");
    db.pragma("foreign_keys = ON");
    runMigrations(db);
  });

  afterEach(() => {
    db.close();
  });

  it("creates a running fetch run", () => {
    const run = fetchRunRepo.createFetchRun(db, "mock");
    expect(run.id).toBeGreaterThan(0);
    expect(run.source).toBe("mock");
    expect(run.status).toBe("running");
    expect(run.marketCount).toBe(0);
  });

  it("completes a fetch run successfully", () => {
    const run = fetchRunRepo.createFetchRun(db, "live");
    fetchRunRepo.completeFetchRun(db, run.id, "success", 5, [
      { code: "CLOB_ENRICH_FAIL", message: "Token not found" },
    ]);

    const fetched = fetchRunRepo.getFetchRunById(db, run.id);
    expect(fetched).not.toBeNull();
    expect(fetched!.status).toBe("success");
    expect(fetched!.marketCount).toBe(5);
    expect(fetched!.warningCount).toBe(1);
    expect(fetched!.warnings).toHaveLength(1);
    expect(fetched!.warnings[0].code).toBe("CLOB_ENRICH_FAIL");
  });

  it("returns latest successful fetch run id", () => {
    const run1 = fetchRunRepo.createFetchRun(db, "mock");
    fetchRunRepo.completeFetchRun(db, run1.id, "success", 3, []);

    const run2 = fetchRunRepo.createFetchRun(db, "mock");
    fetchRunRepo.completeFetchRun(db, run2.id, "failed", 0, [], "API error");

    const latestId = fetchRunRepo.getLatestSuccessfulFetchRunId(db, "mock");
    expect(latestId).toBe(run1.id);
  });

  it("returns null for no successful fetch runs", () => {
    const latestId = fetchRunRepo.getLatestSuccessfulFetchRunId(db, "live");
    expect(latestId).toBeNull();
  });

  it("isolates sources", () => {
    const liveRun = fetchRunRepo.createFetchRun(db, "live");
    fetchRunRepo.completeFetchRun(db, liveRun.id, "success", 10, []);

    const mockLatest = fetchRunRepo.getLatestSuccessfulFetchRunId(db, "mock");
    expect(mockLatest).toBeNull();

    const liveLatest = fetchRunRepo.getLatestSuccessfulFetchRunId(db, "live");
    expect(liveLatest).toBe(liveRun.id);
  });

  it("returns latest fetch run regardless of status", () => {
    const run1 = fetchRunRepo.createFetchRun(db, "mock");
    fetchRunRepo.completeFetchRun(db, run1.id, "success", 3, []);

    const run2 = fetchRunRepo.createFetchRun(db, "mock");
    fetchRunRepo.completeFetchRun(db, run2.id, "failed", 0, [], "Timeout");

    const latest = fetchRunRepo.getLatestFetchRun(db, "mock");
    expect(latest).not.toBeNull();
    expect(latest!.id).toBe(run2.id);
    expect(latest!.status).toBe("failed");
    expect(latest!.errorText).toBe("Timeout");
  });

  it("returns null when no fetch runs exist for source", () => {
    const latest = fetchRunRepo.getLatestFetchRun(db, "live");
    expect(latest).toBeNull();
  });

  it("preserves warnings in latest fetch run", () => {
    const run = fetchRunRepo.createFetchRun(db, "mock");
    fetchRunRepo.completeFetchRun(db, run.id, "success", 5, [
      { code: "CLOB_ENRICH_FAIL", message: "Token not found" },
      { code: "CLOB_TIMEOUT", message: "Request timed out" },
    ]);

    const latest = fetchRunRepo.getLatestFetchRun(db, "mock");
    expect(latest!.warningCount).toBe(2);
    expect(latest!.warnings).toHaveLength(2);
    expect(latest!.warnings[0].code).toBe("CLOB_ENRICH_FAIL");
    expect(latest!.warnings[1].code).toBe("CLOB_TIMEOUT");
  });
});

describe("Market repository", () => {
  let db: Database.Database;
  let fetchRunId: number;

  beforeEach(() => {
    db = new Database(":memory:");
    db.pragma("foreign_keys = ON");
    runMigrations(db);

    const run = fetchRunRepo.createFetchRun(db, "mock");
    fetchRunRepo.completeFetchRun(db, run.id, "success", 0, []);
    fetchRunId = run.id;
  });

  afterEach(() => {
    db.close();
  });

  it("upserts markets in a transaction", () => {
    const markets = [makeMarket({ marketId: "m1" }), makeMarket({ marketId: "m2", title: "Market 2" })];
    marketRepo.upsertMany(db, markets, fetchRunId);

    const result = marketRepo.listMarkets(db, { source: "mock" });
    expect(result.total).toBe(2);
    expect(result.items).toHaveLength(2);
  });

  it("updates existing market on re-upsert", () => {
    marketRepo.upsertMany(db, [makeMarket({ marketId: "m1", noPrice: 0.9 })], fetchRunId);
    marketRepo.upsertMany(db, [makeMarket({ marketId: "m1", noPrice: 0.85 })], fetchRunId);

    const detail = marketRepo.getMarketById(db, "mock", "m1");
    expect(detail).not.toBeNull();
    expect(detail!.noPrice).toBe(0.85);
  });

  it("preserves JSON fields through round-trip", () => {
    const market = makeMarket({
      tags: ["War", "Sanctions"],
      outcomes: [
        { label: "Yes", tokenId: "tok1", price: 0.1 },
        { label: "No", tokenId: "tok2", price: 0.9 },
      ],
    });
    marketRepo.upsertMany(db, [market], fetchRunId);

    const detail = marketRepo.getMarketById(db, "mock", "m1");
    expect(detail!.tags).toEqual(["War", "Sanctions"]);
    expect(detail!.outcomes).toHaveLength(2);
    expect(detail!.outcomes[0].tokenId).toBe("tok1");
  });

  it("filters by fetch run id", () => {
    marketRepo.upsertMany(db, [makeMarket({ marketId: "m1" })], fetchRunId);

    const run2 = fetchRunRepo.createFetchRun(db, "mock");
    fetchRunRepo.completeFetchRun(db, run2.id, "success", 0, []);
    marketRepo.upsertMany(db, [makeMarket({ marketId: "m2", title: "Market 2" })], run2.id);

    const filteredRun1 = marketRepo.listMarkets(db, {
      source: "mock",
      fetchRunId: fetchRunId,
    });
    expect(filteredRun1.total).toBe(1);
    expect(filteredRun1.items[0].marketId).toBe("m1");
  });

  it("filters by category", () => {
    marketRepo.upsertMany(
      db,
      [
        makeMarket({ marketId: "m1", category: "Politics" }),
        makeMarket({ marketId: "m2", category: "Sports", tags: ["Sports"], labels: ["Sports"] }),
      ],
      fetchRunId,
    );

    const result = marketRepo.listMarkets(db, {
      source: "mock",
      category: "Politics",
    });
    expect(result.total).toBe(1);
    expect(result.items[0].category).toBe("Politics");
  });

  it("includes markets matching included list via category, tags, or labels", () => {
    marketRepo.upsertMany(
      db,
      [
        makeMarket({ marketId: "m1", category: "Politics" }),
        // category null but labels=["Politics"] (default) -> matches via labels
        makeMarket({ marketId: "m2", category: null }),
        // explicit Sports across all signals -> excluded
        makeMarket({
          marketId: "m3",
          category: "Sports",
          tags: ["Sports"],
          labels: ["Sports"],
        }),
      ],
      fetchRunId,
    );

    const result = marketRepo.listMarkets(db, {
      source: "mock",
      includedCategories: ["Politics"],
    });
    // m1 matches via category, m2 matches via labels, m3 excluded
    expect(result.total).toBe(2);
    const ids = result.items.map((i) => i.marketId).sort();
    expect(ids).toEqual(["m1", "m2"]);
  });

  it("excludes NULL-category markets only via excludedCategories", () => {
    marketRepo.upsertMany(
      db,
      [
        makeMarket({ marketId: "m1", category: "Finance" }),
        makeMarket({ marketId: "m2", category: null }),
        makeMarket({ marketId: "m3", category: "Politics" }),
      ],
      fetchRunId,
    );

    const result = marketRepo.listMarkets(db, {
      source: "mock",
      excludedCategories: ["Finance"],
    });
    // m1 excluded, m2 and m3 pass
    expect(result.total).toBe(2);
    const ids = result.items.map((i) => i.marketId).sort();
    expect(ids).toEqual(["m2", "m3"]);
  });

  it("filters by NO price range", () => {
    marketRepo.upsertMany(
      db,
      [
        makeMarket({ marketId: "m1", noPrice: 0.85 }),
        makeMarket({ marketId: "m2", noPrice: 0.95 }),
        makeMarket({ marketId: "m3", noPrice: 0.70 }),
      ],
      fetchRunId,
    );

    const result = marketRepo.listMarkets(db, {
      source: "mock",
      minNoPrice: 0.80,
      maxNoPrice: 0.90,
    });
    expect(result.total).toBe(1);
    expect(result.items[0].marketId).toBe("m1");
  });

  it("filters by minimum liquidity", () => {
    marketRepo.upsertMany(
      db,
      [
        makeMarket({ marketId: "m1", liquidity: 100000 }),
        makeMarket({ marketId: "m2", liquidity: 5000 }),
      ],
      fetchRunId,
    );

    const result = marketRepo.listMarkets(db, {
      source: "mock",
      minLiquidity: 10000,
    });
    expect(result.total).toBe(1);
    expect(result.items[0].marketId).toBe("m1");
  });

  it("sorts by no_price ascending", () => {
    marketRepo.upsertMany(
      db,
      [
        makeMarket({ marketId: "m1", noPrice: 0.90 }),
        makeMarket({ marketId: "m2", noPrice: 0.80 }),
        makeMarket({ marketId: "m3", noPrice: 0.85 }),
      ],
      fetchRunId,
    );

    const result = marketRepo.listMarkets(db, {
      source: "mock",
      sortBy: "no_price",
      sortDir: "asc",
    });
    expect(result.items.map((i) => i.noPrice)).toEqual([0.80, 0.85, 0.90]);
  });

  it("paginates correctly", () => {
    const markets = Array.from({ length: 5 }, (_, i) =>
      makeMarket({ marketId: `m${i}`, title: `Market ${i}` }),
    );
    marketRepo.upsertMany(db, markets, fetchRunId);

    const page1 = marketRepo.listMarkets(db, {
      source: "mock",
      limit: 2,
      offset: 0,
    });
    expect(page1.items).toHaveLength(2);
    expect(page1.total).toBe(5);

    const page2 = marketRepo.listMarkets(db, {
      source: "mock",
      limit: 2,
      offset: 2,
    });
    expect(page2.items).toHaveLength(2);
  });

  it("searches by title substring", () => {
    marketRepo.upsertMany(
      db,
      [
        makeMarket({ marketId: "m1", title: "Russia-Ukraine ceasefire" }),
        makeMarket({ marketId: "m2", title: "NATO membership" }),
      ],
      fetchRunId,
    );

    const result = marketRepo.listMarkets(db, {
      source: "mock",
      search: "ceasefire",
    });
    expect(result.total).toBe(1);
    expect(result.items[0].title).toContain("ceasefire");
  });

  it("returns market with default review when none exists", () => {
    marketRepo.upsertMany(db, [makeMarket()], fetchRunId);

    const detail = marketRepo.getMarketById(db, "mock", "m1");
    expect(detail).not.toBeNull();
    expect(detail!.review.shortlisted).toBe(false);
    expect(detail!.review.hidden).toBe(false);
    expect(detail!.review.manualStatus).toBe("unreviewed");
    expect(detail!.review.notes).toBe("");
    expect(detail!.review.userTags).toEqual([]);
  });

  it("returns null for non-existent market", () => {
    const detail = marketRepo.getMarketById(db, "mock", "nonexistent");
    expect(detail).toBeNull();
  });

  it("isolates live and mock markets", () => {
    const liveRun = fetchRunRepo.createFetchRun(db, "live");
    fetchRunRepo.completeFetchRun(db, liveRun.id, "success", 0, []);

    marketRepo.upsertMany(db, [makeMarket({ marketId: "m1", source: "live" })], liveRun.id);
    marketRepo.upsertMany(db, [makeMarket({ marketId: "m1", source: "mock" })], fetchRunId);

    const liveResult = marketRepo.listMarkets(db, { source: "live" });
    const mockResult = marketRepo.listMarkets(db, { source: "mock" });

    expect(liveResult.total).toBe(1);
    expect(mockResult.total).toBe(1);
  });

  it("gets distinct categories", () => {
    marketRepo.upsertMany(
      db,
      [
        makeMarket({ marketId: "m1", category: "Politics" }),
        makeMarket({ marketId: "m2", category: "Politics" }),
        makeMarket({ marketId: "m3", category: "Sports" }),
      ],
      fetchRunId,
    );

    const categories = marketRepo.getDistinctCategories(db, "mock");
    expect(categories).toEqual(["Politics", "Sports"]);
  });
});

describe("Review repository", () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(":memory:");
    db.pragma("foreign_keys = ON");
    runMigrations(db);

    // Insert a fetch run and market so foreign key works
    const run = fetchRunRepo.createFetchRun(db, "mock");
    fetchRunRepo.completeFetchRun(db, run.id, "success", 0, []);
    marketRepo.upsertMany(db, [makeMarket()], run.id);
  });

  afterEach(() => {
    db.close();
  });

  it("returns default review for unreviewed market", () => {
    const review = reviewRepo.getReview(db, "mock", "m1");
    expect(review.shortlisted).toBe(false);
    expect(review.hidden).toBe(false);
    expect(review.manualStatus).toBe("unreviewed");
    expect(review.notes).toBe("");
    expect(review.userTags).toEqual([]);
  });

  it("creates a new review", () => {
    const review = reviewRepo.upsertReview(db, {
      source: "mock",
      marketId: "m1",
      shortlisted: true,
      manualStatus: "candidate",
      notes: "Looks promising",
      userTags: ["tail_risk", "good_liquidity"],
    });

    expect(review.shortlisted).toBe(true);
    expect(review.manualStatus).toBe("candidate");
    expect(review.notes).toBe("Looks promising");
    expect(review.userTags).toEqual(["tail_risk", "good_liquidity"]);
  });

  it("partially updates an existing review", () => {
    reviewRepo.upsertReview(db, {
      source: "mock",
      marketId: "m1",
      shortlisted: true,
      notes: "Initial note",
    });

    const updated = reviewRepo.upsertReview(db, {
      source: "mock",
      marketId: "m1",
      notes: "Updated note",
    });

    expect(updated.shortlisted).toBe(true); // preserved
    expect(updated.notes).toBe("Updated note"); // updated
  });

  it("rejects invalid manual status", () => {
    expect(() =>
      reviewRepo.upsertReview(db, {
        source: "mock",
        marketId: "m1",
        manualStatus: "invalid_status" as never,
      }),
    ).toThrow("Invalid manual status");
  });

  it("rejects empty user tags", () => {
    expect(() =>
      reviewRepo.upsertReview(db, {
        source: "mock",
        marketId: "m1",
        userTags: ["valid", ""],
      }),
    ).toThrow("Invalid user tag");
  });

  it("validates isValidManualStatus helper", () => {
    expect(reviewRepo.isValidManualStatus("unreviewed")).toBe(true);
    expect(reviewRepo.isValidManualStatus("candidate")).toBe(true);
    expect(reviewRepo.isValidManualStatus("traded_manually")).toBe(true);
    expect(reviewRepo.isValidManualStatus("garbage")).toBe(false);
    expect(reviewRepo.isValidManualStatus("")).toBe(false);
  });

  it("shows review data in market detail", () => {
    reviewRepo.upsertReview(db, {
      source: "mock",
      marketId: "m1",
      shortlisted: true,
      manualStatus: "reviewing",
    });

    const detail = marketRepo.getMarketById(db, "mock", "m1");
    expect(detail!.review.shortlisted).toBe(true);
    expect(detail!.review.manualStatus).toBe("reviewing");
  });

  it("shows review data in market list when filtering shortlisted", () => {
    reviewRepo.upsertReview(db, {
      source: "mock",
      marketId: "m1",
      shortlisted: true,
    });

    const result = marketRepo.listMarkets(db, {
      source: "mock",
      shortlistedOnly: true,
    });
    expect(result.total).toBe(1);
    expect(result.items[0].review.shortlisted).toBe(true);
  });

  it("excludes hidden markets", () => {
    reviewRepo.upsertReview(db, {
      source: "mock",
      marketId: "m1",
      hidden: true,
    });

    const result = marketRepo.listMarkets(db, {
      source: "mock",
      excludeHidden: true,
    });
    expect(result.total).toBe(0);
  });

  it("bulk-hides all markets in an event by event_id", () => {
    // Insert two more markets sharing event_id "e1" and one in a different event
    const run = fetchRunRepo.getLatestSuccessfulFetchRunId(db, "mock")!;
    marketRepo.upsertMany(
      db,
      [
        makeMarket({ marketId: "m2", eventId: "e1", title: "Bucket 2" }),
        makeMarket({ marketId: "m3", eventId: "e1", title: "Bucket 3" }),
        makeMarket({ marketId: "m99", eventId: "e9", title: "Other event" }),
      ],
      run,
    );

    // Pre-populate one with notes to ensure bulk hide preserves them
    reviewRepo.upsertReview(db, {
      source: "mock",
      marketId: "m1",
      notes: "Important",
      manualStatus: "candidate",
    });

    const result = reviewRepo.setHiddenByEventId(db, "mock", "e1", true);
    expect(result.affectedMarketIds.sort()).toEqual(["m1", "m2", "m3"]);

    expect(reviewRepo.getReview(db, "mock", "m1").hidden).toBe(true);
    expect(reviewRepo.getReview(db, "mock", "m2").hidden).toBe(true);
    expect(reviewRepo.getReview(db, "mock", "m3").hidden).toBe(true);
    // Notes preserved on existing review
    expect(reviewRepo.getReview(db, "mock", "m1").notes).toBe("Important");
    expect(reviewRepo.getReview(db, "mock", "m1").manualStatus).toBe("candidate");
    // Markets in other events untouched
    expect(reviewRepo.getReview(db, "mock", "m99").hidden).toBe(false);
  });

  it("bulk-unhides all markets in an event by event_id", () => {
    const run = fetchRunRepo.getLatestSuccessfulFetchRunId(db, "mock")!;
    marketRepo.upsertMany(
      db,
      [makeMarket({ marketId: "m2", eventId: "e1", title: "Bucket 2" })],
      run,
    );
    reviewRepo.setHiddenByEventId(db, "mock", "e1", true);
    expect(reviewRepo.getReview(db, "mock", "m1").hidden).toBe(true);

    reviewRepo.setHiddenByEventId(db, "mock", "e1", false);
    expect(reviewRepo.getReview(db, "mock", "m1").hidden).toBe(false);
    expect(reviewRepo.getReview(db, "mock", "m2").hidden).toBe(false);
  });

  it("returns empty result when no markets match event_id", () => {
    const result = reviewRepo.setHiddenByEventId(db, "mock", "nonexistent", true);
    expect(result.affectedMarketIds).toEqual([]);
  });
});

describe("Settings repository", () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(":memory:");
    db.pragma("foreign_keys = ON");
    runMigrations(db);
  });

  afterEach(() => {
    db.close();
  });

  it("returns seeded default settings", () => {
    const settings = settingsRepo.getSettings(db);
    expect(settings.preferredNoMin).toBe(0.8);
    expect(settings.preferredNoMax).toBe(0.95);
    expect(settings.includedCategories).toContain("Politics");
    expect(settings.excludedCategories).toContain("Finance");
    expect(settings.minLiquidity).toBe(10000);
  });

  it("updates settings and reads them back", () => {
    const updated = settingsRepo.updateSettings(db, {
      ...settingsRepo.DEFAULT_SCREENER_SETTINGS,
      preferredNoMin: 0.75,
      preferredNoMax: 0.90,
      minLiquidity: 50000,
    });

    expect(updated.preferredNoMin).toBe(0.75);
    expect(updated.preferredNoMax).toBe(0.90);
    expect(updated.minLiquidity).toBe(50000);

    // Re-read
    const reread = settingsRepo.getSettings(db);
    expect(reread.preferredNoMin).toBe(0.75);
  });

  it("handles null optional fields", () => {
    const updated = settingsRepo.updateSettings(db, {
      ...settingsRepo.DEFAULT_SCREENER_SETTINGS,
      minLiquidity: null,
      maxSpread: null,
      expiryAfter: null,
      expiryBefore: null,
    });

    expect(updated.minLiquidity).toBeNull();
    expect(updated.maxSpread).toBeNull();
    expect(updated.expiryAfter).toBeNull();
    expect(updated.expiryBefore).toBeNull();
  });

  it("round-trips custom category lists", () => {
    const updated = settingsRepo.updateSettings(db, {
      ...settingsRepo.DEFAULT_SCREENER_SETTINGS,
      includedCategories: ["War", "Diplomacy"],
      excludedCategories: ["Crypto", "Weather", "Esports"],
    });

    expect(updated.includedCategories).toEqual(["War", "Diplomacy"]);
    expect(updated.excludedCategories).toEqual(["Crypto", "Weather", "Esports"]);

    const reread = settingsRepo.getSettings(db);
    expect(reread.includedCategories).toEqual(["War", "Diplomacy"]);
    expect(reread.excludedCategories).toEqual(["Crypto", "Weather", "Esports"]);
  });

  it("round-trips empty category lists", () => {
    const updated = settingsRepo.updateSettings(db, {
      ...settingsRepo.DEFAULT_SCREENER_SETTINGS,
      includedCategories: [],
      excludedCategories: [],
    });

    expect(updated.includedCategories).toEqual([]);
    expect(updated.excludedCategories).toEqual([]);
  });
});
