import { test, expect } from "@playwright/test";

test.describe("CSV export filters and dismiss workflow", () => {
  test.beforeEach(async ({ page, request }) => {
    // Start with mock source, no defaults so we see all markets
    await page.goto("/?source=mock&applyDefaults=false");

    // If no markets yet, fetch them
    const noMarkets = page.getByText("Click \"Fetch Markets\"");
    if (await noMarkets.isVisible({ timeout: 1000 }).catch(() => false)) {
      await page.getByRole("button", { name: "Fetch Markets" }).click();
      await expect(page.getByText(/\d+ markets$/).first()).toBeVisible({ timeout: 10000 });
    }

    // Reset hidden state on all mock markets so tests are idempotent
    // (the dev server DB persists between runs)
    const listRes = await request.get("/api/markets?source=mock&applyDefaults=false&includeHidden=true&limit=50");
    const { items } = await listRes.json();
    for (const item of items) {
      if (item.hidden) {
        await request.patch(`/api/markets/${item.marketId}/review`, {
          data: { source: "mock", hidden: false },
        });
      }
    }

    // Reload to see the restored state
    await page.goto("/?source=mock&applyDefaults=false");
    await expect(page.getByRole("table")).toBeVisible();
  });

  test("shows all mock markets with no filters", async ({ page }) => {
    await expect(page.getByRole("table")).toBeVisible();
    const rows = page.locator("table tbody tr");
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(2);
  });

  test("shows markets with default filters applied", async ({ page }) => {
    await page.goto("/?source=mock");
    await expect(page.getByRole("table")).toBeVisible();
    const rows = page.locator("table tbody tr");
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(2);
  });

  test("expiry before filter narrows results", async ({ page }) => {
    // Include hidden so we get all 4 mock markets regardless of dismiss state
    await page.goto("/?source=mock&applyDefaults=false&includeHidden=true");
    await expect(page.getByRole("table")).toBeVisible();
    const allRows = page.locator("table tbody tr");
    const totalBefore = await allRows.count();
    expect(totalBefore).toBeGreaterThanOrEqual(3);

    // expiryBefore Aug 2026 — excludes Dec 2026 expiry markets
    await page.goto("/?source=mock&applyDefaults=false&includeHidden=true&expiryBefore=2026-08-01");
    await expect(page.getByRole("table")).toBeVisible();
    const filtered = await allRows.count();
    expect(filtered).toBeLessThan(totalBefore);
    expect(filtered).toBeGreaterThanOrEqual(1);
  });

  test("expiry after filter narrows results", async ({ page }) => {
    await page.goto("/?source=mock&applyDefaults=false&expiryAfter=2026-12-01");
    await expect(page.getByRole("table")).toBeVisible();
    const rows = page.locator("table tbody tr");
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test("cleared expiry filters show all markets", async ({ page }) => {
    // Restrictive filter first
    await page.goto("/?source=mock&applyDefaults=false&expiryAfter=2099-01-01");
    await expect(page.getByText("No markets found")).toBeVisible();

    // Clear
    await page.goto("/?source=mock&applyDefaults=false");
    await expect(page.getByRole("table")).toBeVisible();
    const rows = page.locator("table tbody tr");
    expect(await rows.count()).toBeGreaterThanOrEqual(2);
  });

  test("dismiss button hides market from list", async ({ page }) => {
    await expect(page.getByRole("table")).toBeVisible();
    const rows = page.locator("table tbody tr");
    const firstRow = rows.first();

    // Click dismiss on the first row
    const dismissBtn = firstRow.getByTitle("Dismiss market");
    await dismissBtn.click();

    // Optimistic update: row becomes visually faded
    await expect(firstRow).toHaveCSS("opacity", "0.5", { timeout: 2000 });
  });

  test("CSV export API returns valid CSV for current filters", async ({ request }) => {
    const res = await request.get("/api/markets/export?source=mock&applyDefaults=false");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("text/csv");

    const csv = await res.text();
    const lines = csv.split("\n");
    expect(lines[0]).toContain("Market ID");
    expect(lines[0]).toContain("Title");
    expect(lines.length).toBeGreaterThan(1);
  });

  test("CSV export with expiry filter returns fewer rows", async ({ request }) => {
    // Include hidden so count isn't affected by dismissed markets from prior runs
    const allRes = await request.get("/api/markets/export?source=mock&applyDefaults=false&includeHidden=true");
    const allLines = (await allRes.text()).split("\n");

    const filteredRes = await request.get(
      "/api/markets/export?source=mock&applyDefaults=false&includeHidden=true&expiryBefore=2026-08-01",
    );
    const filteredLines = (await filteredRes.text()).split("\n");

    expect(filteredLines.length).toBeLessThan(allLines.length);
    expect(filteredLines.length).toBeGreaterThan(1);
  });

  test("CSV export excludes dismissed markets by default", async ({ page, request }) => {
    // Get baseline count
    const beforeRes = await request.get("/api/markets/export?source=mock&applyDefaults=false");
    const beforeCount = (await beforeRes.text()).split("\n").length;

    // Dismiss a market via the UI
    await expect(page.getByRole("table")).toBeVisible();
    const firstRow = page.locator("table tbody tr").first();
    await firstRow.getByTitle("Dismiss market").click();
    await expect(firstRow).toHaveCSS("opacity", "0.5", { timeout: 2000 });

    // Export again — dismissed market should be excluded
    const afterRes = await request.get("/api/markets/export?source=mock&applyDefaults=false");
    const afterCount = (await afterRes.text()).split("\n").length;

    expect(afterCount).toBe(beforeCount - 1);
  });
});
