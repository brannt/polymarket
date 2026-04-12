# UI Generation Prompt: Polymarket Tail Event Screener

## Target Tool
Google Stitch

## Project Context
Design a desktop-first responsive web app called "Polymarket Tail Event Screener". It is a single-user local dashboard for a discretionary trader who manually scans Polymarket for political and geopolitical tail-event markets where buying NO may be attractive. The product is not a trading bot and not a consumer prediction-market app. It is a fast research and review workspace that helps the user fetch live markets on demand, screen them with deterministic rules, inspect details, write notes, shortlist candidates, and open the market on Polymarket to place trades manually outside the app.

The app should feel like a disciplined research desk: information-dense, calm, trustworthy, and slightly editorial rather than generic SaaS. Prioritize efficient scanning, quick comparison, and focused review. Avoid playful crypto-casino aesthetics. Avoid consumer finance gradients and generic admin dashboard vibes.

## Design Direction
- **Style**: sophisticated, restrained, dense-but-readable research terminal with clean hierarchy, generous structure, and subtle premium polish
- **Mood**: calm, analytical, pragmatic, serious, built for repeated daily use
- **Color Palette**:
  - Canvas: warm ivory `#F5F1E8`
  - Surface: soft parchment `#FBF8F2`
  - Elevated surface: pale stone `#EEE7DA`
  - Primary text: carbon `#1F2421`
  - Secondary text: slate olive `#5E665D`
  - Primary accent: deep moss `#52634A`
  - Secondary accent: muted brass `#A67C36`
  - Success/positive: forest `#3F6A48`
  - Warning/risk: rust `#B35C3F`
  - Danger/avoid: brick `#9D3C34`
  - Hairline borders: `#D8D0C3`
- **Typography**:
  - Primary UI font: IBM Plex Sans or Source Sans 3
  - Numeric/data font: IBM Plex Mono
  - Section headings may use a sharp editorial serif like Newsreader for contrast, but keep the body and controls highly legible
- **Shape**: gently rounded cards and inputs, mostly sharp table geometry, pill-shaped tags, restrained use of shadows
- **Depth**: flat-to-whisper-soft elevation, strong use of borders and section framing rather than heavy shadows
- **Visual References**: research terminal, editorial market notebook, modern data room, not a brokerage app and not a crypto exchange

## DESIGN SYSTEM (REQUIRED)
- Platform: Web, desktop-first with strong tablet support and functional mobile fallback
- Density: medium-high information density on desktop; compact table rows are encouraged
- Layout: contained max-width shell with optional full-width data region for the main dashboard table
- Navigation: sticky top navigation bar with app title, fetch action, and page links
- Surfaces: layered paper-like panels with subtle contrast shifts to distinguish filter controls, table, and detail sections
- Motion: minimal and meaningful only; smooth drawer transitions, hover states, subtle loading feedback, no flashy animations
- Iconography: simple outlined icons for shortlist, external link, filters, settings, note/status actions

## Product Constraints
- Single-user local tool
- No authentication, wallets, balances, or order placement UI
- No AI assistant panels, scores, or LLM commentary
- No background auto-refresh loop indicators
- No complex charts unless they are extremely lightweight
- Prioritize clarity of market metadata, filter controls, notes, and review state

## Pages / Screens

### 1. Dashboard / Market Screener
- **Purpose**: the main review workspace for fetching active/open markets, filtering them, sorting them, and triaging likely candidates
- **Layout**:
  - Sticky top navigation bar with app name, current fetch timestamp, primary "Fetch Markets" button, and links for Dashboard and Settings
  - Main content split into two horizontal regions:
    - upper filter toolbar and screener summary
    - large primary content area containing the market table
  - On wide screens, optional right-side detail preview drawer can slide over or dock beside the table when a row is selected
- **Key Components**:
  - sticky navigation bar with compact status badge showing last fetch time
  - primary call-to-action button for "Fetch Markets"
  - search input with placeholder like "Search title, tag, event, note"
  - filter chips or segmented toggles for category presets such as politics, geopolitics, elections, government
  - advanced filter panel with:
    - category multi-select with checklist behavior or tokenized chips so it is unmistakably multi-select
    - separate controls labeled "YES Price Range" with explicit min/max values
    - separate controls labeled "NO Price Range" with explicit min/max values
    - tiny helper text clarifying the trader can filter by either side of the market
    - minimum liquidity
    - maximum spread
    - expiry window
    - shortlisted-only toggle
    - hidden/excluded toggle
  - compact screener summary cards showing total markets, screened candidates, shortlisted count, and recently fetched count
  - dense responsive data table with sticky header and strong numeric alignment
  - row-level actions for shortlist, open detail, and external link to Polymarket
  - optional CSV export action in the table toolbar
- **Table Columns**:
  - title
  - category
  - yes price
  - no price
  - spread
  - liquidity
  - expiry
  - time to expiry
  - fetched at
  - shortlist state
  - manual status
- **User Actions**:
  - fetch current markets on demand
  - search text
  - adjust filters
  - sort by price, expiry, liquidity, spread, title, or fetched time
  - shortlist/unshortlist directly from the table
  - select a row to inspect details
  - open the Polymarket page in a new tab
- **States**:
  - empty state before first fetch
  - loading state during fetch with subtle progress and disabled fetch button
  - no-results state when filters are too strict
  - error banner for provider/API issues with a suggestion to use mock mode

### 2. Market Detail Workspace
- **Purpose**: review a single market in depth and capture personal judgment without leaving the workflow
- **Layout**:
  - can be either a dedicated detail page or a slide-over detail drawer; design it so the same layout works in both contexts
  - top region with title, category/tags, manual status badge, shortlist control, and external-link button
  - two-column content on desktop:
    - left column for narrative context and metadata
    - right column for review workflow controls and quick stats
  - stacked single-column layout on mobile/tablet
- **Key Components**:
  - full market title with optional subtitle/event grouping
  - description block
  - tag row for category and user tags such as geopolitics, elections, crowded_yes, tail_risk, good_liquidity, bad_execution
  - stat cards for yes price, no price, best bid, best ask, spread, liquidity, volume, expiry, and fetched timestamp
  - "Open in Polymarket" secondary button
  - shortlist toggle styled as a star/bookmark control
  - manual status select with options:
    - unreviewed
    - reviewing
    - candidate
    - maybe
    - avoid
    - traded_manually
  - notes editor with clear label and save affordance
  - simple personal tags editor using pill chips
  - collapsible raw JSON viewer for debugging, clearly separated and visually subordinate
- **User Actions**:
  - update notes
  - change manual status
  - add/remove personal tags
  - shortlist or remove from shortlist
  - open Polymarket externally
  - inspect raw payload when needed
- **States**:
  - saving state for notes/status edits
  - optimistic update feel without being flashy
  - clear status badges with muted semantic color coding

### 3. Screener Settings
- **Purpose**: edit deterministic screening defaults without touching code
- **Layout**:
  - calm form page with grouped sections in framed cards
  - sections for category preferences, pricing thresholds, liquidity/spread rules, and expiry constraints
  - settings page should feel utilitarian and reliable, not like a consumer profile form
- **Key Components**:
  - included categories multi-select or tokenized text input with visible selected chips
  - excluded categories multi-select or tokenized text input with visible selected chips
  - preferred NO price range input pair
  - preferred YES price range input pair
  - minimum liquidity input
  - maximum spread input
  - minimum time to expiry
  - maximum time to expiry
  - reset-to-defaults action
  - save settings button
  - compact explanatory copy about the app using deterministic rules only
- **User Actions**:
  - edit screener defaults
  - save or reset
  - return to the dashboard

## Navigation
- Use a simple sticky top navigation bar.
- Primary destinations:
  - Dashboard
  - Settings
- From the Dashboard table, selecting a market opens the detail workspace.
- The detail workspace includes a clear back/close control and an external-link action to Polymarket.
- The overall flow should optimize rapid triage:
  1. Fetch
  2. Scan table
  3. Open detail
  4. Add note / status / shortlist
  5. Open in Polymarket

## Component Details
- **Fetch Button**: primary button with loading spinner and disabled/loading states
- **Status Badge Set**: subtle pill badges for shortlisted, reviewing, candidate, avoid, and traded_manually
- **Filter Toolbar**: compact but readable controls, with a clear way to reset filters
- **Price Filters**: never use a generic "Price Range" label; always distinguish "YES Price Range" and "NO Price Range"
- **Category Filter**: visually signal multi-select behavior through checkmarks, removable chips, or a checklist dropdown pattern
- **Markets Table**:
  - sticky header
  - sortable column headers
  - hover state on row
  - selected row highlight
  - right-aligned numeric cells using monospaced numbers
  - truncated titles on smaller screens with full title visible on hover or selection
- **Notes Editor**: larger textarea with autosave or obvious save action
- **Raw JSON Viewer**: monospace code block inside an accordion/collapsible section
- **Tag Chips**: pill-shaped removable tags with semantic color variation kept muted
- **Summary Cards**: small statistic cards above the table with restrained emphasis
- **External Link Action**: text-plus-icon button labeled clearly as opening Polymarket

## Responsive Behavior
- Desktop should be the primary target, with a dense, wide table and optional side detail panel.
- On tablet, filters can collapse into a drawer and the detail panel can become a full-width slide-over.
- On mobile, collapse the table into stacked market cards or a simplified list with the most important fields visible first:
  - title
  - category
  - yes/no price
  - liquidity
  - expiry
  - shortlist/manual status
- Keep the fetch action and search visible near the top on all breakpoints.
- Preserve quick access to notes, shortlist, and external link on small screens.

## Accessibility
- Use semantic headings and landmarks.
- Provide strong color contrast; do not rely on color alone for manual status or shortlist state.
- Ensure all form controls have visible labels.
- Support keyboard navigation for filters, table sorting, row selection, and detail actions.
- Use visible focus rings aligned to the moss/brass accent palette.
- Ensure status badges and icon-only actions include accessible text labels.
- Raw JSON viewer and collapsible sections must be screen-reader friendly.

## Output Goal For Stitch
Generate a polished, production-leaning UI concept for this app that feels purpose-built for a manual market reviewer. The result should include the Dashboard, Market Detail Workspace, and Screener Settings screens, using a consistent design system and avoiding generic admin-dashboard clichés. Emphasize information hierarchy, table usability, review workflow clarity, and the calm seriousness of a research tool used to support human judgment.
