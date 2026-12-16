import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TOOLS, runTool } from "./tools";
import { logActivity } from "@/lib/activity";

/**
 * The service-role client scoped to one owner: every select/update/delete gets `owner_id = owner`, and inserts get it set.
 * HANDOVER rule: admin-client code must filter by owner_id itself. Only the calls the MCP tools make are supported.
 */
export function ownerScoped(admin: SupabaseClient, owner: string): SupabaseClient {
  const from = (t: string) => ({
    select: (cols?: string, opts?: { count?: "exact"; head?: boolean }) => admin.from(t).select(cols, opts).eq("owner_id", owner),
    insert: (rows: Record<string, unknown> | Record<string, unknown>[]) => admin.from(t).insert(Array.isArray(rows) ? rows.map((r) => ({ ...r, owner_id: owner })) : { ...rows, owner_id: owner }),
    update: (v: Record<string, unknown>) => admin.from(t).update(v).eq("owner_id", owner),
    delete: () => admin.from(t).delete().eq("owner_id", owner),
  });
  return { from } as unknown as SupabaseClient;
}

const WRITE_TOOLS = [
  { name: "add_follow_up", description: "Add a follow-up reminder for a creator. Changes data: confirm with the user first.", parameters: { type: "object", properties: { creator_id: { type: "string" }, title: { type: "string" }, days: { type: "integer", minimum: 0, maximum: 60 } }, required: ["creator_id", "title"], additionalProperties: false } },
  { name: "add_note", description: "Add a note to a creator's timeline. Changes data: confirm with the user first.", parameters: { type: "object", properties: { creator_id: { type: "string" }, note: { type: "string" } }, required: ["creator_id", "note"], additionalProperties: false } },
] as const;
const READ = TOOLS.filter((t) => !t.name.startsWith("propose_"));

export const mcpTools = () => [
  ...READ.map((t) => ({ name: t.name, description: t.description, inputSchema: t.parameters, annotations: { readOnlyHint: true } })),
  ...WRITE_TOOLS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.parameters, annotations: { readOnlyHint: false, destructiveHint: false } })),
];

const UUID = /^[0-9a-f-]{36}$/i;
export async function callMcpTool(sb: SupabaseClient, owner: string, name: string, args: Record<string, unknown>, ctx: { currency: string; tz: string }) {
  if (READ.some((t) => t.name === name)) return runTool(sb, name, args, ctx);
  const id = typeof args.creator_id === "string" && UUID.test(args.creator_id) ? args.creator_id : null;
  if (!id) return { error: "creator_id is required (use search_creators first)" };
  const { data: c } = await sb.from("creators").select("id, name").eq("id", id).maybeSingle();
  if (!c) return { error: "Creator not found" };
  if (name === "add_follow_up") {
    const title = typeof args.title === "string" ? args.title.trim().slice(0, 200) : "";
    if (!title) return { error: "title is required" };
    const days = Number.isInteger(args.days) ? Math.min(60, Math.max(0, args.days as number)) : 3;
    const { error } = await sb.from("tasks").insert({ creator_id: id, title, due_at: new Date(Date.now() + days * 86400000).toISOString() });
    return error ? { error: error.message } : { ok: true, added: `Follow-up for ${c.name} in ${days} day(s): ${title}` };
  }
  if (name === "add_note") {
    const note = typeof args.note === "string" ? args.note.trim().slice(0, 1000) : "";
    if (!note) return { error: "note is required" };
    await logActivity(sb, { owner_id: owner, type: "note.added", title: "Note (via Claude)", detail: note, creator_id: id });
    return { ok: true, added: `Note on ${c.name}` };
  }
  return { error: `Unknown tool ${name}` };
}
