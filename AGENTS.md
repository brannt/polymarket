# Polymarket Tail Event Screener

Minimal local dashboard for manually screening Polymarket tail-event markets with an on-demand fetch workflow.

## Quick Reference

| Command | Description |
|---------|-------------|
| `pnpm install` | Install project dependencies after scaffolding `package.json`. |
| `pnpm dev` | Start the Next.js development server. |
| `pnpm lint` | Run ESLint checks. |
| `pnpm typecheck` | Run `tsc --noEmit`. |
| `pnpm check:repo` | Validate repo hygiene and package-manager policy. |
| `pnpm check:arch` | Validate architectural import boundaries. |
| `pnpm test:unit` | Run the fast deterministic unit suite. |
| `pnpm test:integration` | Run integration tests against temporary SQLite databases. |
| `pnpm test:e2e` | Run Playwright end-to-end tests. |
| `pnpm verify:fast` | Run the pre-commit deterministic suite. |
| `pnpm verify:full` | Run the full validation suite, including integration and E2E tests. |
| `pnpm mock:polymarket` | Start the local mock Polymarket HTTP server. |
| `pnpm db:test:reset` | Recreate the temporary test SQLite database and run migrations. |
| `pnpm db:test:seed` | Seed deterministic test review/settings data. |
| `pnpm env:test:up` | Prepare the full local autonomous test environment. |
| `pnpm env:test:down` | Tear down the local autonomous test environment. |
| `pnpm smoke` | Run the smoke/health validation against the local stack. |
| `pnpm agent:test` | Run the full autonomous validation workflow end-to-end. |
| `pnpm test:unit tests/unit/server/normalize-market.test.ts` | Run a single focused unit test file. |
| `pnpm build` | Build the production Next.js app. |
| `docker compose up --build` | Start the app with a mounted SQLite volume. |

Future agents must keep these scripts available in `package.json` and maintain `pnpm-lock.yaml` once the app is scaffolded.

## Project Structure

- `src/app/` - Next.js delivery layer only: route shells, page composition, metadata, and API route handlers.
- `src/features/` - User-facing feature code grouped by capability (`markets`, `market-detail`, `settings`).
- `src/shared/` - Domain-agnostic UI primitives, formatting helpers, and shared utility code.
- `src/server/` - Backend modules, SQLite access, migrations, and HTTP helpers.
- `src/server/modules/markets/` - Core application module for fetching, screening, querying, export, and review workflow.
- `src/server/modules/polymarket/` - External Polymarket provider implementations and source payload types.
- `data/mock/` - Deterministic mock payloads used when live Polymarket APIs are unavailable.
- `tests/fixtures/polymarket/` - Raw Polymarket fixture payloads used by mock-backed integration and E2E runs.
- `tests/support/` - Shared mock-server, DB reset, and test-environment helpers.
- `tests/unit`, `tests/integration`, `tests/e2e` - Unit, route/service integration, and browser workflow coverage.
- `scripts/` - Non-interactive validation wrappers such as smoke and full agent test runners.

## Architecture Overview

Build this as a modular monolith in one Next.js + TypeScript codebase with SQLite. The UI uses feature-oriented folders, while backend logic follows `domain -> application -> infrastructure` boundaries inside `src/server/modules`. Next.js route handlers are adapters only: validate input, call one service, and map the result to HTTP.

### Key Components

| Component | Purpose | Location |
|-----------|---------|----------|
| `MarketProvider` | Encapsulate Gamma and CLOB HTTP access, pagination, and enrichment calls. | `src/server/modules/polymarket/` |
| `MarketFetchService` | Run on-demand fetches, normalize payloads, enrich pricing, and persist fetch runs transactionally. | `src/server/modules/markets/application/market-fetch-service.ts` |
| `ScreenerService` | Apply deterministic screening rules and merge stored defaults with request filters. | `src/server/modules/markets/application/screener-service.ts` |
| `MarketQueryService` | Return dashboard and detail read models scoped to the latest successful fetch run. | `src/server/modules/markets/application/market-query-service.ts` |
| `UserReviewService` | Persist shortlist state, notes, manual status, hidden flag, and user tags. | `src/server/modules/markets/application/user-review-service.ts` |
| SQLite repositories | Implement persistence for markets, reviews, settings, and fetch runs. | `src/server/modules/markets/infrastructure/` |

## Development Guidelines

### Adding Features

1. Put route-facing UI in `src/app/`, reusable business UI in `src/features/`, and generic primitives only in `src/shared/`.
2. Add new business logic to the appropriate server module. Keep `domain` free of Next.js, SQLite, and HTTP-client dependencies.
3. Introduce or extend repository/provider interfaces in `application/ports.ts` before touching infrastructure implementations.
4. Parse and normalize external Polymarket payloads at the infrastructure boundary; do not leak source payload types into domain or UI code.
5. Keep filtering, sorting, and pagination in SQLite queries rather than client-side transforms.

### Code Style

- Use TypeScript throughout with strong typing and explicit DTO/domain/storage type boundaries where shapes differ.
- Prefer named exports, except where Next.js requires default exports (`page.tsx`, `layout.tsx`).
- Use kebab-case filenames and PascalCase React component names.
- Keep files focused on one responsibility and keep comments rare and explanatory.
- Store and transport date-times as ISO 8601 strings.
- Treat `src/shared/` as domain-agnostic only; market-specific logic belongs in `features` or `server/modules/markets`.

### Testing Requirements

- Unit tests cover normalization, YES/NO outcome parsing, screener heuristics, and filter/query helpers.
- Integration tests cover route handlers with temporary SQLite databases, fetch transactions, settings persistence, and review updates.
- E2E tests cover mock fetch, dashboard filtering/sorting, detail workflow, and CSV export.
- New behavior should ship with the smallest test layer that proves it. Do not rely on E2E tests for core domain logic.

### Check Categories

- Pre-commit deterministic checks:
  - `pnpm check:repo`
  - `pnpm lint`
  - `pnpm typecheck`
  - `pnpm check:arch`
  - `pnpm test:unit`
- Agents should treat `pnpm verify:fast` as the default validation command before handoff.
- Keep the pre-commit suite under roughly 15 seconds. If a deterministic check grows beyond that budget, move it out of `verify:fast` rather than removing it.
- Agent-discretion checks:
  - `pnpm test:integration`
  - `pnpm test:e2e`
  - `pnpm smoke`
  - `pnpm agent:test`
  - any additional deterministic suite intentionally excluded from pre-commit for time-budget reasons
- Run `pnpm verify:full` whenever changes affect fetch flows, repositories, route handlers, filter semantics, persistence, detail editing, or export behavior.

### Autonomous Testing Tooling

- Use the local mock Polymarket HTTP server for integration, smoke, and E2E runs when the real provider path needs to be exercised without network access.
- Keep raw third-party fixtures under `tests/fixtures/polymarket/` and shared helpers under `tests/support/`.
- Use `.env.test` or `.env.smoke` so test runs never point at the developer's main local database or live Polymarket hosts.
- `pnpm env:test:up` should prepare everything an agent needs: temp DB, migrations, mock server, and runtime directories.
- `pnpm env:test:down` should leave no lingering test processes behind.
- `pnpm smoke` should verify the app builds or starts, answers `/api/health`, completes a mock-backed fetch, and serves list/detail data successfully.
- `pnpm agent:test` should be the one-command autonomous path for high-confidence validation before handoff.
- Hermetic Docker fallback:
  - `docker compose -f docker-compose.yml -f docker-compose.test.yml up --build --abort-on-container-exit`

Recommended validation flow:
1. Run `pnpm verify:fast`.
2. If the change touches providers, repositories, route handlers, filters, persistence, or user flows, run `pnpm agent:test`.
3. If debugging environment issues, run `pnpm env:test:up`, then targeted `pnpm test:integration` or `pnpm test:e2e`, then `pnpm env:test:down`.

### Common Tasks

#### Adding a new API endpoint
1. Define or extend the application service and any required port interfaces in `src/server/modules/.../application/`.
2. Implement IO in `infrastructure/` if the endpoint needs storage or external HTTP access.
3. Add a thin route handler under `src/app/api/...` that validates input and maps service results to HTTP.
4. Run `pnpm verify:fast`, then `pnpm agent:test` when the endpoint touches persistence, fetch orchestration, or query semantics.

#### Adding a new dashboard filter or column
1. Extend the server-side query/filter DTOs first so SQLite remains the source of truth.
2. Update `MarketQueryService` and repository SQL to support the new filter or sort key.
3. Reflect the new field in `src/features/markets/lib/` and the relevant table/form components.
4. Run `pnpm verify:fast`, then `pnpm agent:test` if the filter changes server query behavior or the user-visible workflow.

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Live fetches fail or Polymarket API shape changes | Keep endpoint-specific fixes inside `MarketProvider` and normalization code; do not patch UI or repositories to compensate. |
| Re-fetches overwrite notes or shortlist state | Review `market_reviews` handling in `UserReviewService` and repositories; fetched market upserts must not mutate review data. |
| Stale markets appear in the dashboard | Verify queries are scoped to the latest successful `fetch_run_id` for the active source. |
| Mock data leaks into live views | Enforce `source` scoping in repositories and default all dashboard requests to `source='live'`. |
