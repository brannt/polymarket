export type MarketSource = "live" | "mock";

export type ManualStatus =
  | "unreviewed"
  | "reviewing"
  | "candidate"
  | "maybe"
  | "avoid"
  | "traded_manually";

export type SortField =
  | "title"
  | "yesPrice"
  | "noPrice"
  | "liquidity"
  | "spread"
  | "expiryTime"
  | "fetchedAt"
  | "score";

export type SortDir = "asc" | "desc";

export type ScoreGrade = "A" | "B" | "C" | "D" | "F";

export type MarketTypeLabel =
  | "geopolitics_tail"
  | "diplomacy"
  | "election"
  | "finance"
  | "sports"
  | "weather"
  | "transit_data"
  | "other";

export interface MarketListItem {
  marketId: string;
  eventId: string | null;
  source: MarketSource;
  title: string;
  category: string | null;
  tags: string[];
  yesPrice: number | null;
  noPrice: number | null;
  spread: number | null;
  liquidity: number | null;
  expiryTime: string | null;
  timeToExpiryHours: number | null;
  fetchedAt: string;
  shortlisted: boolean;
  manualStatus: ManualStatus;
  hidden: boolean;
  url: string | null;
  scoreTotal: number;
  scoreGrade: ScoreGrade;
  scorePrice: number;
  scoreSpread: number;
  scoreExpiry: number;
  scoreLiquidity: number;
  scoreMarketType: number;
  scoreCorrelationPenalty: number;
  inferredType: MarketTypeLabel;
  clusters: string[];
  scoreNotes: string[];
}

export interface FetchRunInfo {
  id: number;
  status: "running" | "success" | "failed";
  startedAt: string;
  completedAt: string | null;
  marketCount: number;
  warningCount: number;
  warnings: Array<{ code: string; message: string }>;
  errorText: string | null;
}

export interface MarketListData {
  items: MarketListItem[];
  total: number;
  source: MarketSource;
  fetchRunId: number | null;
  lastFetchRun: FetchRunInfo | null;
}

export interface FetchResponse {
  fetchRunId: number;
  status: string;
  marketCount: number;
  startedAt: string;
  completedAt: string | null;
  warningCount: number;
  warnings: Array<{ code: string; message: string }>;
}

export const MANUAL_STATUS_LABELS: Record<ManualStatus, string> = {
  unreviewed: "Unreviewed",
  reviewing: "Reviewing",
  candidate: "Candidate",
  maybe: "Maybe",
  avoid: "Avoid",
  traded_manually: "Traded",
};

export const MANUAL_STATUS_EMOJI: Record<ManualStatus, string> = {
  unreviewed: "·",
  reviewing: "👀",
  candidate: "🎯",
  maybe: "🤔",
  avoid: "🚫",
  traded_manually: "💰",
};

export const SORT_FIELDS: Array<{ value: SortField; label: string }> = [
  { value: "score", label: "Score" },
  { value: "noPrice", label: "NO Price" },
  { value: "yesPrice", label: "YES Price" },
  { value: "spread", label: "Spread" },
  { value: "liquidity", label: "Liquidity" },
  { value: "expiryTime", label: "Expiry" },
  { value: "title", label: "Title" },
];

export const MARKET_TYPE_DISPLAY: Record<MarketTypeLabel, string> = {
  geopolitics_tail: "Geopolitics",
  diplomacy: "Diplomacy",
  election: "Election",
  finance: "Finance",
  sports: "Sports",
  weather: "Weather",
  transit_data: "Transit/Data",
  other: "Other",
};

export const GRADE_OPTIONS: ScoreGrade[] = ["A", "B", "C", "D", "F"];
