import type { MarketDetail } from "../types";
import {
  formatPrice,
  formatSpread,
  formatLiquidity,
  formatVolume,
  formatExpiryDate,
  formatTimeToExpiry,
  formatDate,
} from "@/shared/lib/formatters";
import styles from "./detail.module.css";

interface MarketStatsProps {
  market: MarketDetail;
}

function computeTimeToExpiryHours(expiryTime: string | null): number | null {
  if (!expiryTime) return null;
  const expiry = new Date(expiryTime).getTime();
  if (Number.isNaN(expiry)) return null;
  const hours = (expiry - Date.now()) / (1000 * 60 * 60);
  return Math.max(0, Math.round(hours));
}

export function MarketStats({ market }: MarketStatsProps) {
  const ttx = computeTimeToExpiryHours(market.expiryTime);

  const stats: Array<{ label: string; value: string }> = [
    { label: "YES Price", value: formatPrice(market.yesPrice) },
    { label: "NO Price", value: formatPrice(market.noPrice) },
    { label: "Spread", value: formatSpread(market.spread) },
    { label: "Best Bid", value: formatPrice(market.bestBid) },
    { label: "Best Ask", value: formatPrice(market.bestAsk) },
    { label: "Liquidity", value: formatLiquidity(market.liquidity) },
    { label: "Volume", value: formatVolume(market.volume) },
    { label: "Expiry", value: formatExpiryDate(market.expiryTime) },
    { label: "Time to Expiry", value: formatTimeToExpiry(ttx) },
    { label: "Fetched", value: formatDate(market.fetchedAt) },
  ];

  return (
    <div className={styles.statsGrid}>
      {stats.map((s) => (
        <div key={s.label} className={styles.stat}>
          <div className={styles.statLabel}>{s.label}</div>
          <div className={styles.statValue}>{s.value}</div>
        </div>
      ))}
    </div>
  );
}
