import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const port = Number(process.env.MOCK_POLYMARKET_PORT ?? 3101);

const fixturesDir = resolve(import.meta.dirname ?? __dirname, "../fixtures/polymarket");

function loadFixture<T>(name: string): T {
  return JSON.parse(readFileSync(resolve(fixturesDir, name), "utf8")) as T;
}

type GammaEvent = Record<string, unknown> & { markets?: Record<string, unknown>[] };

function collectBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function parseUrl(raw: string | undefined): URL {
  return new URL(raw ?? "/", "http://localhost");
}

async function handleRequest(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("content-type", "application/json");

  const url = parseUrl(req.url);
  const method = (req.method ?? "GET").toUpperCase();

  // Health check
  if (url.pathname === "/health") {
    res.end(JSON.stringify({ ok: true, service: "mock-polymarket", port }));
    return;
  }

  // Gamma: GET /events
  if (method === "GET" && url.pathname === "/events") {
    const events = loadFixture<GammaEvent[]>("gamma-events.json");

    const active = url.searchParams.get("active");
    const closed = url.searchParams.get("closed");
    const limitParam = url.searchParams.get("limit");
    const offsetParam = url.searchParams.get("offset");

    let filtered = events;

    if (active === "true") {
      filtered = filtered.filter((e) => e.active === true);
    }
    if (closed === "false") {
      filtered = filtered.filter((e) => e.closed === false);
    }

    const offset = offsetParam ? Number(offsetParam) : 0;
    const limit = limitParam ? Number(limitParam) : 100;
    const paginated = filtered.slice(offset, offset + limit);

    res.end(JSON.stringify(paginated));
    return;
  }

  // CLOB: POST /prices  (batched price lookup)
  if (method === "POST" && url.pathname === "/prices") {
    const body = await collectBody(req);
    let requests: Array<{ token_id: string; side?: string }>;
    try {
      requests = JSON.parse(body);
    } catch {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Invalid payload" }));
      return;
    }

    const allPrices = loadFixture<Record<string, Record<string, number>>>("clob-prices.json");
    const result: Record<string, Record<string, number>> = {};

    for (const req of requests) {
      const tokenPrices = allPrices[req.token_id];
      if (tokenPrices) {
        if (req.side) {
          result[req.token_id] = { [req.side]: tokenPrices[req.side] ?? 0 };
        } else {
          result[req.token_id] = tokenPrices;
        }
      }
    }

    res.end(JSON.stringify(result));
    return;
  }

  // CLOB: POST /spreads  (batched spread lookup)
  if (method === "POST" && url.pathname === "/spreads") {
    const body = await collectBody(req);
    let requests: Array<{ token_id: string }>;
    try {
      requests = JSON.parse(body);
    } catch {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Invalid payload" }));
      return;
    }

    const usePartialError = url.searchParams.get("partial_error") === "true";
    const fixture = usePartialError ? "clob-spreads-partial-error.json" : "clob-spreads.json";
    const allSpreads = loadFixture<Record<string, string>>(fixture);
    const result: Record<string, string> = {};

    for (const req of requests) {
      const spread = allSpreads[req.token_id];
      if (spread !== undefined) {
        result[req.token_id] = spread;
      }
    }

    // If partial error mode, return only the subset (simulates some tokens failing)
    res.end(JSON.stringify(result));
    return;
  }

  // CLOB: GET /spread?token_id=...
  if (method === "GET" && url.pathname === "/spread") {
    const tokenId = url.searchParams.get("token_id");
    if (!tokenId) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Invalid token id" }));
      return;
    }

    const allSpreads = loadFixture<Record<string, string>>("clob-spreads.json");
    const spread = allSpreads[tokenId];
    if (spread === undefined) {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: "No orderbook exists for the requested token id" }));
      return;
    }

    res.end(JSON.stringify({ spread }));
    return;
  }

  // 404 for unmatched routes
  res.statusCode = 404;
  res.end(JSON.stringify({ error: `Route not found: ${method} ${url.pathname}` }));
}

const server = createServer((req, res) => {
  handleRequest(req, res).catch((err) => {
    console.error("[mock-polymarket] Internal error:", err);
    res.statusCode = 500;
    res.end(JSON.stringify({ error: "Internal mock server error" }));
  });
});

// When run directly via tsx/node, start listening
if (process.argv[1] && (import.meta.url.endsWith(process.argv[1]) || process.argv[1].endsWith("mock-polymarket-server.ts"))) {
  server.listen(port, () => {
    console.log(`[mock-polymarket] Listening on http://127.0.0.1:${port}`);
  });
}

export { server, port };

export function startMockServer(customPort?: number): Promise<number> {
  const listenPort = customPort ?? port;
  return new Promise((resolve, reject) => {
    server.listen(listenPort, "127.0.0.1", () => {
      console.log(`[mock-polymarket] Listening on http://127.0.0.1:${listenPort}`);
      resolve(listenPort);
    });
    server.on("error", reject);
  });
}

export function stopMockServer(): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}
