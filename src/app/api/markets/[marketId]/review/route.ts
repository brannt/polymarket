import { NextResponse } from "next/server";
import { updateReview } from "@/server/modules/markets/services";
import { validateReviewInput, type ReviewUpdateInput } from "@/server/modules/markets/application/user-review-service";
import { parseSource } from "@/server/http/validation";
import type { MarketSource } from "@/server/modules/markets/domain/market";

interface ReviewRouteContext {
  params: Promise<{
    marketId: string;
  }>;
}

export async function PATCH(request: Request, context: ReviewRouteContext) {
  try {
    const { marketId } = await context.params;

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: { code: "INVALID_BODY", message: "Request body must be valid JSON" } },
        { status: 400 },
      );
    }

    const url = new URL(request.url);
    const source: MarketSource =
      body.source === "mock" || body.source === "live"
        ? (body.source as MarketSource)
        : parseSource(url.searchParams.get("source"));

    const input: ReviewUpdateInput = {
      source,
      marketId,
      shortlisted: typeof body.shortlisted === "boolean" ? body.shortlisted : undefined,
      hidden: typeof body.hidden === "boolean" ? body.hidden : undefined,
      manualStatus: typeof body.manualStatus === "string" ? body.manualStatus : undefined,
      notes: typeof body.notes === "string" ? body.notes : undefined,
      userTags: Array.isArray(body.userTags) ? body.userTags : undefined,
    };

    const errors = validateReviewInput(input);
    if (errors.length > 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: errors.join("; ") } },
        { status: 400 },
      );
    }

    const result = updateReview(input);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message } },
      { status: 500 },
    );
  }
}
