import { NextResponse } from "next/server";
import { getMarketDetail } from "@/server/modules/markets/services";
import { parseSource } from "@/server/http/validation";

interface MarketRouteContext {
  params: Promise<{
    marketId: string;
  }>;
}

export async function GET(request: Request, context: MarketRouteContext) {
  try {
    const { marketId } = await context.params;
    const url = new URL(request.url);
    const source = parseSource(url.searchParams.get("source"));

    const result = getMarketDetail(source, marketId);

    if (!result) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: `Market ${marketId} not found` } },
        { status: 404 },
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message } },
      { status: 500 },
    );
  }
}
