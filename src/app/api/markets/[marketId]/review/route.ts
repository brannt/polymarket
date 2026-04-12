import { NextResponse } from "next/server";

interface ReviewRouteContext {
  params: Promise<{
    marketId: string;
  }>;
}

export async function PATCH(_request: Request, context: ReviewRouteContext) {
  const { marketId } = await context.params;

  return NextResponse.json({
    marketId,
    message: "Review persistence is not wired in the scaffold yet.",
    status: "scaffold",
  });
}
