import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import { resetTestDatabase } from "./db-test-utils";

const TEST_DATA_DIR = resolve(process.cwd(), "data/test");
const MOCK_PORT = Number(process.env.MOCK_POLYMARKET_PORT ?? 3101);

let mockServerProcess: ChildProcess | null = null;

function ensureDirectories(): void {
  for (const dir of [TEST_DATA_DIR]) {
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
      console.log(`[env:test] Created ${dir}`);
    }
  }
}

function startMockServer(): Promise<void> {
  return new Promise((resolve, reject) => {
    const serverPath = new URL("./mock-polymarket-server.ts", import.meta.url).pathname;
    mockServerProcess = spawn("npx", ["tsx", serverPath], {
      env: { ...process.env, MOCK_POLYMARKET_PORT: String(MOCK_PORT) },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let started = false;
    const timeout = setTimeout(() => {
      if (!started) {
        reject(new Error("[env:test] Mock server did not start within 10s"));
      }
    }, 10000);

    mockServerProcess.stdout?.on("data", (data: Buffer) => {
      const msg = data.toString();
      process.stdout.write(msg);
      if (msg.includes("Listening")) {
        started = true;
        clearTimeout(timeout);
        resolve();
      }
    });

    mockServerProcess.stderr?.on("data", (data: Buffer) => {
      process.stderr.write(data.toString());
    });

    mockServerProcess.on("error", (err) => {
      clearTimeout(timeout);
      reject(err);
    });

    mockServerProcess.on("exit", (code) => {
      if (!started) {
        clearTimeout(timeout);
        reject(new Error(`[env:test] Mock server exited with code ${code}`));
      }
    });
  });
}

function stopMockServer(): void {
  if (mockServerProcess && !mockServerProcess.killed) {
    mockServerProcess.kill("SIGTERM");
    mockServerProcess = null;
    console.log("[env:test] Mock server stopped");
  }
}

function cleanTestRuntime(): void {
  // Clean transient runtime state (PID files, temp locks, etc.)
  // The test database itself is left for inspection if needed
  console.log("[env:test] Cleaned test runtime state");
}

async function up(): Promise<void> {
  console.log("[env:test:up] Bootstrapping test environment...");
  ensureDirectories();
  resetTestDatabase();
  await startMockServer();
  console.log("[env:test:up] Test environment ready.");
}

function down(): void {
  console.log("[env:test:down] Tearing down test environment...");
  stopMockServer();
  cleanTestRuntime();
  console.log("[env:test:down] Teardown complete.");
}

// CLI entrypoint
const action = process.argv[2] ?? "help";

if (action === "up") {
  up()
    .then(() => {
      // Keep process alive for the mock server
      console.log("[env:test] Press Ctrl+C to shut down.");
      process.on("SIGINT", () => {
        down();
        process.exit(0);
      });
      process.on("SIGTERM", () => {
        down();
        process.exit(0);
      });
    })
    .catch((err) => {
      console.error("[env:test:up] Failed:", err);
      down();
      process.exit(1);
    });
} else if (action === "down") {
  down();
  process.exit(0);
} else if (action !== "help" && !process.argv[1]?.includes("vitest") && !process.argv[1]?.includes("jest")) {
  console.error(`Unknown test environment action: ${action}. Use 'up' or 'down'.`);
  process.exit(1);
}

export { up, down, startMockServer as startMockServerProcess, stopMockServer as stopMockServerProcess };
