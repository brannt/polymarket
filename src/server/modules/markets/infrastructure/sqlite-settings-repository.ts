import type Database from "better-sqlite3";
import type { ScreenerSettings } from "../domain/market";

interface SettingsRow {
  id: number;
  included_categories_json: string;
  excluded_categories_json: string;
  preferred_no_min: number;
  preferred_no_max: number;
  preferred_yes_min: number;
  preferred_yes_max: number;
  min_liquidity: number | null;
  max_spread: number | null;
  expiry_after: string | null;
  expiry_before: string | null;
  updated_at: string;
}

function rowToDomain(row: SettingsRow): ScreenerSettings {
  return {
    includedCategories: JSON.parse(row.included_categories_json),
    excludedCategories: JSON.parse(row.excluded_categories_json),
    preferredNoMin: row.preferred_no_min,
    preferredNoMax: row.preferred_no_max,
    preferredYesMin: row.preferred_yes_min,
    preferredYesMax: row.preferred_yes_max,
    minLiquidity: row.min_liquidity,
    maxSpread: row.max_spread,
    expiryAfter: row.expiry_after,
    expiryBefore: row.expiry_before,
  };
}

export const DEFAULT_SCREENER_SETTINGS: ScreenerSettings = {
  includedCategories: [
    "Politics",
    "Geopolitics",
    "Elections",
    "US Election",
    "Global Elections",
    "World Elections",
    "Midterms",
  ],
  excludedCategories: [
    "Sports",
    "Soccer",
    "NBA",
    "NHL",
    "Hockey",
    "Basketball",
    "EPL",
    "La Liga",
    "Serie A",
    "Ligue 1",
    "Champions League",
  ],
  preferredNoMin: 0.8,
  preferredNoMax: 0.95,
  preferredYesMin: 0.05,
  preferredYesMax: 0.2,
  minLiquidity: 10000,
  maxSpread: 0.05,
  expiryAfter: null,
  expiryBefore: null,
};

export function getSettings(db: Database.Database): ScreenerSettings {
  const row = db
    .prepare("SELECT * FROM screener_settings WHERE id = 1")
    .get() as SettingsRow | undefined;
  return row ? rowToDomain(row) : DEFAULT_SCREENER_SETTINGS;
}

export function updateSettings(
  db: Database.Database,
  settings: ScreenerSettings,
): ScreenerSettings {
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO screener_settings (
      id, included_categories_json, excluded_categories_json,
      preferred_no_min, preferred_no_max, preferred_yes_min, preferred_yes_max,
      min_liquidity, max_spread, expiry_after, expiry_before,
      updated_at
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      included_categories_json = excluded.included_categories_json,
      excluded_categories_json = excluded.excluded_categories_json,
      preferred_no_min = excluded.preferred_no_min,
      preferred_no_max = excluded.preferred_no_max,
      preferred_yes_min = excluded.preferred_yes_min,
      preferred_yes_max = excluded.preferred_yes_max,
      min_liquidity = excluded.min_liquidity,
      max_spread = excluded.max_spread,
      expiry_after = excluded.expiry_after,
      expiry_before = excluded.expiry_before,
      updated_at = excluded.updated_at`,
  ).run(
    JSON.stringify(settings.includedCategories),
    JSON.stringify(settings.excludedCategories),
    settings.preferredNoMin,
    settings.preferredNoMax,
    settings.preferredYesMin,
    settings.preferredYesMax,
    settings.minLiquidity ?? null,
    settings.maxSpread ?? null,
    settings.expiryAfter ?? null,
    settings.expiryBefore ?? null,
    now,
  );

  return getSettings(db);
}
