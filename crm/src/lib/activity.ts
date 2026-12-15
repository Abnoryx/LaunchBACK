import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
export async function logActivity(sb: SupabaseClient, a: { type: string; title: string; detail?: string | null; creator_id?: string | null; amount_cents?: number | null; owner_id?: string }) {
  await sb.from("activities").insert(a);
}
