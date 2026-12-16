import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { syncAirtable } from "@/lib/airtable-sync";

export const maxDuration = 60;

/** Daily full Airtable sync (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`). */
export async function GET(req: Request) {
  const want = process.env.CRON_SECRET ? `Bearer ${process.env.CRON_SECRET}` : null;
  const got = req.headers.get("authorization") ?? "";
  if (!want || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) return new Response("unauthorized", { status: 401 });
  const a = supabaseAdmin();
  const { data } = await a.from("settings").select("owner_id").not("airtable_base_id", "is", null);
  let synced = 0;
  for (const { owner_id } of data ?? []) {
    try { if (await syncAirtable(a, owner_id, { full: true, force: true })) synced++; }
    catch (e) { console.error("airtable cron", e instanceof Error ? e.message : e); }
  }
  return Response.json({ ok: true, synced });
}
