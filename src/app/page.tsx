import { queryMarketList, getLatestFetchRun } from "@/server/modules/markets/services";
import type { ScreenerRequestParams } from "@/server/modules/markets/application/screener-service";
import { Dashboard } from "@/features/markets/components/dashboard";
import type { MarketSource } from "@/server/modules/markets/domain/market";
import type { FetchRunInfo } from "@/features/markets/types";

function parseNum(val: string | string[] | undefined): number | null {
  if (typeof val !== "string" || val.trim() === "") return null;
  const n = Number(val);
  return Number.isNaN(n) ? null : n;
}

function parseBool(val: string | string[] | undefined): boolean | null {
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return null;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;

  const source: MarketSource =
    sp.source === "mock" ? "mock" : "live";

  const includeMarketTypesRaw = typeof sp.includeMarketTypes === "string" ? sp.includeMarketTypes : null;
  const excludeMarketTypesRaw = typeof sp.excludeMarketTypes === "string" ? sp.excludeMarketTypes : null;

  const params: ScreenerRequestParams = {
    source,
    q: typeof sp.q === "string" ? sp.q : null,
    category: typeof sp.category === "string" ? sp.category : null,
    yesMin: parseNum(sp.yesMin),
    yesMax: parseNum(sp.yesMax),
    noMin: parseNum(sp.noMin),
    noMax: parseNum(sp.noMax),
    minLiquidity: parseNum(sp.minLiquidity),
    maxSpread: parseNum(sp.maxSpread),
    expiryAfter: typeof sp.expiryAfter === "string" && sp.expiryAfter ? sp.expiryAfter : null,
    expiryBefore: typeof sp.expiryBefore === "string" && sp.expiryBefore ? sp.expiryBefore : null,
    shortlistedOnly: parseBool(sp.shortlistedOnly) ?? false,
    includeHidden: parseBool(sp.includeHidden) ?? false,
    sortBy: typeof sp.sortBy === "string" ? sp.sortBy : null,
    sortDir:
      sp.sortDir === "asc" || sp.sortDir === "desc"
        ? sp.sortDir
        : null,
    limit: parseNum(sp.limit) ?? 50,
    offset: parseNum(sp.offset),
    applyDefaults: parseBool(sp.applyDefaults) ?? true,
    minScore: parseNum(sp.minScore),
    minGrade: typeof sp.minGrade === "string" ? sp.minGrade : null,
    includeMarketTypes: includeMarketTypesRaw?.split(",").filter(Boolean) ?? null,
    excludeMarketTypes: excludeMarketTypesRaw?.split(",").filter(Boolean) ?? null,
    coreStrategyOnly: parseBool(sp.coreStrategyOnly) ?? false,
    shortTermOnly: parseBool(sp.shortTermOnly) ?? false,
  };

  let lastFetchRun: FetchRunInfo | null = null;
  try {
    const run = getLatestFetchRun(source);
    if (run) {
      lastFetchRun = {
        id: run.id,
        status: run.status,
        startedAt: run.startedAt,
        completedAt: run.completedAt ?? null,
        marketCount: run.marketCount,
        warningCount: run.warningCount,
        warnings: run.warnings.map((w) => ({ code: w.code, message: w.message })),
        errorText: run.errorText ?? null,
      };
    }
  } catch {
    // Ignore fetch run lookup failures
  }

  let data;
  try {
    const result = queryMarketList(params);
    data = {
      items: result.items,
      total: result.total,
      source: result.source,
      fetchRunId: result.fetchRunId,
      lastFetchRun,
    };
  } catch {
    data = {
      items: [],
      total: 0,
      source,
      fetchRunId: null,
      lastFetchRun,
    };
  }

  return <Dashboard data={data} />;
}
