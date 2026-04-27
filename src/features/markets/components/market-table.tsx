"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import type { MarketListItem, MarketSource, SortField } from "../types";
import { MANUAL_STATUS_LABELS } from "../types";
import {
  formatPrice,
  formatSpread,
  formatLiquidity,
  formatTimeToExpiry,
  formatRelativeTime,
  formatExpiryDate,
} from "@/shared/lib/formatters";
import styles from "./dashboard.module.css";

interface MarketTableProps {
  items: MarketListItem[];
  total: number;
  source: MarketSource;
}

const STATUS_STYLE: Record<string, string> = {
  unreviewed: styles.statusUnreviewed,
  reviewing: styles.statusReviewing,
  candidate: styles.statusCandidate,
  maybe: styles.statusMaybe,
  avoid: styles.statusAvoid,
  traded_manually: styles.statusTraded,
};

const PAGE_SIZE = 50;

export function MarketTable({ items: initialItems, total, source }: MarketTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState(initialItems);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  const offset = Number(searchParams.get("offset") ?? "0");

  function updateSort(field: SortField) {
    const params = new URLSearchParams(searchParams.toString());
    const currentSort = params.get("sortBy") ?? "noPrice";
    const currentDir = params.get("sortDir") ?? "desc";

    if (currentSort === field) {
      params.set("sortDir", currentDir === "asc" ? "desc" : "asc");
    } else {
      params.set("sortBy", field);
      params.set("sortDir", "desc");
    }
    params.delete("offset");
    router.push(`/?${params.toString()}`);
  }

  function setOffset(newOffset: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (newOffset <= 0) {
      params.delete("offset");
    } else {
      params.set("offset", String(newOffset));
    }
    router.push(`/?${params.toString()}`);
  }

  async function toggleShortlist(marketId: string, current: boolean) {
    setItems((prev) =>
      prev.map((item) =>
        item.marketId === marketId
          ? { ...item, shortlisted: !current }
          : item,
      ),
    );
    try {
      const res = await fetch(`/api/markets/${marketId}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shortlisted: !current, source }),
      });
      if (!res.ok) throw new Error("Failed to update");
    } catch {
      setItems((prev) =>
        prev.map((item) =>
          item.marketId === marketId
            ? { ...item, shortlisted: current }
            : item,
        ),
      );
    }
  }

  async function toggleDismiss(marketId: string, current: boolean) {
    setItems((prev) =>
      prev.map((item) =>
        item.marketId === marketId
          ? { ...item, hidden: !current }
          : item,
      ),
    );
    try {
      const res = await fetch(`/api/markets/${marketId}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden: !current, source }),
      });
      if (!res.ok) throw new Error("Failed to update");
    } catch {
      setItems((prev) =>
        prev.map((item) =>
          item.marketId === marketId
            ? { ...item, hidden: current }
            : item,
        ),
      );
    }
  }

  const currentSort = searchParams.get("sortBy") ?? "noPrice";
  const currentDir = searchParams.get("sortDir") ?? "desc";

  function sortHeader(label: string, field: SortField) {
    const active = currentSort === field;
    return (
      <th
        className={styles.thSortable}
        onClick={() => updateSort(field)}
      >
        {label}
        {active && (
          <span className={styles.sortArrow}>
            {currentDir === "asc" ? "\u25B2" : "\u25BC"}
          </span>
        )}
      </th>
    );
  }

  if (items.length === 0) {
    return (
      <div className={styles.emptyState}>
        <p style={{ fontSize: "1.3rem" }}>No markets found</p>
        <p>
          {total === 0
            ? 'Click "Fetch Markets" to pull data from Polymarket.'
            : "Try adjusting your filters."}
        </p>
      </div>
    );
  }

  const totalPages = Math.ceil(total / PAGE_SIZE);
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  return (
    <>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th style={{ width: 32 }}></th>
              <th style={{ width: 32 }}></th>
              {sortHeader("Title", "title")}
              <th>Category</th>
              {sortHeader("YES", "yesPrice")}
              {sortHeader("NO", "noPrice")}
              {sortHeader("Spread", "spread")}
              {sortHeader("Liquidity", "liquidity")}
              {sortHeader("Expiry", "expiryTime")}
              <th>TTX</th>
              {sortHeader("Fetched", "fetchedAt")}
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.marketId}
                className={item.hidden ? styles.hidden : undefined}
              >
                <td>
                  <button
                    className={`${styles.starBtn} ${item.shortlisted ? styles.starBtnActive : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleShortlist(item.marketId, item.shortlisted);
                    }}
                    title={
                      item.shortlisted
                        ? "Remove from shortlist"
                        : "Add to shortlist"
                    }
                  >
                    {item.shortlisted ? "\u2605" : "\u2606"}
                  </button>
                </td>
                <td>
                  <button
                    className={`${styles.dismissBtn} ${item.hidden ? styles.dismissBtnActive : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleDismiss(item.marketId, item.hidden);
                    }}
                    title={
                      item.hidden
                        ? "Restore market"
                        : "Dismiss market"
                    }
                  >
                    {item.hidden ? "↩" : "✕"}
                  </button>
                </td>
                <td className={styles.titleCell}>
                  <Link
                    href={`/markets/${item.marketId}?source=${item.source}`}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    {item.title}
                  </Link>
                </td>
                <td>
                  {(item.category || (item.tags && item.tags.length > 0)) && (
                    <span className="pill">
                      {item.category ?? item.tags?.[0] ?? ""}
                    </span>
                  )}
                </td>
                <td className={styles.cellRight}>
                  {formatPrice(item.yesPrice)}
                </td>
                <td className={styles.cellRight}>
                  {formatPrice(item.noPrice)}
                </td>
                <td className={styles.cellRight}>
                  {formatSpread(item.spread)}
                </td>
                <td className={styles.cellRight}>
                  {formatLiquidity(item.liquidity)}
                </td>
                <td>{item.expiryTime ? formatExpiryDate(item.expiryTime) : "\u2014"}</td>
                <td>{formatTimeToExpiry(item.timeToExpiryHours)}</td>
                <td>{formatRelativeTime(item.fetchedAt)}</td>
                <td>
                  <span
                    className={`${styles.statusBadge} ${STATUS_STYLE[item.manualStatus] ?? styles.statusUnreviewed}`}
                  >
                    {MANUAL_STATUS_LABELS[item.manualStatus] ?? item.manualStatus}
                  </span>
                </td>
                <td>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.polyLink}
                      onClick={(e) => e.stopPropagation()}
                    >
                      Open &rarr;
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.tableFooter}>
        <span>
          {total} market{total !== 1 ? "s" : ""}
          {totalPages > 1 && ` \u00B7 page ${currentPage} of ${totalPages}`}
        </span>
        {totalPages > 1 && (
          <div className={styles.pagination}>
            <button
              className="btn btn-sm btn-secondary"
              disabled={offset <= 0}
              onClick={() => setOffset(offset - PAGE_SIZE)}
            >
              Prev
            </button>
            <button
              className="btn btn-sm btn-secondary"
              disabled={offset + PAGE_SIZE >= total}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </>
  );
}
