import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { admin, resetData } from "../e2e/helpers";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!, ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const OTHER = { email: "intruder@launchback.test", password: "Intruder-" + Math.random().toString(36).slice(2) + "A1" };
let owner = "", creator = "", otherId = "";
const TABLES = ["settings", "stages", "creators", "deals", "sales", "creator_payments", "expenses", "tasks", "activities", "whop_endpoints", "webhook_events", "secrets", "creator_balances", "conversations", "messages", "audit_log", "statements", "templates", "deal_steps", "automations", "automation_runs", "forms", "form_responses", "calls", "events", "event_guests"];

beforeAll(async () => {
  owner = await resetData();
  const a = admin();
  creator = (await a.from("creators").insert({ owner_id: owner, name: "Private", handle: "private1" }).select("id").single()).data!.id;
  await a.from("sales").insert({ owner_id: owner, creator_id: creator, gross_cents: 1000, share_pct: 25 });
  await a.from("secrets").upsert({ owner_id: owner, name: "openrouter", value_enc: "x", hint: "…abcd" });
  const conv = (await a.from("conversations").insert({ owner_id: owner, ig_user_id: "rls1", creator_id: creator }).select("id").single()).data!.id;
  await a.from("messages").insert({ owner_id: owner, conversation_id: conv, direction: "in", text: "private dm", ig_mid: "rls-mid-1" });
  const { data } = await a.auth.admin.createUser({ ...OTHER, email_confirm: true });
  otherId = data.user!.id;
});
afterAll(async () => { if (otherId) await admin().auth.admin.deleteUser(otherId); });

describe("row level security", () => {
  it("anon sees nothing", async () => {
    const anon = createClient(URL, ANON, { auth: { persistSession: false } });
    for (const t of TABLES) {
      const { data } = await anon.from(t).select("*").limit(5);
      expect(data ?? [], t).toHaveLength(0);
    }
  });

  it("another signed-in user sees none of the owner's rows and can't write into them", async () => {
    const other = createClient(URL, ANON, { auth: { persistSession: false } });
    await other.auth.signInWithPassword(OTHER);
    for (const t of TABLES) {
      const { data } = await other.from(t).select("*").limit(5);
      expect((data ?? []).filter((r: Record<string, unknown>) => r.owner_id === owner), t).toHaveLength(0);
    }
    // linking a row of theirs to the owner's creator is refused by the same-owner trigger
    const { error } = await other.from("deals").insert({ creator_id: creator, name: "steal", share_pct: 10 });
    expect(error).not.toBeNull();
    expect((await other.from("calls").insert({ creator_id: creator, scheduled_at: new Date().toISOString() })).error).not.toBeNull();
    const ev = (await admin().from("events").insert({ owner_id: owner, title: "Owner live", starts_at: new Date().toISOString() }).select("id").single()).data!;
    const mine = (await other.from("creators").insert({ name: "Theirs" }).select("id").single()).data!;
    expect((await other.from("event_guests").insert({ event_id: ev.id, creator_id: mine.id })).error).not.toBeNull(); // not their event
    const upd = await other.from("creators").update({ name: "pwned" }).eq("id", creator).select();
    expect(upd.data ?? []).toHaveLength(0);
    const { data: still } = await admin().from("creators").select("name").eq("id", creator).single();
    expect(still!.name).toBe("Private");
  });

  it("owner can never read the secrets table directly", async () => {
    const me = createClient(URL, ANON, { auth: { persistSession: false } });
    await me.auth.signInWithPassword({ email: process.env.TEST_OWNER_EMAIL!, password: process.env.TEST_OWNER_PASSWORD! });
    const { data } = await me.from("secrets").select("*");
    expect(data ?? []).toHaveLength(0);
    expect((await me.from("creators").select("id").eq("id", creator)).data).toHaveLength(1);
  });
});
