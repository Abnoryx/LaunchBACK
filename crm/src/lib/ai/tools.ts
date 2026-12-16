import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatMoney } from "@/lib/money";
import { zonedDayBounds } from "@/lib/dates";

/** Tools the assistant can call. Every query runs as the signed-in owner, so RLS limits it to their data.
 *  The read tools answer; the propose_ tools only describe a change, which the user must confirm in the chat. */
export const TOOLS = [
  { name: "get_summary", description: "Business totals: leads per stage, deals, money earned/received/owed, follow-ups due.", parameters: { type: "object", properties: {}, additionalProperties: false } },
  { name: "search_creators", description: "Find creators (leads) by name, handle or niche, optionally by stage name.", parameters: { type: "object", properties: { query: { type: "string" }, stage: { type: "string", description: "Stage name, e.g. 'Interested'" }, limit: { type: "integer", minimum: 1, maximum: 50 } }, additionalProperties: false } },
  { name: "get_creator", description: "Full detail for one creator: profile, stage, deals, money owed, open follow-ups, recent activity.", parameters: { type: "object", properties: { id: { type: "string" }, handle: { type: "string" } }, additionalProperties: false } },
  { name: "list_owed", description: "Creators who owe the business money, largest first.", parameters: { type: "object", properties: {}, additionalProperties: false } },
  { name: "list_sales", description: "Recent creator sales with net and the business's share.", parameters: { type: "object", properties: { creator_id: { type: "string" }, days: { type: "integer", minimum: 1, maximum: 3650 }, limit: { type: "integer", minimum: 1, maximum: 100 } }, additionalProperties: false } },
  { name: "list_followups", description: "Open follow-ups: overdue, due today, or upcoming.", parameters: { type: "object", properties: { when: { type: "string", enum: ["overdue", "today", "upcoming", "all"] } }, additionalProperties: false } },
  { name: "propose_move_stage", description: "Suggest moving a creator to another pipeline stage. Nothing changes until the user presses Confirm.", parameters: { type: "object", properties: { creator_id: { type: "string" }, handle: { type: "string" }, stage: { type: "string", description: "Stage name" } }, required: ["stage"], additionalProperties: false } },
  { name: "propose_follow_up", description: "Suggest a follow-up reminder for a creator. Nothing changes until the user presses Confirm.", parameters: { type: "object", properties: { creator_id: { type: "string" }, handle: { type: "string" }, title: { type: "string" }, days: { type: "integer", minimum: 0, maximum: 60, description: "Due in this many days" } }, required: ["title"], additionalProperties: false } },
  { name: "propose_note", description: "Suggest adding a note to a creator's timeline. Nothing changes until the user presses Confirm.", parameters: { type: "object", properties: { creator_id: { type: "string" }, handle: { type: "string" }, note: { type: "string" } }, required: ["note"], additionalProperties: false } },
] as const;

export type Proposal =
  | { kind: "move_stage"; creator_id: string; creator: string; stage_id: string; stage: string; label: string }
  | { kind: "follow_up"; creator_id: string; creator: string; title: string; days: number; label: string }
  | { kind: "note"; creator_id: string; creator: string; note: string; label: string };
export const isProposalTool = (n: string) => n.startsWith("propose_");

async function findCreator(sb: SupabaseClient, args: Args) {
  const id = str(args.id ?? args.creator_id), handle = str(args.handle)?.replace(/^@/, "").toLowerCase();
  let q = sb.from("creators").select("id, name");
  if (id && UUID.test(id)) q = q.eq("id", id); else if (handle) q = q.eq("handle", handle); else return null;
  return (await q.maybeSingle()).data as { id: string; name: string } | null;
}

/** Work out exactly what a propose_ tool would do, without doing it. */
export async function buildProposal(sb: SupabaseClient, name: string, args: Args): Promise<Proposal | { error: string }> {
  const c = await findCreator(sb, args);
  if (!c) return { error: "Creator not found. Search first and pass creator_id." };
  if (name === "propose_move_stage") {
    const stage = str(args.stage, 40);
    const { data: st } = stage ? await sb.from("stages").select("id, name").ilike("name", stage.replace(/[\\%_]/g, "\\$&")).maybeSingle() : { data: null };
    if (!st) return { error: `No stage called "${stage ?? ""}"` };
    return { kind: "move_stage", creator_id: c.id, creator: c.name, stage_id: st.id, stage: st.name, label: `Move ${c.name} to ${st.name}` };
  }
  if (name === "propose_follow_up") {
    const title = str(args.title, 200)?.trim(); if (!title) return { error: "Give the follow-up a title" };
    const days = int(args.days, 3, 0, 60);
    return { kind: "follow_up", creator_id: c.id, creator: c.name, title, days, label: `Follow-up for ${c.name} in ${days} day${days === 1 ? "" : "s"}: ${title}` };
  }
  if (name === "propose_note") {
    const note = str(args.note, 1000)?.trim(); if (!note) return { error: "The note is empty" };
    return { kind: "note", creator_id: c.id, creator: c.name, note, label: `Note on ${c.name}: ${note.slice(0, 120)}` };
  }
  return { error: `Unknown tool ${name}` };
}

export const toolSpecs = () => TOOLS.map((t) => ({ type: "function" as const, function: t }));
type Args = Record<string, unknown>;
const str = (v: unknown, max = 100) => (typeof v === "string" ? v.slice(0, max) : undefined);
const int = (v: unknown, d: number, lo: number, hi: number) => (Number.isInteger(v) ? Math.min(hi, Math.max(lo, v as number)) : d);
const UUID = /^[0-9a-f-]{36}$/i;

export async function runTool(sb: SupabaseClient, name: string, args: Args, ctx: { currency: string; tz: string }): Promise<unknown> {
  const $ = (c: number) => formatMoney(c, ctx.currency);
  switch (name) {
    case "get_summary": {
      const [{ data: stages }, { data: creators }, { data: bal }, { data: deals }, { count: due }] = await Promise.all([
        sb.from("stages").select("id, name, kind").order("position"),
        sb.from("creators").select("stage_id").limit(20000),
        sb.from("creator_balances").select("earned_cents, received_cents, owed_cents, on_hold_cents"),
        sb.from("deals").select("status"),
        sb.from("tasks").select("id", { count: "exact", head: true }).is("done_at", null).lte("due_at", zonedDayBounds(new Date(), ctx.tz).end.toISOString()),
      ]);
      const per = new Map<string, number>(); for (const c of creators ?? []) per.set(c.stage_id, (per.get(c.stage_id) ?? 0) + 1);
      const t = (bal ?? []).reduce((a, b) => ({ e: a.e + b.earned_cents, r: a.r + b.received_cents, o: a.o + Math.max(0, b.owed_cents), h: a.h + b.on_hold_cents }), { e: 0, r: 0, o: 0, h: 0 });
      return {
        leads_by_stage: (stages ?? []).map((s) => ({ stage: s.name, kind: s.kind, count: per.get(s.id) ?? 0 })),
        total_leads: creators?.length ?? 0,
        deals: { total: deals?.length ?? 0, live: (deals ?? []).filter((d) => d.status === "live").length },
        money: { earned_all_time: $(t.e), received_all_time: $(t.r), owed_now: $(t.o), on_hold_disputes: $(t.h) },
        followups_due_today_or_overdue: due ?? 0,
      };
    }
    case "search_creators": {
      let q = sb.from("creators").select("id, name, handle, niche, followers, lead_score, last_contacted_at, stages(name)").order("created_at", { ascending: false }).limit(int(args.limit, 15, 1, 50));
      const term = str(args.query)?.replace(/[^\p{L}\p{N}@._\- ]/gu, "").trim();
      if (term) q = q.or(`name.ilike.%${term}%,handle.ilike.%${term.replace(/^@/, "")}%,niche.ilike.%${term}%`);
      const stage = str(args.stage);
      if (stage) { const { data: st } = await sb.from("stages").select("id").ilike("name", stage).maybeSingle(); if (!st) return { error: `No stage called "${stage}"` }; q = q.eq("stage_id", st.id); }
      const { data } = await q;
      return (data ?? []).map((c) => ({ ...c, stages: undefined, stage: (c.stages as unknown as { name: string } | null)?.name ?? null }));
    }
    case "get_creator": {
      const id = str(args.id), handle = str(args.handle)?.replace(/^@/, "").toLowerCase();
      let q = sb.from("creators").select("*, stages(name, kind)");
      if (id && UUID.test(id)) q = q.eq("id", id); else if (handle) q = q.eq("handle", handle); else return { error: "Give id or handle" };
      const { data: c } = await q.maybeSingle();
      if (!c) return { error: "Creator not found" };
      const [{ data: deals }, { data: bal }, { data: tasks }, { data: acts }] = await Promise.all([
        sb.from("deals").select("name, product_type, share_pct, status, started_on").eq("creator_id", c.id),
        sb.from("creator_balances").select("*").eq("creator_id", c.id).maybeSingle(),
        sb.from("tasks").select("title, due_at").eq("creator_id", c.id).is("done_at", null).order("due_at").limit(10),
        sb.from("activities").select("title, detail, created_at").eq("creator_id", c.id).order("created_at", { ascending: false }).limit(10),
      ]);
      const { stages, owner_id: _o, airtable_id: _a, ...rest } = c;
      return { ...rest, stage: (stages as { name: string } | null)?.name ?? null, deals, money: bal ? { earned: $(bal.earned_cents), received: $(bal.received_cents), owed: $(bal.owed_cents), on_hold: $(bal.on_hold_cents) } : null, open_followups: tasks, recent_activity: acts };
    }
    case "list_owed": {
      const { data } = await sb.from("creator_balances").select("creator_id, earned_cents, received_cents, owed_cents, on_hold_cents").gt("owed_cents", 0).order("owed_cents", { ascending: false }).limit(50);
      const ids = (data ?? []).map((b) => b.creator_id);
      const { data: names } = ids.length ? await sb.from("creators").select("id, name").in("id", ids) : { data: [] };
      const n = new Map((names ?? []).map((x) => [x.id, x.name]));
      return (data ?? []).map((b) => ({ creator: n.get(b.creator_id), creator_id: b.creator_id, owed: $(b.owed_cents), earned: $(b.earned_cents), received: $(b.received_cents) }));
    }
    case "list_sales": {
      let q = sb.from("sales").select("occurred_at, source, gross_cents, net_cents, share_pct, share_cents, status, creators(name), deals(name)").order("occurred_at", { ascending: false }).limit(int(args.limit, 25, 1, 100));
      const cid = str(args.creator_id); if (cid && UUID.test(cid)) q = q.eq("creator_id", cid);
      if (args.days !== undefined) q = q.gte("occurred_at", new Date(Date.now() - int(args.days, 30, 1, 3650) * 864e5).toISOString());
      const { data } = await q;
      return (data ?? []).map((s) => ({ date: s.occurred_at.slice(0, 10), creator: (s.creators as unknown as { name: string } | null)?.name, deal: (s.deals as unknown as { name: string } | null)?.name ?? null, source: s.source, sale: $(s.gross_cents), net: $(s.net_cents), share_pct: Number(s.share_pct), your_share: $(s.share_cents), status: s.status }));
    }
    case "list_followups": {
      const day = zonedDayBounds(new Date(), ctx.tz), when = str(args.when) ?? "all";
      let q = sb.from("tasks").select("title, due_at, auto, creators(name)").is("done_at", null).order("due_at").limit(50);
      if (when === "overdue") q = q.lt("due_at", day.start.toISOString());
      if (when === "today") q = q.gte("due_at", day.start.toISOString()).lte("due_at", day.end.toISOString());
      if (when === "upcoming") q = q.gt("due_at", day.end.toISOString());
      const { data } = await q;
      return (data ?? []).map((t) => ({ title: t.title, due: t.due_at, creator: (t.creators as unknown as { name: string } | null)?.name ?? null, automatic: t.auto }));
    }
    default: return { error: `Unknown tool ${name}` };
  }
}
