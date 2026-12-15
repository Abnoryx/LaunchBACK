import { createClient } from "@supabase/supabase-js";
export const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
export async function ownerId() {
  const { data } = await admin().auth.admin.listUsers();
  return data.users.find((u) => u.email === process.env.TEST_OWNER_EMAIL)!.id;
}
/** Wipe the owner's business data (keeps settings + stages) so each spec starts clean. */
export async function resetData() {
  const id = await ownerId(); const a = admin();
  for (const t of ["ai_messages", "ai_threads", "activities", "tasks", "refunds", "sales", "creator_payments", "expenses", "whop_endpoints", "deals", "creators", "webhook_events", "secrets"])
    await a.from(t).delete().eq("owner_id", id);
  await a.from("settings").update({ currency: "USD", timezone: "America/New_York", default_share_pct: 25, followup_days: 3, business_name: "Shadow Op" }).eq("owner_id", id);
  return id;
}
export async function stageId(name: string) {
  const { data } = await admin().from("stages").select("id").eq("owner_id", await ownerId()).eq("name", name).single();
  return data!.id as string;
}
