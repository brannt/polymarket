# Project Handoff: Polymarket Tail Event Screener

## What Was Built

A fully functional PoC web app for manually screening Polymarket markets for a "Buy NO on political/geopolitical tail events" strategy. The app lets a human trader fetch markets on demand, filter candidates with configurable deterministic rules, inspect market details, and maintain a personal review workflow with notes, statuses, and shortlisting.

Built as a Next.js 15 full-stack monolith (App Router + TypeScript + SQLite via better-sqlite3) with clean domain/application/infrastructure layering designed for later extension to LLM scoring, historical snapshots, and execution logic.

### Delivered capabilities

- **On-demand market fetch** from Polymarket public APIs (Gamma events + CLOB enrichment) with mock fallback
- **Rule-based screener** with configurable category, YES/NO price range, liquidity, spread, and expiry filters
- **Sortable/filterable dashboard** with search, shortlist controls, and dense table layout
- **Market detail view** with description, tags, pricing stats, raw JSON inspector, notes, manual status, and user tags
- **Personal review workflow**: shortlist/star, notes, 6-state manual status, custom tags
- **Configurable screener settings** editable from the UI and persisted in SQLite
- **Mock mode** for offline development
- **CSV export** of filtered dashboard results
- **Open in Polymarket** links from both table and detail view
- **Dockerized development** with mounted SQLite volume

## Project Location

`/Users/brannt/ZenflowProjects/polymarket`

## Getting Started

```bash
cd /Users/brannt/ZenflowProjects/polymarket
cp .env.example .env
pnpm install
pnpm dev
```

Open http://localhost:3000. The SQLite database and schema are created automatically on first request.

### With Docker

```bash
docker compose up --build
```

## Key Files

| File | Purpose |
|------|---------|
| `README.md` | User documentation, setup, and usage guide |
| `AGENTS.md` | Development guidelines for AI agents and contributors |
| `.env.example` | Environment variable template |
| `Dockerfile` | Container build configuration |
| `docker-compose.yml` | Docker development setup |
| `src/app/page.tsx` | Dashboard entry point |
| `src/app/markets/[marketId]/page.tsx` | Market detail page |
| `src/app/settings/page.tsx` | Screener settings page |
| `src/server/modules/markets/` | Core domain, application services, repositories |
| `src/server/modules/polymarket/` | External Polymarket provider adapters |
| `data/mock/` | Deterministic mock payloads for offline use |
| `tests/` | Unit (150), integration (23), and E2E (13) tests |

## Next Steps (Suggested Improvements)

1. **LLM-based market evaluation** - Add a scoring pipeline alongside the deterministic screener to surface higher-quality candidates
2. **Historical market snapshots** - Track price/liquidity changes over time to spot trends and timing opportunities
3. **Background scheduled ingestion** - Go worker process for periodic market refresh without manual fetch
4. **Market scoring model** - Combine screener heuristics, LLM output, and historical signals into a composite score
5. **Portfolio awareness** - Track which markets have been traded and compute exposure
6. **Execution/trading bot** - Automated order placement via Polymarket APIs
7. **Saved filter presets** - Store and recall named filter configurations
8. **Recently-updated badge** - Visual indicator for markets with price changes since last review

## Test Results Summary

- **Unit tests**: 150 passed, 0 failed (10 test files)
- **Integration tests**: 23 passed, 0 failed (1 test file)
- **E2E tests**: 13 passed, 0 failed (1 test file)
- **Static analysis**: ESLint 0 errors, TypeScript 0 errors, architecture boundaries 0 violations
- **Production build**: success, no errors or warnings
- **Manual verification**: all items checked off (install, dev server, features, build, README)

5 issues were found and resolved during validation (build-time SQLite options, migration path resolution, CSS autoprefixer warning, static generation of dynamic pages, ESLint config for generated files). All fixes are committed.
