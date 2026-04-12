import { NextResponse } from "next/server";

export function POST() {
  return NextResponse.json(
    {
      message: "Fetch orchestration will be implemented in a later step.",
      status: "scaffold",
    },
    { status: 202 },
  );
}
