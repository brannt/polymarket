import { notFound } from "next/navigation";
import { getMarketDetail } from "@/server/modules/markets/services";
import type { MarketSource } from "@/server/modules/markets/domain/market";
import { MarketDetailView } from "@/features/market-detail/components/market-detail-view";

export default async function MarketDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ marketId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { marketId } = await params;
  const sp = await searchParams;
  const source: MarketSource = sp.source === "mock" ? "mock" : "live";

  const result = getMarketDetail(source, marketId);

  if (!result) {
    notFound();
  }

  return <MarketDetailView data={result} />;
}
