# Polymarket Tail Event Screener

A local dashboard for manually screening Polymarket markets for a "Buy NO on political/geopolitical tail events" strategy. Fetch markets on demand, filter candidates with deterministic rules, inspect details, and maintain a personal review workflow — all without automating judgment or trade execution.

## Features

- **On-demand market fetch** from Polymarket public APIs (Gamma events + CLOB enrichment)
- **Rule-based screener** with configurable category, price, liquidity, spread, and expiry filters
- **Sortable/filterable dashboard** with search, shortlist controls, and dense table layout
- **Market detail view** with description, tags, pricing stats, raw JSON inspector, notes, manual status, and user tags
- **Personal review workflow**: shortlist/star, notes, manual status (unreviewed/reviewing/candidate/maybe/avoid/traded_manually), and custom tags
- **Configurable screener settings** stored in SQLite and editable from the UI
- **Mock mode** for offline development when the live Polymarket API is unavailable
- **CSV export** of filtered dashboard results
- **Open in Polymarket** action from both table rows and detail view
- **Dockerized development** with mounted SQLite volume

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) >= 22.0.0
- [pnpm](https://pnpm.io/) (enabled via corepack: `corepack enable`)
- Or [Docker](https://www.docker.com/) + Docker Compose for containerized setup

### Installation

```bash
git clone <repo-url> && cd polymarket
cp .env.example .env
pnpm install
```

### Running the App

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The SQLite database and schema are created automatically on first request.

### Running with Docker

```bash
docker compose up --build
```

The app runs at [http://localhost:3000](http://localhost:3000) with a persistent Docker volume for the SQLite database.

## Usage

### 1. Fetch Markets

Click **Fetch Markets** on the dashboard. Choose between **Live** (Polymarket API) or **Mock** (local fixtures) mode. The app pulls active/open markets, normalizes them, and upserts into SQLite.

### 2. Filter and Sort

Use the filter panel to narrow results by category, YES/NO price range, minimum liquidity, maximum spread, expiry window, and shortlist/hidden status. Sort by any column header.

### 3. Inspect a Market

Click a market row to open the detail view showing full description, category/tags, pricing stats, spread, liquidity, volume, expiry, and a collapsible raw JSON section for debugging.

### 4. Review and Annotate

From the detail view:
- Toggle **shortlist** to flag interesting markets
- Set a **manual status**: unreviewed, reviewing, candidate, maybe, avoid, or traded_manually
- Add **personal notes** for your trading rationale
- Apply **user tags** like `geopolitics`, `elections`, `tail_risk`, `good_liquidity`, etc.

### 5. Open in Polymarket

Click the external link to open the market directly on Polymarket and place trades manually.

### 6. Export

Use the CSV export to download the current filtered view for offline analysis.

### 7. Configure Screener Defaults

Visit the **Settings** page (`/settings`) to adjust default screener parameters: included/excluded categories, preferred YES/NO price ranges, minimum liquidity, maximum spread, and expiry windows.

## Development

See [AGENTS.md](AGENTS.md) for full development guidelines, architecture details, and common task guides.

### Project Structure

```
polymarket/
├── src/
│   ├── app/                    # Next.js routes and API handlers (thin delivery layer)
│   │   ├── api/                # REST API routes
│   │   │   ├── health/         # Health check endpoint
│   │   │   ├── markets/        # Market list, fetch, export, detail, review
│   │   │   └── settings/       # Screener settings
│   │   ├── markets/[marketId]/ # Market detail page
│   │   ├── settings/           # Settings page
│   │   ├── page.tsx            # Dashboard page
│   │   └── layout.tsx          # Root layout
│   ├── features/               # Feature-oriented UI code
│   │   ├── markets/            # Dashboard table, filters, fetch controls
│   │   ├── market-detail/      # Detail view components
│   │   └── settings/           # Settings form
│   ├── shared/                 # Domain-agnostic UI and utilities
│   │   ├── lib/                # Formatters, time helpers
│   │   ├── types/              # Shared API types
│   │   └── ui/                 # Reusable UI primitives
│   └── server/                 # Backend modules
│       ├── db/                 # SQLite client, migrations
│       ├── modules/
│       │   ├── markets/        # Core domain, application services, repositories
│       │   │   ├── domain/     # Market, review, settings types
│       │   │   ├── application/# Fetch, screener, query, review, export services
│       │   │   └── infrastructure/ # SQLite repository implementations
│       │   └── polymarket/     # External provider (live + mock adapters)
│       └── http/               # Shared HTTP errors, responses, validation
├── data/mock/                  # Deterministic mock Polymarket payloads
├── tests/
│   ├── fixtures/polymarket/    # Raw fixture payloads for mock server
│   ├── support/                # Mock server, DB helpers, test env setup
│   ├── unit/                   # Unit tests
│   ├── integration/            # Route and service integration tests
│   └── e2e/                    # Playwright browser tests
├── scripts/                    # Smoke test and agent validation wrappers
├── Dockerfile
├── docker-compose.yml
└── docker-compose.test.yml
```

### Key Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start development server |
| `pnpm build` | Build for production |
| `pnpm start` | Start production server |
| `pnpm lint` | Run ESLint |
| `pnpm typecheck` | Run TypeScript type checking |
| `pnpm check:repo` | Validate repo hygiene |
| `pnpm check:arch` | Validate architectural import boundaries |
| `pnpm test:unit` | Run unit tests |
| `pnpm test:integration` | Run integration tests (requires mock server) |
| `pnpm test:e2e` | Run Playwright E2E tests |
| `pnpm verify:fast` | Pre-commit suite: lint + typecheck + arch + unit tests |
| `pnpm verify:full` | Full suite: verify:fast + integration + E2E |
| `pnpm smoke` | Smoke test the local stack end-to-end |
| `pnpm agent:test` | Full autonomous validation workflow |

### Running Tests

```bash
# Fast deterministic checks (runs automatically on pre-commit)
pnpm verify:fast

# Full validation including integration and E2E
pnpm verify:full

# Individual test suites
pnpm test:unit
pnpm test:integration
pnpm test:e2e

# Smoke test (builds app, starts it, validates core flows)
pnpm smoke
```

### Mock Mode

Set `POLYMARKET_FETCH_MODE=mock` in `.env` or select "Mock" in the fetch UI to use local fixture data instead of the live Polymarket API. This is useful for offline development and testing.

### Dockerized Test Environment

For fully isolated testing:

```bash
docker compose -f docker-compose.yml -f docker-compose.test.yml up --build --abort-on-container-exit
```

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `./data/polymarket.db` | Path to the SQLite database file |
| `POLYMARKET_FETCH_MODE` | `live` | Default fetch source: `live` or `mock` |
| `POLYMARKET_GAMMA_URL` | `https://gamma-api.polymarket.com` | Polymarket Gamma API endpoint |
| `POLYMARKET_CLOB_URL` | `https://clob.polymarket.com` | Polymarket CLOB API endpoint |
| `POLYMARKET_HTTP_TIMEOUT_MS` | `15000` | HTTP timeout for external API calls (ms) |

Copy `.env.example` to `.env` and adjust as needed. The app works with defaults out of the box.

### Screener Settings

Screener defaults are stored in SQLite and editable from `/settings`. Initial defaults include:

- **Included categories**: politics, geopolitics, elections, government, diplomacy, sanctions, war
- **Excluded categories**: finance, crypto, weather, sports, esports
- **Preferred NO price**: 0.80 - 0.95
- **Preferred YES price**: 0.05 - 0.20
- **Minimum liquidity**: configurable threshold
- **Maximum spread**: configurable cap
- **Expiry window**: configurable minimum/maximum time to expiry

## Architecture

This is a Next.js 15 full-stack monolith with App Router, TypeScript, and SQLite (via `better-sqlite3`). The backend follows `domain -> application -> infrastructure` layering inside `src/server/modules/`, with Next.js route handlers acting as thin HTTP adapters.

### Key Services

| Service | Purpose |
|---------|---------|
| `MarketFetchService` | On-demand fetch, normalize, enrich, and persist markets |
| `ScreenerService` | Apply deterministic screening rules and merge stored defaults |
| `MarketQueryService` | Dashboard and detail read models scoped to latest fetch |
| `UserReviewService` | Shortlist, notes, manual status, hidden flag, user tags |
| `CsvExportService` | Export filtered market data as CSV |

### Extension Points

The architecture is designed for later additions without rewrites:
- LLM scoring pipeline alongside `ScreenerService`
- Historical market snapshot table
- Go worker process for scheduled ingestion
- Execution service separated from review workflow
- Portfolio awareness module

## License

Private - single-user local tool.
