import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { getDatabase } from "./client";
import { runMigrations } from "./migrate";

let migrated = false;

export function getDb() {
  const dbPath = process.env.DATABASE_URL ?? "./data/polymarket.db";
  const dir = dirname(dbPath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  const db = getDatabase();
  if (!migrated) {
    runMigrations(db);
    migrated = true;
  }
  return db;
}
