import { getDb } from "../../db/get-db";
import * as sqliteMarketRepo from "./infrastructure/sqlite-market-repository";
import * as sqliteFetchRunRepo from "./infrastructure/sqlite-fetch-run-repository";
import * as sqliteSettingsRepo from "./infrastructure/sqlite-settings-repository";
import * as sqliteReviewRepo from "./infrastructure/sqlite-review-repository";
import {
  queryMarketList as queryMarketListSvc,
  getMarketDetail as getMarketDetailSvc,
  type MarketQueryDeps,
  type MarketListResponse,
  type MarketDetailResponse,
} from "./application/market-query-service";
import {
  updateReview as updateReviewSvc,
  setEventHidden as setEventHiddenSvc,
  type UserReviewDeps,
  type ReviewUpdateInput,
  type ReviewUpdateResult,
  type SetEventHiddenInput,
  type SetEventHiddenResult,
} from "./application/user-review-service";
import { exportMarketsCsv as exportMarketsCsvSvc } from "./application/csv-export-service";
import {
  executeFetch,
  type FetchResult,
  type MarketFetchServiceDeps,
} from "./application/market-fetch-service";
import { createPolymarketProvider } from "../polymarket/polymarket-provider";
import { createMockMarketProvider } from "../polymarket/mock-market-provider";
import type { FetchRun, MarketSource, ScreenerSettings } from "./domain/market";
import type { ScreenerRequestParams } from "./application/screener-service";

// --- Dependency wiring ---

function getQueryDeps(): MarketQueryDeps {
  const db = getDb();
  return {
    settings: {
      getSettings: () => sqliteSettingsRepo.getSettings(db),
    },
    fetchRuns: {
      getLatestSuccessfulFetchRunId: (source) =>
        sqliteFetchRunRepo.getLatestSuccessfulFetchRunId(db, source),
    },
    markets: {
      listMarkets: (filters) => sqliteMarketRepo.listMarkets(db, filters),
      getMarketById: (source, id) => sqliteMarketRepo.getMarketById(db, source, id),
    },
  };
}

function getReviewDeps(): UserReviewDeps {
  const db = getDb();
  return {
    reviews: {
      upsertReview: (patch) => sqliteReviewRepo.upsertReview(db, patch),
      setHiddenByEventId: (source, eventId, hidden) =>
        sqliteReviewRepo.setHiddenByEventId(db, source, eventId, hidden),
    },
  };
}

function getFetchDeps(source: MarketSource): MarketFetchServiceDeps {
  const db = getDb();

  const provider =
    source === "mock"
      ? createMockMarketProvider()
      : createPolymarketProvider({
          gammaBaseUrl:
            process.env.POLYMARKET_GAMMA_URL ?? "https://gamma-api.polymarket.com",
          clobBaseUrl:
            process.env.POLYMARKET_CLOB_URL ?? "https://clob.polymarket.com",
        });

  return {
    provider,
    fetchRunRepo: {
      createFetchRun: (s, p) => sqliteFetchRunRepo.createFetchRun(db, s, p),
      completeFetchRun: (id, status, count, warnings, errorText) =>
        sqliteFetchRunRepo.completeFetchRun(db, id, status, count, warnings, errorText),
      getFetchRunById: (id) => sqliteFetchRunRepo.getFetchRunById(db, id),
      getLatestSuccessfulFetchRunId: (s) =>
        sqliteFetchRunRepo.getLatestSuccessfulFetchRunId(db, s),
      getLatestFetchRun: (s) => sqliteFetchRunRepo.getLatestFetchRun(db, s),
    },
    marketRepo: {
      upsertMany: (markets, fetchRunId) =>
        sqliteMarketRepo.upsertMany(db, markets, fetchRunId),
    },
  };
}

// --- Composed service functions ---

export function queryMarketList(params: ScreenerRequestParams): MarketListResponse {
  return queryMarketListSvc(getQueryDeps(), params);
}

export function getMarketDetail(
  source: MarketSource,
  marketId: string,
): MarketDetailResponse | null {
  return getMarketDetailSvc(getQueryDeps(), source, marketId);
}

export function updateReview(input: ReviewUpdateInput): ReviewUpdateResult {
  return updateReviewSvc(getReviewDeps(), input);
}

export function setEventHidden(input: SetEventHiddenInput): SetEventHiddenResult {
  return setEventHiddenSvc(getReviewDeps(), input);
}

export function exportMarketsCsv(params: ScreenerRequestParams): string {
  return exportMarketsCsvSvc(getQueryDeps(), params);
}

export async function fetchMarkets(source: MarketSource): Promise<FetchResult> {
  const deps = getFetchDeps(source);
  const settings = getScreenerSettings();
  return executeFetch(deps, source, settings);
}

export function getScreenerSettings(): ScreenerSettings {
  const db = getDb();
  return sqliteSettingsRepo.getSettings(db);
}

export function updateScreenerSettings(settings: ScreenerSettings): ScreenerSettings {
  const db = getDb();
  return sqliteSettingsRepo.updateSettings(db, settings);
}

export function getLatestFetchRun(source: MarketSource): FetchRun | null {
  const db = getDb();
  return sqliteFetchRunRepo.getLatestFetchRun(db, source);
}
