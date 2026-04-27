# Improve CSV Export

Three changes to streamline the export workflow:

### [x] Step 1: Replace hours-to-expiry filters with expiry date after/before ✓
Replace `minHoursToExpiry`/`maxHoursToExpiry` (numeric hours from now) with `expiryAfter`/`expiryBefore` (ISO date strings) across domain, screener service, ports, repository SQL, route handlers, filter panel UI, settings form UI, and settings API. Add migration for new DB columns. Update unit tests.

### [x] Step 2: Change default spread filter to 0.05
Update `DEFAULT_SCREENER_SETTINGS.maxSpread` from 0.10 to 0.05 and add migration to update existing DB values.

### [x] Step 3: Add dismiss button for hiding markets from table
Add a quick-toggle dismiss/hide button per row in the market table (like the shortlist star), so users can hide markets directly from the dashboard without navigating to detail.
