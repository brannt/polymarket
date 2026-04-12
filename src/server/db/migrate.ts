import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import type Database from "better-sqlite3";
import { createDatabase } from "./client";

const MIGRATIONS_DIR = resolve(import.meta.dirname ?? __dirname, "migrations");

function ensureMigrationsTable(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
}

function getAppliedMigrations(db: Database.Database): Set<string> {
  const rows = db.prepare("SELECT name FROM _migrations ORDER BY id").all() as Array<{ name: string }>;
  return new Set(rows.map((r) => r.name));
}

function getMigrationFiles(): string[] {
  const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql"));
  files.sort();
  return files;
}

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

export function runMigrations(db: Database.Database): MigrationResult {
  ensureMigrationsTable(db);

  const applied = getAppliedMigrations(db);
  const files = getMigrationFiles();
  const result: MigrationResult = { applied: [], skipped: [] };

  const insertMigration = db.prepare("INSERT INTO _migrations (name) VALUES (?)");

  for (const file of files) {
    if (applied.has(file)) {
      result.skipped.push(file);
      continue;
    }

    const sql = readFileSync(resolve(MIGRATIONS_DIR, file), "utf8");
    db.exec(sql);
    insertMigration.run(file);
    result.applied.push(file);
  }

  return result;
}

export function migrateDatabase(filename: string): MigrationResult {
  const db = createDatabase(filename);
  try {
    return runMigrations(db);
  } finally {
    db.close();
  }
}
