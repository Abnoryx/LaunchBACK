"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { formObject, zodErrors, optNum } from "@/lib/forms";
import { normalizeHandle } from "@/lib/utils";
import { logActivity } from "@/lib/activity";
import { addDaysIso, zonedDayBounds } from "@/lib/dates";
import { pushLead, deleteInAirtable } from "@/lib/airtable-sync";
import type { ActionResult, Stage } from "@/lib/types";

const creatorSchema = z.object({
  name: z.string({ error: "Name is required" }).min(1, "Name is required").max(120, "Keep it under 120 characters"),
  handle: z.string().optional().transform((v, ctx) => {
    if (!v) return null; const h = normalizeHandle(v);
    if (!h) { ctx.addIssue({ code: "custom", message: "Handle: letters, numbers, dots, underscores (max 30)" }); return z.NEVER; }
    return h;
  }),
  platform: z.string().default("Instagram"),
  followers: optNum(0, 2_000_000_000, "Followers", { int: true }),
  engagement: optNum(0, 100, "Engagement rate"),
  lead_score: optNum(-1000, 1000, "Lead score"),
  niche: z.string().max(80, "Keep it under 80 characters").optional(),
  email: z.string().email("Enter a valid email").optional(),
  profile_url: z.string().url("Enter a full URL (https://…)").refine((u) => /^https?:\/\//i.test(u), "Enter a full URL (https://…)").optional(),
  stage_id: z.string().uuid().optional(),
  source_tool: z.string().max(80, "Keep it under 80 characters").optional(),
  notes: z.string().max(10000, "Keep it under 10,000 characters").optional(),
});

function toRow(d: z.infer<typeof creatorSchema>) {
  return {
    name: d.name, handle: d.handle, platform: d.platform, followers: d.followers,
    engagement_rate: d.engagement === null ? null : d.engagement / 100, lead_score: d.lead_score,
    niche: d.niche ?? null, email: d.email ?? null, profile_url: d.profile_url ?? (d.handle && d.platform === "Instagram" ? `https://instagram.com/${d.handle}` : null),
    source_tool: d.source_tool ?? null, notes: d.notes ?? null,
  };
}

export async function createCreator(_: unknown, form: FormData): Promise<ActionResult> {
  const { sb } = await requireUser();
  const parsed = creatorSchema.safeParse(formObject(form));
  if (!parsed.success) return zodErrors(parsed.error);
  let stageId = parsed.data.stage_id;
  if (!stageId) {
    const { data } = await sb.from("stages").select("id").eq("kind", "open").order("position").limit(2);
    stageId = data?.[1]?.id ?? data?.[0]?.id; // default "Lead Found"
  }
  const { data, error } = await sb.from("creators").insert({ ...toRow(parsed.data), stage_id: stageId }).select("id").single();
  if (error) return error.code === "23505" ? { error: "A lead with this handle already exists.", fieldErrors: { handle: "Already in your CRM" } } : { error: error.message };
  await logActivity(sb, { type: "lead.created", title: "New lead", detail: parsed.data.name, creator_id: data.id });
  await applyStageRules(data.id, stageId!);
  await pushLead(data.id, "all");
  revalidatePath("/", "layout");
  return { ok: true, id: data.id };
}

export async function updateCreator(id: string, _: unknown, form: FormData): Promise<ActionResult> {
  const { sb } = await requireUser();
  const parsed = creatorSchema.safeParse(formObject(form));
  if (!parsed.success) return zodErrors(parsed.error);
  const row = toRow(parsed.data);
  const { data: saved, error } = await sb.from("creators").update({ ...row, additional_info: (form.get("additional_info") as string | null)?.trim() || null }).eq("id", id).select("id");
  if (error) return error.code === "23505" ? { error: "Another lead already uses this handle.", fieldErrors: { handle: "Already in your CRM" } } : { error: error.message };
  if (!saved?.length) return { error: "This lead no longer exists. It may have been deleted in another tab." };
  await pushLead(id, Object.keys(row));
  revalidatePath("/", "layout");
  return { ok: true, id };
}

/** Stage side-effects: closed_at on won, auto follow-up on stages flagged auto_followup. */
async function applyStageRules(creatorId: string, stageId: string) {
  const { sb, settings } = await requireUser();
  const { data: stage } = await sb.from("stages").select("*").eq("id", stageId).single<Stage>();
  if (!stage) return;
  if (stage.auto_followup) {
    const { count } = await sb.from("tasks").select("id", { count: "exact", head: true }).eq("creator_id", creatorId).is("done_at", null);
    if (!count) {
      await sb.from("tasks").insert({ creator_id: creatorId, title: `Follow up (${stage.name})`, due_at: addDaysIso(new Date(), settings.followup_days), auto: true });
    }
  }
}

export async function moveStage(creatorId: string, stageId: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const [{ data: stage }, { data: before }] = await Promise.all([
    sb.from("stages").select("*").eq("id", stageId).single<Stage>(),
    sb.from("creators").select("stage_id, name").eq("id", creatorId).single(),
  ]);
  if (!stage || !before) return { error: "Lead or stage not found." };
  if (before.stage_id === stageId) return { ok: true };
  const now = new Date().toISOString();
  const { error } = await sb.from("creators").update({
    stage_id: stageId, stage_changed_at: now, closed_at: stage.kind === "won" ? now : null,
  }).eq("id", creatorId);
  if (error) return { error: error.message };
  if (stage.kind !== "open") {
    // won or lost: open follow-ups no longer apply
    await sb.from("tasks").update({ done_at: now }).eq("creator_id", creatorId).is("done_at", null).eq("auto", true);
  }
  await logActivity(sb, { type: stage.kind === "won" ? "lead.closed" : "lead.stage", title: stage.kind === "won" ? "Closed" : `Moved to ${stage.name}`, detail: before.name, creator_id: creatorId });
  await applyStageRules(creatorId, stageId);
  await pushLead(creatorId, ["stage"]);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Record a DM touch: sets last contacted, completes due auto follow-ups, schedules the next one. */
export async function logDm(creatorId: string, note?: string, opts: { replied?: boolean; templateId?: string | null } = {}): Promise<ActionResult> {
  const { sb, settings } = await requireUser();
  const now = new Date();
  if (opts.replied) {
    // their reply: goes on the timeline and ends "gone quiet"; it isn't a contact you made, so nothing else changes
    const { data: c } = await sb.from("creators").select("name").eq("id", creatorId).maybeSingle();
    if (!c) return { error: "This lead no longer exists. It may have been deleted in another tab." };
    await logActivity(sb, { type: "dm.received", title: "Reply received", detail: note ? `${c.name} · ${note.slice(0, 140)}` : c.name, creator_id: creatorId });
    revalidatePath("/", "layout");
    return { ok: true };
  }
  const templateId = opts.templateId && /^[0-9a-f-]{36}$/i.test(opts.templateId)
    ? (await sb.from("templates").select("id").eq("id", opts.templateId).maybeSingle()).data?.id ?? null : null; // a deleted or foreign opener is dropped, the DM still logs
  const { data: c, error } = await sb.from("creators").update({ last_contacted_at: now.toISOString() }).eq("id", creatorId).select("name, stage_id").maybeSingle();
  if (error) return { error: error.message };
  if (!c) return { error: "This lead no longer exists. It may have been deleted in another tab." };
  const endToday = zonedDayBounds(now, settings.timezone).end.toISOString();
  await sb.from("tasks").update({ done_at: now.toISOString() }).eq("creator_id", creatorId).eq("auto", true).is("done_at", null).lt("due_at", endToday);
  await logActivity(sb, { type: "dm.sent", title: "DM sent", detail: note ? `${c.name} · ${note.slice(0, 140)}` : c.name, creator_id: creatorId, ...(templateId ? { template_id: templateId } : {}) });
  if (c.stage_id) await applyStageRules(creatorId, c.stage_id);
  await pushLead(creatorId, ["last_contacted_at"]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteCreator(id: string) {
  const { sb, user } = await requireUser();
  const { data: rec } = await sb.from("creators").delete().eq("id", id).select("airtable_id, airtable_table").maybeSingle();
  if (rec) await deleteInAirtable(user.id, rec);
  revalidatePath("/", "layout");
  redirect("/leads");
}

// ---------- read-only creator page ----------
export async function createPortalLink(creatorId: string): Promise<ActionResult & { url?: string }> {
  const { sb } = await requireUser();
  const { newPortalToken } = await import("@/lib/portal");
  const { token, hash } = newPortalToken();
  const { data, error } = await sb.from("creators").update({ portal_token_hash: hash, portal_created_at: new Date().toISOString() }).eq("id", creatorId).select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "This lead no longer exists." };
  // no revalidatePath: the button refreshes the page itself, so it isn't held up by the page reload
  return { ok: true, url: `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/c/${token}` };
}

export async function revokePortalLink(creatorId: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { data } = await sb.from("creators").update({ portal_token_hash: null, portal_created_at: null }).eq("id", creatorId).select("id");
  if (!data?.length) return { error: "This lead no longer exists." };
  return { ok: true };
}
