import { supabaseAdmin } from "@/lib/supabase/admin";
import { cronAllowed } from "@/lib/cron";
import { freezeStatements } from "@/lib/statements-db";
import { lastMonth } from "@/lib/statements";
import { localDay } from "@/lib/dashboard";

export const maxDuration = 60;

/** Nightly jobs for every workspace: on the 1st (in its timezone), last month's statements. */
export async function GET(req: Request) {
  if (!cronAllowed(req)) return new Response("unauthorized", { status: 401 });
  const a = supabaseAdmin();
  const { data } = await a.from("settings").select("owner_id, timezone, currency");
  const out = { statements: 0, errors: 0 };
  for (const s of data ?? []) {
    try {
      if (localDay(new Date(), s.timezone).endsWith("-01")) out.statements += (await freezeStatements(a, s.owner_id, lastMonth(new Date(), s.timezone), s.timezone, s.currency)).frozen;
    } catch (e) { out.errors++; console.error("nightly cron", s.owner_id, e instanceof Error ? e.message : e); }
  }
  return Response.json({ ok: true, ...out });
}
