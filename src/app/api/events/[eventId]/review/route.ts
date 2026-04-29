import { NextResponse } from "next/server";
import { setEventHidden } from "@/server/modules/markets/services";
import { parseSource } from "@/server/http/validation";
import type { MarketSource } from "@/server/modules/markets/domain/market";

interface EventReviewRouteContext {
  params: Promise<{
    eventId: string;
  }>;
}

export async function PATCH(request: Request, context: EventReviewRouteContext) {
  try {
    const { eventId } = await context.params;

    if (!eventId || eventId.trim() === "") {
      return NextResponse.json(
        { error: { code: "INVALID_EVENT_ID", message: "eventId is required" } },
        { status: 400 },
      );
    }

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

    if (typeof body.hidden !== "boolean") {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Body must include a boolean `hidden` field",
          },
        },
        { status: 400 },
      );
    }

    const result = setEventHidden({ source, eventId, hidden: body.hidden });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message } },
      { status: 500 },
    );
  }
}
