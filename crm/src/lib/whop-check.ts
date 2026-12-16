import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSecret } from "./secrets";
import { checkWhopEndpoint, WhopApiError } from "./whop-sync";
import { logActivity } from "./activity";

const RECHECK_DAYS = 60; // refunds and disputes land on older payments, so look back this far every night

/** Run the check for one endpoint (admin client) and record the result on it. First run backfills everything. */
export type CheckResult = { ok?: boolean; error?: string; note?: string; seen?: number; added?: number; fixed?: number };
export async function runWhopCheck(db: SupabaseClient, ep: { id: string; owner_id: string; creator_id: string; last_check_at: string | null }): Promise<CheckResult> {
  const key = await getSecret(ep.owner_id, `whop_api:${ep.id}`);
  if (!key) return { error: "No API key saved for this webhook." };
  const since = ep.last_check_at ? new Date(Date.now() - RECHECK_DAYS * 86400000).toISOString() : null;
  try {
    const r = await checkWhopEndpoint(db, ep, key, { since });
    const note = `${r.seen} payment${r.seen === 1 ? "" : "s"} checked · ${r.added} missed and added · ${r.fixed} corrected`;
    await db.from("whop_endpoints").update({ last_check_at: new Date().toISOString(), last_check_note: note }).eq("id", ep.id).eq("owner_id", ep.owner_id);
    if (r.added || r.fixed) await logActivity(db, { owner_id: ep.owner_id, creator_id: ep.creator_id, type: "whop.check", title: "Whop check found differences", detail: note });
    return { ok: true, note, ...r };
  } catch (e) {
    const msg = e instanceof WhopApiError ? e.message : "Couldn't reach Whop. Try again later.";
    await db.from("whop_endpoints").update({ last_check_note: msg }).eq("id", ep.id).eq("owner_id", ep.owner_id);
    return { error: msg };
  }
}
