import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "scaffold",
    settings: {},
  });
}

export function PUT() {
  return NextResponse.json({
    status: "scaffold",
    message: "Settings persistence is not wired in the scaffold yet.",
  });
}
