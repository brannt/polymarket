"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { MarketSource, FetchResponse } from "../types";
import styles from "./dashboard.module.css";

interface FetchButtonProps {
  source: MarketSource;
}

export function FetchButton({ source }: FetchButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  async function handleFetch() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/markets/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source }),
      });
      const data: FetchResponse | { error: { message: string } } =
        await res.json();

      if (!res.ok || "error" in data) {
        const msg =
          "error" in data ? data.error.message : "Fetch failed";
        setResult({ ok: false, message: msg });
      } else {
        setResult({
          ok: true,
          message: `Fetched ${data.marketCount} markets${data.warningCount > 0 ? ` (${data.warningCount} warnings)` : ""}`,
        });
        router.refresh();
      }
    } catch (err) {
      setResult({
        ok: false,
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.headerRight}>
      <button
        className="btn"
        onClick={handleFetch}
        disabled={loading}
      >
        {loading ? "Fetching\u2026" : "Fetch Markets"}
      </button>
      {result && (
        <span
          className={`${styles.fetchResult} ${result.ok ? styles.fetchSuccess : styles.fetchError}`}
        >
          {result.message}
        </span>
      )}
    </div>
  );
}
