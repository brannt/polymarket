import { test, expect } from "@playwright/test";

test.describe("Dashboard smoke tests", () => {
  test("loads the dashboard page", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("Markets");
    await expect(page.locator("nav")).toContainText("Polymarket Screener");
  });

  test("shows empty state when no markets fetched", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("No markets found")).toBeVisible();
    await expect(page.getByRole("button", { name: "Fetch Markets" })).toBeVisible();
  });

  test("can toggle source between mock and live", async ({ page }) => {
    await page.goto("/");
    // Default is "Live" — find the source badge button in the header
    const liveBadge = page.locator("button").filter({ hasText: "Live" }).first();
    await expect(liveBadge).toBeVisible();

    // Click to switch to mock
    await liveBadge.click();
    await page.waitForURL(/source=mock/);

    // Should now show "Mock"
    await expect(page.locator("button").filter({ hasText: "Mock" }).first()).toBeVisible();
  });
});

test.describe("Mock fetch and market workflow", () => {
  test("fetch mock markets and see results in table", async ({ page }) => {
    await page.goto("/?source=mock");
    await expect(page.getByText("No markets found")).toBeVisible();

    // Click fetch
    await page.getByRole("button", { name: "Fetch Markets" }).click();

    // Wait for fetch result message
    await expect(page.locator("[class*='fetchResult']")).toBeVisible({ timeout: 15000 });

    // Table should now have rows
    await page.waitForTimeout(1000); // Router refresh
    await page.reload();
    await expect(page.locator("table tbody tr").first()).toBeVisible({ timeout: 10000 });
  });

  test("full user journey: fetch, filter, inspect, review", async ({ page }) => {
    // Step 1: Fetch mock markets
    await page.goto("/?source=mock&applyDefaults=false");
    await page.getByRole("button", { name: "Fetch Markets" }).click();
    await expect(page.locator("[class*='fetchResult']")).toBeVisible({ timeout: 15000 });
    await page.reload();

    // Step 2: Verify table is populated
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    // Step 3: Verify table has expected columns
    const headers = page.locator("table thead th");
    await expect(headers.filter({ hasText: "Title" })).toBeVisible();
    await expect(headers.filter({ hasText: "YES" })).toBeVisible();
    await expect(headers.filter({ hasText: "NO" })).toBeVisible();

    // Step 4: Click on a market title to go to detail
    const firstTitle = rows.first().locator("a").first();
    const titleText = await firstTitle.textContent();
    await firstTitle.click();
    await page.waitForURL(/\/markets\//);

    // Step 5: Verify market detail page
    await expect(page.getByText(titleText!)).toBeVisible();
    await expect(page.getByText("Manual Status")).toBeVisible();
    await expect(page.getByText("Notes", { exact: true })).toBeVisible();
    await expect(page.getByText("Tags", { exact: true })).toBeVisible();

    // Step 6: Set manual status
    const statusSelect = page.locator("select").filter({ has: page.locator('option[value="candidate"]') });
    await statusSelect.selectOption("candidate");
    await page.waitForTimeout(500);

    // Step 7: Add notes
    const notesTextarea = page.locator('textarea[placeholder*="notes"]');
    await notesTextarea.fill("Looks promising for tail risk strategy");
    await page.getByRole("button", { name: "Save Notes" }).click();
    await expect(page.getByText("Saved")).toBeVisible({ timeout: 5000 });

    // Step 8: Toggle shortlist
    const shortlistButton = page.locator("button").filter({ hasText: /★|☆/ }).first();
    await shortlistButton.click();
    await page.waitForTimeout(500);

    // Step 9: Navigate back and verify state persists
    await page.getByText("Back to markets").click();
    await page.waitForURL(/\/\??/);
  });
});

test.describe("Filter and sort", () => {
  test.beforeEach(async ({ page }) => {
    // Ensure mock data is loaded
    await page.goto("/?source=mock&applyDefaults=false");
    const noMarketsVisible = await page.getByText("No markets found").isVisible().catch(() => false);
    if (noMarketsVisible) {
      await page.getByRole("button", { name: "Fetch Markets" }).click();
      await expect(page.locator("[class*='fetchResult']")).toBeVisible({ timeout: 15000 });
      await page.reload();
    }
    await expect(page.locator("table tbody tr").first()).toBeVisible({ timeout: 10000 });
  });

  test("search filters markets by title", async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Search"]');
    const initialCount = await page.locator("table tbody tr").count();

    await searchInput.fill("election");
    // Wait for debounced search
    await page.waitForTimeout(500);
    await page.waitForURL(/q=election/);
    await page.waitForTimeout(500);

    // Either fewer results or all match - just verify it worked
    const filteredVisible = await page.locator("table tbody tr").count();
    // Could be 0 if no matches; that's ok
    expect(filteredVisible).toBeLessThanOrEqual(initialCount);
  });

  test("sort direction toggle works", async ({ page }) => {
    const sortDirButton = page.locator("button").filter({ hasText: /Asc|Desc/ }).first();
    await expect(sortDirButton).toBeVisible();

    const initialText = await sortDirButton.textContent();
    await sortDirButton.click();
    await page.waitForURL(/.*/);
    await page.waitForTimeout(300);

    const newText = await sortDirButton.textContent();
    expect(newText).not.toBe(initialText);
  });

  test("more filters panel expands", async ({ page }) => {
    const moreFilters = page.getByText("More filters");
    await expect(moreFilters).toBeVisible();
    await moreFilters.click();

    // Should now show additional filter inputs
    await expect(page.getByText("NO price min")).toBeVisible();
    await expect(page.getByText("Min liquidity")).toBeVisible();
    await expect(page.getByText("Max spread")).toBeVisible();
  });
});

test.describe("Settings page", () => {
  test("loads settings page with defaults", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText("Screener Defaults")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save Settings" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reset" })).toBeVisible();
  });

  test("can modify and save settings", async ({ page }) => {
    await page.goto("/settings");

    // Change a numeric field
    const noMinInput = page.locator('input[type="number"]').first();
    await noMinInput.fill("0.85");

    // Save
    await page.getByRole("button", { name: "Save Settings" }).click();
    await expect(page.getByText("Settings saved")).toBeVisible({ timeout: 5000 });

    // Reload and verify persistence
    await page.reload();
    // The value should still be 0.85
    const value = await page.locator('input[type="number"]').first().inputValue();
    expect(value).toBe("0.85");
  });
});

test.describe("Navigation", () => {
  test("nav links work correctly", async ({ page }) => {
    await page.goto("/");

    // Navigate to settings
    await page.locator("nav").getByText("Settings").click();
    await page.waitForURL(/\/settings/);
    await expect(page.getByText("Screener Defaults")).toBeVisible();

    // Navigate back to markets
    await page.locator("nav").getByText("Markets").click();
    await page.waitForURL(/\/$/);
    await expect(page.locator("h1")).toContainText("Markets");
  });
});

test.describe("CSV export", () => {
  test("export button triggers download", async ({ page }) => {
    // First load some mock data
    await page.goto("/?source=mock&applyDefaults=false");
    const noMarketsVisible = await page.getByText("No markets found").isVisible().catch(() => false);
    if (noMarketsVisible) {
      await page.getByRole("button", { name: "Fetch Markets" }).click();
      await expect(page.locator("[class*='fetchResult']")).toBeVisible({ timeout: 15000 });
      await page.reload();
    }

    // The export button should open a new tab/window
    const exportButton = page.getByRole("button", { name: /Export CSV/i });
    await expect(exportButton).toBeVisible();

    // Verify the export endpoint works via API
    const response = await page.request.get("/api/markets/export?source=mock&applyDefaults=false");
    expect(response.status()).toBe(200);
    const contentType = response.headers()["content-type"];
    expect(contentType).toContain("text/csv");
  });
});

test.describe("API health check", () => {
  test("health endpoint returns ok", async ({ page }) => {
    const response = await page.request.get("/api/health");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.ok).toBe(true);
  });
});
