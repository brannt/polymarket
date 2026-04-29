import type { MarketType } from "./scoring";

/**
 * Centralized scoring configuration.
 * Adjust thresholds, weights, and keyword maps here to tune
 * the scoring model without touching core logic.
 */

// --- Price scoring (NO price) ---
// Strategy prefers buying NO in the ~0.88–0.95 range.

export interface PriceRange {
  min: number;
  max: number;
  score: number;
  label: string;
}

export const PRICE_RANGES: PriceRange[] = [
  { min: 0.90, max: 0.95, score: 25, label: "NO price in optimal 0.90–0.95 zone" },
  { min: 0.88, max: 0.90, score: 20, label: "NO price in good 0.88–0.90 zone" },
  { min: 0.85, max: 0.88, score: 12, label: "NO price in acceptable 0.85–0.88 zone" },
  { min: 0.95, max: 0.97, score: 10, label: "NO price slightly high (0.95–0.97), less upside" },
  { min: 0.97, max: 1.00, score: 5, label: "NO price very high (>0.97), minimal upside" },
  { min: 0.80, max: 0.85, score: 6, label: "NO price low (0.80–0.85), higher risk" },
];

export const PRICE_DEFAULT_SCORE = 0;
export const PRICE_DEFAULT_LABEL = "NO price outside preferred range";

// --- Spread scoring ---
// Tighter spreads are much better for execution.

export interface SpreadThreshold {
  max: number;
  score: number;
  label: string;
}

export const SPREAD_THRESHOLDS: SpreadThreshold[] = [
  { max: 0.005, score: 20, label: "Excellent spread <= 0.005" },
  { max: 0.01, score: 16, label: "Tight spread <= 0.01" },
  { max: 0.02, score: 10, label: "Moderate spread <= 0.02" },
  { max: 0.03, score: 4, label: "Wide spread <= 0.03" },
];

export const SPREAD_DEFAULT_SCORE = 0;
export const SPREAD_DEFAULT_LABEL = "Wide spread > 0.03";

// --- Expiry scoring ---
// Nearer expiry preferred for capital turnover.

export interface ExpiryThreshold {
  maxHours: number;
  score: number;
  label: string;
}

export const EXPIRY_THRESHOLDS: ExpiryThreshold[] = [
  { maxHours: 72, score: 20, label: "Expiry within 3 days — excellent turnover" },
  { maxHours: 120, score: 16, label: "Expiry within 5 days — very good" },
  { maxHours: 240, score: 10, label: "Expiry within 10 days — acceptable" },
  { maxHours: 336, score: 5, label: "Expiry within 14 days — slower turnover" },
];

export const EXPIRY_DEFAULT_SCORE = 0;
export const EXPIRY_DEFAULT_LABEL = "Expiry beyond 14 days — slow turnover";

// --- Liquidity scoring ---
// Higher liquidity means realistic entry/exit.

export interface LiquidityThreshold {
  min: number;
  score: number;
  label: string;
}

export const LIQUIDITY_THRESHOLDS: LiquidityThreshold[] = [
  { min: 100_000, score: 15, label: "Excellent liquidity >= $100K" },
  { min: 50_000, score: 12, label: "Good liquidity >= $50K" },
  { min: 20_000, score: 8, label: "Moderate liquidity >= $20K" },
  { min: 10_000, score: 4, label: "Low liquidity >= $10K" },
];

export const LIQUIDITY_DEFAULT_SCORE = 0;
export const LIQUIDITY_DEFAULT_LABEL = "Very low liquidity < $10K";

// --- Market type scoring ---
// Reward tail-event / geopolitical markets, penalize unsuitable categories.

export const MARKET_TYPE_SCORES: Record<MarketType, number> = {
  geopolitics_tail: 20,
  transit_data: 12,
  diplomacy: 8,
  other: 5,
  election: -10,
  finance: -15,
  sports: -20,
  weather: -20,
};

export const MARKET_TYPE_LABELS: Record<MarketType, string> = {
  geopolitics_tail: "Geopolitical tail event — ideal for strategy",
  transit_data: "Transit/data market — moderate fit",
  diplomacy: "Diplomacy market — can happen unexpectedly",
  other: "Unclassified market type",
  election: "Election market — penalty applied",
  finance: "Finance/price market — penalty applied",
  sports: "Sports market — penalty applied",
  weather: "Weather market — penalty applied",
};

// --- Market type classification keywords ---
// Checked in priority order (first match wins).

export interface TypeClassification {
  type: MarketType;
  categories: string[];
  keywords: string[];
}

export const TYPE_CLASSIFICATIONS: TypeClassification[] = [
  {
    type: "sports",
    categories: ["sports"],
    keywords: [
      "championship", "league", "tournament", "playoff",
      "super bowl", "world series", "nba ", "nfl ", "mlb ", "nhl ",
      "premier league", "champions league", "world cup", "olympics",
      "grand slam", "ufc ", "boxing",
    ],
  },
  {
    type: "weather",
    categories: ["weather", "climate"],
    keywords: [
      "hurricane", "tornado", "earthquake", "flood",
      "temperature", "rainfall", "storm", "wildfire",
      "typhoon", "drought", "blizzard", "cyclone",
    ],
  },
  {
    type: "finance",
    categories: ["finance", "crypto", "economics"],
    keywords: [
      "hit $", "price of", "bitcoin", "ethereum", "crypto",
      "stock market", "market cap", "gdp ", "inflation ",
      "interest rate", "federal reserve", "treasury yield",
      "gas hit", "oil price", "crude oil", "s&p ", "nasdaq",
      "dow jones", "gold price", "silver price",
    ],
  },
  {
    type: "election",
    categories: ["elections"],
    keywords: [
      "election", "win at least one seat", "win at least",
      "ballot", "parliamentary", "gubernatorial", "midterm",
      "win the ", "wins the ", "presidential race",
      "senate race", "house race", "primary",
    ],
  },
  {
    type: "transit_data",
    categories: [],
    keywords: [
      "ships transit", "vessels transit", "passage through",
      "strait of", "ships pass", "transit the",
      "cargo through", "tankers through",
    ],
  },
  {
    type: "geopolitics_tail",
    categories: ["geopolitics", "conflict", "world"],
    keywords: [
      "military action", "military strike", "conduct military",
      "airstrike", "air strike", "missile strike",
      "nuclear", "closure", "blockade", "shutdown",
      "assassination", "assassinate", "coup ", "overthrow",
      "invade", "invasion", "declare war", "act of war",
      "bomb ", "bombing", "naval strike", "deploy troops",
      "ceasefire", "withdraw", "escalat", "retaliat",
      "shoot down", "attack against", "attack on",
      "sanctions on", "seize", "capture",
    ],
  },
  {
    type: "diplomacy",
    categories: [],
    keywords: [
      "diplomatic", "meeting", "talks", "negotiate",
      "treaty", "agreement", "summit", "meet with",
      "speak with", "call with", "bilateral",
      "peace deal", "peace agreement",
    ],
  },
];

// --- Cluster keywords ---
// Markets can belong to multiple clusters.

export const CLUSTER_KEYWORDS: Record<string, string[]> = {
  iran: ["iran", "iranian", "tehran", "irgc", "khamenei", "rouhani"],
  us_iran: ["us ", "iran", "united states", "american"],
  hormuz: ["hormuz", "strait of hormuz"],
  israel_iran: ["israel", "iran"],
  israel: ["israel", "israeli", "idf", "netanyahu", "gaza", "hamas", "hezbollah"],
  russia_ukraine: ["russia", "ukraine", "russian", "ukrainian", "kyiv", "moscow", "crimea", "donbas"],
  china_taiwan: ["china", "taiwan", "chinese", "taipei", "beijing"],
  north_korea: ["north korea", "pyongyang", "kim jong"],
  trump_people: ["trump", "vance", "cabinet", "secretary of", "advisor"],
  energy: ["oil", "gas price", "opec", "energy", "crude", "petroleum", "pipeline"],
  middle_east: ["middle east", "syria", "iraq", "yemen", "houthi", "lebanon", "saudi"],
  elections_cluster: ["election", "vote", "ballot", "seat", "seats"],
};

// --- Cluster penalty ---
// Penalize when too many markets in the same cluster.

export interface ClusterPenaltyThreshold {
  minCount: number;
  penalty: number;
}

export const CLUSTER_PENALTY_THRESHOLDS: ClusterPenaltyThreshold[] = [
  { minCount: 8, penalty: 12 },
  { minCount: 5, penalty: 7 },
  { minCount: 3, penalty: 3 },
];

export const MAX_CLUSTER_PENALTY = 15;

// --- Grade thresholds ---

export const GRADE_THRESHOLDS = {
  A: 80,
  B: 65,
  C: 50,
  D: 35,
} as const;

// --- Quick filter presets ---

export const CORE_STRATEGY_PRESET = {
  noMin: 0.88,
  noMax: 0.95,
  maxSpread: 0.01,
  maxHoursToExpiry: 240,
  excludeMarketTypes: ["election", "finance", "sports", "weather"] as MarketType[],
};

export const SHORT_TERM_PRESET = {
  maxHoursToExpiry: 168,
};
