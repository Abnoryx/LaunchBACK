import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { selectAll } from "./supabase/paging";
import { AIRTABLE_TABLES, DedupeIndex, mapRecord, type MappedCreator, type SourceTable } from "./airtable";

export type ImportSummary = { created: number; updated: number; skipped: number; unknownStages: string[]; warnings: string[] };
type Existing = { id: string; airtable_id: string | null; instagram_pk: string | null; handle: string | null };

/**
 * Upsert mapped creators. New rows get the stage from the source; existing rows (matched by Airtable id,
 * then Instagram PK, then handle) get their data refreshed but keep the stage you set in launchback.
 */
export async function importCreators(sb: SupabaseClient, ownerId: string, rows: MappedCreator[], skipped = 0): Promise<ImportSummary> {
  const { data: stages } = await sb.from("stages").select("id, name, kind").eq("owner_id", ownerId).order("position"); // owner filter too: the Make hook runs with the admin client
  const { data: existing } = await selectAll<Existing>((f, t) => sb.from("creators").select("id, airtable_id, instagram_pk, handle").eq("owner_id", ownerId).order("id").range(f, t));
  const byName = new Map((stages ?? []).map((s) => [s.name.toLowerCase(), s]));
  const fallback = byName.get("lead found") ?? (stages ?? []).find((s) => s.kind === "open");
  if (!fallback) throw new Error("Add at least one open pipeline stage first.");
  const idx = new DedupeIndex<Existing>(existing);
  const unknown = new Set<string>();
  const inserts: Record<string, unknown>[] = [];
  const updates: { id: string; patch: Record<string, unknown> }[] = [];

  const notes: string[] = [];
  let merged = 0;
  for (const m of rows) {
    const { stage, created_at, airtable_id, airtable_table, issues, ...data } = m;
    for (const i of issues ?? []) notes.push(`${m.name}: ${i}`);
    const hit = idx.find(m);
    if (hit) {
      // refresh data, never blank out a value you already have, keep the stage
      const patch = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== null && !(Array.isArray(v) && v.length === 0)));
      if (!hit.airtable_id && airtable_id) Object.assign(patch, { airtable_id, airtable_table });
      if (hit.instagram_pk && patch.instagram_pk && patch.instagram_pk !== hit.instagram_pk) delete patch.instagram_pk;
      if (hit.handle && patch.handle && patch.handle !== hit.handle) delete patch.handle;
      if (hit.id) updates.push({ id: hit.id, patch }); // id "" = created earlier in this run
      else merged++;
      continue;
    }
    let st = byName.get(stage.toLowerCase());
    if (!st) { unknown.add(stage); st = fallback; }
    const when = created_at ?? new Date().toISOString();
    inserts.push({
      owner_id: ownerId, ...data, airtable_id, airtable_table, stage_id: st.id, created_at: when,
      stage_changed_at: m.last_contacted_at ?? when, closed_at: st.kind === "open" ? null : (m.last_contacted_at ?? when),
    });
    const placeholder: Existing = { id: "", airtable_id, instagram_pk: m.instagram_pk, handle: m.handle };
    idx.add(placeholder); // later rows for the same person (e.g. in two tables) merge into this one
  }

  const warnings: string[] = [];
  let created = 0;
  for (let i = 0; i < inserts.length; i += 200) {
    const chunk = inserts.slice(i, i + 200);
    const { error } = await sb.from("creators").insert(chunk);
    if (!error) { created += chunk.length; continue; }
    for (const row of chunk) { // fall back to one by one so a single bad row doesn't sink the batch
      const r = await sb.from("creators").insert(row);
      if (r.error) warnings.push(`${row.name}: ${r.error.message}`); else created++;
    }
  }
  let updated = 0;
  for (let i = 0; i < updates.length; i += 20) {
    const res = await Promise.all(updates.slice(i, i + 20).map((u) => sb.from("creators").update(u.patch).eq("id", u.id)));
    res.forEach((r, j) => (r.error ? warnings.push(`${updates[i + j].patch.name ?? "row"}: ${r.error.message}`) : updated++));
  }
  if (merged) warnings.unshift(`${merged} row${merged === 1 ? " was" : "s were"} the same person as another row in this import and ${merged === 1 ? "was" : "were"} merged`);
  return { created, updated, skipped, unknownStages: [...unknown], warnings: [...warnings, ...notes].slice(0, 20) };
}

export class AirtableError extends Error {}
const API = () => process.env.AIRTABLE_API_URL ?? "https://api.airtable.com/v0";

/** Read every record of one table (100 per page). Returns null when the table doesn't exist in the base. */
export async function fetchAirtableTable(pat: string, baseId: string, table: SourceTable) {
  const out: { id: string; createdTime: string; fields: Record<string, unknown> }[] = [];
  let offset: string | undefined;
  do {
    const q = new URLSearchParams({ pageSize: "100", ...(offset ? { offset } : {}) });
    let r: Response;
    try { r = await fetch(`${API()}/${baseId}/${encodeURIComponent(table)}?${q}`, { headers: { authorization: `Bearer ${pat}` }, cache: "no-store", signal: AbortSignal.timeout(20000) }); }
    catch { throw new AirtableError("Couldn't reach Airtable. Try again."); }
    if (r.status === 404) return null;
    if (r.status === 401 || r.status === 403) throw new AirtableError("Airtable refused the token. It needs the data.records:read scope and access to this base.");
    if (r.status === 429) throw new AirtableError("Airtable is rate-limiting. Wait 30 seconds and try again.");
    if (!r.ok) throw new AirtableError(`Airtable error (${r.status}).`);
    const j = await r.json();
    out.push(...j.records);
    offset = j.offset;
  } while (offset && out.length < 50000);
  return out;
}

export async function importFromAirtable(sb: SupabaseClient, ownerId: string, pat: string, baseId: string): Promise<ImportSummary & { tables: Record<string, number> }> {
  const rows: MappedCreator[] = []; const tables: Record<string, number> = {}; const missing: string[] = [];
  let skipped = 0;
  for (const t of AIRTABLE_TABLES) {
    const recs = await fetchAirtableTable(pat, baseId, t);
    if (!recs) { missing.push(t); continue; }
    tables[t] = recs.length;
    for (const r of recs) { const m = mapRecord(t, r.fields, r.id, r.createdTime); if (m) rows.push(m); else skipped++; }
  }
  if (missing.length === AIRTABLE_TABLES.length) throw new AirtableError(`None of the tables (${AIRTABLE_TABLES.join(", ")}) were found in this base.`);
  const s = await importCreators(sb, ownerId, rows, skipped);
  if (missing.length) s.warnings.unshift(`Table not found, skipped: ${missing.join(", ")}`);
  return { ...s, tables };
}
