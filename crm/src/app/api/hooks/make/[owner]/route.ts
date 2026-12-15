import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSecret } from "@/lib/secrets";
import { AIRTABLE_TABLES, mapRecord, type MappedCreator, type SourceTable } from "@/lib/airtable";
import { importCreators } from "@/lib/import";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const deny = () => NextResponse.json({ error: "unauthorized" }, { status: 401 });

/**
 * Make (or any tool) → launchback: add or update leads.
 * Header `x-launchback-key: <key from Settings>`. Body: one record of fields named like the Airtable columns
 * ("Creator Name", "Handle", "Followers", "Lead Stage", …), or { "table": "Manual Check", "records": [ {…}, … ] } (max 100).
 */
export async function POST(req: Request, { params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  const key = req.headers.get("x-launchback-key") ?? "";
  if (!UUID.test(owner) || !key) return deny();
  const secret = await getSecret(owner, "make_in");
  if (!secret || secret.length !== key.length || !timingSafeEqual(Buffer.from(secret), Buffer.from(key))) return deny();

  const raw = await req.text();
  if (raw.length > 500_000) return NextResponse.json({ error: "body too large (max 500 KB)" }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "body must be JSON" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "send a JSON object" }, { status: 400 });
  const b = body as { table?: unknown; records?: unknown };
  const table = (b.table ?? "Qualified Leads") as SourceTable;
  if (!AIRTABLE_TABLES.includes(table)) return NextResponse.json({ error: `table must be one of: ${AIRTABLE_TABLES.join(", ")}` }, { status: 400 });
  const records = Array.isArray(b.records) ? b.records : [body];
  if (records.length > 100) return NextResponse.json({ error: "max 100 records per request" }, { status: 400 });

  const mapped: MappedCreator[] = []; let skipped = 0;
  for (const r of records) {
    const m = r && typeof r === "object" && !Array.isArray(r) ? mapRecord(table, r as Record<string, unknown>) : null;
    if (m) mapped.push(m); else skipped++;
  }
  const db = supabaseAdmin();
  const s = await importCreators(db, owner, mapped, skipped);
  if (s.created || s.updated) // not forwarded back to Make, so a scenario can't loop on its own leads
    await logActivity(db, { owner_id: owner, type: "import.done", title: "Leads from Make", detail: `${s.created} new · ${s.updated} updated${skipped ? ` · ${skipped} skipped` : ""}` }, { forward: false });
  return NextResponse.json({ ok: true, created: s.created, updated: s.updated, skipped: s.skipped, unknown_stages: s.unknownStages, warnings: s.warnings });
}
