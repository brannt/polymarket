import { queryMarketList, type MarketListItemDto, type MarketQueryDeps } from "./market-query-service";
import type { ScreenerRequestParams } from "./screener-service";

const CSV_COLUMNS: Array<{ header: string; key: keyof MarketListItemDto }> = [
  { header: "Market ID", key: "marketId" },
  { header: "Title", key: "title" },
  { header: "Category", key: "category" },
  { header: "Source", key: "source" },
  { header: "Yes Price", key: "yesPrice" },
  { header: "No Price", key: "noPrice" },
  { header: "Spread", key: "spread" },
  { header: "Liquidity", key: "liquidity" },
  { header: "Expiry Time", key: "expiryTime" },
  { header: "Time To Expiry (hours)", key: "timeToExpiryHours" },
  { header: "Score", key: "scoreTotal" },
  { header: "Grade", key: "scoreGrade" },
  { header: "Score Price", key: "scorePrice" },
  { header: "Score Spread", key: "scoreSpread" },
  { header: "Score Expiry", key: "scoreExpiry" },
  { header: "Score Liquidity", key: "scoreLiquidity" },
  { header: "Score Market Type", key: "scoreMarketType" },
  { header: "Score Correlation Penalty", key: "scoreCorrelationPenalty" },
  { header: "Inferred Type", key: "inferredType" },
  { header: "Fetched At", key: "fetchedAt" },
  { header: "Shortlisted", key: "shortlisted" },
  { header: "Manual Status", key: "manualStatus" },
  { header: "Hidden", key: "hidden" },
  { header: "URL", key: "url" },
];

function escapeCsvField(value: unknown): string {
  if (value == null) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportMarketsCsv(
  deps: MarketQueryDeps,
  params: ScreenerRequestParams,
): string {
  const exportParams: ScreenerRequestParams = {
    ...params,
    limit: 10000,
    offset: 0,
  };

  const result = queryMarketList(deps, exportParams);

  const headerRow = CSV_COLUMNS.map((c) => c.header).join(",");
  const dataRows = result.items.map((item) =>
    CSV_COLUMNS.map((col) => escapeCsvField(item[col.key])).join(","),
  );

  return [headerRow, ...dataRows].join("\n");
}
