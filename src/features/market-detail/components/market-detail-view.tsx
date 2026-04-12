"use client";

import { useState } from "react";
import Link from "next/link";
import type { MarketDetailData, MarketReview } from "../types";
import { MarketHeader } from "./market-header";
import { MarketStats } from "./market-stats";
import { ReviewPanel } from "./review-panel";
import { RawJsonInspector } from "./raw-json-inspector";
import styles from "./detail.module.css";

interface MarketDetailViewProps {
  data: MarketDetailData;
}

export function MarketDetailView({ data }: MarketDetailViewProps) {
  const { market } = data;
  const [review, setReview] = useState<MarketReview>(data.review);

  function handleReviewChange(updated: Partial<MarketReview>) {
    setReview((prev) => ({ ...prev, ...updated }));
  }

  async function handleToggleShortlist() {
    const newValue = !review.shortlisted;
    setReview((prev) => ({ ...prev, shortlisted: newValue }));
    try {
      const res = await fetch(`/api/markets/${market.marketId}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shortlisted: newValue,
          source: market.source,
        }),
      });
      if (!res.ok) throw new Error("Failed to update");
    } catch {
      setReview((prev) => ({ ...prev, shortlisted: !newValue }));
    }
  }

  return (
    <>
      <Link href={`/?source=${market.source}`} className={styles.backLink}>
        &larr; Back to markets
      </Link>

      <MarketHeader
        market={market}
        shortlisted={review.shortlisted}
        onToggleShortlist={handleToggleShortlist}
      />

      <MarketStats market={market} />

      <div className={styles.columns}>
        <div>
          {market.description && (
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>Description</h3>
              <p className={styles.description}>{market.description}</p>
            </div>
          )}

          {market.outcomes.length > 0 && (
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>Outcomes</h3>
              <table className={styles.outcomesTable}>
                <thead>
                  <tr>
                    <th>Outcome</th>
                    <th>Price</th>
                    <th>Token ID</th>
                  </tr>
                </thead>
                <tbody>
                  {market.outcomes.map((o, i) => (
                    <tr key={i}>
                      <td>{o.label}</td>
                      <td>{o.price != null ? o.price.toFixed(2) : "\u2014"}</td>
                      <td style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                        {o.tokenId
                          ? `${o.tokenId.slice(0, 8)}\u2026`
                          : "\u2014"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <RawJsonInspector json={market.rawPayloadJson} />
        </div>

        <ReviewPanel
          marketId={market.marketId}
          source={market.source}
          review={review}
          onReviewChange={handleReviewChange}
        />
      </div>
    </>
  );
}
