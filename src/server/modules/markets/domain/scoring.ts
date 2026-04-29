export type MarketType =
  | "geopolitics_tail"
  | "diplomacy"
  | "election"
  | "finance"
  | "sports"
  | "weather"
  | "transit_data"
  | "other";

export type ScoreGrade = "A" | "B" | "C" | "D" | "F";

export interface ScoreBreakdown {
  total: number;
  grade: ScoreGrade;
  price: number;
  spread: number;
  expiry: number;
  liquidity: number;
  marketType: number;
  correlationPenalty: number;
  inferredType: MarketType;
  clusters: string[];
  notes: string[];
}

export interface ScoringInput {
  title: string;
  category: string | null;
  noPrice: number | null;
  spread: number | null;
  liquidity: number | null;
  timeToExpiryHours: number | null;
}

export interface ClusterContext {
  clusterCounts: Record<string, number>;
}
