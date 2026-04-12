import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const FIXTURES_DIR = resolve(import.meta.dirname ?? __dirname, "../fixtures/polymarket");

export function loadGammaEventsFixture(): unknown[] {
  return JSON.parse(readFileSync(resolve(FIXTURES_DIR, "gamma-events.json"), "utf8"));
}

export function loadClobPricesFixture(): Record<string, Record<string, number>> {
  return JSON.parse(readFileSync(resolve(FIXTURES_DIR, "clob-prices.json"), "utf8"));
}

export function loadClobSpreadsFixture(): Record<string, string> {
  return JSON.parse(readFileSync(resolve(FIXTURES_DIR, "clob-spreads.json"), "utf8"));
}

export function loadMockEventsFixture(): unknown[] {
  return JSON.parse(readFileSync(resolve(import.meta.dirname ?? __dirname, "../../data/mock/polymarket-events.json"), "utf8"));
}

export const MOCK_POLYMARKET_PORT = 3101;
export const MOCK_POLYMARKET_BASE_URL = `http://127.0.0.1:${MOCK_POLYMARKET_PORT}`;
