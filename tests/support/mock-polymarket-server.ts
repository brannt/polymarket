import { createServer } from "node:http";

const port = Number(process.env.MOCK_POLYMARKET_PORT ?? 3101);

const server = createServer((request, response) => {
  response.setHeader("content-type", "application/json");

  if (request.url === "/health") {
    response.end(JSON.stringify({ ok: true, port }));
    return;
  }

  response.statusCode = 404;
  response.end(JSON.stringify({ error: "Not implemented in scaffold" }));
});

server.listen(port, () => {
  console.log(`Mock Polymarket server listening on http://127.0.0.1:${port}`);
});
