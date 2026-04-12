import { existsSync, readFileSync } from "node:fs";

const requiredFiles = [
  ".gitignore",
  "package.json",
  "pnpm-lock.yaml",
  "tsconfig.json",
];

const missingFiles = requiredFiles.filter((file) => !existsSync(file));

if (missingFiles.length > 0) {
  console.error(`Missing required files: ${missingFiles.join(", ")}`);
  process.exit(1);
}

const packageJson = JSON.parse(readFileSync("package.json", "utf8"));

if (!String(packageJson.packageManager ?? "").startsWith("pnpm@")) {
  console.error("package.json must declare pnpm as the package manager.");
  process.exit(1);
}

console.log("Repository checks passed.");
