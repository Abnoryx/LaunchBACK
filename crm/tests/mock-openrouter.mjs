// Tiny stand-in for OpenRouter used by e2e tests (port 4010). No network, no real key, no cost.
// Key "sk-or-v1-mock-valid-0000000000" works; "sk-or-v1-mock-broke-0000000000" gets 402; anything else 401.
import { createServer } from "node:http";

const VALID = "Bearer sk-or-v1-mock-valid-0000000000", BROKE = "Bearer sk-or-v1-mock-broke-0000000000";
let last = null;
const models = { data: [
  { id: "anthropic/claude-sonnet-5.5", name: "Anthropic: Claude Sonnet 5.5", supported_parameters: ["tools"], pricing: { prompt: "0.000002" } },
  { id: "mock/cheap-model", name: "Mock: Cheap", supported_parameters: ["tools"], pricing: { prompt: "0.0000001" } },
  { id: "mock/no-tools", name: "Mock: No tools", supported_parameters: [], pricing: { prompt: "0" } },
] };

function pickTool(q) {
  q = q.toLowerCase();
  if (q.startsWith("move ")) return ["propose_move_stage", { handle: q.split(" ")[1], stage: "Interested" }];
  if (q.includes("owe")) return ["list_owed", {}];
  if (q.includes("follow")) return ["list_followups", { when: "overdue" }];
  if (q.includes("summary")) return ["get_summary", {}];
  return ["search_creators", { query: q.split(" ").pop() }];
}

createServer(async (req, res) => {
  const send = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  if (req.method === "GET" && req.url === "/api/v1/models") return send(200, models);
  if (req.method === "GET" && req.url === "/__last") return send(200, last ?? {});
  if (req.method !== "POST" || req.url !== "/api/v1/chat/completions") return send(404, { error: "not found" });
  let raw = ""; for await (const c of req) raw += c;
  const body = JSON.parse(raw); last = { auth: req.headers.authorization?.slice(0, 20), ...body };
  if (req.headers.authorization === BROKE) return send(402, { error: { message: "Insufficient credits" } });
  if (req.headers.authorization !== VALID) return send(401, { error: { message: "No auth credentials found" } });
  const msgs = body.messages, lastUser = msgs.map((m) => m.role).lastIndexOf("user");
  // a DM screenshot (image part): answer like a vision model reading it
  if (Array.isArray(msgs[lastUser]?.content) && msgs[lastUser].content.some((p) => p.type === "image_url"))
    return send(200, { choices: [{ message: { role: "assistant", content: '```json\n{"handle":"mock_reader","name":"Mock Reader","last_from":"them","summary":"Asked how much the course would cost","interest":"interested","follow_up_days":2}\n```' } }] });
  const toolMsgs = msgs.slice(lastUser + 1).filter((m) => m.role === "tool");
  if (!toolMsgs.length && body.tools?.length) {
    const [name, args] = pickTool(msgs[lastUser].content);
    return send(200, { choices: [{ message: { role: "assistant", content: null, tool_calls: [{ id: "call_1", type: "function", function: { name, arguments: JSON.stringify(args) } }] } }] });
  }
  return send(200, { choices: [{ message: { role: "assistant", content: `Mock answer from data: ${toolMsgs.map((m) => m.content).join(" ").slice(0, 400)}` } }] });
}).listen(4010, "127.0.0.1", () => console.log("mock openrouter on 4010"));
