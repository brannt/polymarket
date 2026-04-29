import type Database from "better-sqlite3";
import type {
  ManualStatus,
  MarketReview,
  MarketSource,
  ReviewPatch,
} from "../domain/market";
import { MANUAL_STATUS_VALUES } from "../domain/market";
import type { BulkEventHideResult } from "../application/ports";

interface ReviewRow {
  source: string;
  market_id: string;
  shortlisted: number;
  hidden: number;
  manual_status: string;
  notes: string;
  user_tags_json: string;
  updated_at: string;
}

function rowToDomain(row: ReviewRow): MarketReview {
  return {
    source: row.source as MarketSource,
    marketId: row.market_id,
    shortlisted: row.shortlisted === 1,
    hidden: row.hidden === 1,
    manualStatus: row.manual_status as ManualStatus,
    notes: row.notes,
    userTags: JSON.parse(row.user_tags_json),
    updatedAt: row.updated_at,
  };
}

function defaultReview(source: MarketSource, marketId: string): MarketReview {
  return {
    source,
    marketId,
    shortlisted: false,
    hidden: false,
    manualStatus: "unreviewed",
    notes: "",
    userTags: [],
    updatedAt: new Date().toISOString(),
  };
}

export function isValidManualStatus(value: string): value is ManualStatus {
  return (MANUAL_STATUS_VALUES as readonly string[]).includes(value);
}

export function getReview(
  db: Database.Database,
  source: MarketSource,
  marketId: string,
): MarketReview {
  const row = db
    .prepare("SELECT * FROM market_reviews WHERE source = ? AND market_id = ?")
    .get(source, marketId) as ReviewRow | undefined;
  return row ? rowToDomain(row) : defaultReview(source, marketId);
}

export function upsertReview(
  db: Database.Database,
  patch: ReviewPatch,
): MarketReview {
  if (patch.manualStatus && !isValidManualStatus(patch.manualStatus)) {
    throw new Error(`Invalid manual status: ${patch.manualStatus}`);
  }

  if (patch.userTags) {
    for (const tag of patch.userTags) {
      if (typeof tag !== "string" || tag.trim() === "") {
        throw new Error(`Invalid user tag: ${JSON.stringify(tag)}`);
      }
    }
  }

  const existing = db
    .prepare("SELECT * FROM market_reviews WHERE source = ? AND market_id = ?")
    .get(patch.source, patch.marketId) as ReviewRow | undefined;

  const now = new Date().toISOString();

  if (existing) {
    const shortlisted = patch.shortlisted !== undefined ? (patch.shortlisted ? 1 : 0) : existing.shortlisted;
    const hidden = patch.hidden !== undefined ? (patch.hidden ? 1 : 0) : existing.hidden;
    const manualStatus = patch.manualStatus ?? existing.manual_status;
    const notes = patch.notes !== undefined ? patch.notes : existing.notes;
    const userTagsJson = patch.userTags !== undefined ? JSON.stringify(patch.userTags) : existing.user_tags_json;

    db.prepare(
      `UPDATE market_reviews
       SET shortlisted = ?, hidden = ?, manual_status = ?,
           notes = ?, user_tags_json = ?, updated_at = ?
       WHERE source = ? AND market_id = ?`,
    ).run(shortlisted, hidden, manualStatus, notes, userTagsJson, now, patch.source, patch.marketId);
  } else {
    db.prepare(
      `INSERT INTO market_reviews (source, market_id, shortlisted, hidden, manual_status, notes, user_tags_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      patch.source,
      patch.marketId,
      patch.shortlisted ? 1 : 0,
      patch.hidden ? 1 : 0,
      patch.manualStatus ?? "unreviewed",
      patch.notes ?? "",
      JSON.stringify(patch.userTags ?? []),
      now,
    );
  }

  return getReview(db, patch.source, patch.marketId);
}

/**
 * Bulk-set the `hidden` flag for every market that belongs to a given event.
 * Creates review rows for any markets that don't already have one, and updates
 * `hidden` (preserving notes/tags/status) on rows that do.
 */
export function setHiddenByEventId(
  db: Database.Database,
  source: MarketSource,
  eventId: string,
  hidden: boolean,
): BulkEventHideResult {
  const now = new Date().toISOString();
  const hiddenInt = hidden ? 1 : 0;

  const tx = db.transaction(() => {
    const rows = db
      .prepare(
        "SELECT market_id FROM markets WHERE source = ? AND event_id = ?",
      )
      .all(source, eventId) as Array<{ market_id: string }>;

    const stmt = db.prepare(
      `INSERT INTO market_reviews (
         source, market_id, shortlisted, hidden, manual_status,
         notes, user_tags_json, updated_at
       ) VALUES (?, ?, 0, ?, 'unreviewed', '', '[]', ?)
       ON CONFLICT(source, market_id) DO UPDATE SET
         hidden = excluded.hidden,
         updated_at = excluded.updated_at`,
    );

    for (const r of rows) {
      stmt.run(source, r.market_id, hiddenInt, now);
    }

    return rows.map((r) => r.market_id);
  });

  const affectedMarketIds = tx();
  return { affectedMarketIds };
}
