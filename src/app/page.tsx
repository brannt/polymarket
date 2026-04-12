import { queryMarketList } from "@/server/modules/markets/services";
import type { ScreenerRequestParams } from "@/server/modules/markets/application/screener-service";
import { Dashboard } from "@/features/markets/components/dashboard";
import type { MarketSource } from "@/server/modules/markets/domain/market";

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
    minHoursToExpiry: parseNum(sp.minHoursToExpiry),
    maxHoursToExpiry: parseNum(sp.maxHoursToExpiry),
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
  };

  let data;
  try {
    const result = queryMarketList(params);
    data = {
      items: result.items,
      total: result.total,
      source: result.source,
      fetchRunId: result.fetchRunId,
    };
  } catch {
    data = {
      items: [],
      total: 0,
      source,
      fetchRunId: null,
    };
  }

  return <Dashboard data={data} />;
}
