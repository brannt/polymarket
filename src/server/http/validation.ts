import type { MarketSource } from "../modules/markets/domain/market";

export function parseNumber(value: string | null): number | null {
  if (value == null || value.trim() === "") {
    return null;
  }

  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function parseBoolean(value: string | null): boolean | null {
  if (value == null || value.trim() === "") return null;
  if (value === "true" || value === "1") return true;
  if (value === "false" || value === "0") return false;
  return null;
}

export function parseSource(value: string | null): MarketSource {
  if (value === "mock") return "mock";
  return "live";
}

export function parseSortDir(value: string | null): "asc" | "desc" | null {
  if (value === "asc") return "asc";
  if (value === "desc") return "desc";
  return null;
}

const VALID_SORT_BY = new Set([
  "title",
  "yesPrice",
  "noPrice",
  "liquidity",
  "spread",
  "expiryTime",
  "fetchedAt",
]);

export function parseSortBy(value: string | null): string | null {
  if (value && VALID_SORT_BY.has(value)) return value;
  return null;
}
