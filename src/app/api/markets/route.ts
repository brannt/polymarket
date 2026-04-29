import { NextResponse } from "next/server";
import { queryMarketList } from "@/server/modules/markets/services";
import type { ScreenerRequestParams } from "@/server/modules/markets/application/screener-service";
import { parseNumber, parseBoolean, parseSource, parseSortBy, parseSortDir, parseIsoDate } from "@/server/http/validation";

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
      expiryAfter: parseIsoDate(sp.get("expiryAfter")),
      expiryBefore: parseIsoDate(sp.get("expiryBefore")),
      shortlistedOnly: parseBoolean(sp.get("shortlistedOnly")) ?? false,
      includeHidden: parseBoolean(sp.get("includeHidden")) ?? false,
      sortBy: parseSortBy(sp.get("sortBy")),
      sortDir: parseSortDir(sp.get("sortDir")),
      limit: parseNumber(sp.get("limit")),
      offset: parseNumber(sp.get("offset")),
      applyDefaults: parseBoolean(sp.get("applyDefaults")) ?? true,
      minScore: parseNumber(sp.get("minScore")),
      minGrade: sp.get("minGrade") || null,
      includeMarketTypes: sp.get("includeMarketTypes")?.split(",").filter(Boolean) ?? null,
      excludeMarketTypes: sp.get("excludeMarketTypes")?.split(",").filter(Boolean) ?? null,
      coreStrategyOnly: parseBoolean(sp.get("coreStrategyOnly")) ?? false,
      shortTermOnly: parseBoolean(sp.get("shortTermOnly")) ?? false,
    };

    const result = queryMarketList(params);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message } },
      { status: 500 },
    );
  }
}
