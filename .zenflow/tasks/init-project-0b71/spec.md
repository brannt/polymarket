# Polymarket Tail Event Screener - Technical Specification

## Architecture Choice

Choose a single Next.js + TypeScript full-stack app with SQLite rather than a separate frontend and backend.

Why this is the simplest sensible option for the PoC:
- One codebase and one Docker image keep setup and iteration fast.
- Next.js route handlers provide enough backend structure for on-demand fetch, filtering, review updates, and CSV export.
- SQLite fits the single-user local workflow with almost no operational overhead.
- The service/repository boundaries below keep the code extendable later if a Go worker or separate API becomes necessary.
- Go is not needed yet because there are no scheduled jobs or automated execution requirements in scope.

## Architectural Conventions

Use a pragmatic modular monolith:
- Frontend uses a feature-oriented structure.
- Backend uses Clean Architecture style boundaries inside server modules.
- Next.js `app` routes are delivery adapters only, not the place for business logic.

This is the best fit for the app because:
- the product is small enough that a single deployable unit is simpler than multiple services
- the domain is clear enough to benefit from explicit modules and dependency rules
- later additions like LLM scoring, snapshots, or a Go worker can be added without rewriting the current core

### Frontend Convention

Use a feature-sliced UI structure with three levels:
- `app/`: route shells, layout, metadata, and API route handlers only
- `features/`: user-facing feature code grouped by business capability
- `shared/`: generic UI primitives, helpers, formatting, and non-domain-specific utilities

Rules:
- Route files compose features; they do not own reusable business UI.
- Feature code may depend on `shared`, but not on other features' internals.
- Shared code must stay domain-agnostic.
- Server data fetching for pages should happen close to the route or server component boundary; client components only manage transient interaction state.

### Backend Convention

Use per-module backend boundaries:
- `domain`: entities, value rules, pure domain logic, and contracts
- `application`: use cases and orchestration
- `infrastructure`: SQLite repositories, Polymarket provider, mappers, and external IO

Rules:
- `domain` must not depend on Next.js, SQLite, or HTTP clients.
- `application` depends on `domain` and repository/provider interfaces, not concrete implementations.
- `infrastructure` implements ports and performs IO.
- Route handlers call application services and translate HTTP input/output only.

### Dependency Direction

Allowed dependency flow:

```text
app -> features -> shared
app/api -> server/application -> server/domain
server/infrastructure -> server/application + server/domain
```

Disallowed:
- feature-to-feature imports of private modules
- UI components importing SQLite or provider code
- domain types importing Next.js or database helpers
- route handlers talking directly to SQL except in trivial health checks

### Code Conventions

- Prefer small files with one primary responsibility.
- Prefer named exports everywhere except Next.js-required default exports for `page.tsx`, `layout.tsx`, and similar framework files.
- Use kebab-case filenames and PascalCase React component names.
- Keep functions mostly pure unless they are explicitly in infrastructure or application orchestration layers.
- Represent external payloads, domain models, DB rows, and API DTOs as separate types when they differ materially.
- Put parsing and normalization close to the infrastructure boundary.
- Keep comments rare and explanatory; code should be readable without narrative comments.
- Optimize for explicitness over clever abstractions.

## Technology Stack

| Layer | Technology | Rationale |
|-------|------------|-----------|
| Frontend | Next.js App Router + React + TypeScript | Preferred stack from the prompt; supports UI and API in one app while keeping strong typing. |
| Backend | Next.js Route Handlers + server-only TypeScript service layer | Simpler than a separate service for this PoC; clean enough to preserve `MarketProvider`, repositories, and services. |
| Database | SQLite + `better-sqlite3` + SQL migrations | Minimal dependency footprint, fast local reads, easy Docker usage, and synchronous access works well in a local server process. |
| Styling | Plain CSS Modules + `app/globals.css` | Avoids pulling in a heavy component or styling framework for a functional internal tool. |
| Testing | Vitest, React Testing Library, Playwright | Covers unit/service logic, route integration, and end-to-end manual workflow checks. |
| Static Analysis | ESLint, TypeScript `--noEmit`, dependency-cruiser, custom repo-check script | Enforces import boundaries, typing, package-manager policy, and other deterministic repository rules before runtime. |
| Git Hooks | `simple-git-hooks` | Keeps the pre-commit workflow lightweight and easy to wire through `package.json`. |
| Package Manager | pnpm | Fast installs, deterministic lockfile, and a simpler default than introducing workspaces or mixed package-manager support. |
| External Data | Polymarket Gamma API + CLOB read endpoints | Gamma is the best source for broad market discovery; CLOB read endpoints add price/spread enrichment without auth. |
| Containerization | Dockerfile + `docker compose` | Required for reproducible local development and simple SQLite volume mounting. |

## Polymarket API Approach

Use the public Polymarket documentation fetched from `https://docs.polymarket.com/llms.txt` as the source of truth.

Key decisions from the fetched docs:
- Use Gamma event discovery for broad fetches. The docs explicitly describe the events endpoint as the most efficient way to retrieve all active markets because events include associated markets.
- Prefer keyset pagination when practical, but keep fallback support for offset pagination behind the provider layer in case the real response shape differs.
- Use unauthenticated CLOB read endpoints only for enrichment. The public client docs state that reading market data, prices, and order books does not require credentials.
- Keep all Polymarket API assumptions isolated in `MarketProvider` so endpoint changes stay localized.

Planned fetch sources:
- Discovery: `GET https://gamma-api.polymarket.com/events` or `/events/keyset` with `active=true&closed=false`
- Optional market lookup/debugging: Gamma `/markets`, `/markets/{id}`, or `/markets/slug/{slug}`
- Price enrichment: CLOB `/prices`
- Spread enrichment: CLOB `/spreads`
- Detail-level orderbook enrichment when needed: CLOB `/book`

## Project Structure

```text
polymarket/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── health/route.ts
│   │   │   ├── markets/
│   │   │   │   ├── route.ts
│   │   │   │   ├── fetch/route.ts
│   │   │   │   ├── export/route.ts
│   │   │   │   └── [marketId]/
│   │   │   │       ├── route.ts
│   │   │   │       └── review/route.ts
│   │   │   └── settings/
│   │   │       └── screener/route.ts
│   │   ├── markets/[marketId]/page.tsx
│   │   ├── settings/page.tsx
│   │   ├── page.tsx
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── features/
│   │   ├── markets/
│   │   │   ├── components/
│   │   │   │   ├── fetch-button.tsx
│   │   │   │   ├── filters-form.tsx
│   │   │   │   ├── markets-table.tsx
│   │   │   │   └── shortlist-toggle.tsx
│   │   │   ├── lib/
│   │   │   │   ├── filter-state.ts
│   │   │   │   └── table-columns.ts
│   │   │   └── types.ts
│   │   ├── market-detail/
│   │   │   ├── components/
│   │   │   │   ├── detail-panel.tsx
│   │   │   │   ├── manual-status-select.tsx
│   │   │   │   ├── notes-editor.tsx
│   │   │   │   └── raw-json-viewer.tsx
│   │   │   └── types.ts
│   │   └── settings/
│   │       ├── components/
│   │       │   └── screener-settings-form.tsx
│   │       └── types.ts
│   ├── shared/
│   │   ├── lib/
│   │   │   ├── formatters.ts
│   │   │   ├── query-string.ts
│   │   │   └── time.ts
│   │   ├── types/
│   │   │   └── api.ts
│   │   └── ui/
│   │       ├── badge.tsx
│   │       ├── button.tsx
│   │       ├── input.tsx
│   │       └── table.tsx
│   └── server/
│       ├── db/
│       │   ├── client.ts
│       │   ├── migrate.ts
│       │   └── migrations/
│       ├── modules/
│       │   ├── markets/
│       │   │   ├── domain/
│       │   │   │   ├── market.ts
│       │   │   │   ├── market-review.ts
│       │   │   │   └── screener-settings.ts
│       │   │   ├── application/
│       │   │   │   ├── csv-export-service.ts
│       │   │   │   ├── market-fetch-service.ts
│       │   │   │   ├── screener-service.ts
│       │   │   │   ├── user-review-service.ts
│       │   │   │   └── ports.ts
│       │   │   └── infrastructure/
│       │   │       ├── normalize-market.ts
│       │   │       ├── sqlite-market-repository.ts
│       │   │       ├── sqlite-review-repository.ts
│       │   │       ├── sqlite-settings-repository.ts
│       │   │       └── sqlite-fetch-run-repository.ts
│       │   └── polymarket/
│       │       ├── polymarket-provider.ts
│       │       ├── mock-market-provider.ts
│       │       ├── gamma-types.ts
│       │       └── clob-types.ts
│       └── http/
│           ├── errors.ts
│           ├── responses.ts
│           └── validation.ts
├── data/
│   └── mock/
│       └── polymarket-events.json
├── tests/
│   ├── fixtures/
│   │   └── polymarket/
│   ├── support/
│   │   ├── db-test-utils.ts
│   │   ├── mock-polymarket-server.ts
│   │   └── test-env.ts
│   ├── unit/
│   │   ├── server/
│   │   └── features/
│   ├── integration/
│   │   └── api/
│   └── e2e/
├── scripts/
│   ├── agent-test.mjs
│   └── smoke-test.mjs
├── public/
├── Dockerfile
├── docker-compose.yml
├── docker-compose.test.yml
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── README.md
├── .env.example
├── .env.test
└── .env.smoke
```

### Structure Rationale

- `src/app` is intentionally thin and framework-facing.
- `src/features` keeps user-facing concerns grouped by capability instead of by component type.
- `src/server/modules/markets` owns the core product logic for fetching, screening, and review workflow.
- `src/server/modules/polymarket` isolates the external API contract from the rest of the codebase.
- `src/shared` is for reusable generic code only; if logic is market-specific, it belongs in a feature or server module.

## Data Models

### TypeScript Domain Types

```ts
type ManualStatus =
  | "unreviewed"
  | "reviewing"
  | "candidate"
  | "maybe"
  | "avoid"
  | "traded_manually";

interface MarketOutcome {
  label: string;
  tokenId?: string | null;
  price?: number | null;
}

interface MarketRecord {
  marketId: string;
  source: "live" | "mock";
  eventId?: string | null;
  title: string;
  description?: string | null;
  category?: string | null;
  tags: string[];
  labels: string[];
  outcomes: MarketOutcome[];
  yesPrice?: number | null;
  noPrice?: number | null;
  bestBid?: number | null;   // NO-side best bid when available
  bestAsk?: number | null;   // NO-side best ask when available
  spread?: number | null;    // NO-side spread when available
  liquidity?: number | null;
  volume?: number | null;
  expiryTime?: string | null;
  status: string;
  url?: string | null;
  fetchedAt: string;
  lastSeenFetchRunId: number;
  rawPayloadJson: string;
}

interface MarketReview {
  source: "live" | "mock";
  marketId: string;
  shortlisted: boolean;
  hidden: boolean;
  manualStatus: ManualStatus;
  notes: string;
  userTags: string[];
  updatedAt: string;
}

interface ScreenerSettings {
  includedCategories: string[];
  excludedCategories: string[];
  preferredNoMin: number;
  preferredNoMax: number;
  preferredYesMin: number;
  preferredYesMax: number;
  minLiquidity?: number | null;
  maxSpread?: number | null;
  minHoursToExpiry?: number | null;
  maxHoursToExpiry?: number | null;
}

interface FetchWarning {
  code: string;
  message: string;
  context?: Record<string, string | number | boolean | null>;
}
```

### SQLite Schema

```sql
CREATE TABLE fetch_runs (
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

CREATE TABLE markets (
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
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (source, market_id)
);

CREATE INDEX idx_markets_source ON markets(source);
CREATE INDEX idx_markets_last_seen_fetch_run_id ON markets(last_seen_fetch_run_id);
CREATE INDEX idx_markets_category ON markets(category);
CREATE INDEX idx_markets_no_price ON markets(no_price);
CREATE INDEX idx_markets_yes_price ON markets(yes_price);
CREATE INDEX idx_markets_liquidity ON markets(liquidity);
CREATE INDEX idx_markets_spread ON markets(spread);
CREATE INDEX idx_markets_expiry_time ON markets(expiry_time);
CREATE INDEX idx_markets_fetched_at ON markets(fetched_at);

CREATE TABLE market_reviews (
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
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (source, market_id),
  FOREIGN KEY (source, market_id) REFERENCES markets(source, market_id) ON DELETE CASCADE
);

CREATE TABLE screener_settings (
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
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

### Schema Notes

- `markets` is the canonical latest-known table, scoped by `source` and `last_seen_fetch_run_id`. This PoC does not store historical snapshots beyond `fetch_runs`.
- `(source, market_id)` is the stable identity for fetched markets so live and mock copies of the same Polymarket market can coexist safely.
- `market_reviews` keeps user workflow state separate from fetched market data so re-fetches do not overwrite notes or shortlist decisions.
- `tags_json`, `labels_json`, and `outcomes_json` stay as JSON text to avoid premature over-normalization.
- `best_bid`, `best_ask`, and `spread` are defined as the NO-side execution context because the target strategy is explicitly a NO-buy workflow.
- `status` is derived pragmatically from source flags, for example `open`, `closed`, `archived`, or `inactive`.
- `fetch_runs.warnings_json` stores structured non-fatal warnings, such as partial CLOB enrichment failures, and `warning_count` is the count of those warnings.
- Current live dashboard queries must default to `source='live'` and rows whose `last_seen_fetch_run_id` matches the latest successful live fetch. This prevents stale disappeared markets from remaining visible after later fetches.
- Mock and live rows can coexist in SQLite, but they are isolated by `source`. Mock rows must never appear in the default live dashboard view.

## Normalization Rules

### Source Mapping

From Gamma event/market payloads:
- `source`: fetch mode used for the row, either `live` or `mock`
- `market_id`: Gamma market `id`
- `event_id`: first parent event `id` if present
- `title`: `market.question`, fallback to `event.title`
- `description`: `market.description`, fallback to `event.description`
- `category`: `event.category`, fallback to `market.category`
- `tags`: union of event tags, market tags, and category labels
- `outcomes`: parse Gamma `outcomes`, `outcomePrices`, and `clobTokenIds`
- `yes_price` / `no_price`: derive from parsed outcomes when binary `YES`/`NO` labels exist
- `liquidity`: prefer numeric Gamma `liquidityNum`/event `liquidity`, fallback to parsed string `liquidity`
- `volume`: prefer numeric Gamma `volumeNum`/event `volume`, fallback to parsed string `volume`
- `expiry_time`: prefer `market.endDateIso`, fallback to `market.endDate`, fallback to event end date
- `url`: `https://polymarket.com/event/{event.slug}` when available, else market slug fallback
- `raw_payload_json`: raw normalized source payload before DB persistence
- `last_seen_fetch_run_id`: set to the current fetch run ID for every market seen during that fetch

### CLOB Enrichment

For binary markets with a NO token ID:
- `best_bid`: CLOB best executable sell price for the NO token
- `best_ask`: CLOB best executable buy price for the NO token
- `spread`: CLOB NO-token spread via batch `/spreads`, fallback to Gamma `spreadsMainLine` if present

If CLOB enrichment fails:
- keep the market row
- persist `best_bid`, `best_ask`, and `spread` as `NULL`
- append a structured warning entry to `fetch_runs.warnings_json`, increment `warning_count`, and return those warnings from `POST /api/markets/fetch`

## Service Boundaries

These service boundaries map directly into the `src/server/modules/markets` module.

### `MarketProvider`

Responsibility:
- isolate Polymarket-specific HTTP calls
- translate API pagination strategies
- expose source-agnostic methods

Interface:
- `listActiveEvents(cursor?: string): Promise<ProviderEventPage>`
- `listActiveEventsOffset(offset: number): Promise<ProviderEventPage>`
- `getBatchNoTokenQuotes(tokenIds: string[]): Promise<QuoteMap>`
- `getBatchSpreads(tokenIds: string[]): Promise<SpreadMap>`
- `getOrderBook(tokenId: string): Promise<OrderBook | null>`

Implementations:
- `src/server/modules/polymarket/polymarket-provider.ts`
- `src/server/modules/polymarket/mock-market-provider.ts`

### `MarketRepository`

Responsibility:
- market upserts
- filtered market listing queries
- detail lookups
- transactional persistence during fetch

Core methods:
- `upsertMany(markets: MarketRecord[], fetchRunId: number): void`
- `list(filters: MarketListFilters): PaginatedMarkets`
- `getById(source: 'live' | 'mock', marketId: string): MarketWithReview | null`
- `getLatestSuccessfulFetchRunId(source: 'live' | 'mock'): number | null`

Implementation:
- `sqlite-market-repository.ts`

### `MarketReviewRepository`

Responsibility:
- persist notes, shortlist state, hidden flag, manual status, and user tags

Core methods:
- `getReview(source: 'live' | 'mock', marketId: string): MarketReview`
- `upsertReview(input: ReviewPatch): MarketReview`

Implementation:
- `sqlite-review-repository.ts`

This replaces a split `NotesRepository` and `ReviewRepository` because the underlying persistence concern is one cohesive review aggregate.

### `MarketFetchService`

Responsibility:
- orchestrate on-demand fetch
- choose live or mock provider
- normalize records
- enrich with CLOB pricing when available
- write fetch run + market upserts transactionally
- persist structured non-fatal warnings on the fetch run
- stamp every seen market with the current `last_seen_fetch_run_id`

Location:
- `src/server/modules/markets/application/market-fetch-service.ts`

### `ScreenerService`

Responsibility:
- apply deterministic strategy heuristics
- merge persisted settings with request-specific filters
- return candidate list with reason flags later if needed

Location:
- `src/server/modules/markets/application/screener-service.ts`

### `MarketQueryService`

Responsibility:
- assemble list and detail read models for dashboard and detail views
- scope reads to the latest successful fetch for the requested source
- apply stored screener defaults when requested

Location:
- `src/server/modules/markets/application/market-query-service.ts`

### `UserReviewService`

Responsibility:
- mediate review mutations so UI code does not write directly to repositories

Location:
- `src/server/modules/markets/application/user-review-service.ts`

## Fetch And Screen Flow

1. User clicks `Fetch Markets`.
2. `POST /api/markets/fetch` calls `MarketFetchService`.
3. `MarketFetchService` opens a `fetch_runs` row with `running` status.
4. `MarketProvider` fetches active events from Gamma using `active=true&closed=false`.
5. Events are flattened into markets.
6. Normalizer derives title, description, category, tags, yes/no prices, expiry, URL, and raw payload JSON.
7. If NO token IDs are available, the provider batches CLOB `/prices` and `/spreads` calls to enrich bid/ask/spread without one request per row.
8. `MarketRepository.upsertMany` persists the normalized rows in one transaction and stamps every seen row with `source` and `last_seen_fetch_run_id`.
9. Any partial enrichment issues are accumulated as structured warnings on the in-progress fetch run.
10. The fetch run is marked `success` or `failed` with counts and persisted warnings.
11. Dashboard reloads via `GET /api/markets`.
12. `MarketQueryService` scopes rows to the latest successful fetch for the requested source, and `ScreenerService` applies stored defaults and request filters for the table.

### Current-State Semantics

- A market is considered current for a given source when its `last_seen_fetch_run_id` matches the latest successful fetch run for that source.
- The default dashboard source is `live`.
- If a market was seen in an older live fetch but not the latest one, it remains stored for debugging and review history but is excluded from default list queries.
- Mock fetches do not overwrite the current live view. They create or update rows with `source='mock'` only.

## Screening Rules

Initial deterministic heuristics:
- Include categories or tags matching politics, geopolitics, elections, government, diplomacy, sanctions, war, congress, presidency, parliament, cabinet, coup, treaty.
- Exclude categories or tags matching finance, crypto, sports, esports, weather by default.
- Prefer either:
  - `no_price` between configured `preferred_no_min` and `preferred_no_max`
  - or `yes_price` between configured `preferred_yes_min` and `preferred_yes_max`
- Exclude markets below configured minimum liquidity when liquidity is present.
- Exclude markets above configured maximum spread when spread is present.
- Optionally exclude markets outside configured minimum and maximum time-to-expiry windows.
- Binary markets with missing YES/NO mapping remain stored but are hidden from the default candidate view.

Implementation detail:
- The API should support both `strict` filters and `soft` defaults.
- Default dashboard view applies screener settings automatically.
- Users can widen or disable filters per request without changing stored defaults.
- `applyDefaults=true` is the default. When `applyDefaults=false`, omitted filter params do not inherit stored screener defaults for that request.

## API Design

### `GET /api/health`

Returns:

```json
{ "ok": true }
```

### `POST /api/markets/fetch`

Purpose:
- manually fetch current markets
- optionally use mock data when live API is unavailable

Request body:

```json
{
  "source": "live"
}
```

Allowed `source` values:
- `live`
- `mock`

Response:

```json
{
  "fetchRunId": 12,
  "status": "success",
  "marketCount": 428,
  "startedAt": "2025-01-01T12:00:00.000Z",
  "completedAt": "2025-01-01T12:00:08.000Z",
  "warningCount": 1,
  "warnings": [
    {
      "code": "clob_enrichment_partial_failure",
      "message": "Spread enrichment failed for 17 markets; market rows were still saved.",
      "context": {
        "failedMarketCount": 17
      }
    }
  ]
}
```

### `GET /api/markets`

Purpose:
- list markets for dashboard table
- apply search, filters, sorting, and shortlist/hidden toggles

Query parameters:
- `q`
- `source` in `live|mock`, default `live`
- `applyDefaults` in `true|false`, default `true`
- `category`
- `yesMin`
- `yesMax`
- `noMin`
- `noMax`
- `minLiquidity`
- `maxSpread`
- `minHoursToExpiry`
- `maxHoursToExpiry`
- `shortlistedOnly`
- `includeHidden`
- `sortBy` in `title|yesPrice|noPrice|liquidity|spread|expiryTime|fetchedAt`
- `sortDir` in `asc|desc`
- `limit`
- `offset`

Filter semantics:
- When `applyDefaults=true`, omitted filter params inherit stored screener settings.
- When `applyDefaults=false`, omitted filter params mean "do not apply that stored default".
- Explicit query params always override stored defaults.
- The server scopes the result set to the latest successful fetch run for the requested `source`.

Response:

```json
{
  "items": [
    {
      "marketId": "12345",
      "source": "live",
      "title": "Will X happen?",
      "category": "Politics",
      "yesPrice": 0.14,
      "noPrice": 0.86,
      "spread": 0.03,
      "liquidity": 18234.22,
      "expiryTime": "2025-12-31T23:59:59.000Z",
      "timeToExpiryHours": 943,
      "fetchedAt": "2025-01-01T12:00:08.000Z",
      "shortlisted": true,
      "manualStatus": "candidate",
      "hidden": false,
      "url": "https://polymarket.com/event/example"
    }
  ],
  "total": 1,
  "appliedSettings": {
    "preferredNoMin": 0.8,
    "preferredNoMax": 0.95
  },
  "source": "live",
  "fetchRunId": 12
}
```

### `GET /api/markets/:marketId`

Purpose:
- retrieve full detail for a single market

Query parameters:
- `source` in `live|mock`, default `live`

Response:

```json
{
  "market": {
    "marketId": "12345",
    "source": "live",
    "title": "Will X happen?",
    "description": "Market description",
    "category": "Politics",
    "tags": ["elections", "government"],
    "outcomes": [
      { "label": "Yes", "tokenId": "0x1", "price": 0.14 },
      { "label": "No", "tokenId": "0x2", "price": 0.86 }
    ],
    "yesPrice": 0.14,
    "noPrice": 0.86,
    "bestBid": 0.84,
    "bestAsk": 0.87,
    "spread": 0.03,
    "liquidity": 18234.22,
    "volume": 88412.77,
    "expiryTime": "2025-12-31T23:59:59.000Z",
    "status": "open",
    "url": "https://polymarket.com/event/example",
    "fetchedAt": "2025-01-01T12:00:08.000Z",
    "rawPayloadJson": "{...}"
  },
  "review": {
    "shortlisted": true,
    "hidden": false,
    "manualStatus": "candidate",
    "notes": "Narrative risk feels overpriced.",
    "userTags": ["tail_risk", "good_liquidity"]
  }
}
```

### `PATCH /api/markets/:marketId/review`

Purpose:
- update personal workflow state without touching source market data

Query parameters:
- `source` in `live|mock`, default `live`

Request body:

```json
{
  "source": "live",
  "shortlisted": true,
  "hidden": false,
  "manualStatus": "reviewing",
  "notes": "Watch debate catalyst.",
  "userTags": ["elections", "crowded_yes"]
}
```

Response:

```json
{
  "source": "live",
  "marketId": "12345",
  "shortlisted": true,
  "hidden": false,
  "manualStatus": "reviewing",
  "notes": "Watch debate catalyst.",
  "userTags": ["elections", "crowded_yes"],
  "updatedAt": "2025-01-01T12:34:56.000Z"
}
```

### `GET /api/settings/screener`

Returns the single stored screener settings row.

### `PUT /api/settings/screener`

Replaces screener defaults.

Request body:

```json
{
  "includedCategories": ["politics", "geopolitics", "elections"],
  "excludedCategories": ["finance", "crypto", "sports", "weather", "esports"],
  "preferredNoMin": 0.8,
  "preferredNoMax": 0.95,
  "preferredYesMin": 0.05,
  "preferredYesMax": 0.2,
  "minLiquidity": 1000,
  "maxSpread": 0.06,
  "minHoursToExpiry": 24,
  "maxHoursToExpiry": 1440
}
```

### `GET /api/markets/export`

Purpose:
- export currently filtered results as CSV

Behavior:
- accepts the same query params as `GET /api/markets`
- returns `text/csv`

## UI/UX Approach

### Dashboard (`/`)

Primary screen with:
- explicit `Fetch Markets` action
- top-line fetch status and last fetched timestamp
- search input
- compact filter panel
- sortable table
- row action to open detail view
- row action to open Polymarket in a new tab

Table columns:
- Title
- Category
- Yes
- No
- Spread
- Liquidity
- Expiry
- Time to expiry
- Fetched at
- Shortlisted

### Market Detail (`/markets/[marketId]`)

Use a dedicated route that can later be presented as a drawer or modal route.

Sections:
- header with title, status, shortlist toggle, and `Open in Polymarket`
- description and tags
- market stats
- notes and manual status editor
- user tags editor
- raw JSON inspector

### Settings (`/settings`)

Simple form for screener defaults:
- included categories
- excluded categories
- preferred YES/NO ranges
- minimum liquidity
- maximum spread
- expiry window

### State Management

- URL search params are the source of truth for dashboard filters and sorting.
- Server-side route handlers call application/query services, which in turn read from SQLite via repositories.
- Client state is limited to form inputs, optimistic review updates, and fetch loading states.
- No global client-side state library is necessary for the PoC.

## Key Implementation Details

### Delivery Layer Rules

- Next.js route handlers validate inputs, call one application or query service, and map the result to HTTP.
- Pages and server components fetch prepared DTOs; they should not know about repository or provider details.
- Client components handle UI events and local form state only.

### Query Strategy

- Perform filtering, sorting, and pagination in SQLite rather than in the browser.
- Parse JSON text columns in application code after fetching rows.
- Keep list queries projection-based so the dashboard does not load large raw payloads unnecessarily.

### Pricing Strategy

- Use Gamma market/event payloads for broad discovery and primary yes/no display prices.
- Use CLOB enrichment for NO-side execution quality fields (`best_bid`, `best_ask`, `spread`).
- Do not block the entire fetch if CLOB enrichment partially fails.

### Mock Mode

- Support `POLYMARKET_FETCH_MODE=mock` or request body `source=mock`.
- Load deterministic sample events from `data/mock/polymarket-events.json`.
- Keep mock payloads close to real Gamma shapes so the same normalization code is exercised.

### Configuration Management

- Environment variables define infrastructure and remote endpoints.
- Screener defaults live in SQLite so the UI can edit them.
- Seed default screener settings on first startup if the table is empty.
- Use `pnpm` consistently for dependency installation, script execution, and lockfile management. Do not mix `npm`, `yarn`, and `pnpm` artifacts in the repo.
- Configure the deterministic validation suite before feature implementation begins so architecture drift is caught early, not after UI and API code accumulates.

Planned `.env.example`:

```env
DATABASE_PATH=/data/polymarket.db
POLYMARKET_GAMMA_URL=https://gamma-api.polymarket.com
POLYMARKET_CLOB_URL=https://clob.polymarket.com
POLYMARKET_HTTP_TIMEOUT_MS=15000
POLYMARKET_FETCH_MODE=live
```

### Error Handling

- Provider errors are wrapped into typed service errors with a user-safe message and internal detail.
- Fetch runs persist failures so the UI can show the last error.
- List and detail routes return structured JSON errors with stable `code` fields.
- Validation errors return `400`.
- Unknown server failures return `500`.
- External API timeouts should fail the fetch request cleanly without corrupting the database transaction.

### Naming And Type Conventions

- Domain models use business names: `Market`, `MarketReview`, `ScreenerSettings`.
- Infrastructure types make source or storage explicit: `GammaEventPayload`, `GammaMarketPayload`, `MarketRow`.
- API types use DTO naming when they differ from domain objects: `MarketListItemDto`, `MarketDetailDto`.
- Boolean flags should read positively where possible, for example `shortlisted`, `hidden`, `acceptingOrders`.
- Date-time values are stored and transported as ISO 8601 strings.

## Automated Check Policy

Divide automated checks into exactly two categories:

### 1. Pre-commit deterministic checks

These run automatically from a git pre-commit hook and are the default validation path for agents before handoff.

Rule:
- every deterministic check belongs here unless it regularly pushes the pre-commit suite above 15 seconds on a normal local machine
- integration tests and E2E tests are explicitly excluded from this category even if they are deterministic

Planned pre-commit commands:
- `pnpm check:repo`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm check:arch`
- `pnpm test:unit`

Implementation requirements:
- use `simple-git-hooks` wired through `package.json`
- define a `pre-commit` hook that runs `pnpm verify:fast`
- define `verify:fast` as the single entrypoint for the pre-commit suite
- keep `verify:fast` under 15 seconds when possible
- if a deterministic check becomes too slow, move it from `verify:fast` to the discretionary suite rather than disabling it entirely

Expected command responsibilities:
- `check:repo`: enforce repo hygiene such as `pnpm-lock.yaml` presence, forbid `package-lock.json` and `yarn.lock`, and validate required root files like `.gitignore`
- `lint`: enforce code-shape rules such as named exports, filename conventions, and basic React/TypeScript hygiene
- `typecheck`: run `tsc --noEmit`
- `check:arch`: run dependency boundary rules, especially:
  - `domain` cannot import Next.js, SQLite, HTTP clients, or infrastructure
  - `application` cannot import concrete infrastructure implementations
  - `src/app/api` cannot import SQLite repositories directly
  - `features` cannot import other features' private internals
  - `shared` cannot import market-specific server code
- `test:unit`: cover normalization, screener heuristics, filter parsing, small utilities, and pure application logic that is fast to execute

### 2. Agent-discretion checks

These are deterministic or exploratory checks that agents run when the change risk justifies them, but they are not part of the default pre-commit hook.

This category must include:
- `pnpm test:integration`
- `pnpm test:e2e`

It may also include deterministic checks moved out of `verify:fast` for time-budget reasons.

Agent policy:
- run discretionary checks whenever the change touches fetch orchestration, repositories, route handlers, SQLite queries, detail/edit flows, filter semantics, export behavior, or anything that could break the main user journey
- if uncertain, prefer running the extra checks

### Planned Script Surface

Define these package scripts during scaffolding:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm check:repo`
- `pnpm check:arch`
- `pnpm test:unit`
- `pnpm test:integration`
- `pnpm test:e2e`
- `pnpm verify:fast`
- `pnpm verify:full`

`verify:full` should run the full deterministic suite, including integration tests and E2E tests.

## Autonomous Testing Tooling

Design the test tooling so an agent can validate the app end-to-end without human setup, real Polymarket credentials, or internet access.

### Goals

- allow integration and E2E tests to run against controlled local fixtures
- make test-state reset cheap and repeatable
- provide one-command smoke validation for the full local stack
- avoid coupling tests to the live Polymarket API

### Mock External Services

The only required third-party dependency in this PoC is Polymarket. Implement two mock strategies:

1. **In-process mock provider**
- `mock-market-provider.ts` remains the fastest path for unit tests and selected integration tests
- it should read deterministic fixtures from `data/mock/polymarket-events.json`

2. **Local mock HTTP server**
- add a lightweight mock server under `tests/support/mock-polymarket-server.ts`
- expose Gamma-like and CLOB-like endpoints over localhost so the real `polymarket-provider.ts` can be exercised without network access
- back the responses with JSON fixtures in `tests/fixtures/polymarket/`
- include at least:
  - active events listing
  - batched price lookup
  - batched spread lookup
  - one failure-mode fixture for partial enrichment errors

Use the local mock HTTP server for route integration tests, smoke checks, and E2E tests that need to exercise the real provider code path.

### Test Environment Profiles

Define a self-contained test configuration:
- `.env.test`
- `.env.smoke`

Expected test env behavior:
- `DATABASE_PATH` points to a temporary test database path, never the developer's main local DB
- `POLYMARKET_GAMMA_URL` and `POLYMARKET_CLOB_URL` point to the local mock server during integration, smoke, and E2E runs
- `POLYMARKET_FETCH_MODE=live` should still work in test when URLs are redirected to the mock server, so the production provider path is exercised
- browser tests should use a dedicated base URL and isolated output directories

### CLI Scripts And Helpers

Define the following scripts or equivalent wrappers during scaffolding:
- `pnpm mock:polymarket`
  - starts the local mock Polymarket HTTP server
- `pnpm db:test:reset`
  - deletes and recreates the temporary test SQLite database, then runs migrations
- `pnpm db:test:seed`
  - inserts deterministic review/settings data needed by integration or E2E tests
- `pnpm env:test:up`
  - prepares the full local test environment: temp dirs, mock server, migrated test DB, and any required background processes
- `pnpm env:test:down`
  - stops the local mock server and cleans temporary runtime state
- `pnpm test:integration`
  - runs integration tests against the temporary SQLite DB and mock Polymarket server
- `pnpm test:e2e`
  - runs Playwright against the local app with the test environment profile
- `pnpm smoke`
  - runs a high-signal health check over the built or dev app
- `pnpm agent:test`
  - single command for agents to run the full autonomous validation path: environment up, full validation, smoke, and teardown

### Smoke Test Requirements

`pnpm smoke` should verify the whole project is plausibly working, not just that tests compile.

At minimum it should:
- build the app or verify the current build artifact is valid
- start the app against the smoke profile
- wait for `/api/health` to return success
- trigger a mock-backed market fetch
- verify the dashboard list endpoint returns rows
- verify one detail endpoint returns market and review data
- shut everything down cleanly

Prefer implementing the smoke script as a small Node CLI under `scripts/smoke-test.mjs` so agents can run it non-interactively.

### Test Infrastructure Layout

Add these paths during implementation:
- `tests/fixtures/polymarket/` for raw third-party fixture payloads
- `tests/support/mock-polymarket-server.ts` for the local HTTP mock
- `tests/support/test-env.ts` for shared env/bootstrap helpers
- `tests/support/db-test-utils.ts` for reset/seed helpers
- `scripts/smoke-test.mjs` for end-to-end health validation
- `scripts/agent-test.mjs` for the full autonomous validation wrapper

### Dockerized Test Environment

Provide a self-contained Docker-based fallback for agents that need a hermetic environment:
- extend `docker-compose.yml` with a test profile or add `docker-compose.test.yml`
- include services for:
  - the Next.js app
  - the mock Polymarket server
- mount a disposable SQLite test volume or temp path

Canonical Docker fallback command:
- `docker compose -f docker-compose.yml -f docker-compose.test.yml up --build --abort-on-container-exit`

This Docker path does not need to be the default local developer workflow, but it must be available for fully isolated agent-driven validation.

## Testing Strategy

- Unit tests:
  - normalization of Gamma event/market payloads
  - YES/NO outcome parsing
  - screener rule evaluation
  - filter parsing and SQL query builder helpers
- Integration tests:
  - route handlers against a temporary SQLite database
  - fetch service with mock provider and transaction assertions
  - current-source scoping via `last_seen_fetch_run_id`
  - persisted fetch warnings returned from fetch responses
  - review update flows
  - settings persistence
- E2E tests:
  - dashboard loads
  - mock fetch imports markets
  - live and mock data do not bleed into each other's views
  - search/filter/sort update the table correctly
  - `applyDefaults=false` disables stored screener defaults for the request
  - market detail opens
  - shortlist/manual status/notes persist
  - CSV export returns filtered rows

Execution policy:
- unit tests belong to pre-commit by default as long as the full `verify:fast` suite stays within the 15-second budget
- integration tests are agent-discretion checks, not pre-commit checks
- E2E tests are agent-discretion checks, not pre-commit checks
- agents should run `verify:full` before handoff when changes affect core fetch, filtering, persistence, or review workflows
- agents should prefer `pnpm agent:test` or `pnpm smoke` when they need end-to-end confidence in a self-contained local environment

## Security Considerations

- No authentication is required because this is a single-user local tool.
- Treat all external Polymarket payloads as untrusted input and escape all rendered text.
- Validate route inputs and only accept known enum values and numeric ranges.
- Do not allow arbitrary external URLs; provider hosts should come only from controlled env vars.
- Keep write endpoints same-origin and JSON-only.
- Raw payload JSON should be displayed as text, not injected as HTML.
- SQLite database path should be explicit and mounted to a Docker volume to avoid accidental data loss.

## Non-Goals For This Architecture

Explicitly excluded from this PoC:
- LLM scoring or narrative analysis
- automated trading or wallet integration
- background polling loops or cron ingestion
- historical snapshots beyond fetch metadata
- portfolio awareness
- backtesting or analytics engines

## Future Extension Path

This structure leaves room for later additions without rewrites:
- historical market snapshot table
- scoring pipeline alongside `ScreenerService`
- LLM analysis service behind a new evaluator interface
- Go worker process for scheduled ingestion if later needed
- execution service separated from review workflow
