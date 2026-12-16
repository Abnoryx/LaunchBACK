import "server-only";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "./supabase/admin";
import { getSecret } from "./secrets";
import { importFromAirtable, type ImportSummary } from "./import";
import { logActivity } from "./activity";
import type { SourceTable } from "./airtable";

const API = () => process.env.AIRTABLE_API_URL ?? "https://api.airtable.com/v0";

// ---------- pull: Airtable -> launchback ----------

/**
 * Pull Airtable into launchback. At most one sync per minute (unless `force`). Pulls only records changed since the
 * last sync, or everything when `full` (or never synced), which also removes leads deleted in Airtable.
 */
export async function syncAirtable(sb: SupabaseClient, ownerId: string, opts: { full?: boolean; force?: boolean } = {}): Promise<ImportSummary | null> {
  const { data: st } = await sb.from("settings").select("airtable_base_id, airtable_cursor").eq("owner_id", ownerId).maybeSingle();
  if (!st?.airtable_base_id) return null;
  const pat = await getSecret(ownerId, "airtable");
  if (!pat) return null;
  const start = new Date();
  let claim = sb.from("settings").update({ airtable_sync_claimed_at: start.toISOString() }).eq("owner_id", ownerId);
  if (!opts.force) claim = claim.or(`airtable_sync_claimed_at.is.null,airtable_sync_claimed_at.lt.${new Date(start.getTime() - 60_000).toISOString()}`);
  const { data: claimed } = await claim.select("owner_id");
  if (!claimed?.length) return null; // another sync ran in the last minute
  const full = opts.full || !st.airtable_cursor;
  const since = full ? undefined : new Date(new Date(st.airtable_cursor).getTime() - 120_000).toISOString(); // 2 min overlap for clock skew
  const s = await importFromAirtable(sb, ownerId, pat, st.airtable_base_id, since);
  await sb.from("settings").update({ airtable_cursor: start.toISOString(), ...(full ? { airtable_full_at: start.toISOString() } : {}) }).eq("owner_id", ownerId);
  return s;
}

/** Called by screens that show leads: quick pull of recent Airtable changes after the page is sent, so it never slows the page.
 *  Changes it pulls show on the next load. */
export async function autoSyncAirtable(sb: SupabaseClient, ownerId: string, baseId: string | null) {
  if (!baseId) return;
  after(async () => {
    const { data } = await sb.from("settings").select("airtable_cursor").eq("owner_id", ownerId).maybeSingle();
    if (!data?.airtable_cursor) return; // first sync is the full one from Settings
    try { await syncAirtable(sb, ownerId); } catch { /* shown next time in Settings */ }
  });
}

// ---------- push: launchback -> Airtable ----------

type Lead = {
  id: string; owner_id: string; name: string; handle: string | null; platform: string; followers: number | null; engagement_rate: number | null;
  niche: string | null; email: string | null; profile_url: string | null; lead_score: number | null; source_tool: string | null; notes: string | null;
  lost_reason: string | null; last_contacted_at: string | null; airtable_id: string | null; airtable_table: SourceTable | null; stages: { name: string; kind: string } | null;
};
const COLS = "id, owner_id, name, handle, platform, followers, engagement_rate, niche, email, profile_url, lead_score, source_tool, notes, lost_reason, last_contacted_at, airtable_id, airtable_table, stages(name, kind)";

/** Airtable field for each launchback column, per table. Fields a table doesn't have are dropped on the first try. */
function fieldsFor(table: SourceTable, c: Lead, cols: string[]): Record<string, unknown> {
  const url = table === "Qualified Leads" ? "URL" : table === "Manual Check" ? "Profile URL" : "Profile";
  const map: Record<string, [string, unknown]> = {
    name: ["Creator Name", c.name], handle: ["Handle", c.handle], platform: ["Platform", c.platform], followers: ["Followers", c.followers],
    engagement_rate: ["Engagement Rate", c.engagement_rate], niche: ["Niche", c.niche], email: ["Email", c.email], profile_url: [url, c.profile_url],
    lead_score: ["Lead Score", c.lead_score], source_tool: ["Source Tool", c.source_tool], last_contacted_at: ["Last Contacted", c.last_contacted_at],
    ...(table !== "Manual Check" ? { notes: ["Notes", c.notes] } : {}), // Manual Check notes are built from several fields: read-only here
    ...(table === "Disqualified & Rejected" ? { lost_reason: ["Reason", c.lost_reason] } : {}),
  };
  return Object.fromEntries(cols.filter((k) => map[k]).map((k) => map[k]));
}

/** Where a stage lives in Airtable: a field on the record's own table, or a move to Qualified Leads. */
function stageTarget(table: SourceTable, stage: string): { fields: Record<string, unknown> } | "move" {
  const s = stage.toLowerCase();
  if (table === "Qualified Leads") return { fields: { "Lead Stage": stage } };
  if (table === "Manual Check") return s === "manual check" ? { fields: {} } : s === "rejected" ? { fields: { "Check Status": "Rejected" } } : s === "lead found" ? { fields: { "Check Status": "Accepted" } } : "move";
  return s === "disqualified" || s === "rejected" ? { fields: {} } : "move";
}

export class AirtableWriteError extends Error {}

/** One Airtable write. A field the table doesn't have (or can't write, e.g. a formula) is dropped and the write retried. */
export async function airtableWrite(pat: string, base: string, table: string, method: "POST" | "PATCH" | "DELETE", fields: Record<string, unknown>, id?: string): Promise<string | null> {
  const f = { ...fields };
  for (let tries = 0; tries < 8; tries++) {
    const r = await fetch(`${API()}/${base}/${encodeURIComponent(table)}${id ? `/${id}` : ""}`, {
      method, headers: { authorization: `Bearer ${pat}`, "content-type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(10_000),
      ...(method === "DELETE" ? {} : { body: JSON.stringify({ fields: f, typecast: true }) }),
    });
    if (r.ok) return ((await r.json()) as { id?: string }).id ?? null;
    if (r.status === 404 && method !== "POST") return null; // already gone in Airtable
    if (r.status === 401 || r.status === 403) throw new AirtableWriteError("Airtable refused the write. The token needs the data.records:write scope.");
    const msg = ((await r.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? "";
    const bad = /field(?: name)?:? "([^"]+)"/i.exec(msg)?.[1];
    if (r.status === 422 && bad && bad in f) { delete f[bad]; continue; }
    throw new AirtableWriteError(`Airtable error (${r.status})${msg ? `: ${msg.slice(0, 200)}` : ""}`);
  }
  throw new AirtableWriteError("Airtable kept rejecting fields.");
}

/**
 * Send a launchback change to Airtable so both stay the same. `cols` = the columns that changed ("stage" for a move).
 * A lead with no Airtable record is created in Qualified Leads. Failures are logged, never thrown: the CRM edit stands.
 */
export async function pushLead(creatorId: string, cols: string[] | "all") {
  const a = supabaseAdmin();
  const { data: c } = await a.from("creators").select(COLS).eq("id", creatorId).maybeSingle<Lead>();
  if (!c) return;
  const { data: st } = await a.from("settings").select("airtable_base_id").eq("owner_id", c.owner_id).maybeSingle();
  const pat = st?.airtable_base_id ? await getSecret(c.owner_id, "airtable") : null;
  if (!pat || !st?.airtable_base_id) return;
  const base = st.airtable_base_id as string;
  const all = ["name", "handle", "platform", "followers", "engagement_rate", "niche", "email", "profile_url", "lead_score", "source_tool", "notes", "last_contacted_at"];
  try {
    const stage = c.stages?.name ?? "Lead Found";
    if (!c.airtable_id || !c.airtable_table) return await createIn(a, pat, base, c, all, stage);
    const want = cols === "all" ? [...all, "stage"] : cols;
    const target = want.includes("stage") ? stageTarget(c.airtable_table, stage) : { fields: {} };
    if (target === "move") {
      // Manual Check / Disqualified don't have this stage: the record moves to Qualified Leads, as in Airtable itself
      const old = { id: c.airtable_id, table: c.airtable_table };
      await createIn(a, pat, base, c, all, stage);
      await airtableWrite(pat, base, old.table, "DELETE", {}, old.id);
      return;
    }
    const fields = { ...fieldsFor(c.airtable_table, c, want), ...target.fields };
    if (Object.keys(fields).length) await airtableWrite(pat, base, c.airtable_table, "PATCH", fields, c.airtable_id);
  } catch (e) {
    await logActivity(a, { owner_id: c.owner_id, type: "airtable.error", title: "Airtable not updated", detail: `${c.name}: ${e instanceof Error ? e.message : "write failed"}`, creator_id: c.id }, { forward: false });
  }
}

async function createIn(a: SupabaseClient, pat: string, base: string, c: Lead, cols: string[], stage: string) {
  const id = await airtableWrite(pat, base, "Qualified Leads", "POST", { ...fieldsFor("Qualified Leads", c, cols), "Lead Stage": stage });
  if (id) await a.from("creators").update({ airtable_id: id, airtable_table: "Qualified Leads" }).eq("id", c.id).eq("owner_id", c.owner_id);
}

/** A lead deleted in launchback is deleted in Airtable too, or the next sync would bring it back. */
export async function deleteInAirtable(ownerId: string, rec: { airtable_id: string | null; airtable_table: string | null }) {
  if (!rec.airtable_id || !rec.airtable_table) return;
  const a = supabaseAdmin();
  const { data: st } = await a.from("settings").select("airtable_base_id").eq("owner_id", ownerId).maybeSingle();
  const pat = st?.airtable_base_id ? await getSecret(ownerId, "airtable") : null;
  if (!pat) return;
  try { await airtableWrite(pat, st!.airtable_base_id as string, rec.airtable_table, "DELETE", {}, rec.airtable_id); }
  catch (e) { await logActivity(a, { owner_id: ownerId, type: "airtable.error", title: "Airtable record not deleted", detail: e instanceof Error ? e.message : null }, { forward: false }); }
}
