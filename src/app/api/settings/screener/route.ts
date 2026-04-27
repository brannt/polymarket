import { NextResponse } from "next/server";
import { getScreenerSettings, updateScreenerSettings } from "@/server/modules/markets/services";
import type { ScreenerSettings } from "@/server/modules/markets/domain/market";

export function GET() {
  try {
    const settings = getScreenerSettings();
    return NextResponse.json(settings);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message } },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: { code: "INVALID_BODY", message: "Request body must be valid JSON" } },
        { status: 400 },
      );
    }

    const errors = validateSettingsInput(body);
    if (errors.length > 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: errors.join("; ") } },
        { status: 400 },
      );
    }

    const settings: ScreenerSettings = {
      includedCategories: Array.isArray(body.includedCategories)
        ? body.includedCategories as string[]
        : [],
      excludedCategories: Array.isArray(body.excludedCategories)
        ? body.excludedCategories as string[]
        : [],
      preferredNoMin: Number(body.preferredNoMin ?? 0.8),
      preferredNoMax: Number(body.preferredNoMax ?? 0.95),
      preferredYesMin: Number(body.preferredYesMin ?? 0.05),
      preferredYesMax: Number(body.preferredYesMax ?? 0.2),
      minLiquidity: body.minLiquidity != null ? Number(body.minLiquidity) : null,
      maxSpread: body.maxSpread != null ? Number(body.maxSpread) : null,
      expiryAfter: typeof body.expiryAfter === "string" && body.expiryAfter ? body.expiryAfter : null,
      expiryBefore: typeof body.expiryBefore === "string" && body.expiryBefore ? body.expiryBefore : null,
    };

    const updated = updateScreenerSettings(settings);
    return NextResponse.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message } },
      { status: 500 },
    );
  }
}

function validateSettingsInput(body: Record<string, unknown>): string[] {
  const errors: string[] = [];

  if (body.includedCategories !== undefined && !Array.isArray(body.includedCategories)) {
    errors.push("includedCategories must be an array");
  }
  if (body.excludedCategories !== undefined && !Array.isArray(body.excludedCategories)) {
    errors.push("excludedCategories must be an array");
  }

  for (const field of ["preferredNoMin", "preferredNoMax", "preferredYesMin", "preferredYesMax"]) {
    if (body[field] !== undefined) {
      const val = Number(body[field]);
      if (Number.isNaN(val) || val < 0 || val > 1) {
        errors.push(`${field} must be a number between 0 and 1`);
      }
    }
  }

  for (const field of ["minLiquidity", "maxSpread"]) {
    if (body[field] !== undefined && body[field] !== null) {
      const val = Number(body[field]);
      if (Number.isNaN(val) || val < 0) {
        errors.push(`${field} must be a non-negative number`);
      }
    }
  }

  for (const field of ["expiryAfter", "expiryBefore"]) {
    if (body[field] !== undefined && body[field] !== null) {
      if (typeof body[field] !== "string") {
        errors.push(`${field} must be an ISO 8601 date string`);
      } else {
        const d = new Date(body[field] as string);
        if (Number.isNaN(d.getTime())) {
          errors.push(`${field} must be a valid ISO 8601 date string`);
        }
      }
    }
  }

  return errors;
}
