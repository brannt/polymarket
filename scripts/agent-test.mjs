/**
 * Agent test: single-command autonomous validation path.
 *
 * Runs the full suite: verify:fast, then integration tests, then smoke test.
 * Designed for non-interactive execution by AI agents.
 *
 * Usage: node scripts/agent-test.mjs
 */

import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

function run(label, command) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`[agent:test] ${label}`);
  console.log(`${"=".repeat(60)}\n`);
  try {
    execSync(command, { cwd: ROOT, stdio: "inherit", timeout: 300_000 });
    console.log(`\n[agent:test] ${label}: PASSED\n`);
    return true;
  } catch {
    console.error(`\n[agent:test] ${label}: FAILED\n`);
    return false;
  }
}

const steps = [
  ["Pre-commit checks (verify:fast)", "pnpm verify:fast"],
  ["Integration tests", "pnpm test:integration"],
  ["Smoke test", "pnpm smoke"],
];

let allPassed = true;
const results = [];

for (const [label, command] of steps) {
  const passed = run(label, command);
  results.push({ label, passed });
  if (!passed) {
    allPassed = false;
    // Continue running remaining steps to get full picture
  }
}

console.log(`\n${"=".repeat(60)}`);
console.log("[agent:test] Summary");
console.log(`${"=".repeat(60)}`);
for (const { label, passed } of results) {
  console.log(`  ${passed ? "PASS" : "FAIL"}  ${label}`);
}
console.log();

if (!allPassed) {
  console.error("[agent:test] Some checks failed. See output above.");
  process.exit(1);
}

console.log("[agent:test] All checks passed.");
process.exit(0);
