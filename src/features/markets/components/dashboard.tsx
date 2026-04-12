"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { MarketListData } from "../types";
import { FetchButton } from "./fetch-button";
import { FilterPanel } from "./filter-panel";
import { MarketTable } from "./market-table";
import { FetchInfo } from "./fetch-info";
import styles from "./dashboard.module.css";

interface DashboardProps {
  data: MarketListData;
}

function DashboardInner({ data }: DashboardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isMock = data.source === "mock";

  function toggleSource() {
    const params = new URLSearchParams(searchParams.toString());
    if (isMock) {
      params.delete("source");
    } else {
      params.set("source", "mock");
    }
    params.delete("offset");
    router.push(`/?${params.toString()}`);
  }

  function handleExport() {
    const params = new URLSearchParams(searchParams.toString());
    window.open(`/api/markets/export?${params.toString()}`, "_blank");
  }

  return (
    <>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1>Markets</h1>
          <button
            className={`${styles.sourceBadge} ${isMock ? styles.sourceMock : styles.sourceLive}`}
            onClick={toggleSource}
            title={`Switch to ${isMock ? "live" : "mock"} data`}
          >
            {isMock ? "Mock" : "Live"}
          </button>
        </div>
        <div className={styles.headerRight}>
          <button
            className="btn btn-sm btn-secondary"
            onClick={handleExport}
            title="Export filtered markets as CSV"
          >
            Export CSV
          </button>
          <FetchButton source={data.source} />
        </div>
      </div>

      <FetchInfo lastFetchRun={data.lastFetchRun} source={data.source} />

      <FilterPanel />
      <MarketTable
        items={data.items}
        total={data.total}
        source={data.source}
      />
    </>
  );
}

export function Dashboard({ data }: DashboardProps) {
  return (
    <Suspense>
      <DashboardInner data={data} />
    </Suspense>
  );
}
