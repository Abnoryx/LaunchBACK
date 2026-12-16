"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { sendToMake, validMakeUrl } from "@/lib/make";
import { requireUser } from "@/lib/supabase/server";
import { setSecret, deleteSecret, getSecret } from "@/lib/secrets";
import { formObject, zodErrors } from "@/lib/forms";
import { logActivity } from "@/lib/activity";
import { parseCsv } from "@/lib/csv";
import { AIRTABLE_TABLES, mapRecord, type MappedCreator, type SourceTable } from "@/lib/airtable";
import { importCreators, AirtableError, type ImportSummary } from "@/lib/import";
import { syncAirtable } from "@/lib/airtable-sync";
import { runWhopCheck } from "@/lib/whop-check";
import { parsePlan, parseChecklist } from "@/lib/launch";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { igMe } from "@/lib/instagram";
import type { ActionResult } from "@/lib/types";

const refresh = () => revalidatePath("/", "layout");
const CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const validTz = (tz: string) => { try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; } };

// ---------- business ----------
const settingsSchema = z.object({
  business_name: z.string({ error: "Enter a name" }).min(1, "Enter a name").max(80, "Keep it under 80 characters"),
  currency: z.string({ error: "Enter a currency" }).toUpperCase().regex(/^[A-Z]{3}$/, "Use a 3-letter code like USD").refine((c) => CURRENCIES.has(c), "Not a currency code. Use one like USD, EUR or GBP"),
  timezone: z.string({ error: "Pick a timezone" }).refine(validTz, "Unknown timezone"),
  default_share_pct: z.coerce.number({ error: "Enter a %" }).min(0, "0 to 100").max(100, "0 to 100"),
  followup_days: z.coerce.number({ error: "Enter days" }).int("Whole days").min(1, "1 to 60").max(60, "1 to 60"),
});

export async function saveSettings(_: unknown, form: FormData): Promise<ActionResult> {
  const p = settingsSchema.safeParse(formObject(form));
  if (!p.success) return zodErrors(p.error);
  const { sb, user, settings } = await requireUser();
  if (p.data.currency !== settings.currency) {
    // amounts are stored as plain cents: changing the code would relabel them, not convert them
    const [{ count: sales }, { count: pays }, { count: exps }] = await Promise.all([
      sb.from("sales").select("id", { count: "exact", head: true }),
      sb.from("creator_payments").select("id", { count: "exact", head: true }),
      sb.from("expenses").select("id", { count: "exact", head: true }),
    ]);
    if (sales || pays || exps) return { error: `You already have money recorded in ${settings.currency}. Changing the currency would relabel it, not convert it.`, fieldErrors: { currency: `Stays ${settings.currency} once money is recorded` } };
  }
  const { error } = await sb.from("settings").update({ ...p.data, updated_at: new Date().toISOString() }).eq("owner_id", user.id);
  if (error) return { error: error.message };
  refresh();
  return { ok: true };
}

// ---------- pipeline stages ----------
const stageSchema = z.object({
  name: z.string({ error: "Enter a name" }).min(1, "Enter a name").max(40, "Keep it under 40 characters"),
  kind: z.enum(["open", "won", "lost"], { error: "Pick a type" }),
  auto_followup: z.string().optional().transform((v) => v === "on"),
});

export async function saveStage(_: unknown, form: FormData): Promise<ActionResult> {
  const o = formObject(form);
  const p = stageSchema.safeParse(o);
  if (!p.success) return zodErrors(p.error);
  const { sb } = await requireUser();
  // names differing only in capitals ("Call Booked" / "call booked") count as the same stage
  const { data: same } = await sb.from("stages").select("id").ilike("name", p.data.name.trim().replace(/[\\%_]/g, "\\$&"));
  if ((same ?? []).some((s) => s.id !== o.id)) return { error: "A stage with that name already exists.", fieldErrors: { name: "Already used" } };
  let error;
  if (o.id) {
    if (p.data.kind !== "open" && !(await keepsOpenStage(sb, o.id))) return { error: "Keep at least one open stage." };
    const res = await sb.from("stages").update(p.data).eq("id", o.id).select("id");
    if (!res.error && !res.data?.length) return { error: "This stage no longer exists. It may have been deleted in another tab." };
    error = res.error;
  } else {
    const { data: last } = await sb.from("stages").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
    ({ error } = await sb.from("stages").insert({ ...p.data, position: (last?.position ?? -1) + 1 }));
  }
  if (error) return error.code === "23505" ? { error: "A stage with that name already exists.", fieldErrors: { name: "Already used" } } : { error: error.message };
  refresh();
  return { ok: true };
}

async function keepsOpenStage(sb: Awaited<ReturnType<typeof requireUser>>["sb"], exceptId: string) {
  const { count } = await sb.from("stages").select("id", { count: "exact", head: true }).eq("kind", "open").neq("id", exceptId);
  return (count ?? 0) > 0;
}

export async function moveStage(id: string, dir: -1 | 1): Promise<ActionResult> {
  if (dir !== -1 && dir !== 1) return { error: "Bad direction" };
  const { sb } = await requireUser();
  // one locked transaction in the database, so moves from two tabs can't undo each other
  const { error } = await sb.rpc("move_stage", { p_id: id, p_dir: dir });
  if (error) return { error: error.message.includes("not found") ? "This stage no longer exists. It may have been deleted in another tab." : error.message };
  refresh();
  return { ok: true };
}

export async function deleteStage(id: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { count } = await sb.from("creators").select("id", { count: "exact", head: true }).eq("stage_id", id);
  if (count) return { error: `Move its ${count} creator${count === 1 ? "" : "s"} to another stage first.` };
  if (!(await keepsOpenStage(sb, id))) return { error: "Keep at least one open stage." };
  const { error } = await sb.from("stages").delete().eq("id", id);
  if (error) return { error: error.message };
  refresh();
  return { ok: true };
}

// ---------- Whop webhooks ----------
const SECRET = /^ws_[A-Za-z0-9_+/=-]{10,300}$/;

export async function addWhopEndpoint(_: unknown, form: FormData): Promise<ActionResult> {
  const p = z.object({
    creator_id: z.string({ error: "Pick a creator" }).uuid("Pick a creator"),
    label: z.string().max(60, "Keep it under 60 characters").optional(),
  }).safeParse(formObject(form));
  if (!p.success) return zodErrors(p.error);
  const { sb } = await requireUser();
  const { data, error } = await sb.from("whop_endpoints").insert({ creator_id: p.data.creator_id, label: p.data.label ?? "Whop" }).select("id").single();
  if (error) return { error: error.message.includes("not found") ? "That creator no longer exists." : error.message };
  refresh();
  return { ok: true, id: data.id };
}

export async function saveWhopSecret(_: unknown, form: FormData): Promise<ActionResult> {
  const id = String(form.get("id") ?? ""), secret = String(form.get("secret") ?? "").trim();
  if (!SECRET.test(secret)) return { error: "That doesn't look like a Whop webhook secret (it starts with ws_).", fieldErrors: { secret: "Copy it from Whop → Developer → Webhooks" } };
  const { sb, user } = await requireUser();
  const { data } = await sb.from("whop_endpoints").select("id").eq("id", id).maybeSingle(); // RLS: only your own
  if (!data) return { error: "That webhook no longer exists." };
  await setSecret(user.id, `whop:${id}`, secret);
  await sb.from("whop_endpoints").update({ has_secret: true }).eq("id", id);
  refresh();
  return { ok: true };
}

export async function deleteWhopEndpoint(id: string): Promise<ActionResult> {
  const { sb, user } = await requireUser();
  const { data } = await sb.from("whop_endpoints").delete().eq("id", id).select("id");
  if (!data?.length) return { error: "That webhook no longer exists." };
  await deleteSecret(user.id, `whop:${id}`);
  await deleteSecret(user.id, `whop_api:${id}`);
  refresh();
  return { ok: true };
}

// ---------- launch plan + onboarding checklist ----------
export async function savePlans(_: unknown, form: FormData): Promise<ActionResult> {
  const plan = parsePlan(String(form.get("launch_plan") ?? "")), list = parseChecklist(String(form.get("onboarding_plan") ?? ""));
  const fieldErrors: Record<string, string> = {};
  if ("error" in plan) fieldErrors.launch_plan = plan.error;
  if ("error" in list) fieldErrors.onboarding_plan = list.error;
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };
  const { sb, user } = await requireUser();
  const { error } = await sb.from("settings").update({ launch_plan: "steps" in plan ? plan.steps : [], onboarding_plan: "items" in list ? list.items : [], updated_at: new Date().toISOString() }).eq("owner_id", user.id);
  if (error) return { error: error.message };
  refresh();
  return { ok: true };
}

// ---------- DM openers ----------
const templateSchema = z.object({
  name: z.string({ error: "Name it" }).min(1, "Name it").max(60, "Keep it under 60 characters"),
  audience: z.string().max(40, "Keep it under 40 characters").optional(),
  body: z.string().max(2000, "Keep it under 2,000 characters").optional(),
});

export async function saveTemplate(_: unknown, form: FormData): Promise<ActionResult> {
  const o = formObject(form);
  const p = templateSchema.safeParse(o);
  if (!p.success) return zodErrors(p.error);
  const { sb } = await requireUser();
  const row = { name: p.data.name, audience: p.data.audience ?? null, body: p.data.body ?? "" };
  const res = o.id ? await sb.from("templates").update(row).eq("id", o.id).select("id") : await sb.from("templates").insert(row).select("id");
  if (res.error) return res.error.code === "23505" ? { error: "Please fix the highlighted fields.", fieldErrors: { name: "You already have an opener with that name" } } : { error: res.error.message };
  if (!res.data?.length) return { error: "That opener no longer exists." };
  refresh();
  return { ok: true };
}

export async function archiveTemplate(id: string, archived: boolean): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { data } = await sb.from("templates").update({ archived }).eq("id", id).select("id");
  if (!data?.length) return { error: "That opener no longer exists." };
  refresh();
  return { ok: true };
}

// ---------- Whop nightly check (read-only API key) ----------
export async function saveWhopApiKey(_: unknown, form: FormData): Promise<ActionResult> {
  const id = String(form.get("id") ?? ""), key = String(form.get("api_key") ?? "").trim();
  if (!/^[A-Za-z0-9_\-.]{20,300}$/.test(key)) return { error: "That doesn't look like a Whop API key.", fieldErrors: { api_key: "Paste the key Whop shows once when you create it" } };
  const { sb, user } = await requireUser();
  const { data } = await sb.from("whop_endpoints").select("id").eq("id", id).maybeSingle(); // RLS: only your own
  if (!data) return { error: "That webhook no longer exists." };
  await setSecret(user.id, `whop_api:${id}`, key);
  await sb.from("whop_endpoints").update({ has_api_key: true }).eq("id", id);
  refresh();
  return { ok: true };
}

export async function removeWhopApiKey(id: string): Promise<ActionResult> {
  const { sb, user } = await requireUser();
  const { data } = await sb.from("whop_endpoints").update({ has_api_key: false, last_check_note: null }).eq("id", id).select("id");
  if (!data?.length) return { error: "That webhook no longer exists." };
  await deleteSecret(user.id, `whop_api:${id}`);
  refresh();
  return { ok: true };
}

export async function checkWhopNow(id: string): Promise<ActionResult & { note?: string }> {
  const { sb } = await requireUser();
  const { data: ep } = await sb.from("whop_endpoints").select("id, owner_id, creator_id, last_check_at").eq("id", id).maybeSingle(); // RLS: only your own
  if (!ep) return { error: "That webhook no longer exists." };
  const r = await runWhopCheck(supabaseAdmin(), ep);
  refresh();
  return r.error ? { error: r.error } : { ok: true, note: r.note };
}

// ---------- Airtable / CSV import ----------
export type ImportResult = ActionResult & { summary?: ImportSummary & { tables?: Record<string, number> } };
const PAT = /^pat[A-Za-z0-9]{10,30}\.[A-Za-z0-9]{20,100}$/;
const BASE = /^app[A-Za-z0-9]{14}$/;

export async function saveAirtable(_: unknown, form: FormData): Promise<ActionResult> {
  const pat = String(form.get("pat") ?? "").trim();
  const raw = String(form.get("base_id") ?? "").trim();
  const base = raw.match(/app[A-Za-z0-9]{14}/)?.[0] ?? raw; // accept a pasted base URL
  const fieldErrors: Record<string, string> = {};
  if (!BASE.test(base)) fieldErrors.base_id = "Starts with app (from the base URL)";
  const { sb, user } = await requireUser();
  const hasPat = !!(await getSecret(user.id, "airtable"));
  if (pat ? !PAT.test(pat) : !hasPat) fieldErrors.pat = "Paste a personal access token (starts with pat)";
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };
  if (pat) await setSecret(user.id, "airtable", pat);
  await sb.from("settings").update({ airtable_base_id: base }).eq("owner_id", user.id);
  refresh();
  return { ok: true };
}

export async function removeAirtable(): Promise<ActionResult> {
  const { sb, user } = await requireUser();
  await deleteSecret(user.id, "airtable");
  await sb.from("settings").update({ airtable_base_id: null }).eq("owner_id", user.id);
  refresh();
  return { ok: true };
}

async function finish(sb: Awaited<ReturnType<typeof requireUser>>["sb"], from: string, s: ImportSummary) {
  await logActivity(sb, { type: "import.done", title: `Imported from ${from}`, detail: `${s.created} new · ${s.updated} updated${s.skipped ? ` · ${s.skipped} skipped` : ""}` });
  refresh();
}

export async function runAirtableImport(): Promise<ImportResult> {
  const { sb, user, settings } = await requireUser();
  const pat = await getSecret(user.id, "airtable");
  if (!pat || !settings.airtable_base_id) return { error: "Connect Airtable first." };
  try {
    const summary = await syncAirtable(sb, user.id, { full: true, force: true });
    if (!summary) return { error: "Connect Airtable first." };
    await finish(sb, "Airtable", summary);
    return { ok: true, summary };
  } catch (e) {
    return { error: e instanceof AirtableError || e instanceof Error ? e.message : "Import failed." };
  }
}

const MAX_CSV = 5 * 1024 * 1024;
export async function importCsv(_: unknown, form: FormData): Promise<ImportResult> {
  const file = form.get("file"), table = String(form.get("table") ?? "") as SourceTable;
  if (!AIRTABLE_TABLES.includes(table)) return { error: "Pick which table the file came from.", fieldErrors: { table: "Pick a table" } };
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV file.", fieldErrors: { file: "Choose a CSV file" } };
  if (file.size > MAX_CSV) return { error: "That file is over 5 MB.", fieldErrors: { file: "Max 5 MB" } };
  if (!/\.csv$/i.test(file.name)) return { error: "Only .csv files work.", fieldErrors: { file: "Export the table as CSV" } };
  const rows = parseCsv(await file.text());
  if (!rows.length) return { error: "That file has no rows." };
  if (!("Creator Name" in rows[0] || "Handle" in rows[0])) return { error: "That doesn't look like an export of a lead table (no Creator Name or Handle column)." };
  const mapped: MappedCreator[] = []; let skipped = 0;
  for (const r of rows) { const m = mapRecord(table, r); if (m) mapped.push(m); else skipped++; }
  const { sb, user } = await requireUser();
  try {
    const summary = await importCreators(sb, user.id, mapped, skipped);
    await finish(sb, file.name.slice(0, 80), summary);
    return { ok: true, summary };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Import failed." };
  }
}

// ---------- Make.com ----------
export async function saveMakeUrl(_: unknown, form: FormData): Promise<ActionResult> {
  const url = String(form.get("url") ?? "").trim();
  if (!validMakeUrl(url)) return { error: "Paste the webhook address from Make (it starts with https://hook. and ends in make.com/…).", fieldErrors: { url: "Make → Webhooks → Custom webhook → Copy address" } };
  const { user } = await requireUser();
  await setSecret(user.id, "make_out", url);
  refresh();
  return { ok: true };
}

export async function removeMakeUrl(): Promise<ActionResult> {
  const { user } = await requireUser();
  await deleteSecret(user.id, "make_out");
  refresh();
  return { ok: true };
}

export async function testMake(): Promise<ActionResult> {
  const { user, settings } = await requireUser();
  if (!(await getSecret(user.id, "make_out"))) return { error: "Save your Make webhook address first." };
  const r = await sendToMake(user.id, { event: "test", title: "Test from launchback", detail: settings.business_name, amount: null, at: new Date().toISOString(), activity_id: null, creator: null });
  return r.sent ? { ok: true } : { error: r.status ? `Make answered ${r.status}. Is the scenario turned on?` : "Couldn't reach Make. Check the address." };
}

/** New key for Make → launchback. Returned once; only its last 4 characters are shown after. */
export async function newMakeKey(): Promise<ActionResult & { key?: string }> {
  const { user } = await requireUser();
  const key = `lbk_${randomBytes(24).toString("base64url")}`;
  await setSecret(user.id, "make_in", key);
  refresh();
  return { ok: true, key };
}

export async function newMcpKey(): Promise<ActionResult & { key?: string }> {
  const { user } = await requireUser();
  const key = `lbk_mcp_${randomBytes(24).toString("base64url")}`;
  await setSecret(user.id, "mcp", key);
  refresh();
  return { ok: true, key };
}

export async function removeMcpKey(): Promise<ActionResult> {
  const { user } = await requireUser();
  await deleteSecret(user.id, "mcp");
  refresh();
  return { ok: true };
}

export async function removeMakeKey(): Promise<ActionResult> {
  const { user } = await requireUser();
  await deleteSecret(user.id, "make_in");
  refresh();
  return { ok: true };
}

// ---------- Instagram DMs ----------
/** App secret (signs webhooks) and/or access token (reads names, sends replies). The token is checked with Instagram first. */
export async function saveInstagram(_: unknown, form: FormData): Promise<ActionResult> {
  const secret = String(form.get("app_secret") ?? "").trim(), token = String(form.get("access_token") ?? "").trim();
  if (!secret && !token) return { error: "Paste the app secret, the access token, or both." };
  if (secret && !/^[A-Za-z0-9]{16,128}$/.test(secret)) return { error: "That doesn't look like an app secret.", fieldErrors: { app_secret: "Meta app → App settings → Basic → App secret" } };
  if (token && !/^\S{20,}$/.test(token)) return { error: "That doesn't look like an access token.", fieldErrors: { access_token: "Meta app → Instagram → API setup → Generate token" } };
  const { user } = await requireUser();
  if (token) {
    const me = await igMe(token);
    if (!me.ok) return { error: `Instagram didn't accept that token: ${me.error}`, fieldErrors: { access_token: "Generate a new token and paste it again" } };
  }
  if (secret) await setSecret(user.id, "ig_app_secret", secret);
  if (token) await setSecret(user.id, "ig_access_token", token);
  refresh();
  return { ok: true };
}

/** New verify token to paste into Meta's webhook setup. Returned once; only its last 4 characters are shown after. */
export async function newIgVerifyToken(): Promise<ActionResult & { key?: string }> {
  const { user } = await requireUser();
  const key = `lbv_${randomBytes(18).toString("base64url")}`;
  await setSecret(user.id, "ig_verify_token", key);
  refresh();
  return { ok: true, key };
}

export async function removeInstagram(): Promise<ActionResult> {
  const { user } = await requireUser();
  for (const n of ["ig_app_secret", "ig_verify_token", "ig_access_token"] as const) await deleteSecret(user.id, n);
  refresh();
  return { ok: true };
}

/** Stage a lead moves to when they reply by DM. Empty = don't move (default). Only forward, only open stages. */
export async function saveDmReplyStage(_: unknown, form: FormData): Promise<ActionResult> {
  const id = String(form.get("stage_id") ?? "").trim();
  const { sb, user } = await requireUser();
  if (id) {
    const { data: st } = await sb.from("stages").select("kind").eq("id", id).maybeSingle(); // RLS: only your own
    if (!st) return { error: "That stage no longer exists." };
    if (st.kind !== "open") return { error: "Pick an open stage. Replies never close or lose a lead." };
  }
  const { error } = await sb.from("settings").update({ dm_reply_stage_id: id || null }).eq("owner_id", user.id);
  if (error) return { error: error.message };
  refresh();
  return { ok: true };
}
