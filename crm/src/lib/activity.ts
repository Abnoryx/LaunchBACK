import "server-only";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "./supabase/admin";
import { sendToMake } from "./make";
import { runAutomationsFor } from "./automations";

type Row = { id: string; owner_id: string; type: string; title: string; detail: string | null; creator_id: string | null; amount_cents: number | null; created_at: string };

/** Record an activity and, after the response, forward it to the owner's Make webhook (if one is set). */
export async function logActivity(sb: SupabaseClient, a: { type: string; title: string; detail?: string | null; creator_id?: string | null; amount_cents?: number | null; owner_id?: string; template_id?: string }, opts: { forward?: boolean } = {}) {
  const { data } = await sb.from("activities").insert(a).select("id, owner_id, type, title, detail, creator_id, amount_cents, created_at").single();
  if (!data) return;
  // after the response: the owner's automations, then (unless told not to) the Make webhook
  const job = async () => {
    await runAutomationsFor(data.owner_id, data.type, data.creator_id).catch((e) => console.error("automations", e instanceof Error ? e.message : e));
    if (opts.forward !== false) await forward(data as Row);
  };
  try { after(job); } catch { void job(); } // outside a request (scripts, tests): just fire it
}

async function forward(r: Row) {
  const c = r.creator_id
    ? (await supabaseAdmin().from("creators").select("id, name, handle, instagram_pk, profile_url, email, stages(name)").eq("id", r.creator_id).maybeSingle()).data
    : null;
  await sendToMake(r.owner_id, {
    event: r.type, title: r.title, detail: r.detail, amount: r.amount_cents == null ? null : r.amount_cents / 100, at: r.created_at, activity_id: r.id,
    creator: c ? { id: c.id, name: c.name, handle: c.handle, instagram_pk: c.instagram_pk, profile_url: c.profile_url, email: c.email, stage: (c.stages as unknown as { name: string } | null)?.name ?? null } : null,
  });
}
