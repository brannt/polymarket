import { describe, it, expect } from "vitest";
import {
  classifyMarketType,
  detectClusters,
  scorePrice,
  scoreSpread,
  scoreExpiry,
  scoreLiquidity,
  scoreMarketType,
  computeCorrelationPenalty,
  assignGrade,
  computeMarketScore,
  scoreMarkets,
} from "../../../src/server/modules/markets/application/scoring-service";
import type { ScoringInput, ClusterContext } from "../../../src/server/modules/markets/domain/scoring";

// --- Helpers ---

function makeInput(overrides?: Partial<ScoringInput>): ScoringInput {
  return {
    title: "Will another country conduct military action against Iran by April 30, 2026?",
    category: "Geopolitics",
    noPrice: 0.92,
    spread: 0.008,
    liquidity: 75000,
    timeToExpiryHours: 96,
    ...overrides,
  };
}

// --- classifyMarketType ---

describe("classifyMarketType", () => {
  it("classifies geopolitical tail events", () => {
    expect(
      classifyMarketType(
        "Will another country conduct military action against Iran by April 30, 2026?",
        "Geopolitics",
      ),
    ).toBe("geopolitics_tail");
  });

  it("classifies diplomacy markets", () => {
    expect(
      classifyMarketType(
        "US x Iran diplomatic meeting by April 24, 2026?",
        null,
      ),
    ).toBe("diplomacy");
  });

  it("classifies election markets", () => {
    expect(
      classifyMarketType(
        "Will Velichie win at least one seat in the 2026 elections?",
        null,
      ),
    ).toBe("election");
  });

  it("classifies election markets by category", () => {
    expect(
      classifyMarketType(
        "Will party X win?",
        "Elections",
      ),
    ).toBe("election");
  });

  it("classifies finance markets", () => {
    expect(
      classifyMarketType(
        "Will gas hit $4.25 by April 30?",
        null,
      ),
    ).toBe("finance");
  });

  it("classifies transit/data markets", () => {
    expect(
      classifyMarketType(
        "Will 150 or more ships transit the Strait of Hormuz in April 2026?",
        null,
      ),
    ).toBe("transit_data");
  });

  it("classifies sports markets by category", () => {
    expect(
      classifyMarketType(
        "Will team X win the game?",
        "Sports",
      ),
    ).toBe("sports");
  });

  it("classifies weather markets by keyword", () => {
    expect(
      classifyMarketType(
        "Will a hurricane make landfall in Florida by June?",
        null,
      ),
    ).toBe("weather");
  });

  it("defaults to 'other' for unclassifiable titles", () => {
    expect(
      classifyMarketType(
        "Will XYZ happen by December?",
        null,
      ),
    ).toBe("other");
  });

  it("diplomacy is weaker than geopolitics_tail", () => {
    const geoType = classifyMarketType(
      "Will another country conduct military action against Iran?",
      null,
    );
    const diploType = classifyMarketType(
      "US x Iran diplomatic meeting by April 24?",
      null,
    );
    expect(geoType).toBe("geopolitics_tail");
    expect(diploType).toBe("diplomacy");
  });
});

// --- detectClusters ---

describe("detectClusters", () => {
  it("detects iran cluster", () => {
    const clusters = detectClusters("Will another country conduct military action against Iran?");
    expect(clusters).toContain("iran");
  });

  it("detects multiple clusters for iran-related markets", () => {
    const clusters = detectClusters("US sanctions on Iran oil exports");
    expect(clusters).toContain("iran");
    expect(clusters).toContain("energy");
  });

  it("detects hormuz cluster", () => {
    const clusters = detectClusters("Will 150 ships transit the Strait of Hormuz?");
    expect(clusters).toContain("hormuz");
  });

  it("detects russia_ukraine cluster", () => {
    const clusters = detectClusters("Will Russia launch a new offensive in Ukraine?");
    expect(clusters).toContain("russia_ukraine");
  });

  it("returns empty array for unrelated titles", () => {
    const clusters = detectClusters("Will XYZ happen by December?");
    expect(clusters).toEqual([]);
  });
});

// --- scorePrice ---

describe("scorePrice", () => {
  it("gives 25 for optimal zone 0.90-0.95", () => {
    expect(scorePrice(0.92).score).toBe(25);
  });

  it("gives 20 for good zone 0.88-0.90", () => {
    expect(scorePrice(0.89).score).toBe(20);
  });

  it("gives 12 for acceptable zone 0.85-0.88", () => {
    expect(scorePrice(0.86).score).toBe(12);
  });

  it("gives 10 for slightly high 0.95-0.97", () => {
    expect(scorePrice(0.96).score).toBe(10);
  });

  it("gives 5 for very high 0.97-1.00", () => {
    expect(scorePrice(0.98).score).toBe(5);
  });

  it("gives 6 for low 0.80-0.85", () => {
    expect(scorePrice(0.82).score).toBe(6);
  });

  it("gives 0 for out of range", () => {
    expect(scorePrice(0.50).score).toBe(0);
  });

  it("gives 0 for null", () => {
    expect(scorePrice(null).score).toBe(0);
  });

  it("includes a descriptive note", () => {
    expect(scorePrice(0.92).note).toContain("0.90");
  });
});

// --- scoreSpread ---

describe("scoreSpread", () => {
  it("gives 20 for excellent spread <= 0.005", () => {
    expect(scoreSpread(0.003).score).toBe(20);
  });

  it("gives 16 for tight spread <= 0.01", () => {
    expect(scoreSpread(0.008).score).toBe(16);
  });

  it("gives 10 for moderate spread <= 0.02", () => {
    expect(scoreSpread(0.015).score).toBe(10);
  });

  it("gives 4 for wide spread <= 0.03", () => {
    expect(scoreSpread(0.025).score).toBe(4);
  });

  it("gives 0 for very wide spread > 0.03", () => {
    expect(scoreSpread(0.05).score).toBe(0);
  });

  it("gives 0 for null", () => {
    expect(scoreSpread(null).score).toBe(0);
  });
});

// --- scoreExpiry ---

describe("scoreExpiry", () => {
  it("gives 20 for <= 72h", () => {
    expect(scoreExpiry(48).score).toBe(20);
  });

  it("gives 16 for <= 120h", () => {
    expect(scoreExpiry(96).score).toBe(16);
  });

  it("gives 10 for <= 240h", () => {
    expect(scoreExpiry(168).score).toBe(10);
  });

  it("gives 5 for <= 336h", () => {
    expect(scoreExpiry(300).score).toBe(5);
  });

  it("gives 0 for > 336h", () => {
    expect(scoreExpiry(500).score).toBe(0);
  });

  it("gives 0 for null", () => {
    expect(scoreExpiry(null).score).toBe(0);
  });
});

// --- scoreLiquidity ---

describe("scoreLiquidity", () => {
  it("gives 15 for >= 100k", () => {
    expect(scoreLiquidity(150000).score).toBe(15);
  });

  it("gives 12 for >= 50k", () => {
    expect(scoreLiquidity(75000).score).toBe(12);
  });

  it("gives 8 for >= 20k", () => {
    expect(scoreLiquidity(25000).score).toBe(8);
  });

  it("gives 4 for >= 10k", () => {
    expect(scoreLiquidity(12000).score).toBe(4);
  });

  it("gives 0 for < 10k", () => {
    expect(scoreLiquidity(5000).score).toBe(0);
  });

  it("gives 0 for null", () => {
    expect(scoreLiquidity(null).score).toBe(0);
  });
});

// --- scoreMarketType ---

describe("scoreMarketType", () => {
  it("gives +20 for geopolitics_tail", () => {
    expect(scoreMarketType("geopolitics_tail").score).toBe(20);
  });

  it("gives +12 for transit_data", () => {
    expect(scoreMarketType("transit_data").score).toBe(12);
  });

  it("gives +8 for diplomacy", () => {
    expect(scoreMarketType("diplomacy").score).toBe(8);
  });

  it("gives +5 for other", () => {
    expect(scoreMarketType("other").score).toBe(5);
  });

  it("gives -10 for election", () => {
    expect(scoreMarketType("election").score).toBe(-10);
  });

  it("gives -15 for finance", () => {
    expect(scoreMarketType("finance").score).toBe(-15);
  });

  it("gives -20 for sports", () => {
    expect(scoreMarketType("sports").score).toBe(-20);
  });

  it("gives -20 for weather", () => {
    expect(scoreMarketType("weather").score).toBe(-20);
  });

  it("diplomacy scores less than geopolitics_tail", () => {
    expect(scoreMarketType("diplomacy").score).toBeLessThan(
      scoreMarketType("geopolitics_tail").score,
    );
  });
});

// --- computeCorrelationPenalty ---

describe("computeCorrelationPenalty", () => {
  it("returns 0 penalty when cluster has <= 2 markets", () => {
    const ctx: ClusterContext = { clusterCounts: { iran: 2 } };
    const result = computeCorrelationPenalty(["iran"], ctx);
    expect(result.penalty).toBe(0);
  });

  it("returns 3 penalty for cluster with 3-4 markets", () => {
    const ctx: ClusterContext = { clusterCounts: { iran: 4 } };
    const result = computeCorrelationPenalty(["iran"], ctx);
    expect(result.penalty).toBe(3);
  });

  it("returns 7 penalty for cluster with 5-7 markets", () => {
    const ctx: ClusterContext = { clusterCounts: { iran: 6 } };
    const result = computeCorrelationPenalty(["iran"], ctx);
    expect(result.penalty).toBe(7);
  });

  it("returns 12 penalty for cluster with >= 8 markets", () => {
    const ctx: ClusterContext = { clusterCounts: { iran: 9 } };
    const result = computeCorrelationPenalty(["iran"], ctx);
    expect(result.penalty).toBe(12);
  });

  it("caps penalty at MAX_CLUSTER_PENALTY for multiple crowded clusters", () => {
    const ctx: ClusterContext = {
      clusterCounts: { iran: 9, hormuz: 6, middle_east: 10 },
    };
    const result = computeCorrelationPenalty(
      ["iran", "hormuz", "middle_east"],
      ctx,
    );
    expect(result.penalty).toBeLessThanOrEqual(15);
  });

  it("includes notes about crowded clusters", () => {
    const ctx: ClusterContext = { clusterCounts: { iran: 9 } };
    const result = computeCorrelationPenalty(["iran"], ctx);
    expect(result.notes.length).toBeGreaterThan(0);
    expect(result.notes[0]).toContain("iran");
    expect(result.notes[0]).toContain("9 markets");
  });
});

// --- assignGrade ---

describe("assignGrade", () => {
  it("assigns A for >= 80", () => {
    expect(assignGrade(80)).toBe("A");
    expect(assignGrade(95)).toBe("A");
  });

  it("assigns B for 65-79", () => {
    expect(assignGrade(65)).toBe("B");
    expect(assignGrade(79)).toBe("B");
  });

  it("assigns C for 50-64", () => {
    expect(assignGrade(50)).toBe("C");
    expect(assignGrade(64)).toBe("C");
  });

  it("assigns D for 35-49", () => {
    expect(assignGrade(35)).toBe("D");
    expect(assignGrade(49)).toBe("D");
  });

  it("assigns F for < 35", () => {
    expect(assignGrade(34)).toBe("F");
    expect(assignGrade(0)).toBe("F");
  });
});

// --- computeMarketScore ---

describe("computeMarketScore", () => {
  it("computes a high score for an ideal geopolitical tail market", () => {
    const input = makeInput({
      title: "Will another country conduct military action against Iran by April 30, 2026?",
      noPrice: 0.92,
      spread: 0.005,
      liquidity: 100000,
      timeToExpiryHours: 72,
    });
    const ctx: ClusterContext = { clusterCounts: { iran: 1 } };
    const score = computeMarketScore(input, ctx);

    // price=25 + spread=20 + expiry=20 + liquidity=15 + type=20 - penalty=0 = 100
    expect(score.total).toBe(100);
    expect(score.grade).toBe("A");
    expect(score.inferredType).toBe("geopolitics_tail");
  });

  it("computes a low score for a finance market with bad parameters", () => {
    const input = makeInput({
      title: "Will gas hit $4.25 by April 30?",
      category: null,
      noPrice: 0.70,
      spread: 0.05,
      liquidity: 5000,
      timeToExpiryHours: 500,
    });
    const ctx: ClusterContext = { clusterCounts: {} };
    const score = computeMarketScore(input, ctx);

    // price=0 + spread=0 + expiry=0 + liquidity=0 + type=-15 - penalty=0 = 0 (clamped)
    expect(score.total).toBe(0);
    expect(score.grade).toBe("F");
    expect(score.inferredType).toBe("finance");
  });

  it("applies cluster penalty for crowded clusters", () => {
    const input = makeInput({
      title: "Will another country conduct military action against Iran by April 30?",
      noPrice: 0.92,
    });
    const ctxEmpty: ClusterContext = { clusterCounts: { iran: 1 } };
    const ctxCrowded: ClusterContext = { clusterCounts: { iran: 9, middle_east: 9, israel_iran: 1 } };

    const scoreEmpty = computeMarketScore(input, ctxEmpty);
    const scoreCrowded = computeMarketScore(input, ctxCrowded);

    expect(scoreCrowded.total).toBeLessThan(scoreEmpty.total);
    expect(scoreCrowded.correlationPenalty).toBeGreaterThan(0);
  });

  it("clamps score to 0-100 range", () => {
    // Even with maximum penalties, should not go below 0
    const input = makeInput({
      title: "Will some sports team win the championship?",
      category: "Sports",
      noPrice: 0.50,
      spread: 0.10,
      liquidity: 1000,
      timeToExpiryHours: 1000,
    });
    const ctx: ClusterContext = { clusterCounts: {} };
    const score = computeMarketScore(input, ctx);

    expect(score.total).toBeGreaterThanOrEqual(0);
    expect(score.total).toBeLessThanOrEqual(100);
  });

  it("includes meaningful notes", () => {
    const input = makeInput();
    const ctx: ClusterContext = { clusterCounts: {} };
    const score = computeMarketScore(input, ctx);

    expect(score.notes.length).toBeGreaterThan(0);
    // Should have notes for price, spread, expiry, liquidity, type
    expect(score.notes.length).toBeGreaterThanOrEqual(5);
  });
});

// --- scoreMarkets (batch) ---

describe("scoreMarkets", () => {
  it("scores a batch of markets with shared cluster context", () => {
    const items: ScoringInput[] = [
      makeInput({ title: "Will Iran close the Strait of Hormuz?" }),
      makeInput({ title: "US military strike on Iran?" }),
      makeInput({ title: "Will Israel attack Iran?" }),
      makeInput({ title: "Iran nuclear deal collapse?" }),
    ];

    const scores = scoreMarkets(items);

    expect(scores.length).toBe(4);
    // All should have some iran-related cluster penalty
    for (const s of scores) {
      expect(s.clusters.length).toBeGreaterThan(0);
    }
  });

  it("detects cluster penalty when many markets share a cluster", () => {
    // Create 5 Iran markets to trigger cluster penalty
    const items: ScoringInput[] = Array.from({ length: 5 }, (_, i) =>
      makeInput({
        title: `Iran-related market ${i + 1}: Will Iran do something?`,
        noPrice: 0.92,
        spread: 0.005,
        liquidity: 100000,
        timeToExpiryHours: 72,
      }),
    );

    const scores = scoreMarkets(items);

    // With 5 iran markets, cluster penalty should kick in (>= 5 → penalty 7)
    for (const s of scores) {
      expect(s.correlationPenalty).toBeGreaterThan(0);
    }
  });

  it("applies no cluster penalty for diverse markets", () => {
    const items: ScoringInput[] = [
      makeInput({ title: "Will Japan increase defense spending?" }),
      makeInput({ title: "Will Brazil hold snap elections?" }),
    ];

    const scores = scoreMarkets(items);
    for (const s of scores) {
      expect(s.correlationPenalty).toBe(0);
    }
  });
});

// --- Realistic example scenarios ---

describe("Realistic scoring examples", () => {
  it("ideal geopolitical tail: military action against Iran, NO=0.93, tight spread, liquid, near expiry", () => {
    const input = makeInput({
      title: "Will another country conduct military action against Iran by April 30, 2026?",
      category: "Geopolitics",
      noPrice: 0.93,
      spread: 0.004,
      liquidity: 120000,
      timeToExpiryHours: 48,
    });
    const ctx: ClusterContext = { clusterCounts: { iran: 2 } };
    const score = computeMarketScore(input, ctx);

    // price=25 + spread=20 + expiry=20 + liquidity=15 + type=20 = 100
    expect(score.total).toBe(100);
    expect(score.grade).toBe("A");
  });

  it("diplomacy market: US x Iran meeting, decent parameters", () => {
    const input = makeInput({
      title: "US x Iran diplomatic meeting by April 24, 2026?",
      category: null,
      noPrice: 0.91,
      spread: 0.01,
      liquidity: 30000,
      timeToExpiryHours: 96,
    });
    const ctx: ClusterContext = { clusterCounts: { iran: 2, us_iran: 1 } };
    const score = computeMarketScore(input, ctx);

    // price=25 + spread=16 + expiry=16 + liquidity=8 + type=8 = 73
    expect(score.total).toBe(73);
    expect(score.grade).toBe("B");
    expect(score.inferredType).toBe("diplomacy");
  });

  it("election market: seat win, penalized", () => {
    const input = makeInput({
      title: "Will Velichie win at least one seat in the 2026 elections?",
      category: null,
      noPrice: 0.90,
      spread: 0.02,
      liquidity: 15000,
      timeToExpiryHours: 200,
    });
    const ctx: ClusterContext = { clusterCounts: {} };
    const score = computeMarketScore(input, ctx);

    // price=25 + spread=10 + expiry=10 + liquidity=4 + type=-10 = 39
    expect(score.total).toBe(39);
    expect(score.grade).toBe("D");
    expect(score.inferredType).toBe("election");
  });

  it("finance market: gas price, heavily penalized", () => {
    const input = makeInput({
      title: "Will gas hit $4.25 by April 30?",
      category: null,
      noPrice: 0.88,
      spread: 0.015,
      liquidity: 20000,
      timeToExpiryHours: 100,
    });
    const ctx: ClusterContext = { clusterCounts: {} };
    const score = computeMarketScore(input, ctx);

    // price=20 + spread=10 + expiry=16 + liquidity=8 + type=-15 = 39
    expect(score.total).toBe(39);
    expect(score.grade).toBe("D");
    expect(score.inferredType).toBe("finance");
  });

  it("transit/data market: Hormuz shipping, moderate fit", () => {
    const input = makeInput({
      title: "Will 150 or more ships transit the Strait of Hormuz in April 2026?",
      category: null,
      noPrice: 0.91,
      spread: 0.008,
      liquidity: 50000,
      timeToExpiryHours: 120,
    });
    const ctx: ClusterContext = { clusterCounts: { hormuz: 2 } };
    const score = computeMarketScore(input, ctx);

    // price=25 + spread=16 + expiry=16 + liquidity=12 + type=12 = 81
    expect(score.total).toBe(81);
    expect(score.grade).toBe("A");
    expect(score.inferredType).toBe("transit_data");
  });
});
