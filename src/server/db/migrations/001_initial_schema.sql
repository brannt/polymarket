-- Initial schema: fetch_runs, markets, market_reviews, screener_settings

CREATE TABLE IF NOT EXISTS fetch_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL CHECK (source IN ('live', 'mock')),
  status TEXT NOT NULL CHECK (status IN ('running', 'success', 'failed')),
  started_at TEXT NOT NULL,
  completed_at TEXT,
  market_count INTEGER NOT NULL DEFAULT 0,
  warning_count INTEGER NOT NULL DEFAULT 0,
  warnings_json TEXT NOT NULL DEFAULT '[]',
  error_text TEXT,
  request_params_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS markets (
  source TEXT NOT NULL CHECK (source IN ('live', 'mock')),
  market_id TEXT NOT NULL,
  event_id TEXT,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  labels_json TEXT NOT NULL DEFAULT '[]',
  outcomes_json TEXT NOT NULL DEFAULT '[]',
  yes_price REAL,
  no_price REAL,
  best_bid REAL,
  best_ask REAL,
  spread REAL,
  liquidity REAL,
  volume REAL,
  expiry_time TEXT,
  status TEXT NOT NULL,
  url TEXT,
  fetched_at TEXT NOT NULL,
  raw_payload_json TEXT NOT NULL,
  fetch_run_id INTEGER REFERENCES fetch_runs(id) ON DELETE SET NULL,
  last_seen_fetch_run_id INTEGER REFERENCES fetch_runs(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (source, market_id)
);

CREATE INDEX IF NOT EXISTS idx_markets_source ON markets(source);
CREATE INDEX IF NOT EXISTS idx_markets_last_seen_fetch_run_id ON markets(last_seen_fetch_run_id);
CREATE INDEX IF NOT EXISTS idx_markets_category ON markets(category);
CREATE INDEX IF NOT EXISTS idx_markets_no_price ON markets(no_price);
CREATE INDEX IF NOT EXISTS idx_markets_yes_price ON markets(yes_price);
CREATE INDEX IF NOT EXISTS idx_markets_liquidity ON markets(liquidity);
CREATE INDEX IF NOT EXISTS idx_markets_spread ON markets(spread);
CREATE INDEX IF NOT EXISTS idx_markets_expiry_time ON markets(expiry_time);
CREATE INDEX IF NOT EXISTS idx_markets_fetched_at ON markets(fetched_at);

CREATE TABLE IF NOT EXISTS market_reviews (
  source TEXT NOT NULL CHECK (source IN ('live', 'mock')),
  market_id TEXT NOT NULL,
  shortlisted INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  manual_status TEXT NOT NULL DEFAULT 'unreviewed'
    CHECK (manual_status IN (
      'unreviewed',
      'reviewing',
      'candidate',
      'maybe',
      'avoid',
      'traded_manually'
    )),
  notes TEXT NOT NULL DEFAULT '',
  user_tags_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (source, market_id),
  FOREIGN KEY (source, market_id) REFERENCES markets(source, market_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS screener_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  included_categories_json TEXT NOT NULL,
  excluded_categories_json TEXT NOT NULL,
  preferred_no_min REAL NOT NULL,
  preferred_no_max REAL NOT NULL,
  preferred_yes_min REAL NOT NULL,
  preferred_yes_max REAL NOT NULL,
  min_liquidity REAL,
  max_spread REAL,
  min_hours_to_expiry INTEGER,
  max_hours_to_expiry INTEGER,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Seed default screener settings
INSERT OR IGNORE INTO screener_settings (
  id,
  included_categories_json,
  excluded_categories_json,
  preferred_no_min,
  preferred_no_max,
  preferred_yes_min,
  preferred_yes_max,
  min_liquidity,
  max_spread,
  min_hours_to_expiry,
  max_hours_to_expiry
) VALUES (
  1,
  '["Politics","Geopolitics","Elections","Government","War","Sanctions","Diplomacy"]',
  '["Finance","Crypto","Weather","Sports","Esports"]',
  0.80,
  0.95,
  0.05,
  0.20,
  10000,
  0.10,
  24,
  NULL
);
