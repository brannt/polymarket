"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { SortField } from "../types";
import { SORT_FIELDS } from "../types";
import styles from "./dashboard.module.css";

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

  const hasFilters =
    get("q") ||
    get("category") ||
    get("noMin") ||
    get("noMax") ||
    get("yesMin") ||
    get("yesMax") ||
    get("minLiquidity") ||
    get("maxSpread") ||
    get("minHoursToExpiry") ||
    get("maxHoursToExpiry") ||
    get("shortlistedOnly") ||
    get("includeHidden");

  return (
    <>
      <div className={styles.filterBar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search markets\u2026"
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
          {get("sortDir") === "asc" ? "\u2191 Asc" : "\u2193 Desc"}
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
            <label>Min hours to expiry</label>
            <input
              type="number"
              step="1"
              min="0"
              placeholder="48"
              defaultValue={get("minHoursToExpiry")}
              onBlur={(e) =>
                update({ minHoursToExpiry: e.target.value || null })
              }
            />
          </div>
          <div className={styles.filterGroup}>
            <label>Max hours to expiry</label>
            <input
              type="number"
              step="1"
              min="0"
              placeholder=""
              defaultValue={get("maxHoursToExpiry")}
              onBlur={(e) =>
                update({ maxHoursToExpiry: e.target.value || null })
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
