"use client";

import { Suspense } from "react";
import type { MarketListData } from "../types";
import { FetchButton } from "./fetch-button";
import { FilterPanel } from "./filter-panel";
import { MarketTable } from "./market-table";
import styles from "./dashboard.module.css";

interface DashboardProps {
  data: MarketListData;
}

function DashboardInner({ data }: DashboardProps) {
  const isMock = data.source === "mock";

  return (
    <>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1>Markets</h1>
          <span
            className={`${styles.sourceBadge} ${isMock ? styles.sourceMock : styles.sourceLive}`}
          >
            {isMock ? "Mock" : "Live"}
          </span>
        </div>
        <FetchButton source={data.source} />
      </div>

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
