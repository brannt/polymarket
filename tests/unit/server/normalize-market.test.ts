import { describe, it, expect } from "vitest";
import {
  normalizeEventToMarkets,
  flattenEventsToMarkets,
  parseOutcomes,
  type NormalizeContext,
} from "../../../src/server/modules/markets/application/normalize-market";
import type { GammaEvent, GammaMarket } from "../../../src/server/modules/polymarket/gamma-types";

const CTX: NormalizeContext = {
  source: "mock",
  fetchRunId: 1,
  fetchedAt: "2026-04-10T10:00:00Z",
};

function makeEvent(overrides: Partial<GammaEvent> = {}): GammaEvent {
  return {
    id: "100001",
    slug: "test-event",
    title: "Test Event",
    description: "Event description",
    active: true,
    closed: false,
    archived: false,
    category: "Politics",
    liquidity: 100000,
    volume: 500000,
    endDate: "2026-12-31T23:59:59Z",
    tags: [
      { id: "t1", label: "Geopolitics", slug: "geopolitics" },
      { id: "t2", label: "War", slug: "war" },
    ],
    categories: [{ id: "c1", label: "Politics", slug: "politics" }],
    markets: [
      {
        id: "200001",
        question: "Will the test event happen?",
        slug: "will-the-test-event-happen",
        endDate: "2026-12-31T23:59:59Z",
        liquidity: "100000",
        liquidityNum: 100000,
        description: "Market description",
        outcomes: '["Yes","No"]',
        outcomePrices: '["0.12","0.88"]',
        volume: "500000",
        volumeNum: 500000,
        active: true,
        closed: false,
        clobTokenIds: '["tok_yes","tok_no"]',
        bestBid: 0.11,
        bestAsk: 0.13,
        spread: 0.02,
      },
    ],
    ...overrides,
  };
}

describe("parseOutcomes", () => {
  it("parses binary Yes/No outcomes with prices and token IDs", () => {
    const result = parseOutcomes({
      outcomes: '["Yes","No"]',
      outcomePrices: '["0.12","0.88"]',
      clobTokenIds: '["tok_yes","tok_no"]',
    } as GammaMarket);

    expect(result.outcomes).toHaveLength(2);
    expect(result.outcomes[0]).toEqual({ label: "Yes", tokenId: "tok_yes", price: 0.12 });
    expect(result.outcomes[1]).toEqual({ label: "No", tokenId: "tok_no", price: 0.88 });
    expect(result.yesPrice).toBe(0.12);
    expect(result.noPrice).toBe(0.88);
    expect(result.noTokenId).toBe("tok_no");
  });

  it("handles missing outcomes gracefully", () => {
    const result = parseOutcomes({} as GammaMarket);
    expect(result.outcomes).toEqual([]);
    expect(result.yesPrice).toBeNull();
    expect(result.noPrice).toBeNull();
    expect(result.noTokenId).toBeNull();
  });

  it("handles invalid JSON gracefully", () => {
    const result = parseOutcomes({
      outcomes: "not json",
      outcomePrices: "not json",
      clobTokenIds: "not json",
    } as GammaMarket);
    expect(result.outcomes).toEqual([]);
  });

  it("handles outcomes without token IDs", () => {
    const result = parseOutcomes({
      outcomes: '["Yes","No"]',
      outcomePrices: '["0.50","0.50"]',
    } as GammaMarket);

    expect(result.outcomes).toHaveLength(2);
    expect(result.outcomes[0].tokenId).toBeNull();
    expect(result.yesPrice).toBe(0.5);
    expect(result.noPrice).toBe(0.5);
    expect(result.noTokenId).toBeNull();
  });

  it("handles non-binary markets", () => {
    const result = parseOutcomes({
      outcomes: '["Team A","Team B","Team C"]',
      outcomePrices: '["0.40","0.35","0.25"]',
    } as GammaMarket);

    expect(result.outcomes).toHaveLength(3);
    expect(result.yesPrice).toBeNull();
    expect(result.noPrice).toBeNull();
  });
});

describe("normalizeEventToMarkets", () => {
  it("normalizes a standard binary event into a market record", () => {
    const event = makeEvent();
    const markets = normalizeEventToMarkets(event, CTX);

    expect(markets).toHaveLength(1);
    const m = markets[0];

    expect(m.marketId).toBe("200001");
    expect(m.source).toBe("mock");
    expect(m.eventId).toBe("100001");
    expect(m.title).toBe("Will the test event happen?");
    expect(m.description).toBe("Market description");
    expect(m.category).toBe("Politics");
    expect(m.tags).toEqual(["Geopolitics", "War"]);
    expect(m.labels).toContain("Politics");
    expect(m.yesPrice).toBe(0.12);
    expect(m.noPrice).toBe(0.88);
    expect(m.bestBid).toBe(0.11);
    expect(m.bestAsk).toBe(0.13);
    expect(m.spread).toBe(0.02);
    expect(m.liquidity).toBe(100000);
    expect(m.volume).toBe(500000);
    expect(m.expiryTime).toBe("2026-12-31T23:59:59Z");
    expect(m.status).toBe("open");
    expect(m.url).toBe("https://polymarket.com/event/test-event");
    expect(m.fetchedAt).toBe("2026-04-10T10:00:00Z");
    expect(m.lastSeenFetchRunId).toBe(1);
    expect(m.rawPayloadJson).toBeTruthy();
  });

  it("derives title from event when market has no question", () => {
    const event = makeEvent({
      title: "Event Title",
      markets: [
        {
          id: "200001",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.50","0.50"]',
          active: true,
          closed: false,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].title).toBe("Event Title");
  });

  it("derives category from event when market has none", () => {
    const event = makeEvent({
      category: "Geopolitics",
      markets: [
        {
          id: "200001",
          category: null,
          question: "Test?",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.50","0.50"]',
          active: true,
          closed: false,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].category).toBe("Geopolitics");
  });

  it("derives category from tags when event.category is null (regression: Polymarket returns null category)", () => {
    const event = makeEvent({
      category: undefined,
      tags: [
        { id: "t1", label: "India", slug: "india" },
        { id: "t2", label: "Politics", slug: "politics" },
        { id: "t3", label: "China", slug: "china" },
        { id: "t4", label: "Geopolitics", slug: "geopolitics" },
      ],
      markets: [
        {
          id: "200001",
          category: undefined as unknown as string | null,
          question: "China-India clash?",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.10","0.90"]',
          active: true,
          closed: false,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    // "Politics" is higher priority than "Geopolitics" in the known category list
    expect(markets[0].category).toBe("Politics");
  });

  it("returns null category when no tags match known categories", () => {
    const event = makeEvent({
      category: undefined,
      tags: [
        { id: "t1", label: "India", slug: "india" },
        { id: "t2", label: "Nuclear", slug: "nuclear" },
      ],
      markets: [
        {
          id: "200001",
          category: undefined as unknown as string | null,
          question: "Test?",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.50","0.50"]',
          active: true,
          closed: false,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].category).toBeNull();
  });

  it("prefers explicit event.category over tag-derived category", () => {
    const event = makeEvent({
      category: "Sanctions",
      tags: [
        { id: "t1", label: "Politics", slug: "politics" },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].category).toBe("Sanctions");
  });

  it("returns empty array for events with no markets", () => {
    const event = makeEvent({ markets: [] });
    expect(normalizeEventToMarkets(event, CTX)).toEqual([]);
  });

  it("handles events with undefined markets field", () => {
    const event = makeEvent({ markets: undefined });
    expect(normalizeEventToMarkets(event, CTX)).toEqual([]);
  });

  it("detects closed status from market", () => {
    const event = makeEvent({
      markets: [
        {
          id: "200001",
          question: "Closed?",
          outcomes: '["Yes","No"]',
          outcomePrices: '["1.00","0.00"]',
          active: true,
          closed: true,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].status).toBe("closed");
  });

  it("detects archived status from event", () => {
    const event = makeEvent({ archived: true });
    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].status).toBe("archived");
  });

  it("detects inactive status", () => {
    const event = makeEvent({
      active: false,
      markets: [
        {
          id: "200001",
          question: "Inactive?",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.50","0.50"]',
          active: false,
          closed: false,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].status).toBe("inactive");
  });

  it("prefers liquidityNum over string liquidity", () => {
    const event = makeEvent({
      markets: [
        {
          id: "200001",
          question: "Test?",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.50","0.50"]',
          liquidity: "999",
          liquidityNum: 1000,
          volume: "888",
          volumeNum: 900,
          active: true,
          closed: false,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].liquidity).toBe(1000);
    expect(markets[0].volume).toBe(900);
  });

  it("falls back to event liquidity when market has no numeric values", () => {
    const event = makeEvent({
      liquidity: 75000,
      volume: 300000,
      markets: [
        {
          id: "200001",
          question: "Test?",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.50","0.50"]',
          active: true,
          closed: false,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].liquidity).toBe(75000);
    expect(markets[0].volume).toBe(300000);
  });

  it("prefers market endDateIso over endDate", () => {
    const event = makeEvent({
      markets: [
        {
          id: "200001",
          question: "Test?",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.50","0.50"]',
          endDateIso: "2027-01-01T00:00:00.000Z",
          endDate: "2026-12-31T23:59:59Z",
          active: true,
          closed: false,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].expiryTime).toBe("2027-01-01T00:00:00.000Z");
  });

  it("generates correct URL from event slug", () => {
    const event = makeEvent({ slug: "my-event-slug" });
    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].url).toBe("https://polymarket.com/event/my-event-slug");
  });

  it("falls back to market slug for URL", () => {
    const event = makeEvent({
      slug: undefined,
      markets: [
        {
          id: "200001",
          question: "Test?",
          slug: "market-slug",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.50","0.50"]',
          active: true,
          closed: false,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets[0].url).toBe("https://polymarket.com/event/market-slug");
  });

  it("stores raw payload JSON", () => {
    const event = makeEvent();
    const markets = normalizeEventToMarkets(event, CTX);
    const payload = JSON.parse(markets[0].rawPayloadJson);
    expect(payload.event.id).toBe("100001");
    expect(payload.market.id).toBe("200001");
    expect(payload.event.markets).toBeUndefined();
  });

  it("handles multi-market events", () => {
    const event = makeEvent({
      markets: [
        {
          id: "200001",
          question: "Market A?",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.30","0.70"]',
          active: true,
          closed: false,
        },
        {
          id: "200002",
          question: "Market B?",
          outcomes: '["Yes","No"]',
          outcomePrices: '["0.40","0.60"]',
          active: true,
          closed: false,
        },
      ],
    });

    const markets = normalizeEventToMarkets(event, CTX);
    expect(markets).toHaveLength(2);
    expect(markets[0].marketId).toBe("200001");
    expect(markets[1].marketId).toBe("200002");
  });
});

describe("flattenEventsToMarkets", () => {
  it("flattens multiple events into a flat market list", () => {
    const events = [
      makeEvent({ id: "e1", markets: [{ id: "m1", question: "Q1", outcomes: '["Yes","No"]', outcomePrices: '["0.50","0.50"]', active: true, closed: false }] }),
      makeEvent({ id: "e2", markets: [{ id: "m2", question: "Q2", outcomes: '["Yes","No"]', outcomePrices: '["0.50","0.50"]', active: true, closed: false }] }),
    ];

    const markets = flattenEventsToMarkets(events, CTX);
    expect(markets).toHaveLength(2);
    expect(markets[0].marketId).toBe("m1");
    expect(markets[1].marketId).toBe("m2");
  });

  it("skips events with no markets", () => {
    const events = [
      makeEvent({ id: "e1", markets: [] }),
      makeEvent({ id: "e2", markets: [{ id: "m1", question: "Q", outcomes: '["Yes","No"]', outcomePrices: '["0.50","0.50"]', active: true, closed: false }] }),
    ];

    const markets = flattenEventsToMarkets(events, CTX);
    expect(markets).toHaveLength(1);
  });
});
