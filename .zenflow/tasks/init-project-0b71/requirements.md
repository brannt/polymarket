# Polymarket Tail Event Screener - Requirements

## Vision
Polymarket Tail Event Screener is a single-user local web app that helps a discretionary trader manually review Polymarket markets for a "buy NO on political/geopolitical tail events" strategy. The product's value is speed and discipline: it should reduce scanning time, surface likely candidates using deterministic rules, preserve market context for human review, and support a lightweight personal workflow for shortlist, notes, and manual status tracking without automating judgment or trade execution.

## Target Users
- A single local user who trades Polymarket manually.
- A trader focused on politics, geopolitics, elections, government, diplomacy, sanctions, war, and similar narrative-heavy markets.
- A user who wants a personal research dashboard, not a bot, portfolio manager, or multi-user platform.

## Core Features (MVP)
1. On-demand market fetch from Polymarket public APIs, with explicit user action and fetch timestamp tracking.
2. Pragmatic normalized local storage of fetched market data in SQLite, including raw payloads for debugging.
3. Rule-based screener for first-pass candidate filtering using deterministic heuristics only.
4. Dashboard table for search, filtering, sorting, and quick review of candidate markets.
5. Market detail view with market metadata, pricing context, raw JSON, notes, shortlist state, and manual review status.
6. Lightweight personal workflow tools: shortlist, notes, manual status, and optional user tags.
7. Configurable screener settings for included/excluded categories, price ranges, liquidity, spread, and expiry windows.
8. Clean separation between data provider, storage, screening logic, and UI so later extensions are possible without rewriting the PoC.

## Stretch Features (If Easy)
- Config screen with editable stored defaults.
- CSV export of filtered results.
- Saved filter presets.
- "Open in Polymarket" action from table and detail view.
- Small usability touches such as recently updated badge or dense table mode.

## User Stories
- As a manual Polymarket trader, I want to fetch current active/open markets on demand so that I can review fresh opportunities when I choose.
- As a trader focused on political and geopolitical tail events, I want deterministic filters that prioritize relevant categories and price ranges so that I can narrow the market list quickly.
- As a trader, I want to inspect a market's title, description, category, prices, spread, liquidity, volume, expiry, and raw payload so that I can make my own judgment with enough context.
- As a trader, I want to search and sort the dashboard so that I can triage candidates efficiently.
- As a trader, I want to shortlist markets and attach notes and manual statuses so that I can maintain a repeatable review workflow.
- As a trader, I want a direct link to the Polymarket market page so that I can place trades manually outside the app.
- As a future developer of this tool, I want market fetching and screening logic isolated from UI concerns so that later additions like LLM evaluation, scoring, snapshots, and execution logic can be added incrementally.

## Key Workflow
1. User opens the local dashboard.
2. User triggers a fetch for active/open markets.
3. App retrieves market data from Polymarket public endpoints and stores normalized records locally.
4. App applies deterministic screener rules and displays candidate markets in a sortable, filterable table.
5. User opens a market detail view, reviews context, adds notes, updates shortlist/status, and optionally opens the market in Polymarket to trade manually.

## Technical Constraints
- Build a small PoC, not a full MVP or production trading system.
- Do not include LLM-based market evaluation.
- Do not include automated trading, wallet integration, or order placement.
- Do not include background scheduled ingestion unless it is extremely lightweight and clearly useful; default behavior should be explicit on-demand fetch.
- Prefer Go or TypeScript overall.
- Frontend should preferably be Next.js or another simple React-based setup if materially simpler.
- Backend should be Go or TypeScript.
- SQLite is required for local persistence.
- Dockerized development setup is required or strongly preferred.
- Keep dependencies minimal and implementation maintainable.
- Single-user local tool only; no authentication or multi-user support.
- The app must be genuinely runnable with README, setup instructions, example environment file, and clear project structure.
- The system should tolerate Polymarket API changes by isolating API interaction behind a provider/service boundary.
- If Polymarket data is temporarily unavailable, a seed or mock mode should exist so the PoC can still be exercised locally.
- Public Polymarket documentation fetched from `https://docs.polymarket.com/llms.txt` should be treated as the source reference for market discovery and read-only integration behavior.
- The fetched docs indicate that public market discovery can be done through Gamma market and event endpoints, and that the public CLOB methods are available for reading market data, prices, and order books without user credentials.

## Scope Boundaries
- In scope: fetch, store, filter, inspect, annotate, and manually open markets.
- In scope: deterministic screening heuristics tied to categories, prices, spread, liquidity, and expiry.
- In scope: local personal review workflow support.
- Out of scope: autonomous decision-making, bot execution, portfolio management, advanced analytics, backtesting, and scheduled monitoring loops.

## Out of Scope (Future)
- LLM scoring or narrative analysis.
- Automated trade execution or wallet flows.
- Background polling, auto-refresh loops, or cron-driven ingestion.
- Historical snapshotting beyond what is minimally needed for current fetched records.
- Portfolio awareness, exposure tracking, or position management.
- Backtesting engine or performance analytics.
- Correlation clustering or advanced risk analytics.
- Multi-user support, permissions, or authentication.

## Success Criteria
- A user can fetch current active/open Polymarket markets on demand from public endpoints.
- Fetched markets are stored locally with normalized fields and raw payloads.
- The dashboard can narrow the market set using deterministic filters aligned with the target strategy.
- The user can inspect an individual market in detail, add notes, set shortlist state, and update manual review status.
- The user can open a market on Polymarket from the app and place trades manually outside the system.
- The app remains simple to run locally and is documented clearly enough for another developer to extend.
