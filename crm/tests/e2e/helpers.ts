import { createClient } from "@supabase/supabase-js";
export const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
export async function ownerId() {
  const { data } = await admin().auth.admin.listUsers();
  return data.users.find((u) => u.email === process.env.TEST_OWNER_EMAIL)!.id;
}
const DEFAULT_STAGES = [["Manual Check", "open", false], ["Lead Found", "open", false], ["Outreach Sent", "open", true], ["Interested", "open", true],
  ["Qualified", "open", true], ["Closed", "won", false], ["Not Interested", "lost", false], ["Disqualified", "lost", false], ["Rejected", "lost", false]] as const;
/** Wipe the owner's business data (resets settings and stages to defaults) so each spec starts clean. */
export async function resetData() {
  const id = await ownerId(); const a = admin();
  for (const t of ["event_guests", "events", "calls", "form_responses", "forms", "automation_runs", "automations", "statements", "templates", "messages", "conversations", "ai_messages", "ai_threads", "activities", "tasks", "refunds", "sales", "creator_payments", "expenses", "whop_endpoints", "deals", "creators", "webhook_events", "secrets"])
    await a.from(t).delete().eq("owner_id", id);
  await a.from("settings").update({ currency: "USD", timezone: "America/New_York", default_share_pct: 25, followup_days: 3, business_name: "Shadow Op", airtable_base_id: null, airtable_cursor: null, airtable_sync_claimed_at: null, airtable_full_at: null, dm_reply_stage_id: null }).eq("owner_id", id);
  // put the default stages back exactly (settings tests add, rename, move and delete them)
  await a.from("stages").delete().eq("owner_id", id);
  await a.from("stages").insert(DEFAULT_STAGES.map(([name, kind, auto_followup], position) => ({ owner_id: id, name, kind, auto_followup, position })));
  return id;
}
export async function stageId(name: string) {
  const { data } = await admin().from("stages").select("id").eq("owner_id", await ownerId()).eq("name", name).single();
  return data!.id as string;
}
