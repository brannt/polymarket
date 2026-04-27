import type Database from "better-sqlite3";
import type {
  MarketRecord,
  MarketSource,
  MarketWithReview,
} from "../domain/market";
import type { MarketListFilters, PaginatedMarkets } from "../application/ports";

interface MarketRow {
  source: string;
  market_id: string;
  event_id: string | null;
  title: string;
  description: string | null;
  category: string | null;
  tags_json: string;
  labels_json: string;
  outcomes_json: string;
  yes_price: number | null;
  no_price: number | null;
  best_bid: number | null;
  best_ask: number | null;
  spread: number | null;
  liquidity: number | null;
  volume: number | null;
  expiry_time: string | null;
  status: string;
  url: string | null;
  fetched_at: string;
  raw_payload_json: string;
  fetch_run_id: number | null;
  last_seen_fetch_run_id: number | null;
  created_at: string;
  updated_at: string;
}

interface MarketWithReviewRow extends MarketRow {
  r_shortlisted: number | null;
  r_hidden: number | null;
  r_manual_status: string | null;
  r_notes: string | null;
  r_user_tags_json: string | null;
  r_updated_at: string | null;
}

function rowToDomain(row: MarketRow): MarketRecord {
  return {
    marketId: row.market_id,
    source: row.source as MarketSource,
    eventId: row.event_id,
    title: row.title,
    description: row.description,
    category: row.category,
    tags: JSON.parse(row.tags_json),
    labels: JSON.parse(row.labels_json),
    outcomes: JSON.parse(row.outcomes_json),
    yesPrice: row.yes_price,
    noPrice: row.no_price,
    bestBid: row.best_bid,
    bestAsk: row.best_ask,
    spread: row.spread,
    liquidity: row.liquidity,
    volume: row.volume,
    expiryTime: row.expiry_time,
    status: row.status,
    url: row.url,
    fetchedAt: row.fetched_at,
    lastSeenFetchRunId: row.last_seen_fetch_run_id ?? 0,
    rawPayloadJson: row.raw_payload_json,
  };
}

function rowToMarketWithReview(row: MarketWithReviewRow): MarketWithReview {
  const market = rowToDomain(row);
  return {
    ...market,
    review: {
      source: market.source,
      marketId: market.marketId,
      shortlisted: row.r_shortlisted === 1,
      hidden: row.r_hidden === 1,
      manualStatus: (row.r_manual_status ?? "unreviewed") as MarketWithReview["review"]["manualStatus"],
      notes: row.r_notes ?? "",
      userTags: row.r_user_tags_json ? JSON.parse(row.r_user_tags_json) : [],
      updatedAt: row.r_updated_at ?? market.fetchedAt,
    },
  };
}

export function upsertMany(
  db: Database.Database,
  markets: MarketRecord[],
  fetchRunId: number,
): void {
  const stmt = db.prepare(`
    INSERT INTO markets (
      source, market_id, event_id, title, description, category,
      tags_json, labels_json, outcomes_json,
      yes_price, no_price, best_bid, best_ask, spread,
      liquidity, volume, expiry_time, status, url,
      fetched_at, raw_payload_json, fetch_run_id, last_seen_fetch_run_id
    ) VALUES (
      @source, @marketId, @eventId, @title, @description, @category,
      @tagsJson, @labelsJson, @outcomesJson,
      @yesPrice, @noPrice, @bestBid, @bestAsk, @spread,
      @liquidity, @volume, @expiryTime, @status, @url,
      @fetchedAt, @rawPayloadJson, @fetchRunId, @lastSeenFetchRunId
    )
    ON CONFLICT(source, market_id) DO UPDATE SET
      event_id = excluded.event_id,
      title = excluded.title,
      description = excluded.description,
      category = excluded.category,
      tags_json = excluded.tags_json,
      labels_json = excluded.labels_json,
      outcomes_json = excluded.outcomes_json,
      yes_price = excluded.yes_price,
      no_price = excluded.no_price,
      best_bid = excluded.best_bid,
      best_ask = excluded.best_ask,
      spread = excluded.spread,
      liquidity = excluded.liquidity,
      volume = excluded.volume,
      expiry_time = excluded.expiry_time,
      status = excluded.status,
      url = excluded.url,
      fetched_at = excluded.fetched_at,
      raw_payload_json = excluded.raw_payload_json,
      fetch_run_id = excluded.fetch_run_id,
      last_seen_fetch_run_id = excluded.last_seen_fetch_run_id,
      updated_at = datetime('now')
  `);

  const upsertAll = db.transaction((items: MarketRecord[]) => {
    for (const m of items) {
      stmt.run({
        source: m.source,
        marketId: m.marketId,
        eventId: m.eventId ?? null,
        title: m.title,
        description: m.description ?? null,
        category: m.category ?? null,
        tagsJson: JSON.stringify(m.tags),
        labelsJson: JSON.stringify(m.labels),
        outcomesJson: JSON.stringify(m.outcomes),
        yesPrice: m.yesPrice ?? null,
        noPrice: m.noPrice ?? null,
        bestBid: m.bestBid ?? null,
        bestAsk: m.bestAsk ?? null,
        spread: m.spread ?? null,
        liquidity: m.liquidity ?? null,
        volume: m.volume ?? null,
        expiryTime: m.expiryTime ?? null,
        status: m.status,
        url: m.url ?? null,
        fetchedAt: m.fetchedAt,
        rawPayloadJson: m.rawPayloadJson,
        fetchRunId: fetchRunId,
        lastSeenFetchRunId: fetchRunId,
      });
    }
  });

  upsertAll(markets);
}

export type { MarketListFilters, PaginatedMarkets } from "../application/ports";

const VALID_SORT_COLUMNS: Record<string, string> = {
  no_price: "m.no_price",
  yes_price: "m.yes_price",
  expiry_time: "m.expiry_time",
  liquidity: "m.liquidity",
  spread: "m.spread",
  fetched_at: "m.fetched_at",
  title: "m.title",
};

export function listMarkets(
  db: Database.Database,
  filters: MarketListFilters,
): PaginatedMarkets {
  const conditions: string[] = ["m.source = ?"];
  const params: unknown[] = [filters.source];

  if (filters.fetchRunId != null) {
    conditions.push("m.last_seen_fetch_run_id = ?");
    params.push(filters.fetchRunId);
  }

  if (filters.search) {
    conditions.push("m.title LIKE ?");
    params.push(`%${filters.search}%`);
  }

  if (filters.category) {
    // Match against category column, tags_json, or labels_json using json_each
    conditions.push(`(
      LOWER(m.category) = LOWER(?)
      OR EXISTS (SELECT 1 FROM json_each(m.tags_json) WHERE LOWER(value) = LOWER(?))
      OR EXISTS (SELECT 1 FROM json_each(m.labels_json) WHERE LOWER(value) = LOWER(?))
    )`);
    params.push(filters.category, filters.category, filters.category);
  }

  if (filters.includedCategories && filters.includedCategories.length > 0) {
    // Match if category, any tag, or any label matches the included list
    const placeholders = filters.includedCategories.map(() => "LOWER(?)").join(",");
    const lowered = filters.includedCategories.map((c) => c.toLowerCase());
    conditions.push(`(
      LOWER(m.category) IN (${placeholders})
      OR EXISTS (SELECT 1 FROM json_each(m.tags_json) WHERE LOWER(value) IN (${placeholders}))
      OR EXISTS (SELECT 1 FROM json_each(m.labels_json) WHERE LOWER(value) IN (${placeholders}))
    )`);
    params.push(...lowered, ...lowered, ...lowered);
  }

  if (filters.excludedCategories && filters.excludedCategories.length > 0) {
    // Exclude markets where category, any tag, or any label matches the excluded list
    const placeholders = filters.excludedCategories.map(() => "LOWER(?)").join(",");
    const lowered = filters.excludedCategories.map((c) => c.toLowerCase());
    conditions.push(`(
      (m.category IS NULL OR LOWER(m.category) NOT IN (${placeholders}))
      AND NOT EXISTS (SELECT 1 FROM json_each(m.tags_json) WHERE LOWER(value) IN (${placeholders}))
      AND NOT EXISTS (SELECT 1 FROM json_each(m.labels_json) WHERE LOWER(value) IN (${placeholders}))
    )`);
    params.push(...lowered, ...lowered, ...lowered);
  }

  if (filters.minNoPrice != null) {
    conditions.push("m.no_price >= ?");
    params.push(filters.minNoPrice);
  }
  if (filters.maxNoPrice != null) {
    conditions.push("m.no_price <= ?");
    params.push(filters.maxNoPrice);
  }
  if (filters.minYesPrice != null) {
    conditions.push("m.yes_price >= ?");
    params.push(filters.minYesPrice);
  }
  if (filters.maxYesPrice != null) {
    conditions.push("m.yes_price <= ?");
    params.push(filters.maxYesPrice);
  }
  if (filters.minLiquidity != null) {
    conditions.push("(m.liquidity IS NULL OR m.liquidity >= ?)");
    params.push(filters.minLiquidity);
  }
  if (filters.maxSpread != null) {
    conditions.push("(m.spread IS NULL OR m.spread <= ?)");
    params.push(filters.maxSpread);
  }

  if (filters.minHoursToExpiry != null) {
    conditions.push("m.expiry_time > datetime('now', '+' || ? || ' hours')");
    params.push(filters.minHoursToExpiry);
  }
  if (filters.maxHoursToExpiry != null) {
    conditions.push("m.expiry_time <= datetime('now', '+' || ? || ' hours')");
    params.push(filters.maxHoursToExpiry);
  }

  if (filters.shortlistedOnly) {
    conditions.push("r.shortlisted = 1");
  }
  if (filters.hiddenOnly) {
    conditions.push("r.hidden = 1");
  }
  if (filters.excludeHidden) {
    conditions.push("(r.hidden IS NULL OR r.hidden = 0)");
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const sortCol = VALID_SORT_COLUMNS[filters.sortBy ?? ""] ?? "m.fetched_at";
  const sortDir = filters.sortDir === "asc" ? "ASC" : "DESC";
  const orderBy = `ORDER BY ${sortCol} ${sortDir}`;

  const limit = filters.limit ?? 100;
  const offset = filters.offset ?? 0;

  const countRow = db
    .prepare(
      `SELECT COUNT(*) as total
       FROM markets m
       LEFT JOIN market_reviews r ON r.source = m.source AND r.market_id = m.market_id
       ${where}`,
    )
    .get(...params) as { total: number };

  const rows = db
    .prepare(
      `SELECT m.*,
              r.shortlisted as r_shortlisted,
              r.hidden as r_hidden,
              r.manual_status as r_manual_status,
              r.notes as r_notes,
              r.user_tags_json as r_user_tags_json,
              r.updated_at as r_updated_at
       FROM markets m
       LEFT JOIN market_reviews r ON r.source = m.source AND r.market_id = m.market_id
       ${where}
       ${orderBy}
       LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset) as MarketWithReviewRow[];

  return {
    items: rows.map(rowToMarketWithReview),
    total: countRow.total,
  };
}

export function getMarketById(
  db: Database.Database,
  source: MarketSource,
  marketId: string,
): MarketWithReview | null {
  const row = db
    .prepare(
      `SELECT m.*,
              r.shortlisted as r_shortlisted,
              r.hidden as r_hidden,
              r.manual_status as r_manual_status,
              r.notes as r_notes,
              r.user_tags_json as r_user_tags_json,
              r.updated_at as r_updated_at
       FROM markets m
       LEFT JOIN market_reviews r ON r.source = m.source AND r.market_id = m.market_id
       WHERE m.source = ? AND m.market_id = ?`,
    )
    .get(source, marketId) as MarketWithReviewRow | undefined;

  return row ? rowToMarketWithReview(row) : null;
}

export function getDistinctCategories(
  db: Database.Database,
  source: MarketSource,
): string[] {
  const rows = db
    .prepare(
      `SELECT DISTINCT category FROM markets
       WHERE source = ? AND category IS NOT NULL
       ORDER BY category`,
    )
    .all(source) as Array<{ category: string }>;
  return rows.map((r) => r.category);
}
