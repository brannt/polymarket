import { NextResponse } from "next/server";
import { fetchMarkets } from "@/server/modules/markets/services";
import type { MarketSource } from "@/server/modules/markets/domain/market";

export async function POST(request: Request) {
  try {
    let source: MarketSource = "live";

    try {
      const body = await request.json();
      if (body?.source === "mock") {
        source = "mock";
      }
    } catch {
      // No body or invalid JSON — default to live
    }

    const envMode = process.env.POLYMARKET_FETCH_MODE;
    if (envMode === "mock") {
      source = "mock";
    }

    const result = await fetchMarkets(source);

    return NextResponse.json(
      {
        fetchRunId: result.fetchRun.id,
        status: result.fetchRun.status,
        marketCount: result.marketCount,
        startedAt: result.fetchRun.startedAt,
        completedAt: result.fetchRun.completedAt,
        warningCount: result.warnings.length,
        warnings: result.warnings,
      },
      { status: result.fetchRun.status === "failed" ? 502 : 200 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json(
      { error: { code: "FETCH_ERROR", message } },
      { status: 500 },
    );
  }
}
