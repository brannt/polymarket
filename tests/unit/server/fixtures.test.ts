import { describe, it, expect } from "vitest";
import {
  loadGammaEventsFixture,
  loadClobPricesFixture,
  loadClobSpreadsFixture,
  loadMockEventsFixture,
} from "../../support/fixtures";

describe("Test fixtures", () => {
  it("loads gamma events fixture as non-empty array", () => {
    const events = loadGammaEventsFixture();
    expect(Array.isArray(events)).toBe(true);
    expect(events.length).toBeGreaterThan(0);
  });

  it("gamma events have expected shape", () => {
    const events = loadGammaEventsFixture() as Array<Record<string, unknown>>;
    for (const event of events) {
      expect(event).toHaveProperty("id");
      expect(event).toHaveProperty("title");
      expect(event).toHaveProperty("markets");
      expect(Array.isArray(event.markets)).toBe(true);
    }
  });

  it("gamma event markets have clobTokenIds and outcomes", () => {
    const events = loadGammaEventsFixture() as Array<{ markets: Array<Record<string, unknown>> }>;
    for (const event of events) {
      for (const market of event.markets) {
        expect(market).toHaveProperty("id");
        expect(market).toHaveProperty("outcomes");
        expect(market).toHaveProperty("outcomePrices");
        expect(market).toHaveProperty("clobTokenIds");
      }
    }
  });

  it("loads CLOB prices fixture as non-empty map", () => {
    const prices = loadClobPricesFixture();
    expect(typeof prices).toBe("object");
    expect(Object.keys(prices).length).toBeGreaterThan(0);

    for (const [tokenId, sides] of Object.entries(prices)) {
      expect(typeof tokenId).toBe("string");
      expect(sides).toHaveProperty("BUY");
      expect(sides).toHaveProperty("SELL");
    }
  });

  it("loads CLOB spreads fixture as non-empty map", () => {
    const spreads = loadClobSpreadsFixture();
    expect(typeof spreads).toBe("object");
    expect(Object.keys(spreads).length).toBeGreaterThan(0);

    for (const [tokenId, spread] of Object.entries(spreads)) {
      expect(typeof tokenId).toBe("string");
      expect(typeof spread).toBe("string");
      expect(Number(spread)).not.toBeNaN();
    }
  });

  it("loads mock events fixture for in-process mock provider", () => {
    const events = loadMockEventsFixture();
    expect(Array.isArray(events)).toBe(true);
    expect(events.length).toBeGreaterThan(0);
  });

  it("mock events are a subset focused on politics/geopolitics", () => {
    const events = loadMockEventsFixture() as Array<{ category?: string }>;
    for (const event of events) {
      expect(event.category).toBe("Politics");
    }
  });
});
