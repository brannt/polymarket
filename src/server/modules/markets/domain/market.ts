export type MarketSource = "live" | "mock";

export type ManualStatus =
  | "unreviewed"
  | "reviewing"
  | "candidate"
  | "maybe"
  | "avoid"
  | "traded_manually";

export const MANUAL_STATUS_VALUES: readonly ManualStatus[] = [
  "unreviewed",
  "reviewing",
  "candidate",
  "maybe",
  "avoid",
  "traded_manually",
] as const;

export interface MarketOutcome {
  label: string;
  tokenId?: string | null;
  price?: number | null;
}

export interface MarketRecord {
  marketId: string;
  source: MarketSource;
  eventId?: string | null;
  title: string;
  description?: string | null;
  category?: string | null;
  tags: string[];
  labels: string[];
  outcomes: MarketOutcome[];
  yesPrice?: number | null;
  noPrice?: number | null;
  bestBid?: number | null;
  bestAsk?: number | null;
  spread?: number | null;
  liquidity?: number | null;
  volume?: number | null;
  expiryTime?: string | null;
  status: string;
  url?: string | null;
  fetchedAt: string;
  lastSeenFetchRunId: number;
  rawPayloadJson: string;
}

export interface MarketReview {
  source: MarketSource;
  marketId: string;
  shortlisted: boolean;
  hidden: boolean;
  manualStatus: ManualStatus;
  notes: string;
  userTags: string[];
  updatedAt: string;
}

export interface ScreenerSettings {
  includedCategories: string[];
  excludedCategories: string[];
  preferredNoMin: number;
  preferredNoMax: number;
  preferredYesMin: number;
  preferredYesMax: number;
  minLiquidity?: number | null;
  maxSpread?: number | null;
  minHoursToExpiry?: number | null;
  maxHoursToExpiry?: number | null;
}

export interface FetchWarning {
  code: string;
  message: string;
  context?: Record<string, string | number | boolean | null>;
}

export type FetchRunStatus = "running" | "success" | "failed";

export interface FetchRun {
  id: number;
  source: MarketSource;
  status: FetchRunStatus;
  startedAt: string;
  completedAt?: string | null;
  marketCount: number;
  warningCount: number;
  warnings: FetchWarning[];
  errorText?: string | null;
  requestParamsJson: string;
}

export interface MarketWithReview extends MarketRecord {
  review: MarketReview;
}

export interface ReviewPatch {
  source: MarketSource;
  marketId: string;
  shortlisted?: boolean;
  hidden?: boolean;
  manualStatus?: ManualStatus;
  notes?: string;
  userTags?: string[];
}
