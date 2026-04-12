import { existsSync, mkdirSync, unlinkSync } from "node:fs";
import { dirname, resolve } from "node:path";

const DEFAULT_TEST_DB_PATH = resolve(process.cwd(), "data/test/polymarket.test.db");

function getDbPath(): string {
  return process.env.DATABASE_URL ?? DEFAULT_TEST_DB_PATH;
}

export function resetTestDatabase(dbPath?: string): void {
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

  // NOTE: Actual migration will be wired in the persistence step.
  // When the migration runner is implemented, call it here:
  //   import { runMigrations } from "@/server/db/migrate";
  //   runMigrations(targetPath);

  console.log(`[db:test:reset] Database reset complete at ${targetPath}`);
}

export function seedTestDatabase(dbPath?: string): void {
  const targetPath = dbPath ?? getDbPath();

  if (!existsSync(targetPath)) {
    console.warn(`[db:test:seed] Database not found at ${targetPath}. Run reset first.`);
    return;
  }

  // NOTE: Actual seeding will be wired in the persistence step.
  // When repositories are implemented, insert default screener settings
  // and deterministic review data here.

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
