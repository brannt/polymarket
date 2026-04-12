import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    ok: true,
    app: "polymarket-tail-event-screener",
    status: "scaffold",
  });
}
