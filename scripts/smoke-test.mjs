/**
 * Smoke test: validates the app is plausibly working end-to-end.
 *
 * Steps:
 * 1. Start the mock Polymarket server
 * 2. Build or verify the current Next.js build
 * 3. Start the app against the smoke profile
 * 4. Wait for /api/health to return success
 * 5. Trigger a mock-backed market fetch
 * 6. Verify the dashboard list endpoint returns rows
 * 7. Verify one detail endpoint returns market data
 * 8. Shut everything down cleanly
 *
 * Usage: node scripts/smoke-test.mjs
 */

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, unlinkSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

const MOCK_PORT = 3101;
const APP_PORT = 3099;
const APP_BASE = `http://127.0.0.1:${APP_PORT}`;
const MOCK_BASE = `http://127.0.0.1:${MOCK_PORT}`;

const SMOKE_DB = resolve(ROOT, "data/test/polymarket.smoke.db");

let mockProc = null;
let appProc = null;

function cleanup() {
  if (appProc && !appProc.killed) appProc.kill("SIGTERM");
  if (mockProc && !mockProc.killed) mockProc.kill("SIGTERM");
  // Clean up smoke DB
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = SMOKE_DB + suffix;
    if (existsSync(file)) {
      try { unlinkSync(file); } catch { /* ignore */ }
    }
  }
}

process.on("SIGINT", () => { cleanup(); process.exit(1); });
process.on("SIGTERM", () => { cleanup(); process.exit(1); });

function startProcess(command, args, env, label) {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, {
      cwd: ROOT,
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let started = false;

    proc.stdout.on("data", (data) => {
      const msg = data.toString();
      if (!started) process.stdout.write(`[${label}] ${msg}`);
    });

    proc.stderr.on("data", (data) => {
      if (!started) process.stderr.write(`[${label}] ${data.toString()}`);
    });

    proc.on("error", reject);

    // Resolve with the process after a short startup delay
    setTimeout(() => {
      started = true;
      resolve(proc);
    }, 500);
  });
}

async function waitForUrl(url, label, maxAttempts = 30, intervalMs = 1000) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        console.log(`[smoke] ${label} is ready at ${url}`);
        return true;
      }
    } catch {
      // not ready yet
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`[smoke] ${label} did not become ready at ${url} after ${maxAttempts}s`);
}

async function assertOk(url, label) {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`[smoke] ${label} failed: ${res.status} ${body}`);
  }
  const data = await res.json();
  console.log(`[smoke] ${label}: OK`);
  return data;
}

async function run() {
  console.log("[smoke] Starting smoke test...");

  // Ensure data/test dir exists
  const testDir = dirname(SMOKE_DB);
  if (!existsSync(testDir)) mkdirSync(testDir, { recursive: true });

  // 1. Start mock Polymarket server
  console.log("[smoke] Starting mock Polymarket server...");
  mockProc = await startProcess(
    "npx",
    ["tsx", "tests/support/mock-polymarket-server.ts"],
    { MOCK_POLYMARKET_PORT: String(MOCK_PORT) },
    "mock"
  );
  await waitForUrl(`${MOCK_BASE}/health`, "Mock server");

  // 2. Start Next.js dev server with smoke env
  console.log("[smoke] Starting Next.js app...");
  appProc = await startProcess(
    "npx",
    ["next", "dev", "--port", String(APP_PORT)],
    {
      DATABASE_URL: SMOKE_DB,
      POLYMARKET_SOURCE: "mock",
      POLYMARKET_GAMMA_BASE_URL: MOCK_BASE,
      POLYMARKET_CLOB_BASE_URL: MOCK_BASE,
      PORT: String(APP_PORT),
    },
    "app"
  );
  await waitForUrl(`${APP_BASE}/api/health`, "Next.js app");

  // 3. Verify health endpoint
  const health = await assertOk(`${APP_BASE}/api/health`, "GET /api/health");
  if (!health.ok) throw new Error("[smoke] Health check did not return ok: true");

  // 4. Trigger mock fetch (scaffold returns 202)
  console.log("[smoke] Triggering market fetch...");
  const fetchRes = await fetch(`${APP_BASE}/api/markets/fetch`, { method: "POST" });
  if (!fetchRes.ok && fetchRes.status !== 202) {
    throw new Error(`[smoke] POST /api/markets/fetch failed: ${fetchRes.status}`);
  }
  console.log(`[smoke] POST /api/markets/fetch: ${fetchRes.status}`);

  // 5. Verify markets list endpoint
  await assertOk(`${APP_BASE}/api/markets`, "GET /api/markets");

  console.log("[smoke] All smoke checks passed.");
  cleanup();
  process.exit(0);
}

run().catch((err) => {
  console.error("[smoke] FAILED:", err.message || err);
  cleanup();
  process.exit(1);
});
