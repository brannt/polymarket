import { existsSync, readFileSync } from "node:fs";

const errors = [];

// Required root files
const requiredFiles = [
  ".gitignore",
  "package.json",
  "pnpm-lock.yaml",
  "tsconfig.json",
];

const missingFiles = requiredFiles.filter((file) => !existsSync(file));
if (missingFiles.length > 0) {
  errors.push(`Missing required files: ${missingFiles.join(", ")}`);
}

// Forbidden lock files
const forbiddenLockFiles = ["package-lock.json", "yarn.lock"];
const presentForbidden = forbiddenLockFiles.filter((file) => existsSync(file));
if (presentForbidden.length > 0) {
  errors.push(`Forbidden lock files detected: ${presentForbidden.join(", ")}. Use pnpm exclusively.`);
}

// Validate package.json declares pnpm
const packageJson = JSON.parse(readFileSync("package.json", "utf8"));
if (!String(packageJson.packageManager ?? "").startsWith("pnpm@")) {
  errors.push("package.json must declare pnpm as the package manager.");
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(`[check:repo] ${error}`);
  }
  process.exit(1);
}

console.log("[check:repo] All repository checks passed.");
