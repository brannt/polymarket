export type MarketSource = "live" | "mock";

export type ManualStatus =
  | "unreviewed"
  | "reviewing"
  | "candidate"
  | "maybe"
  | "avoid"
  | "traded_manually";

export interface MarketOutcome {
  label: string;
  tokenId?: string | null;
  price?: number | null;
}

export interface MarketDetail {
  marketId: string;
  source: MarketSource;
  title: string;
  description: string | null;
  category: string | null;
  tags: string[];
  outcomes: MarketOutcome[];
  yesPrice: number | null;
  noPrice: number | null;
  bestBid: number | null;
  bestAsk: number | null;
  spread: number | null;
  liquidity: number | null;
  volume: number | null;
  expiryTime: string | null;
  status: string;
  url: string | null;
  fetchedAt: string;
  rawPayloadJson: string;
}

export interface MarketReview {
  shortlisted: boolean;
  hidden: boolean;
  manualStatus: ManualStatus;
  notes: string;
  userTags: string[];
}

export interface MarketDetailData {
  market: MarketDetail;
  review: MarketReview;
}

export const MANUAL_STATUS_OPTIONS: Array<{
  value: ManualStatus;
  label: string;
}> = [
  { value: "unreviewed", label: "Unreviewed" },
  { value: "reviewing", label: "Reviewing" },
  { value: "candidate", label: "Candidate" },
  { value: "maybe", label: "Maybe" },
  { value: "avoid", label: "Avoid" },
  { value: "traded_manually", label: "Traded Manually" },
];

export const SUGGESTED_TAGS = [
  "geopolitics",
  "elections",
  "crowded_yes",
  "tail_risk",
  "good_liquidity",
  "bad_execution",
];
