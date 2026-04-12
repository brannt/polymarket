import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    message: "CSV export is not wired in the scaffold yet.",
    status: "scaffold",
  });
}
