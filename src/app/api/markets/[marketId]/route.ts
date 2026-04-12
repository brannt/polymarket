import { NextResponse } from "next/server";

interface MarketRouteContext {
  params: Promise<{
    marketId: string;
  }>;
}

export async function GET(_request: Request, context: MarketRouteContext) {
  const { marketId } = await context.params;

  return NextResponse.json({
    marketId,
    status: "scaffold",
  });
}
