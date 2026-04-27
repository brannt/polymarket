import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MarketDetailView } from "../../../src/features/market-detail/components/market-detail-view";
import type { MarketDetailData } from "../../../src/features/market-detail/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

const sampleData: MarketDetailData = {
  market: {
    marketId: "market-abc",
    source: "live",
    title: "Will the President resign?",
    description: "Resolves YES if the president resigns before end of term.",
    category: "Politics",
    tags: ["government", "executive"],
    outcomes: [
      { label: "Yes", price: 0.12, tokenId: "tok-yes-123" },
      { label: "No", price: 0.88, tokenId: "tok-no-456" },
    ],
    yesPrice: 0.12,
    noPrice: 0.88,
    bestBid: 0.87,
    bestAsk: 0.89,
    spread: 0.02,
    liquidity: 150000,
    volume: 500000,
    expiryTime: "2025-12-31T00:00:00Z",
    status: "active",
    url: "https://polymarket.com/event/resign",
    fetchedAt: new Date().toISOString(),
    rawPayloadJson: '{"id": "market-abc", "title": "test"}',
  },
  review: {
    shortlisted: false,
    hidden: false,
    manualStatus: "unreviewed",
    notes: "",
    userTags: [],
  },
};

describe("MarketDetailView", () => {
  it("renders market title", () => {
    render(<MarketDetailView data={sampleData} />);
    expect(screen.getByText("Will the President resign?")).toBeInTheDocument();
  });

  it("renders category and tags", () => {
    render(<MarketDetailView data={sampleData} />);
    expect(screen.getByText("Politics")).toBeInTheDocument();
    expect(screen.getByText("government")).toBeInTheDocument();
    expect(screen.getByText("executive")).toBeInTheDocument();
  });

  it("renders market stats", () => {
    render(<MarketDetailView data={sampleData} />);
    // Prices appear in both stats grid and outcomes table, so use getAllByText
    expect(screen.getAllByText("0.12").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("0.88").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("2.0\u00A2")).toBeInTheDocument(); // Spread
    expect(screen.getByText("$150K")).toBeInTheDocument(); // Liquidity
    expect(screen.getByText("$500K")).toBeInTheDocument(); // Volume
  });

  it("renders description", () => {
    render(<MarketDetailView data={sampleData} />);
    expect(
      screen.getByText("Resolves YES if the president resigns before end of term."),
    ).toBeInTheDocument();
  });

  it("renders outcomes table", () => {
    render(<MarketDetailView data={sampleData} />);
    expect(screen.getByText("Yes")).toBeInTheDocument();
    expect(screen.getByText("No")).toBeInTheDocument();
  });

  it("renders Polymarket link", () => {
    render(<MarketDetailView data={sampleData} />);
    const link = screen.getByText(/Open in Polymarket/);
    expect(link).toHaveAttribute("href", "https://polymarket.com/event/resign");
  });

  it("renders back link", () => {
    render(<MarketDetailView data={sampleData} />);
    const backLink = screen.getByText(/Back to markets/);
    expect(backLink).toHaveAttribute("href", "/?source=live");
  });

  it("renders shortlist toggle", () => {
    render(<MarketDetailView data={sampleData} />);
    expect(screen.getByTitle("Add to shortlist")).toBeInTheDocument();
  });

  it("renders manual status select", () => {
    render(<MarketDetailView data={sampleData} />);
    const select = screen.getByDisplayValue("Unreviewed");
    expect(select).toBeInTheDocument();
  });

  it("renders notes textarea", () => {
    render(<MarketDetailView data={sampleData} />);
    expect(
      screen.getByPlaceholderText("Add personal notes about this market..."),
    ).toBeInTheDocument();
  });

  it("renders suggested tags", () => {
    render(<MarketDetailView data={sampleData} />);
    expect(screen.getByText("+ geopolitics")).toBeInTheDocument();
    expect(screen.getByText("+ tail_risk")).toBeInTheDocument();
  });

  it("renders raw JSON toggle", () => {
    render(<MarketDetailView data={sampleData} />);
    expect(screen.getByText(/Raw JSON/)).toBeInTheDocument();
  });

  it("toggles shortlist on click", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true });
    const user = userEvent.setup();

    render(<MarketDetailView data={sampleData} />);
    await user.click(screen.getByTitle("Add to shortlist"));

    expect(global.fetch).toHaveBeenCalledWith(
      "/api/markets/market-abc/review",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ shortlisted: true, source: "live" }),
      }),
    );
  });

  it("expands raw JSON on click", async () => {
    const user = userEvent.setup();
    render(<MarketDetailView data={sampleData} />);

    await user.click(screen.getByText(/Raw JSON/));

    // JSON should be visible after toggle
    expect(screen.getByText(/"id": "market-abc"/)).toBeInTheDocument();
  });

  it("allows adding a user tag", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true });
    const user = userEvent.setup();

    render(<MarketDetailView data={sampleData} />);
    const input = screen.getByPlaceholderText("Add tag...");
    await user.type(input, "my_tag{Enter}");

    expect(global.fetch).toHaveBeenCalledWith(
      "/api/markets/market-abc/review",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ userTags: ["my_tag"], source: "live" }),
      }),
    );
  });

  it("allows changing manual status", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true });
    const user = userEvent.setup();

    render(<MarketDetailView data={sampleData} />);
    const select = screen.getByDisplayValue("Unreviewed");
    await user.selectOptions(select, "candidate");

    expect(global.fetch).toHaveBeenCalledWith(
      "/api/markets/market-abc/review",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ manualStatus: "candidate", source: "live" }),
      }),
    );
  });
});
