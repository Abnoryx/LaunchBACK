import { DEFAULT_TZ } from "@/lib/dates";
import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSecret } from "@/lib/secrets";
import { mcpTools, callMcpTool, ownerScoped } from "@/lib/ai/mcp";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROTOCOL = "2025-06-18";
type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
const reply = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const fail = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

/**
 * MCP server (Streamable HTTP, JSON responses, no sessions) so Claude can read launchback and add follow-ups/notes.
 * URL /api/mcp/{owner}, header `Authorization: Bearer <key from Settings → Claude (MCP)>`.
 */
export async function POST(req: Request, { params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  const key = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!UUID.test(owner) || !key) return NextResponse.json(fail(null, -32001, "unauthorized"), { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  const secret = await getSecret(owner, "mcp");
  if (!secret || secret.length !== key.length || !timingSafeEqual(Buffer.from(secret), Buffer.from(key))) return NextResponse.json(fail(null, -32001, "unauthorized"), { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  const raw = await req.text();
  if (raw.length > 200_000) return NextResponse.json(fail(null, -32600, "request too large"), { status: 413 });
  let body: Rpc | Rpc[];
  try { body = JSON.parse(raw); } catch { return NextResponse.json(fail(null, -32700, "parse error"), { status: 400 }); }
  const admin = supabaseAdmin();
  const { data: s } = await admin.from("settings").select("currency, timezone, business_name").eq("owner_id", owner).maybeSingle();
  const sb = ownerScoped(admin, owner);
  const handle = async (m: Rpc) => {
    switch (m.method) {
      case "initialize": return reply(m.id, { protocolVersion: PROTOCOL, capabilities: { tools: { listChanged: false } }, serverInfo: { name: "launchback", version: "1.0.0" },
        instructions: `CRM of ${s?.business_name ?? "Shadow Op"}: creators (leads), deals, sales and money owed (${s?.currency ?? "USD"}). Read tools are safe. add_follow_up and add_note change data: ask the user first.` });
      case "ping": return reply(m.id, {});
      case "tools/list": return reply(m.id, { tools: mcpTools() });
      case "tools/call": {
        const name = String(m.params?.name ?? ""), args = (m.params?.arguments ?? {}) as Record<string, unknown>;
        if (!mcpTools().some((t) => t.name === name)) return fail(m.id, -32602, `unknown tool ${name}`);
        const out = await callMcpTool(sb, owner, name, args, { currency: s?.currency ?? "USD", tz: s?.timezone ?? DEFAULT_TZ }).catch(() => ({ error: "tool failed" }));
        return reply(m.id, { content: [{ type: "text", text: JSON.stringify(out).slice(0, 50000) }], isError: !!(out && typeof out === "object" && "error" in out) });
      }
      default: return m.id === undefined ? null : fail(m.id, -32601, `method not found: ${m.method}`);
    }
  };
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 20).map(handle))).filter(Boolean);
    return out.length ? NextResponse.json(out) : new Response(null, { status: 202 });
  }
  const out = await handle(body);
  return out ? NextResponse.json(out) : new Response(null, { status: 202 }); // notifications get no body
}

export function GET() { return new Response("Use POST (MCP Streamable HTTP).", { status: 405, headers: { Allow: "POST" } }); }
