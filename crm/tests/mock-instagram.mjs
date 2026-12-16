// Tiny stand-in for the Instagram Graph API (graph.instagram.com) used by e2e tests (port 4012). Invented data only, no network.
// Token "IGAAmockValid00000000000000000000" works; anything else 400 (like Meta's "Invalid OAuth access token").
// Sent DMs are recorded, not delivered: GET /__sent lists them, DELETE /__sent clears them and restarts message ids at mid.mock.1.
import { createServer } from "node:http";

const TOKEN = "Bearer IGAAmockValid00000000000000000000";
const users = { "9900001": "mia.mock", "9900002": "noah.mock" }; // IGSID -> username
let sent = [], seq = 0;
createServer(async (req, res) => {
  const send = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/__health") return send(200, { ok: true });
  if (u.pathname === "/__sent") { if (req.method === "DELETE") { sent = []; seq = 0; } return send(200, sent); }
  const [, ver, id, edge] = u.pathname.split("/");
  if (ver !== "v23.0") return send(404, { error: { message: "Unknown path" } });
  if (req.headers.authorization !== TOKEN) return send(400, { error: { message: "Invalid OAuth access token - Cannot parse access token", type: "OAuthException", code: 190 } });
  if (req.method === "GET" && id === "me" && !edge) return send(200, { user_id: "17840000000000001", username: "shadowop.mock", id: "17840000000000001" });
  if (req.method === "GET" && users[id]) return send(200, { id, username: users[id] });
  if (req.method === "POST" && id === "me" && edge === "messages") {
    let b = ""; for await (const c of req) b += c;
    const j = JSON.parse(b);
    if (!j?.recipient?.id || typeof j?.message?.text !== "string") return send(400, { error: { message: "Invalid parameter" } });
    const message_id = `mid.mock.${++seq}`;
    sent.push({ to: j.recipient.id, text: j.message.text, message_id });
    return send(200, { recipient_id: j.recipient.id, message_id });
  }
  send(404, { error: { message: "Unsupported request" } });
}).listen(4012, "127.0.0.1");
