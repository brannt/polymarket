import type {
  ClusterContext,
  MarketType,
  ScoreBreakdown,
  ScoreGrade,
  ScoringInput,
} from "../domain/scoring";
import {
  PRICE_RANGES,
  PRICE_DEFAULT_SCORE,
  PRICE_DEFAULT_LABEL,
  SPREAD_THRESHOLDS,
  SPREAD_DEFAULT_SCORE,
  SPREAD_DEFAULT_LABEL,
  EXPIRY_THRESHOLDS,
  EXPIRY_DEFAULT_SCORE,
  EXPIRY_DEFAULT_LABEL,
  LIQUIDITY_THRESHOLDS,
  LIQUIDITY_DEFAULT_SCORE,
  LIQUIDITY_DEFAULT_LABEL,
  MARKET_TYPE_SCORES,
  MARKET_TYPE_LABELS,
  TYPE_CLASSIFICATIONS,
  CLUSTER_KEYWORDS,
  CLUSTER_PENALTY_THRESHOLDS,
  MAX_CLUSTER_PENALTY,
  GRADE_THRESHOLDS,
} from "../domain/scoring-config";

// --- Helpers ---

function hasAnyKeyword(text: string, keywords: string[]): boolean {
  for (const kw of keywords) {
    if (text.includes(kw)) return true;
  }
  return false;
}

// --- Market type classification ---

export function classifyMarketType(
  title: string,
  category: string | null,
): MarketType {
  const t = title.toLowerCase();
  const c = (category ?? "").toLowerCase();

  for (const rule of TYPE_CLASSIFICATIONS) {
    if (rule.categories.length > 0 && rule.categories.some((cat) => c.includes(cat))) {
      return rule.type;
    }
    if (hasAnyKeyword(t, rule.keywords)) {
      return rule.type;
    }
  }

  return "other";
}

// --- Cluster detection ---

export function detectClusters(title: string): string[] {
  const t = title.toLowerCase();
  const matched: string[] = [];

  for (const [cluster, keywords] of Object.entries(CLUSTER_KEYWORDS)) {
    if (hasAnyKeyword(t, keywords)) {
      matched.push(cluster);
    }
  }

  return matched;
}

// --- Build cluster context across a set of markets ---

export function buildClusterContext(items: ScoringInput[]): ClusterContext {
  const counts: Record<string, number> = {};

  for (const item of items) {
    const clusters = detectClusters(item.title);
    for (const c of clusters) {
      counts[c] = (counts[c] ?? 0) + 1;
    }
  }

  return { clusterCounts: counts };
}

// --- Individual score components ---

export function scorePrice(noPrice: number | null): { score: number; note: string } {
  if (noPrice == null) {
    return { score: 0, note: "No NO price available" };
  }

  for (const range of PRICE_RANGES) {
    if (noPrice >= range.min && noPrice < range.max) {
      return { score: range.score, note: range.label };
    }
  }
  // Check exact upper bound of last range
  const lastRange = PRICE_RANGES.find((r) => r.max === 1.0);
  if (lastRange && noPrice >= lastRange.min && noPrice <= lastRange.max) {
    return { score: lastRange.score, note: lastRange.label };
  }

  return { score: PRICE_DEFAULT_SCORE, note: PRICE_DEFAULT_LABEL };
}

export function scoreSpread(spread: number | null): { score: number; note: string } {
  if (spread == null) {
    return { score: 0, note: "No spread data available" };
  }

  for (const threshold of SPREAD_THRESHOLDS) {
    if (spread <= threshold.max) {
      return { score: threshold.score, note: threshold.label };
    }
  }

  return { score: SPREAD_DEFAULT_SCORE, note: SPREAD_DEFAULT_LABEL };
}

export function scoreExpiry(
  timeToExpiryHours: number | null,
): { score: number; note: string } {
  if (timeToExpiryHours == null) {
    return { score: 0, note: "No expiry data available" };
  }

  for (const threshold of EXPIRY_THRESHOLDS) {
    if (timeToExpiryHours <= threshold.maxHours) {
      return { score: threshold.score, note: threshold.label };
    }
  }

  return { score: EXPIRY_DEFAULT_SCORE, note: EXPIRY_DEFAULT_LABEL };
}

export function scoreLiquidity(liquidity: number | null): { score: number; note: string } {
  if (liquidity == null) {
    return { score: 0, note: "No liquidity data available" };
  }

  for (const threshold of LIQUIDITY_THRESHOLDS) {
    if (liquidity >= threshold.min) {
      return { score: threshold.score, note: threshold.label };
    }
  }

  return { score: LIQUIDITY_DEFAULT_SCORE, note: LIQUIDITY_DEFAULT_LABEL };
}

export function scoreMarketType(
  inferredType: MarketType,
): { score: number; note: string } {
  const score = MARKET_TYPE_SCORES[inferredType];
  const note = MARKET_TYPE_LABELS[inferredType];
  return { score, note };
}

export function computeCorrelationPenalty(
  clusters: string[],
  ctx: ClusterContext,
): { penalty: number; notes: string[] } {
  let totalPenalty = 0;
  const notes: string[] = [];

  for (const cluster of clusters) {
    const count = ctx.clusterCounts[cluster] ?? 0;

    for (const threshold of CLUSTER_PENALTY_THRESHOLDS) {
      if (count >= threshold.minCount) {
        totalPenalty += threshold.penalty;
        notes.push(`Part of crowded cluster: ${cluster} (${count} markets)`);
        break;
      }
    }
  }

  const capped = Math.min(totalPenalty, MAX_CLUSTER_PENALTY);
  return { penalty: capped, notes };
}

// --- Grade assignment ---

export function assignGrade(total: number): ScoreGrade {
  if (total >= GRADE_THRESHOLDS.A) return "A";
  if (total >= GRADE_THRESHOLDS.B) return "B";
  if (total >= GRADE_THRESHOLDS.C) return "C";
  if (total >= GRADE_THRESHOLDS.D) return "D";
  return "F";
}

// --- Compute full score for a single market ---

export function computeMarketScore(
  input: ScoringInput,
  ctx: ClusterContext,
): ScoreBreakdown {
  const inferredType = classifyMarketType(input.title, input.category);
  const clusters = detectClusters(input.title);

  const priceResult = scorePrice(input.noPrice);
  const spreadResult = scoreSpread(input.spread);
  const expiryResult = scoreExpiry(input.timeToExpiryHours);
  const liquidityResult = scoreLiquidity(input.liquidity);
  const typeResult = scoreMarketType(inferredType);
  const correlationResult = computeCorrelationPenalty(clusters, ctx);

  const rawTotal =
    priceResult.score +
    spreadResult.score +
    expiryResult.score +
    liquidityResult.score +
    typeResult.score -
    correlationResult.penalty;

  const total = Math.max(0, Math.min(100, rawTotal));
  const grade = assignGrade(total);

  const notes = [
    priceResult.note,
    spreadResult.note,
    expiryResult.note,
    liquidityResult.note,
    typeResult.note,
    ...correlationResult.notes,
  ];

  return {
    total,
    grade,
    price: priceResult.score,
    spread: spreadResult.score,
    expiry: expiryResult.score,
    liquidity: liquidityResult.score,
    marketType: typeResult.score,
    correlationPenalty: correlationResult.penalty,
    inferredType,
    clusters,
    notes,
  };
}

// --- Score a batch of markets with shared cluster context ---

export function scoreMarkets(items: ScoringInput[]): ScoreBreakdown[] {
  const ctx = buildClusterContext(items);
  return items.map((item) => computeMarketScore(item, ctx));
}
