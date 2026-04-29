import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MarketTable } from "../../../src/features/markets/components/market-table";
import type { MarketListItem } from "../../../src/features/markets/types";

// Mock next/navigation
const pushMock = vi.fn();
const searchParamsMock = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: vi.fn() }),
  useSearchParams: () => searchParamsMock,
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

const sampleItem: MarketListItem = {
  marketId: "market-1",
  eventId: "event-1",
  source: "live",
  title: "Will X happen by 2025?",
  category: "Politics",
  tags: ["Politics", "Elections"],
  yesPrice: 0.15,
  noPrice: 0.85,
  spread: 0.03,
  liquidity: 50000,
  expiryTime: "2025-12-31T00:00:00Z",
  timeToExpiryHours: 1000,
  fetchedAt: new Date().toISOString(),
  shortlisted: false,
  manualStatus: "unreviewed",
  hidden: false,
  url: "https://polymarket.com/event/test",
  scoreTotal: 42,
  scoreGrade: "D",
  scorePrice: 6,
  scoreSpread: 4,
  scoreExpiry: 0,
  scoreLiquidity: 12,
  scoreMarketType: 5,
  scoreCorrelationPenalty: 0,
  inferredType: "other",
  clusters: [],
  scoreNotes: ["NO price low (0.80–0.85), higher risk"],
};

describe("MarketTable", () => {
  beforeEach(() => {
    pushMock.mockClear();
  });

  it("renders empty state when no items", () => {
    render(<MarketTable items={[]} total={0} source="live" />);
    expect(screen.getByText("No markets found")).toBeInTheDocument();
    expect(
      screen.getByText(/Click "Fetch Markets" to pull data from Polymarket/),
    ).toBeInTheDocument();
  });

  it("renders table with market data", () => {
    render(
      <MarketTable items={[sampleItem]} total={1} source="live" />,
    );
    expect(screen.getByText("Will X happen by 2025?")).toBeInTheDocument();
    expect(screen.getByText("Politics")).toBeInTheDocument();
    expect(screen.getByText("0.15")).toBeInTheDocument();
    expect(screen.getByText("0.85")).toBeInTheDocument();
    expect(screen.getByText("3.0\u00A2")).toBeInTheDocument();
    expect(screen.getByText("$50K")).toBeInTheDocument();
  });

  it("renders shortlist star", () => {
    render(
      <MarketTable items={[sampleItem]} total={1} source="live" />,
    );
    const starBtn = screen.getByTitle("Add to shortlist");
    expect(starBtn).toBeInTheDocument();
    expect(starBtn.textContent).toBe("\u2606");
  });

  it("renders active shortlist star when shortlisted", () => {
    const shortlistedItem = { ...sampleItem, shortlisted: true };
    render(
      <MarketTable items={[shortlistedItem]} total={1} source="live" />,
    );
    const starBtn = screen.getByTitle("Remove from shortlist");
    expect(starBtn.textContent).toBe("\u2605");
  });

  it("renders status emoji with title for full label", () => {
    render(
      <MarketTable items={[sampleItem]} total={1} source="live" />,
    );
    // Status cell shows a single emoji/glyph with the full label as a title attribute
    expect(screen.getByTitle("Unreviewed")).toBeInTheDocument();
  });

  it("renders Polymarket link", () => {
    render(
      <MarketTable items={[sampleItem]} total={1} source="live" />,
    );
    const link = screen.getByText("Open →");
    expect(link).toHaveAttribute(
      "href",
      "https://polymarket.com/event/test",
    );
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("renders detail link on title", () => {
    render(
      <MarketTable items={[sampleItem]} total={1} source="live" />,
    );
    const titleLink = screen.getByText("Will X happen by 2025?");
    expect(titleLink.closest("a")).toHaveAttribute(
      "href",
      "/markets/market-1?source=live",
    );
  });

  it("renders pagination when total exceeds page size", () => {
    render(
      <MarketTable items={[sampleItem]} total={100} source="live" />,
    );
    expect(screen.getByText("Prev")).toBeInTheDocument();
    expect(screen.getByText("Next")).toBeInTheDocument();
    expect(screen.getByText(/page 1 of 2/)).toBeInTheDocument();
  });

  it("displays future expiry as a date, not relative time (regression)", () => {
    // Regression: formatRelativeTime on future dates showed "just now"
    const futureItem = {
      ...sampleItem,
      expiryTime: "2027-06-15T12:00:00Z",
      timeToExpiryHours: 10000,
    };
    render(
      <MarketTable items={[futureItem]} total={1} source="live" />,
    );
    // formatExpiryDate renders "Jun 15, 2027" — NOT "just now"
    expect(screen.getByText(/Jun.*15.*2027/)).toBeInTheDocument();
  });

  it("renders category pill from tag-derived category (regression)", () => {
    // Regression: Polymarket API returns null category; derived from tags
    const itemWithCategory = { ...sampleItem, category: "Geopolitics" };
    render(
      <MarketTable items={[itemWithCategory]} total={1} source="live" />,
    );
    expect(screen.getByText("Geopolitics")).toBeInTheDocument();
  });

  it("toggles shortlist on click", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true });
    const user = userEvent.setup();

    render(
      <MarketTable items={[sampleItem]} total={1} source="live" />,
    );
    const starBtn = screen.getByTitle("Add to shortlist");
    await user.click(starBtn);

    expect(global.fetch).toHaveBeenCalledWith(
      "/api/markets/market-1/review",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ shortlisted: true, source: "live" }),
      }),
    );
  });
});
