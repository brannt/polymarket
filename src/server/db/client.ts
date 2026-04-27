import Database from "better-sqlite3";

export interface DatabaseClientConfig {
  filename: string;
  readonly?: boolean;
}

let _db: Database.Database | null = null;

export function getDatabase(config?: DatabaseClientConfig): Database.Database {
  if (_db) return _db;

  const filename = config?.filename ?? process.env.DATABASE_URL ?? "./data/polymarket.db";
  _db = new Database(filename, config?.readonly != null ? { readonly: config.readonly } : {});
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  return _db;
}

export function createDatabase(filename: string): Database.Database {
  const db = new Database(filename);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  return db;
}

export function closeDatabase(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}
