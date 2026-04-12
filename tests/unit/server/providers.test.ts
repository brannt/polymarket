import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createMockMarketProvider } from "../../../src/server/modules/polymarket/mock-market-provider";
import { createPolymarketProvider } from "../../../src/server/modules/polymarket/polymarket-provider";
import { startMockServer, stopMockServer } from "../../support/mock-polymarket-server";
import { MOCK_POLYMARKET_PORT, MOCK_POLYMARKET_BASE_URL } from "../../support/fixtures";

describe("MockMarketProvider", () => {
  it("lists active events from mock data", async () => {
    const provider = createMockMarketProvider();
    const page = await provider.listActiveEvents();

    expect(page.events.length).toBeGreaterThan(0);
    expect(page.hasMore).toBe(false);

    for (const event of page.events) {
      expect(event.active).not.toBe(false);
      expect(event.closed).not.toBe(true);
    }
  });

  it("returns NO-token quotes from mock data", async () => {
    const provider = createMockMarketProvider();
    const quotes = await provider.getBatchNoTokenQuotes(["tok_ceasefire_no"]);

    expect(quotes["tok_ceasefire_no"]).toBeDefined();
    expect(quotes["tok_ceasefire_no"].buy).toBeTypeOf("number");
    expect(quotes["tok_ceasefire_no"].sell).toBeTypeOf("number");
  });

  it("returns spreads from mock data", async () => {
    const provider = createMockMarketProvider();
    const spreads = await provider.getBatchSpreads(["tok_ceasefire_no"]);

    expect(spreads["tok_ceasefire_no"]).toBeTypeOf("number");
  });

  it("returns empty maps for empty token ID arrays", async () => {
    const provider = createMockMarketProvider();
    expect(await provider.getBatchNoTokenQuotes([])).toEqual({});
    expect(await provider.getBatchSpreads([])).toEqual({});
  });

  it("returns empty for unknown token IDs", async () => {
    const provider = createMockMarketProvider();
    const quotes = await provider.getBatchNoTokenQuotes(["nonexistent_token"]);
    expect(quotes).toEqual({});
  });
});

describe("PolymarketProvider with mock server", () => {
  beforeAll(async () => {
    await startMockServer(MOCK_POLYMARKET_PORT);
  });

  afterAll(async () => {
    await stopMockServer();
  });

  it("fetches events via offset pagination", async () => {
    const provider = createPolymarketProvider({
      gammaBaseUrl: MOCK_POLYMARKET_BASE_URL,
      clobBaseUrl: MOCK_POLYMARKET_BASE_URL,
      pageSize: 100,
    });

    const page = await provider.listActiveEventsOffset(0);
    expect(page.events.length).toBeGreaterThan(0);

    for (const event of page.events) {
      expect(event.id).toBeTruthy();
    }
  });

  it("fetches batch NO-token quotes via CLOB", async () => {
    const provider = createPolymarketProvider({
      gammaBaseUrl: MOCK_POLYMARKET_BASE_URL,
      clobBaseUrl: MOCK_POLYMARKET_BASE_URL,
    });

    const quotes = await provider.getBatchNoTokenQuotes(["tok_ceasefire_no", "tok_sanctions_no"]);

    expect(quotes["tok_ceasefire_no"]).toBeDefined();
    expect(quotes["tok_ceasefire_no"].buy).toBeTypeOf("number");
    expect(quotes["tok_sanctions_no"]).toBeDefined();
  });

  it("fetches batch spreads via CLOB", async () => {
    const provider = createPolymarketProvider({
      gammaBaseUrl: MOCK_POLYMARKET_BASE_URL,
      clobBaseUrl: MOCK_POLYMARKET_BASE_URL,
    });

    const spreads = await provider.getBatchSpreads(["tok_ceasefire_no", "tok_nato_no"]);

    expect(spreads["tok_ceasefire_no"]).toBeTypeOf("number");
    expect(spreads["tok_nato_no"]).toBeTypeOf("number");
  });

  it("returns empty maps for empty arrays", async () => {
    const provider = createPolymarketProvider({
      gammaBaseUrl: MOCK_POLYMARKET_BASE_URL,
      clobBaseUrl: MOCK_POLYMARKET_BASE_URL,
    });

    expect(await provider.getBatchNoTokenQuotes([])).toEqual({});
    expect(await provider.getBatchSpreads([])).toEqual({});
  });
});
