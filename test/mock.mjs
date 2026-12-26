
import { createServer } from "node:http";

/** Start a local fake Apify API that records the request and returns canned items. */
export async function startMock(items, status = 200) {
  const seen = {};
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      seen.method = req.method;
      seen.url = req.url;
      seen.auth = req.headers.authorization;
      seen.body = body ? JSON.parse(body) : null;
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json");
      res.end(status === 200 ? JSON.stringify(items) : JSON.stringify({ error: { message: "bad token" } }));
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { server, seen, base: `http://127.0.0.1:${server.address().port}` };
}
