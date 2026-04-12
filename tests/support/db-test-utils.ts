const action = process.argv[2] ?? "help";

if (action === "reset") {
  console.log("Database reset stub complete.");
  process.exit(0);
}

if (action === "seed") {
  console.log("Database seed stub complete.");
  process.exit(0);
}

console.error(`Unknown db test action: ${action}`);
process.exit(1);

export {};
