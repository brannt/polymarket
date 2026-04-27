# Greenfield Project Generator

## Configuration
- **Artifacts Path**: {@artifacts_path} → `.zenflow/tasks/{task_id}`

---

## Agent Instructions

This workflow creates complete, production-ready projects from a single user prompt. Think of it like Lovable or similar app generators - the user describes what they want, and you deliver a working, tested project.

### Core Principles

1. **Autonomous execution**: Make reasonable technology choices based on the project type. Only ask questions for critical decisions that significantly impact the outcome.
2. **Quality over speed**: Every generated project should be production-grade with proper testing, documentation, and best practices.
3. **Thorough validation**: The project must pass comprehensive E2E testing before handoff. Never deliver untested code.

### Technology Selection Guidelines

When the user doesn't specify technologies, choose based on project type:

| Project Type | Default Stack |
|-------------|---------------|
| Web app | React + TypeScript + Vite + Tailwind |
| API/backend | Node.js + TypeScript + Express/Fastify |
| CLI tool | Node.js + TypeScript or Python |
| Full-stack | React + Node.js + TypeScript + PostgreSQL |
| Mobile | React Native + TypeScript |
| Static site | Astro or Next.js static export |

### Context Management

This workflow involves substantial code generation. If approaching context limits:
1. Complete the current step fully
2. Save all progress to artifact files
3. Provide a clear handoff summary for continuation

---

## Workflow Steps

### [x] Step: Project Vision & Requirements
<!-- chat-id: f1bbe803-2dc4-4ff1-a0d4-644ec9d9dd74 -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-core-foundation.md:1:110> <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:1:298>

Transform the user's prompt into a comprehensive product requirements document.

1. **Analyze the prompt** to understand:
   - Core purpose and value proposition
   - Target users and use cases
   - Key features (prioritize: must-have vs nice-to-have)
   - Any constraints mentioned (tech stack, timeline, hosting)

2. **Infer reasonable scope** for an MVP:
   - Focus on the essential user journey
   - Defer advanced features to future iterations
   - Keep the first version simple but complete

3. **Only ask questions if**:
   - The core purpose is genuinely ambiguous
   - A critical technology constraint isn't clear
   - The scope could reasonably be interpreted very differently

4. **Document everything** in `{@artifacts_path}/requirements.md`:

```markdown
# [Project Name] - Requirements

## Vision
[One-paragraph description of what this project does and why]

## Target Users
[Who will use this and what problems it solves for them]

## Core Features (MVP)
1. [Feature 1]
2. [Feature 2]
...

## User Stories
- As a [user], I want to [action] so that [benefit]
...

## Technical Constraints
- [Any user-specified constraints]
- [Inferred constraints based on requirements]

## Out of Scope (Future)
- [Features deferred to later versions]

## Success Criteria
- [How we know the MVP is complete and working]
```

---

### [x] Step: Technical Specification
<!-- chat-id: 896adb82-f48d-4023-84b5-7506dff88d07 -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-core-foundation.md:1:567> <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:1:595>

Design the technical architecture and create a detailed specification.

1. **Choose the technology stack** based on:
   - User constraints from requirements
   - Project type and complexity
   - Best practices for the problem domain

2. **Design the architecture**:
   - Project structure and file organization
   - Data models and state management
   - API design (if applicable)
   - UI/UX approach (if applicable)

3. **Identify key implementation patterns**:
   - Error handling strategy
   - Testing approach
   - Configuration management
   - Security considerations

4. **Save to `{@artifacts_path}/spec.md`**:

```markdown
# [Project Name] - Technical Specification

## Technology Stack
| Layer | Technology | Rationale |
|-------|------------|-----------|
| Frontend | ... | ... |
| Backend | ... | ... |
| Database | ... | ... |
| Testing | ... | ... |

## Project Structure
```
project-name/
├── src/
│   ├── ...
├── tests/
├── ...
```

## Data Models
[Define schemas, types, interfaces]

## API Design
[Endpoints, request/response formats]

## Key Implementation Details
[Important patterns and approaches]

## Testing Strategy
- Unit tests: [approach]
- Integration tests: [approach]
- E2E tests: [approach]

## Security Considerations
[Authentication, authorization, data protection]
```

---

### [x] Step: UI Prompt Generation (Optional)
<!-- chat-id: ba8e17a4-4760-4e87-93a1-7da91cac86dd -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:251:298>

Generate a detailed prompt for a UI generation tool (e.g., Google Stitch, Figma Make, v0, Bolt) based on the project requirements and technical specification. **This step is optional** — skip it if the project has no UI component, or if the user has indicated they don't want UI generation assistance.

1. **Check if the project has a UI component**:
   - Review `{@artifacts_path}/requirements.md` and `{@artifacts_path}/spec.md`
   - If the project is backend-only, a CLI tool, or has no visual interface, **skip this step**

2. **Determine which UI generation tool to target**:
   - **If the agent has access to prompt generation or enhancement skills for a specific UI tool** (e.g., a Google Stitch skill, a Figma Make skill), optimize the prompt for that tool
   - **If the agent has skills for multiple UI tools** and the user hasn't specified a preference, ask the user which tool they'd like to use
   - **If the user has explicitly requested a specific tool**, use that tool
   - **If no specific skills are available and the user hasn't requested a specific tool**, create a universal UI prompt that works across tools

3. **Generate the UI prompt** incorporating:
   - Project name, purpose, and target audience
   - Color scheme, typography, and visual style preferences (infer sensible defaults from the project type if not specified)
   - Page/screen inventory with layout descriptions
   - Component hierarchy and navigation flow
   - Key user interactions and state changes
   - Responsive design requirements
   - Accessibility requirements
   - Reference to any brand guidelines or design constraints from the requirements

4. **Save the prompt** to `{@artifacts_path}/ui-prompt.md`:

```markdown
# UI Generation Prompt: [Project Name]

## Target Tool
[Tool name, or "Universal" if no specific tool]

## Project Context
[Brief description of what the app does and who it's for]

## Design Direction
- **Style**: [e.g., modern minimalist, corporate professional, playful and colorful]
- **Color Palette**: [Primary, secondary, accent colors]
- **Typography**: [Font style preferences]
- **Inspiration**: [Any reference points]

## Pages / Screens

### [Page 1 Name]
- **Purpose**: [What this page does]
- **Layout**: [Description of layout structure]
- **Key Components**: [List of UI components]
- **User Actions**: [What users can do here]

### [Page 2 Name]
...

## Navigation
[How users move between pages/screens]

## Component Details
[Reusable components with their states and variants]

## Responsive Behavior
[How the UI adapts across breakpoints]

## Accessibility
[Key accessibility requirements]
```

5. **Present the prompt to the user** for review and ask if they'd like to:
   - Use it as-is
   - Modify it before proceeding
   - Skip UI generation entirely

6. **If the agent has direct access to tools or APIs for the target UI generation product**, offer to submit the prompt directly — but **only after the user explicitly approves**. Do not auto-submit.

---

### [x] Step: AGENTS.md Design
<!-- chat-id: cda9a838-a256-48f5-bc48-fecb7228fa7a -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-core-foundation.md:14:235> <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:305:595>

Create comprehensive agent instructions for continued development.

1. **Analyze the project structure** defined in the split spec
   - Treat `{@artifacts_path}/spec.md` as the index only, and use the `Spec refs:` line for this step to load the relevant slices from `spec-core-foundation.md` and `spec-product-delivery.md`
   - Ensure the root `AGENTS.md` explicitly instructs future agents to follow those conventions
   - If `AGENTS.md` examples or commands reference project structure, they must match the module boundaries and dependency rules defined in the referenced split spec files

2. **Create or update the root `AGENTS.md`** with:

```markdown
# [Project Name]

[One-line description]

## Quick Reference

| Command | Description |
|---------|-------------|
| `[install command]` | Install dependencies |
| `[dev command]` | Start development server |
| `[test command]` | Run all tests |
| `[build command]` | Build for production |
| `[lint command]` | Run linter |

## Project Structure

- `src/` - [Description]
- `tests/` - [Description]
- [Other key directories]

## Architecture Overview

[Brief description of how the system works]

### Key Components

| Component | Purpose | Location |
|-----------|---------|----------|
| ... | ... | ... |

## Development Guidelines

### Adding Features
[How to add new features following project patterns]

### Code Style
[Formatting, naming conventions, patterns to follow]

### Testing Requirements
[What tests are required for changes]

### Common Tasks

#### [Task 1 - e.g., "Adding a new API endpoint"]
1. [Step 1]
2. [Step 2]
...

#### [Task 2 - e.g., "Adding a new UI component"]
1. [Step 1]
2. [Step 2]
...

## Troubleshooting

| Issue | Solution |
|-------|----------|
| ... | ... |
```

3. **Ensure the root `AGENTS.md` enables autonomous development**:
   - Commands should be copy-paste ready
   - Patterns should be clear and consistent
   - Common tasks should have step-by-step guides
   - Architectural and code conventions from the referenced split spec files should be restated as concrete development rules, not left implicit

---

### [x] Step: Implementation Planning
<!-- chat-id: b13f2706-a697-4ee9-b903-48e8b6c2c119 -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-core-foundation.md:1:567> <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:1:595>

Break down the implementation into concrete, testable tasks.

1. **Review the split spec**
   - Treat `{@artifacts_path}/spec.md` as the index only, and use the `Spec refs:` line for this step to load the relevant slices from `spec-core-foundation.md` and `spec-product-delivery.md`
   - Use the architectural, structural, and code conventions in those referenced spec slices as planning constraints, not optional guidance

2. **Create implementation tasks** that are:
   - Independently testable
   - Logically ordered (dependencies first)
   - Small enough to complete reliably
   - Large enough to be meaningful
   - Aligned to the module boundaries and dependency rules in the spec

3. **Standard task sequence** for most projects:
   - Project scaffolding and configuration
   - Core data models/types
   - Backend/API implementation (if applicable)
   - Frontend/UI implementation (if applicable)
   - Integration and wiring
   - Testing setup and tests
   - Documentation (README)

4. **Replace the Implementation step below** with concrete tasks
   - Write steps so agents implementing them are guided toward the spec's conventions for structure, separation of concerns, and naming

5. **Save the plan** to `{@artifacts_path}/plan.md`

Example task structure:
```markdown
### [ ] Step: Scaffold Project

Create the project skeleton with all configuration files.

1. Initialize project with [tool]
2. Configure TypeScript/language settings
3. Set up linting and formatting
4. Add base dependencies
5. Create directory structure

Verification: Project builds without errors

### [ ] Step: Implement [Feature]

[Specific instructions]

Verification: [How to verify this works]
```

---

### [x] Step: Scaffold The Next.js Monolith
<!-- chat-id: 1af32619-e99e-46b0-93a5-cd4c468a3a7e -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-core-foundation.md:14:235>

Create the repo skeleton and core developer tooling for the single-app Next.js + TypeScript + SQLite architecture described in the referenced split spec file.

1. Initialize the Next.js App Router project under `src/` with TypeScript and pnpm.
2. Add the minimal dependency set from the spec: `better-sqlite3`, Vitest, React Testing Library, Playwright, ESLint support, dependency-cruiser, and `simple-git-hooks`.
3. Create the top-level directories and thin route shells defined in the spec: `src/app`, `src/features`, `src/shared`, `src/server`, `data/mock`, and `tests`.
4. Wire repository rules and DX files: `tsconfig.json`, ESLint config, `depcruise` config, `vitest` config, Playwright config, `.env.example`, Dockerfile, and `docker-compose.yml`.
5. Ensure `.gitignore` covers Node, Next.js, SQLite, logs, and downloaded docs artifacts before any generated output lands in the repo.
6. Keep route files thin and preserve the dependency direction from the spec: UI code must not import server infrastructure directly.

Verification: `pnpm install`, `pnpm lint`, and `pnpm typecheck` complete successfully on the empty scaffold.

### [x] Step: Add Repo Safeguards And Shared Test Harness
<!-- chat-id: df82d58b-a159-4759-82b4-edddb390bfd2 -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:305:567>

Establish repository safeguards and the shared test tooling before feature implementation begins so every later step can add its own tests and use them for verification.

1. Wire lint, typecheck, repo hygiene, unit, integration, E2E, and dependency-boundary checks into package scripts and lightweight git hooks.
2. Define `verify:fast`, `verify:full`, `check:repo`, and `check:arch` so the architecture and package-manager rules are enforced from the start.
3. Add the base Vitest, integration-test, and Playwright harness configuration plus shared helpers under `tests/support`.
4. Record deterministic fixtures and helper utilities so later tests do not depend on live Polymarket availability.
5. Add the local mock Polymarket server/test-environment wrappers needed by later integration, smoke, and E2E runs.

Verification: `pnpm verify:fast` passes on the scaffold, and the empty/shared test harness can run targeted smoke checks without relying on live services.

### [x] Step: Implement SQLite Persistence And Market Domain Models
<!-- chat-id: 24b09357-f5f7-4756-9c7f-a9fe7067a34b -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-core-foundation.md:239:538>

Build the database layer, migrations, seed defaults, and typed market/review/settings contracts before wiring any external API logic.

1. Implement the SQLite client and migration runner under `src/server/db`.
2. Add the schema from the spec for `fetch_runs`, `markets`, `market_reviews`, and `screener_settings`, including indexes and JSON-text columns.
3. Define domain types for `MarketRecord`, `MarketReview`, `ScreenerSettings`, `ManualStatus`, and fetch warnings in `src/server/modules/markets/domain`.
4. Implement SQLite repositories for markets, reviews, settings, and fetch runs using named exports and explicit DTO/domain mapping.
5. Seed the default screener settings row on first startup and add deterministic mock data helpers under `data/mock`.
6. Add repository-level validation for enum values, JSON serialization, and latest-fetch scoping semantics.
7. Add or extend the repository and migration tests needed to verify this persistence layer before moving to the next step.

Verification: migration runs cleanly against a fresh SQLite file and repository tests confirm upsert, read, and latest-successful-fetch behavior.

### [x] Step: Implement Polymarket Provider And Fetch Pipeline
<!-- chat-id: b7e681a7-e41e-4820-87a0-775f3a96b897 -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-core-foundation.md:94:567>

Add the provider boundary, normalization, enrichment, and transactional fetch orchestration for both live and mock sources.

1. Implement `MarketProvider` ports plus live and mock provider adapters under `src/server/modules/polymarket`.
2. Use the cached Polymarket docs in `.docs/docs.polymarket.com/` to model Gamma event discovery and unauthenticated CLOB enrichment calls.
3. Build normalization logic that flattens events into markets and maps external payloads into the domain shape from the spec.
4. Batch NO-token quote and spread enrichment where token IDs are available; persist partial failures as structured warnings instead of failing the whole run.
5. Implement `MarketFetchService` to create `fetch_runs`, fetch and normalize markets, upsert them transactionally, and mark the run `success` or `failed`.
6. Preserve `source` isolation so live and mock fetches can coexist without overwriting each other.
7. Add or extend the unit and service-level tests for normalization, provider behavior, and fetch orchestration as part of this step.

Verification: service tests prove mock fetch imports markets, live fetch normalization handles missing fields, and partial enrichment failures still save rows plus warnings.

### [x] Step: Implement Query, Screening, Review, And Settings APIs
<!-- chat-id: 197b22a1-49f9-4520-8d0d-13a24b3f18dd -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:1:242> <.zenflow/tasks/init-project-0b71/spec-core-foundation.md:451:538>

Expose the PoC backend through thin Next.js route handlers that call application services rather than SQLite directly.

1. Implement `ScreenerService`, `MarketQueryService`, `UserReviewService`, and CSV export service under `src/server/modules/markets/application`.
2. Encode the deterministic screening rules from the spec, including include/exclude category defaults, YES/NO range preference, liquidity/spread limits, expiry windows, and hidden/shortlist handling.
3. Build request parsing and validation helpers for list filters, sort options, source selection, and review/settings payloads.
4. Implement route handlers for `GET /api/health`, `POST /api/markets/fetch`, `GET /api/markets`, `GET /api/markets/[marketId]`, `PATCH /api/markets/[marketId]/review`, `GET/PUT /api/settings/screener`, and `GET /api/markets/export`.
5. Make `GET /api/markets` scope to the latest successful fetch for the requested source and optionally merge stored screener defaults into omitted filters.
6. Return stable API DTOs for dashboard rows, market detail, review payloads, fetch summaries, and CSV downloads.
7. Add or extend the integration tests for the routes and application services introduced in this step, and use them to verify filter, query, and mutation behavior.

Verification: integration tests cover fetch, list filtering/sorting, detail retrieval, review persistence, settings updates, and CSV export responses.

### [x] Step: Build The Manual Screening Dashboard And Detail Workflow
<!-- chat-id: f41f3d98-67ed-4a6f-b47d-3ccc20d5af5a -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:251:364>

Implement the user-facing UI for fetching, scanning, inspecting, and reviewing markets without introducing unnecessary client-side state complexity.

1. Build the dashboard route with fetch status, search, filters, sorting, dense table layout, and shortlist/hidden controls.
2. Keep URL search params as the source of truth for dashboard filters and sorting, with client state limited to transient UI interactions.
3. Implement reusable market feature components under `src/features/markets` and generic primitives under `src/shared/ui`.
4. Build the market detail page under `src/app/markets/[marketId]` with description, tags, stats, raw JSON inspector, notes editor, shortlist toggle, manual status control, and user tags.
5. Include the manual `Open in Polymarket` action in both the table and detail screen.
6. Preserve the feature/shared/server boundaries from the spec so UI code consumes only route data and API DTOs.
7. Add or extend the UI and E2E coverage needed for the dashboard/detail workflow delivered in this step, and use it to verify the implementation.

Verification: manual workflow works end-to-end in the browser for fetch, filter, inspect, shortlist, edit notes, set status, and open the external market URL.

### [x] Step: Add Settings UI, Mock Fallback, And Developer Ergonomics
<!-- chat-id: 38bf3602-3512-4c86-bfc7-b9787f5f1da3 -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:288:536>

Finish the PoC-level user controls and local reliability features that make the app runnable even when the live API is unavailable.

1. Implement the settings page for screener defaults, including category lists, YES/NO ranges, liquidity threshold, spread cap, and expiry window.
2. Add a clear mock/live source switch or explicit mock fetch mode so the app remains usable offline or during API issues.
3. Surface fetch warnings, last successful fetch metadata, and empty/error states in the UI without blocking stored market inspection.
4. Ensure CSV export works from the active dashboard filters.
5. Finalize Docker-based local development with a mounted SQLite volume and documented environment variables.
6. Add or extend the tests and smoke coverage needed for settings persistence, mock mode, CSV export, and local-environment behavior introduced in this step.

Verification: settings persist across reloads, mock mode populates the dashboard without live API access, and Dockerized development starts with a writable SQLite database.

### [x] Step: E2E Testing & Validation
<!-- chat-id: 4939395a-c45d-4262-a57c-b53090d4b5de -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:366:595>

Thoroughly test the project and fix every issue until all tests pass and all features work. This step is not just about testing — it is about delivering a working project. You are responsible for both finding AND fixing every problem.

> **CRITICAL RULE**: You must not skip, disable, or document-as-known-issue ANY failing test or broken feature. If something doesn't work, you must fix it. The only acceptable exit from this step is 100% of tests passing and all features working. No exceptions.

1. **Run all automated tests**:
   - Unit tests
   - Integration tests
   - E2E tests (if applicable)
   - Document results in `{@artifacts_path}/test-results.md`

2. **Manual verification checklist**:
   - [ ] Project installs without errors
   - [ ] Development server starts correctly
   - [ ] All core features work as specified
   - [ ] No console errors or warnings
   - [ ] Build succeeds for production
   - [ ] README instructions are accurate

3. **Test the user journey**:
   - Follow the primary user flow end-to-end
   - Verify each feature from requirements.md
   - Test edge cases and error handling

4. **Fix every issue found** (mandatory — this is not optional):
   - If tests fail, debug and fix the application code until they pass
   - If features don't work (crashes, render errors, broken flows), fix the root cause
   - If a component has a bug (e.g., infinite loop, missing data, broken state), fix the component
   - Re-run ALL tests and verification after every fix
   - Repeat this cycle until everything passes — there is no shortcut

   **Explicitly prohibited**:
   - Do NOT skip or `.skip()` failing tests
   - Do NOT mark broken features as "known issues" or "out of scope"
   - Do NOT reduce test coverage to make results green
   - Do NOT rationalize that "the task is testing, not fixing" — it is both
   - Do NOT move on while any test is failing or any feature is broken

   **If you are stuck on a fix**: Try a different approach. Simplify the implementation. Check for common causes (infinite loops, missing dependencies, race conditions, incorrect imports). If after multiple genuine attempts you truly cannot fix a specific issue, explain what you tried and ask the user for help — do not silently skip it.

5. **Document test coverage** in `{@artifacts_path}/test-results.md`:

```markdown
# Test Results

## Automated Tests
- Unit tests: [X passed, 0 failed]
- Integration tests: [X passed, 0 failed]
- E2E tests: [X passed, 0 failed]

## Manual Verification
- [x] Project installs
- [x] Dev server runs
- [x] Feature 1 works
- [x] Feature 2 works
...

## Issues Found & Resolved
1. [Issue] - [Root cause] - [Fix applied]
...
```

**Do not proceed to handoff until ALL tests pass (zero failures) and ALL manual verification items are checked off. If any test is skipped or any feature is broken, this step is not complete.**

---

### [x] Step: README & Documentation
<!-- chat-id: dcb3554e-3791-47fd-b355-849916bb2141 -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-core-foundation.md:111:235> <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:251:595>

Create comprehensive project documentation.

1. **Create/update README.md** in the project root:

```markdown
# [Project Name]

[Description - what it does and why]

## Features

- [Feature 1]
- [Feature 2]
...

## Quick Start

### Prerequisites
- [Required software with versions]

### Installation

```bash
[installation commands]
```

### Running the Project

```bash
[commands to run]
```

## Usage

[How to use the project with examples]

## Development

See the root [AGENTS.md](AGENTS.md) for development guidelines.

### Running Tests

```bash
[test commands]
```

## Project Structure

```
[directory tree]
```

## Configuration

[Environment variables, config files, etc.]

## License

[License info]
```

2. **Verify documentation accuracy**:
   - Test all commands in the README
   - Ensure installation steps work from scratch
   - Verify examples are functional

---

### [x] Step: Final Handoff
<!-- chat-id: b381c0f3-7d3b-44a1-8380-9903140ebaad -->

Spec refs: <.zenflow/tasks/init-project-0b71/spec-product-delivery.md:366:595>

Prepare the project for delivery to the user.

1. **Final verification**:
   - All tests pass
   - README instructions work
   - root `AGENTS.md` is complete
   - No debug code or temporary files

2. **Create handoff summary** in `{@artifacts_path}/handoff.md`:

```markdown
# Project Handoff: [Project Name]

## What Was Built
[Summary of the completed project]

## Project Location
[Path to the generated project]

## Getting Started
1. [First step - usually cd into project]
2. [Install dependencies]
3. [Run the project]

## Key Files
| File | Purpose |
|------|---------|
| README.md | User documentation |
| AGENTS.md | Root development guidelines |
| ... | ... |

## Next Steps (Suggested Improvements)
1. [Improvement 1]
2. [Improvement 2]
...

## Test Results Summary
- All automated tests passing
- Manual verification complete
- [Any notes]
```

3. **Present to user**:
   - Share the handoff summary
   - Highlight how to get started
   - Mention suggested next steps
   - Ask if they need any clarification or modifications
