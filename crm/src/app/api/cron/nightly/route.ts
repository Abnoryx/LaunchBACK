import { supabaseAdmin } from "@/lib/supabase/admin";
import { cronAllowed } from "@/lib/cron";
import { freezeStatements } from "@/lib/statements-db";
import { lastMonth } from "@/lib/statements";
import { localDay } from "@/lib/dashboard";
import { runWhopCheck } from "@/lib/whop-check";
import { runQuietAutomations } from "@/lib/automations";

export const maxDuration = 60;

/** Nightly jobs: "gone quiet" automations, Whop sales check for every endpoint with a read-only key; on the 1st (workspace timezone), last month's statements. */
export async function GET(req: Request) {
  if (!cronAllowed(req)) return new Response("unauthorized", { status: 401 });
  const a = supabaseAdmin();
  const { data } = await a.from("settings").select("owner_id, timezone, currency");
  const out = { automations: 0, statements: 0, whop_checked: 0, whop_added: 0, whop_fixed: 0, errors: 0 };
  const { data: eps } = await a.from("whop_endpoints").select("id, owner_id, creator_id, last_check_at").eq("has_api_key", true);
  for (const ep of eps ?? []) {
    const r = await runWhopCheck(a, ep);
    if (r.error) out.errors++; else { out.whop_checked++; out.whop_added += r.added ?? 0; out.whop_fixed += r.fixed ?? 0; }
  }
  for (const s of data ?? []) {
    try {
      out.automations += await runQuietAutomations(s.owner_id);
      if (localDay(new Date(), s.timezone).endsWith("-01")) out.statements += (await freezeStatements(a, s.owner_id, lastMonth(new Date(), s.timezone), s.timezone, s.currency)).frozen;
    } catch (e) { out.errors++; console.error("nightly cron", s.owner_id, e instanceof Error ? e.message : e); }
  }
  return Response.json({ ok: true, ...out });
}
