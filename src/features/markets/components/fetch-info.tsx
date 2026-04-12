"use client";

import { useState } from "react";
import type { FetchRunInfo, MarketSource } from "../types";
import { formatRelativeTime } from "@/shared/lib/formatters";
import styles from "./dashboard.module.css";

interface FetchInfoProps {
  lastFetchRun: FetchRunInfo | null;
  source: MarketSource;
}

export function FetchInfo({ lastFetchRun, source }: FetchInfoProps) {
  const [warningsOpen, setWarningsOpen] = useState(false);

  if (!lastFetchRun) {
    return (
      <div className={styles.fetchInfoBar}>
        <span className={styles.fetchInfoText}>
          No {source} data yet. Click &ldquo;Fetch Markets&rdquo; to pull data from Polymarket.
        </span>
      </div>
    );
  }

  const { status, completedAt, marketCount, warningCount, warnings, errorText } =
    lastFetchRun;
  const isFailed = status === "failed";
  const isRunning = status === "running";

  return (
    <div className={`${styles.fetchInfoBar} ${isFailed ? styles.fetchInfoError : ""}`}>
      <span className={styles.fetchInfoText}>
        {isRunning && "Fetch in progress\u2026"}
        {!isRunning && (
          <>
            Last fetch: {completedAt ? formatRelativeTime(completedAt) : "unknown"}
            {" \u00B7 "}
            {isFailed ? (
              <span style={{ color: "var(--danger)" }}>
                failed{errorText ? `: ${errorText}` : ""}
              </span>
            ) : (
              <>{marketCount} market{marketCount !== 1 ? "s" : ""}</>
            )}
            {warningCount > 0 && !isFailed && (
              <>
                {" \u00B7 "}
                <button
                  className={styles.warningToggle}
                  onClick={() => setWarningsOpen(!warningsOpen)}
                >
                  {warningCount} warning{warningCount !== 1 ? "s" : ""}
                  {warningsOpen ? " \u25B4" : " \u25BE"}
                </button>
              </>
            )}
          </>
        )}
      </span>
      {warningsOpen && warnings.length > 0 && (
        <ul className={styles.warningList}>
          {warnings.map((w, i) => (
            <li key={i}>
              <strong>{w.code}</strong>: {w.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
