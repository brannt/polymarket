import { NextResponse } from "next/server";
import { exportMarketsCsv } from "@/server/modules/markets/services";
import type { ScreenerRequestParams } from "@/server/modules/markets/application/screener-service";
import { parseNumber, parseBoolean, parseSource, parseSortBy, parseSortDir } from "@/server/http/validation";

export function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const sp = url.searchParams;

    const params: ScreenerRequestParams = {
      source: parseSource(sp.get("source")),
      q: sp.get("q") || null,
      category: sp.get("category") ?? undefined as string | null | undefined,
      yesMin: parseNumber(sp.get("yesMin")),
      yesMax: parseNumber(sp.get("yesMax")),
      noMin: parseNumber(sp.get("noMin")),
      noMax: parseNumber(sp.get("noMax")),
      minLiquidity: parseNumber(sp.get("minLiquidity")),
      maxSpread: parseNumber(sp.get("maxSpread")),
      minHoursToExpiry: parseNumber(sp.get("minHoursToExpiry")),
      maxHoursToExpiry: parseNumber(sp.get("maxHoursToExpiry")),
      shortlistedOnly: parseBoolean(sp.get("shortlistedOnly")) ?? false,
      includeHidden: parseBoolean(sp.get("includeHidden")) ?? false,
      sortBy: parseSortBy(sp.get("sortBy")),
      sortDir: parseSortDir(sp.get("sortDir")),
      applyDefaults: parseBoolean(sp.get("applyDefaults")) ?? true,
    };

    const csv = exportMarketsCsv(params);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": 'attachment; filename="markets-export.csv"',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message } },
      { status: 500 },
    );
  }
}
