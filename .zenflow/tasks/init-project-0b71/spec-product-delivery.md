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
