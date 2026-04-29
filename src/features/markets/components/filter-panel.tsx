"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { SortField } from "../types";
import { SORT_FIELDS, GRADE_OPTIONS, MARKET_TYPE_DISPLAY } from "../types";
import type { MarketTypeLabel } from "../types";
import styles from "./dashboard.module.css";

const ALL_MARKET_TYPES: MarketTypeLabel[] = [
  "geopolitics_tail",
  "diplomacy",
  "election",
  "finance",
  "sports",
  "weather",
  "transit_data",
  "other",
];

export function FilterPanel() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [expanded, setExpanded] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);

  const get = useCallback(
    (key: string) => searchParams.get(key) ?? "",
    [searchParams],
  );

  function update(changes: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }
    // Reset offset when filters change
    if (!("offset" in changes)) {
      params.delete("offset");
    }
    router.push(`/?${params.toString()}`);
  }

  function handleSearchChange(value: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      update({ q: value || null });
    }, 300);
  }

  function handleClear() {
    router.push("/");
  }

  function handleCoreStrategy() {
    update({
      coreStrategyOnly: get("coreStrategyOnly") === "true" ? null : "true",
    });
  }

  function handleShortTerm() {
    update({
      shortTermOnly: get("shortTermOnly") === "true" ? null : "true",
    });
  }

  const hasFilters =
    get("q") ||
    get("category") ||
    get("noMin") ||
    get("noMax") ||
    get("yesMin") ||
    get("yesMax") ||
    get("minLiquidity") ||
    get("maxSpread") ||
    get("expiryAfter") ||
    get("expiryBefore") ||
    get("shortlistedOnly") ||
    get("includeHidden") ||
    get("minScore") ||
    get("minGrade") ||
    get("includeMarketTypes") ||
    get("excludeMarketTypes") ||
    get("coreStrategyOnly") ||
    get("shortTermOnly");

  return (
    <>
      <div className={styles.filterBar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search markets…"
          defaultValue={get("q")}
          onChange={(e) => handleSearchChange(e.target.value)}
        />
        <select
          value={get("sortBy") || "noPrice"}
          onChange={(e) =>
            update({ sortBy: e.target.value as SortField })
          }
          style={{ fontSize: "0.85rem" }}
        >
          {SORT_FIELDS.map((f) => (
            <option key={f.value} value={f.value}>
              Sort: {f.label}
            </option>
          ))}
        </select>
        <button
          className="btn-ghost btn btn-sm"
          onClick={() =>
            update({
              sortDir:
                get("sortDir") === "asc" ? "desc" : "asc",
            })
          }
          title="Toggle sort direction"
        >
          {get("sortDir") === "asc" ? "↑ Asc" : "↓ Desc"}
        </button>
        <button
          className={`btn btn-sm ${get("coreStrategyOnly") === "true" ? "" : "btn-secondary"}`}
          onClick={handleCoreStrategy}
          title="NO 0.88-0.95, spread<=0.01, expiry<=10d, exclude election/finance/sports/weather"
        >
          Core strategy
        </button>
        <button
          className={`btn btn-sm ${get("shortTermOnly") === "true" ? "" : "btn-secondary"}`}
          onClick={handleShortTerm}
          title="Expiry within 7 days"
        >
          Short-term
        </button>
        <label className={styles.checkRow}>
          <input
            type="checkbox"
            checked={get("shortlistedOnly") === "true"}
            onChange={(e) =>
              update({
                shortlistedOnly: e.target.checked ? "true" : null,
              })
            }
          />
          Shortlisted
        </label>
        <label className={styles.checkRow}>
          <input
            type="checkbox"
            checked={get("includeHidden") === "true"}
            onChange={(e) =>
              update({
                includeHidden: e.target.checked ? "true" : null,
              })
            }
          />
          Show hidden
        </label>
        <button
          className={styles.filterToggle}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Less filters" : "More filters"}
        </button>
        {hasFilters && (
          <button
            className="btn btn-sm btn-secondary"
            onClick={handleClear}
          >
            Clear all
          </button>
        )}
      </div>

      {expanded && (
        <div className={styles.filterPanel}>
          <div className={styles.filterGroup}>
            <label>Min score</label>
            <input
              type="number"
              step="5"
              min="0"
              max="100"
              placeholder="e.g. 50"
              defaultValue={get("minScore")}
              onBlur={(e) =>
                update({ minScore: e.target.value || null })
              }
            />
          </div>
          <div className={styles.filterGroup}>
            <label>Min grade</label>
            <select
              value={get("minGrade") || ""}
              onChange={(e) =>
                update({ minGrade: e.target.value || null })
              }
            >
              <option value="">Any</option>
              {GRADE_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.filterGroup}>
            <label>Exclude types</label>
            <select
              value={get("excludeMarketTypes") || ""}
              onChange={(e) =>
                update({
                  excludeMarketTypes: e.target.value || null,
                })
              }
            >
              <option value="">None</option>
              {ALL_MARKET_TYPES.map((t) => (
                <option key={t} value={t}>
                  {MARKET_TYPE_DISPLAY[t]}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.filterGroup}>
            <label>Category</label>
            <input
              type="text"
              placeholder="e.g. Politics"
              defaultValue={get("category")}
              onBlur={(e) =>
                update({ category: e.target.value || null })
              }
              onKeyDown={(e) => {
                if (e.key === "Enter")
                  update({
                    category:
                      (e.target as HTMLInputElement).value || null,
                  });
              }}
            />
          </div>
          <div className={styles.filterGroup}>
            <label>NO price min</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              placeholder="0.80"
              defaultValue={get("noMin")}
              onBlur={(e) =>
                update({ noMin: e.target.value || null })
              }
            />
          </div>
          <div className={styles.filterGroup}>
            <label>NO price max</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              placeholder="0.95"
              defaultValue={get("noMax")}
              onBlur={(e) =>
                update({ noMax: e.target.value || null })
              }
            />
          </div>
          <div className={styles.filterGroup}>
            <label>YES price min</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              placeholder="0.05"
              defaultValue={get("yesMin")}
              onBlur={(e) =>
                update({ yesMin: e.target.value || null })
              }
            />
          </div>
          <div className={styles.filterGroup}>
            <label>YES price max</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              placeholder="0.20"
              defaultValue={get("yesMax")}
              onBlur={(e) =>
                update({ yesMax: e.target.value || null })
              }
            />
          </div>
          <div className={styles.filterGroup}>
            <label>Min liquidity ($)</label>
            <input
              type="number"
              step="1000"
              min="0"
              placeholder="10000"
              defaultValue={get("minLiquidity")}
              onBlur={(e) =>
                update({ minLiquidity: e.target.value || null })
              }
            />
          </div>
          <div className={styles.filterGroup}>
            <label>Max spread</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              placeholder="0.10"
              defaultValue={get("maxSpread")}
              onBlur={(e) =>
                update({ maxSpread: e.target.value || null })
              }
            />
          </div>
          <div className={styles.filterGroup}>
            <label>Expiry after</label>
            <input
              type="date"
              defaultValue={get("expiryAfter")}
              onChange={(e) =>
                update({ expiryAfter: e.target.value || null })
              }
            />
          </div>
          <div className={styles.filterGroup}>
            <label>Expiry before</label>
            <input
              type="date"
              defaultValue={get("expiryBefore")}
              onChange={(e) =>
                update({ expiryBefore: e.target.value || null })
              }
            />
          </div>
          <div className={styles.filterGroup}>
            <label>Source</label>
            <select
              value={get("source") || "live"}
              onChange={(e) =>
                update({
                  source: e.target.value === "mock" ? "mock" : null,
                })
              }
            >
              <option value="live">Live</option>
              <option value="mock">Mock</option>
            </select>
          </div>
          <div className={styles.filterGroup}>
            <label>Apply defaults</label>
            <select
              value={get("applyDefaults") || "true"}
              onChange={(e) =>
                update({
                  applyDefaults:
                    e.target.value === "false" ? "false" : null,
                })
              }
            >
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </div>
        </div>
      )}
    </>
  );
}
