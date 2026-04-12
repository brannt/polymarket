import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { runMigrations } from "../../../src/server/db/migrate";

describe("Migration runner", () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(":memory:");
    db.pragma("foreign_keys = ON");
  });

  afterEach(() => {
    db.close();
  });

  it("creates all tables on fresh database", () => {
    const result = runMigrations(db);

    expect(result.applied.length).toBeGreaterThan(0);
    expect(result.skipped).toHaveLength(0);

    const tables = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT IN ('_migrations') AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all() as Array<{ name: string }>;

    const tableNames = tables.map((t) => t.name);
    expect(tableNames).toContain("fetch_runs");
    expect(tableNames).toContain("markets");
    expect(tableNames).toContain("market_reviews");
    expect(tableNames).toContain("screener_settings");
  });

  it("seeds default screener settings", () => {
    runMigrations(db);

    const row = db
      .prepare("SELECT * FROM screener_settings WHERE id = 1")
      .get() as Record<string, unknown> | undefined;

    expect(row).toBeDefined();
    expect(row!.preferred_no_min).toBe(0.8);
    expect(row!.preferred_no_max).toBe(0.95);
    expect(row!.preferred_yes_min).toBe(0.05);
    expect(row!.preferred_yes_max).toBe(0.2);

    const included = JSON.parse(row!.included_categories_json as string);
    expect(included).toContain("Politics");
    expect(included).toContain("Geopolitics");

    const excluded = JSON.parse(row!.excluded_categories_json as string);
    expect(excluded).toContain("Finance");
    expect(excluded).toContain("Crypto");
  });

  it("is idempotent on repeated runs", () => {
    const first = runMigrations(db);
    const second = runMigrations(db);

    expect(first.applied.length).toBeGreaterThan(0);
    expect(second.applied).toHaveLength(0);
    expect(second.skipped).toEqual(first.applied);
  });

  it("creates expected indexes on markets table", () => {
    runMigrations(db);

    const indexes = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='markets'")
      .all() as Array<{ name: string }>;

    const indexNames = indexes.map((i) => i.name);
    expect(indexNames).toContain("idx_markets_source");
    expect(indexNames).toContain("idx_markets_category");
    expect(indexNames).toContain("idx_markets_no_price");
    expect(indexNames).toContain("idx_markets_liquidity");
    expect(indexNames).toContain("idx_markets_spread");
  });
});
