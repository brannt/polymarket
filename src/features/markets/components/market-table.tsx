"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import type { MarketListItem, MarketSource, SortField } from "../types";
import { MANUAL_STATUS_LABELS, MANUAL_STATUS_EMOJI, MARKET_TYPE_DISPLAY } from "../types";
import {
  formatPrice,
  formatSpread,
  formatLiquidity,
  formatTimeToExpiry,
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

const GRADE_STYLE: Record<string, string> = {
  A: styles.gradeA,
  B: styles.gradeB,
  C: styles.gradeC,
  D: styles.gradeD,
  F: styles.gradeF,
};

const PAGE_SIZE = 50;

interface ScorePopoverState {
  marketId: string;
  top: number;
  left: number;
  alignRight: boolean;
}

const POPOVER_WIDTH = 260;

export function MarketTable({ items: initialItems, total, source }: MarketTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState(initialItems);
  const [scorePopover, setScorePopover] = useState<ScorePopoverState | null>(null);
  const popoverHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  // Hide popover on scroll/resize since fixed position would drift from trigger
  useEffect(() => {
    if (!scorePopover) return;
    function clearPopover() {
      setScorePopover(null);
    }
    window.addEventListener("scroll", clearPopover, true);
    window.addEventListener("resize", clearPopover);
    return () => {
      window.removeEventListener("scroll", clearPopover, true);
      window.removeEventListener("resize", clearPopover);
    };
  }, [scorePopover]);

  function handleScoreEnter(e: React.MouseEvent<HTMLSpanElement>, marketId: string) {
    if (popoverHideTimerRef.current) {
      clearTimeout(popoverHideTimerRef.current);
      popoverHideTimerRef.current = null;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const wouldOverflowRight = rect.left + POPOVER_WIDTH > viewportWidth - 8;
    setScorePopover({
      marketId,
      top: rect.bottom + 4,
      left: wouldOverflowRight ? rect.right : rect.left,
      alignRight: wouldOverflowRight,
    });
  }

  function handleScoreLeave() {
    if (popoverHideTimerRef.current) clearTimeout(popoverHideTimerRef.current);
    popoverHideTimerRef.current = setTimeout(() => {
      setScorePopover(null);
    }, 80);
  }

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

  async function hideEvent(eventId: string, eventSize: number) {
    if (
      !window.confirm(
        `Hide all ${eventSize} markets in this event? You can restore them via the "Show hidden" filter.`,
      )
    ) {
      return;
    }
    // Optimistic: mark all items in this event as hidden
    setItems((prev) =>
      prev.map((item) =>
        item.eventId === eventId ? { ...item, hidden: true } : item,
      ),
    );
    try {
      const res = await fetch(
        `/api/events/${encodeURIComponent(eventId)}/review`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hidden: true, source }),
        },
      );
      if (!res.ok) throw new Error("Failed to hide event");
    } catch {
      // Revert on error
      setItems((prev) =>
        prev.map((item) =>
          item.eventId === eventId ? { ...item, hidden: false } : item,
        ),
      );
    }
  }

  // Count how many markets in the visible page belong to each event,
  // to decide whether the "hide entire event" affordance is meaningful.
  const eventCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      if (item.eventId) {
        counts.set(item.eventId, (counts.get(item.eventId) ?? 0) + 1);
      }
    }
    return counts;
  }, [items]);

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
            {currentDir === "asc" ? "▲" : "▼"}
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
              <th style={{ width: 64 }}></th>
              {sortHeader("Score", "score")}
              <th>Type</th>
              {sortHeader("Title", "title")}
              <th>Category</th>
              {sortHeader("YES", "yesPrice")}
              {sortHeader("NO", "noPrice")}
              {sortHeader("Spread", "spread")}
              {sortHeader("Liquidity", "liquidity")}
              {sortHeader("Expiry", "expiryTime")}
              <th>TTX</th>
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
                    {item.shortlisted ? "★" : "☆"}
                  </button>
                </td>
                <td className={styles.dismissCell}>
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
                  {item.eventId && (eventCounts.get(item.eventId) ?? 0) > 1 && (
                    <button
                      className={styles.hideEventBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        hideEvent(item.eventId!, eventCounts.get(item.eventId!) ?? 0);
                      }}
                      title={`Hide entire event (${eventCounts.get(item.eventId)} markets in view)`}
                    >
                      ⊠{eventCounts.get(item.eventId)}
                    </button>
                  )}
                </td>
                <td>
                  <span
                    className={`${styles.scoreBadge} ${GRADE_STYLE[item.scoreGrade] ?? ""}`}
                    onMouseEnter={(e) => handleScoreEnter(e, item.marketId)}
                    onMouseLeave={handleScoreLeave}
                    tabIndex={0}
                    onFocus={(e) => handleScoreEnter(e as unknown as React.MouseEvent<HTMLSpanElement>, item.marketId)}
                    onBlur={handleScoreLeave}
                  >
                    {item.scoreTotal} ({item.scoreGrade})
                  </span>
                </td>
                <td>
                  <span className={styles.typeBadge}>
                    {MARKET_TYPE_DISPLAY[item.inferredType] ?? item.inferredType}
                  </span>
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
                <td className={styles.statusCell}>
                  <span
                    className={`${styles.statusEmoji} ${STATUS_STYLE[item.manualStatus] ?? styles.statusUnreviewed}`}
                    title={MANUAL_STATUS_LABELS[item.manualStatus] ?? item.manualStatus}
                  >
                    {MANUAL_STATUS_EMOJI[item.manualStatus] ?? "\u00b7"}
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
          {totalPages > 1 && ` · page ${currentPage} of ${totalPages}`}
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
      {scorePopover && (() => {
        const item = items.find((i) => i.marketId === scorePopover.marketId);
        if (!item) return null;
        const style: React.CSSProperties = scorePopover.alignRight
          ? { top: scorePopover.top, right: window.innerWidth - scorePopover.left }
          : { top: scorePopover.top, left: scorePopover.left };
        return (
          <div className={styles.scorePopover} style={style}>
            <div className={styles.scorePopoverTitle}>Score Breakdown</div>
            <div className={styles.scoreRow}><span>Price</span><span>{item.scorePrice}</span></div>
            <div className={styles.scoreRow}><span>Spread</span><span>{item.scoreSpread}</span></div>
            <div className={styles.scoreRow}><span>Expiry</span><span>{item.scoreExpiry}</span></div>
            <div className={styles.scoreRow}><span>Liquidity</span><span>{item.scoreLiquidity}</span></div>
            <div className={styles.scoreRow}><span>Type</span><span>{item.scoreMarketType}</span></div>
            {item.scoreCorrelationPenalty > 0 && (
              <div className={`${styles.scoreRow} ${styles.scoreRowPenalty}`}>
                <span>Cluster penalty</span><span>-{item.scoreCorrelationPenalty}</span>
              </div>
            )}
            <div className={styles.scoreRowTotal}><span>Total</span><span>{item.scoreTotal}</span></div>
            {item.scoreNotes.length > 0 && (
              <div className={styles.scoreNotes}>
                {item.scoreNotes.slice(0, 4).map((note, i) => (
                  <div key={i} className={styles.scoreNote}>{note}</div>
                ))}
                {item.scoreNotes.length > 4 && (
                  <div className={styles.scoreNote}>+{item.scoreNotes.length - 4} more</div>
                )}
              </div>
            )}
          </div>
        );
      })()}
    </>
  );
}
