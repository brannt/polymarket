"use client";

import styles from "./detail.module.css";
import type { MarketDetail } from "../types";

interface MarketHeaderProps {
  market: MarketDetail;
  shortlisted: boolean;
  onToggleShortlist: () => void;
}

export function MarketHeader({
  market,
  shortlisted,
  onToggleShortlist,
}: MarketHeaderProps) {
  return (
    <div className={styles.headerCard}>
      <div className={styles.headerLeft}>
        <h1>{market.title}</h1>
        <div className={styles.headerMeta}>
          {market.category && (
            <span className="pill">{market.category}</span>
          )}
          {market.tags.map((tag) => (
            <span key={tag} className="pill">
              {tag}
            </span>
          ))}
          <span className="pill" style={{ background: "#f3f4f6", color: "#6b7280" }}>
            {market.status}
          </span>
        </div>
      </div>
      <div className={styles.headerActions}>
        <button
          className={`${styles.starBtn} ${shortlisted ? styles.starBtnActive : ""}`}
          onClick={onToggleShortlist}
          title={shortlisted ? "Remove from shortlist" : "Add to shortlist"}
        >
          {shortlisted ? "\u2605" : "\u2606"}
        </button>
        {market.url && (
          <a
            href={market.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm"
          >
            Open in Polymarket &rarr;
          </a>
        )}
      </div>
    </div>
  );
}
