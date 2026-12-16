import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { setSecret } from "@/lib/secrets";
import { admin, resetData, stageId } from "../e2e/helpers";
import { getSecret, secretHints } from "@/lib/secrets";

// Server actions run as the signed-in owner (RLS on), like in the app.
const ctx: { sb?: SupabaseClient; user?: { id: string }; settings?: Record<string, unknown> } = {};
vi.mock("@/lib/supabase/server", () => ({ requireUser: async () => ctx }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
const { sendDm } = await import("@/app/(app)/conversations/actions");
const { saveInstagram, newIgVerifyToken, saveDmReplyStage } = await import("@/app/(app)/settings/actions");

const MOCK = "http://127.0.0.1:4012", TOKEN = "IGAAmockValid00000000000000000000";
let owner = "", lead = "", open = "", closed = "", mock: ChildProcess | null = null;
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const sent = async () => (await fetch(`${MOCK}/__sent`)).json();

beforeAll(async () => {
  mock = spawn(process.execPath, ["tests/mock-instagram.mjs"], { stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`${MOCK}/__health`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
  process.env.INSTAGRAM_GRAPH_URL = `${MOCK}/v23.0`;
  await fetch(`${MOCK}/__sent`, { method: "DELETE" });
  owner = await resetData();
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await sb.auth.signInWithPassword({ email: process.env.TEST_OWNER_EMAIL!, password: process.env.TEST_OWNER_PASSWORD! });
  Object.assign(ctx, { sb, user: { id: owner }, settings: { timezone: "America/New_York", followup_days: 3 } });
  const a = admin();
  lead = (await a.from("creators").insert({ owner_id: owner, name: "Mia Mock", handle: "mia.mock" }).select("id").single()).data!.id;
  open = (await a.from("conversations").insert({ owner_id: owner, ig_user_id: "9900001", creator_id: lead, last_inbound_at: new Date(Date.now() - 3600_000).toISOString() }).select("id").single()).data!.id;
  closed = (await a.from("conversations").insert({ owner_id: owner, ig_user_id: "9900002", last_inbound_at: new Date(Date.now() - 25 * 3600_000).toISOString() }).select("id").single()).data!.id;
});
afterAll(() => { mock?.kill(); });

describe("sendDm", () => {
  it("needs a token, refuses empty and too-long text", async () => {
    expect((await sendDm(null, form({ conversation_id: open, text: "hi" }))).error).toMatch(/access token in Settings/);
    await setSecret(owner, "ig_access_token", TOKEN);
    expect((await sendDm(null, form({ conversation_id: open, text: "   " }))).fieldErrors?.text).toBeTruthy();
    expect((await sendDm(null, form({ conversation_id: open, text: "x".repeat(1001) }))).fieldErrors?.text).toMatch(/1000/);
    expect(await sent()).toEqual([]);
  });

  it("blocks replies outside the 24-hour window and sends nothing", async () => {
    const r = await sendDm(null, form({ conversation_id: closed, text: "late reply" }));
    expect(r.error).toMatch(/within 24 hours/);
    expect(await sent()).toEqual([]);
  });

  it("sends inside the window, stores the message and logs a DM on the lead", async () => {
    const r = await sendDm(null, form({ conversation_id: open, text: "Yes, still open!" }));
    expect(r).toEqual({ ok: true, id: "mid.mock.1" });
    expect(await sent()).toEqual([{ to: "9900001", text: "Yes, still open!", message_id: "mid.mock.1" }]);
    expect((await admin().from("messages").select("direction, text").eq("ig_mid", "mid.mock.1").single()).data).toEqual({ direction: "out", text: "Yes, still open!" });
    const c = (await admin().from("creators").select("last_contacted_at").eq("id", lead).single()).data!;
    expect(c.last_contacted_at).not.toBeNull();
    expect((await admin().from("activities").select("type, detail").eq("creator_id", lead)).data).toContainEqual({ type: "dm.sent", detail: "Mia Mock · Yes, still open!" });
  });

  it("can't send into another owner's conversation (RLS)", async () => {
    expect((await sendDm(null, form({ conversation_id: "00000000-0000-4000-8000-000000000000", text: "hi" }))).error).toMatch(/no longer exists/);
  });
});

describe("Settings > Instagram", () => {
  it("checks the token with Instagram, stores keys encrypted and shows only hints", async () => {
    expect((await saveInstagram(null, form({}))).error).toMatch(/app secret, the access token, or both/);
    expect((await saveInstagram(null, form({ app_secret: "short" }))).fieldErrors?.app_secret).toBeTruthy();
    const bad = await saveInstagram(null, form({ app_secret: "0123456789abcdef0123456789abcdef", access_token: "IGAAwrongToken000000000000000000" }));
    expect(bad.error).toMatch(/didn't accept that token: Invalid OAuth/);
    expect(await getSecret(owner, "ig_app_secret")).toBeNull(); // nothing saved when the token is refused
    expect(await saveInstagram(null, form({ app_secret: "0123456789abcdef0123456789abcdef", access_token: TOKEN }))).toEqual({ ok: true });
    const v = await newIgVerifyToken();
    expect(v.key).toMatch(/^lbv_/);
    const hints = await secretHints(owner);
    expect(hints).toMatchObject({ ig_app_secret: "…cdef", ig_access_token: "…0000", ig_verify_token: "…" + v.key!.slice(-4) });
    const raw = (await admin().from("secrets").select("value_enc").eq("owner_id", owner).eq("name", "ig_access_token").single()).data!.value_enc;
    expect(raw).not.toContain(TOKEN);
  });

  it("reply stage: only open stages, empty turns it off", async () => {
    await admin().from("settings").upsert({ owner_id: owner });
    expect((await saveDmReplyStage(null, form({ stage_id: await stageId("Closed") }))).error).toMatch(/open stage/);
    expect(await saveDmReplyStage(null, form({ stage_id: await stageId("Interested") }))).toEqual({ ok: true });
    expect((await admin().from("settings").select("dm_reply_stage_id").eq("owner_id", owner).single()).data!.dm_reply_stage_id).toBe(await stageId("Interested"));
    expect(await saveDmReplyStage(null, form({ stage_id: "" }))).toEqual({ ok: true });
    expect((await admin().from("settings").select("dm_reply_stage_id").eq("owner_id", owner).single()).data!.dm_reply_stage_id).toBeNull();
  });
});
