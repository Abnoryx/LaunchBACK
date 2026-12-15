// Tiny stand-in for the Airtable REST API used by e2e tests (port 4011). Invented data only, no network.
// Token "patMockValid0000.mock0000000000000000000000" works on base "appMockBase000001"; anything else 401.
// "Disqualified & Rejected" is missing on purpose (404) to test the "table not found" warning.
// Also a fake Make webhook: POST /make-hook/<anything> is recorded; GET /__make lists them, DELETE /__make clears.
import { createServer } from "node:http";

const TOKEN = "Bearer patMockValid0000.mock0000000000000000000000", BASE = "appMockBase000001";
const T = "2026-11-02T10:00:00.000Z";
const tables = {
  "Qualified Leads": [
    { id: "recMockAva000001", createdTime: T, fields: { "Creator Name": "Ava Airtable", Handle: "@ava.at", Followers: 12500, "Engagement Rate": 0.042, "Lead Stage": "Interested", Niche: "Fitness", "Instagram PK": "1110001", Notes: "Met via reel comments" } },
    { id: "recMockBen000002", createdTime: T, fields: { "Creator Name": "Ben Base", Handle: "benbase", Followers: 8100, "Lead Stage": "Warm Lead" } },
    { id: "recMockNone00003", createdTime: T, fields: { Followers: 10 } },
  ],
  "Manual Check": [
    { id: "recMockCara00004", createdTime: T, fields: { "Creator Name": "Cara Check", Handle: "cara.check", "Check Status": "Pending", Bio: "Coach" } },
    { id: "recMockAva200005", createdTime: T, fields: { "Creator Name": "Ava Airtable", Handle: "ava.at", "Check Status": "Accepted" } },
  ],
};

let make = [];
createServer(async (req, res) => {
  const send = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/__health") return send(200, { ok: true });
  if (u.pathname === "/__make") { if (req.method === "DELETE") make = []; return send(200, make); }
  if (req.method === "POST" && u.pathname.startsWith("/make-hook/")) {
    let b = ""; for await (const c of req) b += c;
    make.push(JSON.parse(b)); return send(200, { accepted: true });
  }
  const [, v0, base, table] = u.pathname.split("/").map(decodeURIComponent);
  if (req.method !== "GET" || v0 !== "v0") return send(404, { error: "NOT_FOUND" });
  if (req.headers.authorization !== TOKEN) return send(401, { error: { type: "AUTHENTICATION_REQUIRED" } });
  if (base !== BASE || !tables[table]) return send(404, { error: "NOT_FOUND" });
  // two per page so the client has to follow `offset`
  const start = Number(u.searchParams.get("offset") ?? 0), recs = tables[table].slice(start, start + 2);
  send(200, { records: recs, ...(start + 2 < tables[table].length ? { offset: String(start + 2) } : {}) });
}).listen(4011, "127.0.0.1");
