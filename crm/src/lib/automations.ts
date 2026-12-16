import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { pushLead } from "./airtable-sync";
import { selectAll } from "./supabase/paging";
import { quietBoard, type Dm } from "./quiet";

export type Automation = {
  id: string; owner_id: string; name: string; trigger: "stage" | "sale" | "deal" | "reply" | "quiet"; trigger_stage_id: string | null; trigger_days: number | null;
  action: "follow_up" | "move_stage" | "note"; action_stage_id: string | null; action_text: string | null; action_days: number | null; enabled: boolean; runs: number;
};

/** Which rule trigger an activity type fires. Automation-made activities never fire rules (no loops). */
export function triggerFor(type: string): Automation["trigger"] | null {
  if (type === "lead.stage" || type === "lead.closed") return "stage";
  if (type === "sale.created") return "sale";
  if (type === "deal.created") return "deal";
  if (type === "dm.received") return "reply";
  return null;
}

type Admin = ReturnType<typeof supabaseAdmin>;

/** Run one rule's action for one creator. Service role: every query is filtered by the rule's owner. */
export async function runAction(a: Admin, r: Automation, creatorId: string) {
  const owner = r.owner_id, now = new Date();
  const { data: c } = await a.from("creators").select("id, name, stage_id").eq("owner_id", owner).eq("id", creatorId).maybeSingle();
  if (!c) return false;
  if (r.action === "follow_up") {
    await a.from("tasks").insert({ owner_id: owner, creator_id: c.id, title: (r.action_text ?? "Follow up").slice(0, 200), due_at: new Date(now.getTime() + (r.action_days ?? 0) * 86400000).toISOString() });
  } else if (r.action === "note") {
    await a.from("activities").insert({ owner_id: owner, creator_id: c.id, type: "automation.note", title: "Note (automation)", detail: (r.action_text ?? "").slice(0, 500) });
  } else {
    const { data: st } = await a.from("stages").select("id, name, kind").eq("owner_id", owner).eq("id", r.action_stage_id!).maybeSingle();
    if (!st || c.stage_id === st.id) return false;
    await a.from("creators").update({ stage_id: st.id, stage_changed_at: now.toISOString(), closed_at: st.kind === "won" ? now.toISOString() : null }).eq("owner_id", owner).eq("id", c.id);
    if (st.kind !== "open") await a.from("tasks").update({ done_at: now.toISOString() }).eq("owner_id", owner).eq("creator_id", c.id).is("done_at", null).eq("auto", true);
    await a.from("activities").insert({ owner_id: owner, creator_id: c.id, type: "automation.stage", title: `Moved to ${st.name} (automation)`, detail: c.name });
    await pushLead(c.id, ["stage"]).catch(() => {});
  }
  await a.from("activities").insert({ owner_id: owner, creator_id: c.id, type: "automation.ran", title: `Automation: ${r.name}`, detail: c.name });
  await a.from("automations").update({ runs: r.runs + 1, last_run_at: now.toISOString() }).eq("owner_id", owner).eq("id", r.id);
  return true;
}

/** Called after an activity is logged. */
export async function runAutomationsFor(owner: string, type: string, creatorId: string | null) {
  const trigger = triggerFor(type);
  if (!trigger || !creatorId) return 0;
  const a = supabaseAdmin();
  const { data: rules } = await a.from("automations").select("*").eq("owner_id", owner).eq("enabled", true).eq("trigger", trigger);
  if (!rules?.length) return 0;
  let stageId: string | null = null;
  if (trigger === "stage") stageId = (await a.from("creators").select("stage_id").eq("owner_id", owner).eq("id", creatorId).maybeSingle()).data?.stage_id ?? null;
  let n = 0;
  for (const r of rules as Automation[]) {
    if (trigger === "stage" && r.trigger_stage_id !== stageId) continue;
    if (await runAction(a, r, creatorId).catch((e) => { console.error("automation failed", r.name, e); return false; })) n++;
  }
  return n;
}

/** Nightly: "quiet for N days" rules, once per creator per quiet spell (keyed by your last DM). */
export async function runQuietAutomations(owner: string) {
  const a = supabaseAdmin();
  const { data: rules } = await a.from("automations").select("*").eq("owner_id", owner).eq("enabled", true).eq("trigger", "quiet");
  if (!rules?.length) return 0;
  const [{ data: dms }, { data: creators }] = await Promise.all([
    selectAll<Dm>((f, t) => a.from("activities").select("creator_id, type, created_at, template_id").eq("owner_id", owner).in("type", ["dm.sent", "dm.received"]).order("id").range(f, t)),
    selectAll<{ id: string; stages: unknown }>((f, t) => a.from("creators").select("id, stages(kind)").eq("owner_id", owner).order("id").range(f, t)),
  ]);
  const open = new Set(creators.filter((c) => ((c.stages as { kind: string } | null)?.kind ?? "open") === "open").map((c) => c.id));
  const quiet = [...quietBoard(dms, open, new Date()).values()].flat();
  let n = 0;
  for (const r of rules as Automation[]) {
    for (const q of quiet.filter((x) => x.days >= (r.trigger_days ?? 999))) {
      const { error } = await a.from("automation_runs").insert({ owner_id: owner, automation_id: r.id, run_key: `${q.creator_id}:${q.since}` });
      if (error) continue; // already ran for this quiet spell
      if (await runAction(a, r, q.creator_id).catch(() => false)) n++;
    }
  }
  return n;
}
