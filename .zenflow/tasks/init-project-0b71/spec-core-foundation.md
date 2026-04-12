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

