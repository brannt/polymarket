import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import Database from "better-sqlite3";
import { runMigrations } from "../../src/server/db/migrate";
import * as marketRepoImpl from "../../src/server/modules/markets/infrastructure/sqlite-market-repository";
import * as fetchRunRepoImpl from "../../src/server/modules/markets/infrastructure/sqlite-fetch-run-repository";
import * as reviewRepoImpl from "../../src/server/modules/markets/infrastructure/sqlite-review-repository";
import type { MarketRecord, MarketSource } from "../../src/server/modules/markets/domain/market";

let db: Database.Database;

// Mock the getDb function used by the composition root (services.ts)
vi.mock("../../src/server/db/get-db", () => ({
  getDb: () => db,
}));

function makeMarket(overrides?: Partial<MarketRecord>): MarketRecord {
  return {
    marketId: "m1",
    source: "live" as MarketSource,
    eventId: "e1",
    title: "Will X happen?",
    description: "Test market",
    category: "Politics",
    tags: ["Geopolitics"],
    labels: ["Politics"],
    outcomes: [
      { label: "Yes", tokenId: "tok_yes", price: 0.15 },
      { label: "No", tokenId: "tok_no", price: 0.85 },
    ],
    yesPrice: 0.15,
    noPrice: 0.85,
    bestBid: 0.84,
    bestAsk: 0.86,
    spread: 0.02,
    liquidity: 50000,
    volume: 100000,
    expiryTime: "2027-12-31T23:59:59Z",
    status: "open",
    url: "https://polymarket.com/event/test",
    fetchedAt: "2026-04-12T10:00:00Z",
    lastSeenFetchRunId: 1,
    rawPayloadJson: '{"test": true}',
    ...overrides,
  };
}

function seedFetchRunAndMarkets(
  source: MarketSource = "live",
  markets: MarketRecord[] = [],
): number {
  const run = fetchRunRepoImpl.createFetchRun(db, source);
  if (markets.length > 0) {
    const withSource = markets.map((m) => ({
      ...m,
      source,
      lastSeenFetchRunId: run.id,
    }));
    marketRepoImpl.upsertMany(db, withSource, run.id);
  }
  fetchRunRepoImpl.completeFetchRun(db, run.id, "success", markets.length, []);
  return run.id;
}

describe("API Route Integration Tests", () => {
  beforeEach(() => {
    db = new Database(":memory:");
    db.pragma("foreign_keys = ON");
    runMigrations(db);
  });

  afterEach(() => {
    db.close();
    vi.restoreAllMocks();
  });

  describe("GET /api/health", () => {
    it("returns ok", async () => {
      const { GET } = await import("../../src/app/api/health/route");
      const res = GET();
      const body = await res.json();
      expect(body).toEqual({ ok: true });
    });
  });

  describe("GET /api/markets", () => {
    it("returns empty list when no markets exist", async () => {
      const { GET } = await import("../../src/app/api/markets/route");
      const req = new Request("http://localhost/api/markets?source=live&applyDefaults=false");
      const res = GET(req);
      const body = await res.json();

      expect(body.items).toEqual([]);
      expect(body.total).toBe(0);
      expect(body.source).toBe("live");
    });

    it("returns markets scoped to latest successful fetch", async () => {
      const m1 = makeMarket({ marketId: "m1", title: "Market 1" });
      const m2 = makeMarket({ marketId: "m2", title: "Market 2" });
      seedFetchRunAndMarkets("live", [m1, m2]);

      const { GET } = await import("../../src/app/api/markets/route");
      const req = new Request("http://localhost/api/markets?source=live&applyDefaults=false");
      const res = GET(req);
      const body = await res.json();

      expect(body.items).toHaveLength(2);
      expect(body.total).toBe(2);
      expect(body.fetchRunId).toBeTypeOf("number");
    });

    it("applies text search filter", async () => {
      seedFetchRunAndMarkets("live", [
        makeMarket({ marketId: "m1", title: "Ukraine ceasefire" }),
        makeMarket({ marketId: "m2", title: "China sanctions" }),
      ]);

      const { GET } = await import("../../src/app/api/markets/route");
      const req = new Request("http://localhost/api/markets?source=live&applyDefaults=false&q=ukraine");
      const res = GET(req);
      const body = await res.json();

      expect(body.items).toHaveLength(1);
      expect(body.items[0].title).toBe("Ukraine ceasefire");
    });

    it("applies screener defaults when applyDefaults is true", async () => {
      seedFetchRunAndMarkets("live", [
        makeMarket({ marketId: "m1", noPrice: 0.85, yesPrice: 0.15, liquidity: 50000, category: "Politics" }),
        makeMarket({ marketId: "m2", noPrice: 0.50, yesPrice: 0.50, liquidity: 50000, category: "Politics" }),
      ]);

      const { GET } = await import("../../src/app/api/markets/route");
      const req = new Request("http://localhost/api/markets?source=live&applyDefaults=true");
      const res = GET(req);
      const body = await res.json();

      // m2 has noPrice=0.5 which is outside the default 0.8-0.95 range
      expect(body.items).toHaveLength(1);
      expect(body.items[0].marketId).toBe("m1");
      expect(body.appliedSettings).toBeDefined();
      expect(body.appliedSettings.preferredNoMin).toBe(0.8);
    });

    it("excludes hidden markets by default", async () => {
      seedFetchRunAndMarkets("live", [
        makeMarket({ marketId: "m1" }),
        makeMarket({ marketId: "m2" }),
      ]);
      reviewRepoImpl.upsertReview(db, { source: "live", marketId: "m2", hidden: true });

      const { GET } = await import("../../src/app/api/markets/route");
      const req = new Request("http://localhost/api/markets?source=live&applyDefaults=false");
      const res = GET(req);
      const body = await res.json();

      expect(body.items).toHaveLength(1);
      expect(body.items[0].marketId).toBe("m1");
    });

    it("includes hidden markets when includeHidden=true", async () => {
      seedFetchRunAndMarkets("live", [
        makeMarket({ marketId: "m1" }),
        makeMarket({ marketId: "m2" }),
      ]);
      reviewRepoImpl.upsertReview(db, { source: "live", marketId: "m2", hidden: true });

      const { GET } = await import("../../src/app/api/markets/route");
      const req = new Request("http://localhost/api/markets?source=live&applyDefaults=false&includeHidden=true");
      const res = GET(req);
      const body = await res.json();

      expect(body.items).toHaveLength(2);
    });

    it("filters shortlisted only", async () => {
      seedFetchRunAndMarkets("live", [
        makeMarket({ marketId: "m1" }),
        makeMarket({ marketId: "m2" }),
      ]);
      reviewRepoImpl.upsertReview(db, { source: "live", marketId: "m1", shortlisted: true });

      const { GET } = await import("../../src/app/api/markets/route");
      const req = new Request("http://localhost/api/markets?source=live&applyDefaults=false&shortlistedOnly=true&includeHidden=true");
      const res = GET(req);
      const body = await res.json();

      expect(body.items).toHaveLength(1);
      expect(body.items[0].marketId).toBe("m1");
      expect(body.items[0].shortlisted).toBe(true);
    });

    it("sorts by noPrice ascending", async () => {
      seedFetchRunAndMarkets("live", [
        makeMarket({ marketId: "m1", noPrice: 0.90 }),
        makeMarket({ marketId: "m2", noPrice: 0.85 }),
      ]);

      const { GET } = await import("../../src/app/api/markets/route");
      const req = new Request("http://localhost/api/markets?source=live&applyDefaults=false&sortBy=noPrice&sortDir=asc");
      const res = GET(req);
      const body = await res.json();

      expect(body.items[0].noPrice).toBe(0.85);
      expect(body.items[1].noPrice).toBe(0.90);
    });

    it("respects source isolation", async () => {
      seedFetchRunAndMarkets("live", [makeMarket({ marketId: "m1" })]);
      seedFetchRunAndMarkets("mock", [makeMarket({ marketId: "m2" })]);

      const { GET } = await import("../../src/app/api/markets/route");

      const reqLive = new Request("http://localhost/api/markets?source=live&applyDefaults=false");
      const bodyLive = await GET(reqLive).json();
      expect(bodyLive.items).toHaveLength(1);
      expect(bodyLive.items[0].marketId).toBe("m1");

      const reqMock = new Request("http://localhost/api/markets?source=mock&applyDefaults=false");
      const bodyMock = await GET(reqMock).json();
      expect(bodyMock.items).toHaveLength(1);
      expect(bodyMock.items[0].marketId).toBe("m2");
    });
  });

  describe("GET /api/markets/:marketId", () => {
    it("returns market detail with review", async () => {
      seedFetchRunAndMarkets("live", [makeMarket({ marketId: "m1" })]);
      reviewRepoImpl.upsertReview(db, {
        source: "live",
        marketId: "m1",
        shortlisted: true,
        notes: "Interesting market",
        manualStatus: "candidate",
        userTags: ["tail_risk"],
      });

      const { GET } = await import("../../src/app/api/markets/[marketId]/route");
      const req = new Request("http://localhost/api/markets/m1?source=live");
      const res = await GET(req, { params: Promise.resolve({ marketId: "m1" }) });
      const body = await res.json();

      expect(body.market.marketId).toBe("m1");
      expect(body.market.title).toBe("Will X happen?");
      expect(body.market.rawPayloadJson).toBeDefined();
      expect(body.review.shortlisted).toBe(true);
      expect(body.review.notes).toBe("Interesting market");
      expect(body.review.manualStatus).toBe("candidate");
      expect(body.review.userTags).toEqual(["tail_risk"]);
    });

    it("returns 404 for non-existent market", async () => {
      const { GET } = await import("../../src/app/api/markets/[marketId]/route");
      const req = new Request("http://localhost/api/markets/nonexistent?source=live");
      const res = await GET(req, { params: Promise.resolve({ marketId: "nonexistent" }) });

      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error.code).toBe("NOT_FOUND");
    });
  });

  describe("PATCH /api/markets/:marketId/review", () => {
    it("creates a new review", async () => {
      seedFetchRunAndMarkets("live", [makeMarket({ marketId: "m1" })]);

      const { PATCH } = await import("../../src/app/api/markets/[marketId]/review/route");
      const req = new Request("http://localhost/api/markets/m1/review?source=live", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "live",
          shortlisted: true,
          manualStatus: "candidate",
          notes: "Looks promising",
          userTags: ["geopolitics", "tail_risk"],
        }),
      });
      const res = await PATCH(req, { params: Promise.resolve({ marketId: "m1" }) });
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.marketId).toBe("m1");
      expect(body.shortlisted).toBe(true);
      expect(body.manualStatus).toBe("candidate");
      expect(body.notes).toBe("Looks promising");
      expect(body.userTags).toEqual(["geopolitics", "tail_risk"]);
      expect(body.updatedAt).toBeDefined();
    });

    it("updates an existing review partially", async () => {
      seedFetchRunAndMarkets("live", [makeMarket({ marketId: "m1" })]);
      reviewRepoImpl.upsertReview(db, {
        source: "live",
        marketId: "m1",
        shortlisted: true,
        notes: "Original note",
      });

      const { PATCH } = await import("../../src/app/api/markets/[marketId]/review/route");
      const req = new Request("http://localhost/api/markets/m1/review", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "live",
          notes: "Updated note",
        }),
      });
      const res = await PATCH(req, { params: Promise.resolve({ marketId: "m1" }) });
      const body = await res.json();

      expect(body.shortlisted).toBe(true); // preserved
      expect(body.notes).toBe("Updated note"); // updated
    });

    it("rejects invalid manualStatus", async () => {
      const { PATCH } = await import("../../src/app/api/markets/[marketId]/review/route");
      const req = new Request("http://localhost/api/markets/m1/review", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "live",
          manualStatus: "invalid_status",
        }),
      });
      const res = await PATCH(req, { params: Promise.resolve({ marketId: "m1" }) });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
    });

    it("rejects invalid body", async () => {
      const { PATCH } = await import("../../src/app/api/markets/[marketId]/review/route");
      const req = new Request("http://localhost/api/markets/m1/review", {
        method: "PATCH",
        body: "not json",
      });
      const res = await PATCH(req, { params: Promise.resolve({ marketId: "m1" }) });

      expect(res.status).toBe(400);
    });
  });

  describe("GET/PUT /api/settings/screener", () => {
    it("returns default settings", async () => {
      const { GET } = await import("../../src/app/api/settings/screener/route");
      const res = GET();
      const body = await res.json();

      expect(body.preferredNoMin).toBe(0.8);
      expect(body.preferredNoMax).toBe(0.95);
      expect(body.includedCategories).toBeDefined();
      expect(body.excludedCategories).toBeDefined();
    });

    it("updates and returns new settings", async () => {
      const { PUT, GET } = await import("../../src/app/api/settings/screener/route");
      const req = new Request("http://localhost/api/settings/screener", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          includedCategories: ["Politics"],
          excludedCategories: ["Sports"],
          preferredNoMin: 0.75,
          preferredNoMax: 0.98,
          preferredYesMin: 0.02,
          preferredYesMax: 0.25,
          minLiquidity: 5000,
          maxSpread: 0.05,
          expiryAfter: "2026-05-01T00:00:00Z",
          expiryBefore: "2027-01-01T00:00:00Z",
        }),
      });

      const putRes = await PUT(req);
      const putBody = await putRes.json();
      expect(putRes.status).toBe(200);
      expect(putBody.preferredNoMin).toBe(0.75);
      expect(putBody.includedCategories).toEqual(["Politics"]);

      // Verify persisted
      const getRes = GET();
      const getBody = await getRes.json();
      expect(getBody.preferredNoMin).toBe(0.75);
      expect(getBody.expiryBefore).toBe("2027-01-01T00:00:00Z");
    });

    it("rejects invalid settings", async () => {
      const { PUT } = await import("../../src/app/api/settings/screener/route");
      const req = new Request("http://localhost/api/settings/screener", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferredNoMin: 2.0, // > 1 is invalid
        }),
      });

      const res = await PUT(req);
      expect(res.status).toBe(400);
    });

    it("persists category changes across reads", async () => {
      const { PUT, GET } = await import("../../src/app/api/settings/screener/route");
      const putReq = new Request("http://localhost/api/settings/screener", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          includedCategories: ["War", "Diplomacy"],
          excludedCategories: [],
          preferredNoMin: 0.8,
          preferredNoMax: 0.95,
          preferredYesMin: 0.05,
          preferredYesMax: 0.2,
          minLiquidity: null,
          maxSpread: null,
        }),
      });

      await PUT(putReq);

      const getRes = GET();
      const body = await getRes.json();
      expect(body.includedCategories).toEqual(["War", "Diplomacy"]);
      expect(body.excludedCategories).toEqual([]);
      expect(body.minLiquidity).toBeNull();
    });
  });

  describe("GET /api/markets/export", () => {
    it("returns CSV with headers", async () => {
      seedFetchRunAndMarkets("live", [
        makeMarket({ marketId: "m1", title: "Market One" }),
      ]);

      const { GET } = await import("../../src/app/api/markets/export/route");
      const req = new Request("http://localhost/api/markets/export?source=live&applyDefaults=false");
      const res = GET(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toBe("text/csv");
      expect(res.headers.get("Content-Disposition")).toContain("markets-export.csv");

      const csv = await res.text();
      const lines = csv.split("\n");
      expect(lines[0]).toContain("Market ID");
      expect(lines[0]).toContain("Title");
      expect(lines.length).toBeGreaterThan(1);
      expect(lines[1]).toContain("m1");
      expect(lines[1]).toContain("Market One");
    });

    it("returns CSV with only headers when no markets match", async () => {
      const { GET } = await import("../../src/app/api/markets/export/route");
      const req = new Request("http://localhost/api/markets/export?source=live&applyDefaults=false");
      const res = GET(req);
      const csv = await res.text();
      const lines = csv.split("\n");

      expect(lines).toHaveLength(1); // header only
      expect(lines[0]).toContain("Market ID");
    });

    it("exports only filtered markets", async () => {
      seedFetchRunAndMarkets("live", [
        makeMarket({ marketId: "m1", title: "Ukraine ceasefire", category: "Politics" }),
        makeMarket({ marketId: "m2", title: "Super Bowl", category: "Sports", tags: ["Sports"], labels: ["Sports"] }),
      ]);

      const { GET } = await import("../../src/app/api/markets/export/route");
      const req = new Request("http://localhost/api/markets/export?source=live&applyDefaults=false&category=Politics");
      const res = GET(req);
      const csv = await res.text();
      const lines = csv.split("\n");

      expect(lines).toHaveLength(2); // header + 1 data row
      expect(lines[1]).toContain("Ukraine ceasefire");
      expect(lines[1]).not.toContain("Super Bowl");
    });
  });
});
