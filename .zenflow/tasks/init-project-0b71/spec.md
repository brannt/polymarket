# Polymarket Tail Event Screener - Technical Specification

The full technical specification has been split into two files so implementation steps can usually load one focused spec file instead of the entire document.

All original spec content is preserved across these files:

- [spec-core-foundation.md](./spec-core-foundation.md)
  Covers architecture choice, conventions, stack, Polymarket API approach, project structure, data models, SQLite schema, normalization rules, service boundaries, and fetch flow.
- [spec-product-delivery.md](./spec-product-delivery.md)
  Covers screening rules, API design, UI/UX, implementation details, automated checks, autonomous testing tooling, testing strategy, security, non-goals, and future extension path.

## Section Map

### `spec-core-foundation.md`

- Architecture Choice
- Architectural Conventions
- Technology Stack
- Polymarket API Approach
- Project Structure
- Data Models
- SQLite Schema
- Normalization Rules
- Service Boundaries
- Fetch And Screen Flow

### `spec-product-delivery.md`

- Screening Rules
- API Design
- UI/UX Approach
- Key Implementation Details
- Automated Check Policy
- Autonomous Testing Tooling
- Testing Strategy
- Security Considerations
- Non-Goals For This Architecture
- Future Extension Path

## Usage Guidance

- For scaffolding, persistence, provider, normalization, and fetch pipeline work, start with `spec-core-foundation.md`.
- For API delivery, dashboard/detail UI, settings UX, validation tooling, and testing work, start with `spec-product-delivery.md`.
- `plan.md` now includes exact `<file:start:end>` references for each root step so agents can load only the relevant slice.
