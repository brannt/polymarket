import { existsSync, mkdirSync, unlinkSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { runMigrations } from "../../src/server/db/migrate";

const DEFAULT_TEST_DB_PATH = resolve(process.cwd(), "data/test/polymarket.test.db");

function getDbPath(): string {
  return process.env.DATABASE_URL ?? DEFAULT_TEST_DB_PATH;
}

export function resetTestDatabase(dbPath?: string): string {
  const targetPath = dbPath ?? getDbPath();
  const dir = dirname(targetPath);

  // Remove existing database files (main, WAL, SHM)
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = targetPath + suffix;
    if (existsSync(file)) {
      unlinkSync(file);
      console.log(`[db:test:reset] Removed ${file}`);
    }
  }

  // Ensure directory exists
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    console.log(`[db:test:reset] Created directory ${dir}`);
  }

  // Run migrations on fresh database
  const db = new Database(targetPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  const result = runMigrations(db);
  db.close();

  console.log(`[db:test:reset] Applied ${result.applied.length} migration(s) at ${targetPath}`);
  return targetPath;
}

export function createTestDatabase(): Database.Database {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  runMigrations(db);
  return db;
}

export function seedTestDatabase(dbPath?: string): void {
  const targetPath = dbPath ?? getDbPath();

  if (!existsSync(targetPath)) {
    console.warn(`[db:test:seed] Database not found at ${targetPath}. Run reset first.`);
    return;
  }

  const db = new Database(targetPath);
  db.pragma("foreign_keys = ON");

  // Default screener settings are seeded by migration itself.
  // Insert a deterministic fetch run and markets for tests.
  db.exec(`
    INSERT OR IGNORE INTO fetch_runs (id, source, status, started_at, completed_at, market_count)
    VALUES (1, 'mock', 'success', '2026-04-10T10:00:00Z', '2026-04-10T10:00:05Z', 2);
  `);

  db.exec(`
    INSERT OR IGNORE INTO markets (
      source, market_id, title, category, yes_price, no_price, spread, liquidity, volume,
      expiry_time, status, fetched_at, raw_payload_json, fetch_run_id, last_seen_fetch_run_id,
      tags_json, labels_json, outcomes_json
    ) VALUES
    ('mock', '200001', 'Will there be a Russia-Ukraine ceasefire before July 2026?',
     'Politics', 0.12, 0.88, 0.02, 125000, 850000,
     '2026-07-01T00:00:00Z', 'open', '2026-04-10T10:00:03Z', '{}', 1, 1,
     '["Geopolitics","War"]', '["Politics"]', '[{"label":"Yes","price":0.12},{"label":"No","price":0.88}]'),
    ('mock', '200002', 'Will the US impose new sanctions on China in Q2 2026?',
     'Politics', 0.15, 0.85, 0.02, 95000, 420000,
     '2026-06-30T23:59:59Z', 'open', '2026-04-10T10:00:03Z', '{}', 1, 1,
     '["Geopolitics","Sanctions"]', '["Politics"]', '[{"label":"Yes","price":0.15},{"label":"No","price":0.85}]');
  `);

  db.close();
  console.log(`[db:test:seed] Seed complete at ${targetPath}`);
}

// CLI entrypoint
const action = process.argv[2] ?? "help";

if (action === "reset") {
  resetTestDatabase();
  process.exit(0);
}

if (action === "seed") {
  seedTestDatabase();
  process.exit(0);
}

if (action !== "help" && !process.argv[1]?.includes("vitest") && !process.argv[1]?.includes("jest")) {
  console.error(`Unknown db test action: ${action}. Use 'reset' or 'seed'.`);
  process.exit(1);
}

export {};
