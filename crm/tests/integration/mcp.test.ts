import { beforeAll, expect, it } from "vitest";
import { POST } from "@/app/api/mcp/[owner]/route";
import { setSecret } from "@/lib/secrets";
import { admin, resetData } from "../e2e/helpers";

const KEY = "lbk_mcp_" + "m".repeat(32);
let owner = "", creator = "";
const rpc = (body: unknown, key = KEY, who = () => owner) => POST(new Request("http://x/api/mcp/" + who(), { method: "POST", body: JSON.stringify(body), headers: { authorization: `Bearer ${key}`, "content-type": "application/json" } }), { params: Promise.resolve({ owner: who() }) });

beforeAll(async () => {
  owner = await resetData(); const a = admin();
  creator = (await a.from("creators").insert({ owner_id: owner, name: "Mcp Mia", handle: "mcp_mia" }).select("id").single()).data!.id;
  await a.from("sales").insert({ owner_id: owner, creator_id: creator, gross_cents: 10000, share_pct: 25 });
  await setSecret(owner, "mcp", KEY);
});

it("refuses a wrong key, a missing key and an unknown owner", async () => {
  expect((await rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, "lbk_mcp_" + "x".repeat(32))).status).toBe(401);
  expect((await rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, "")).status).toBe(401);
  expect((await rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, KEY, () => "00000000-0000-0000-0000-000000000000")).status).toBe(401);
});

it("speaks MCP: initialize, notifications, tools/list", async () => {
  const init = await (await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } })).json();
  expect(init.result).toMatchObject({ protocolVersion: "2025-06-18", serverInfo: { name: "launchback" }, capabilities: { tools: {} } });
  expect((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
  const list = await (await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" })).json();
  const names = list.result.tools.map((t: { name: string }) => t.name);
  expect(names).toEqual(expect.arrayContaining(["get_summary", "search_creators", "list_owed", "add_follow_up", "add_note"]));
  expect(names.some((n: string) => n.startsWith("propose_"))).toBe(false);
  expect((await (await rpc({ jsonrpc: "2.0", id: 3, method: "nope" })).json()).error.code).toBe(-32601);
});

it("reads only this owner's data and writes follow-ups and notes", async () => {
  const call = async (name: string, args: object) => JSON.parse((await (await rpc({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name, arguments: args } })).json()).result.content[0].text);
  expect(await call("list_owed", {})).toEqual([expect.objectContaining({ creator: "Mcp Mia", owed: "$25.00" })]);
  expect((await call("search_creators", { query: "mia" }))[0]).toMatchObject({ name: "Mcp Mia", handle: "mcp_mia" });
  expect(await call("add_follow_up", { creator_id: creator, title: "Send the outline", days: 2 })).toMatchObject({ ok: true });
  expect(await call("add_note", { creator_id: creator, note: "Prefers voice notes" })).toMatchObject({ ok: true });
  expect(await call("add_note", { creator_id: "00000000-0000-0000-0000-000000000000", note: "x" })).toEqual({ error: "Creator not found" });
  const a = admin();
  expect((await a.from("tasks").select("title, owner_id").eq("creator_id", creator)).data).toEqual([{ title: "Send the outline", owner_id: owner }]);
  expect((await a.from("activities").select("detail").eq("creator_id", creator).eq("type", "note.added")).data).toEqual([{ detail: "Prefers voice notes" }]);
});
