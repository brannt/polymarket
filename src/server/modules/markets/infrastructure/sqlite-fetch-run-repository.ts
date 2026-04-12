import type Database from "better-sqlite3";
import type {
  FetchRun,
  FetchRunStatus,
  FetchWarning,
  MarketSource,
} from "../domain/market";

interface FetchRunRow {
  id: number;
  source: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  market_count: number;
  warning_count: number;
  warnings_json: string;
  error_text: string | null;
  request_params_json: string;
}

function rowToDomain(row: FetchRunRow): FetchRun {
  return {
    id: row.id,
    source: row.source as MarketSource,
    status: row.status as FetchRunStatus,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    marketCount: row.market_count,
    warningCount: row.warning_count,
    warnings: JSON.parse(row.warnings_json) as FetchWarning[],
    errorText: row.error_text,
    requestParamsJson: row.request_params_json,
  };
}

export function createFetchRun(
  db: Database.Database,
  source: MarketSource,
  requestParams?: Record<string, unknown>,
): FetchRun {
  const now = new Date().toISOString();
  const paramsJson = JSON.stringify(requestParams ?? {});

  const result = db
    .prepare(
      `INSERT INTO fetch_runs (source, status, started_at, request_params_json)
       VALUES (?, 'running', ?, ?)`,
    )
    .run(source, now, paramsJson);

  return {
    id: Number(result.lastInsertRowid),
    source,
    status: "running",
    startedAt: now,
    completedAt: null,
    marketCount: 0,
    warningCount: 0,
    warnings: [],
    errorText: null,
    requestParamsJson: paramsJson,
  };
}

export function completeFetchRun(
  db: Database.Database,
  id: number,
  status: "success" | "failed",
  marketCount: number,
  warnings: FetchWarning[],
  errorText?: string | null,
): void {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE fetch_runs
     SET status = ?, completed_at = ?, market_count = ?,
         warning_count = ?, warnings_json = ?, error_text = ?
     WHERE id = ?`,
  ).run(
    status,
    now,
    marketCount,
    warnings.length,
    JSON.stringify(warnings),
    errorText ?? null,
    id,
  );
}

export function getFetchRunById(
  db: Database.Database,
  id: number,
): FetchRun | null {
  const row = db
    .prepare("SELECT * FROM fetch_runs WHERE id = ?")
    .get(id) as FetchRunRow | undefined;
  return row ? rowToDomain(row) : null;
}

export function getLatestSuccessfulFetchRunId(
  db: Database.Database,
  source: MarketSource,
): number | null {
  const row = db
    .prepare(
      `SELECT id FROM fetch_runs
       WHERE source = ? AND status = 'success'
       ORDER BY id DESC LIMIT 1`,
    )
    .get(source) as { id: number } | undefined;
  return row?.id ?? null;
}

export function getLatestFetchRun(
  db: Database.Database,
  source: MarketSource,
): FetchRun | null {
  const row = db
    .prepare(
      `SELECT * FROM fetch_runs
       WHERE source = ?
       ORDER BY id DESC LIMIT 1`,
    )
    .get(source) as FetchRunRow | undefined;
  return row ? rowToDomain(row) : null;
}
