import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createHmac, randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { GET, POST } from "@/app/api/webhooks/instagram/[owner]/route";
import { setSecret } from "@/lib/secrets";
import { admin, resetData, stageId } from "../e2e/helpers";

const APP_SECRET = "0123456789abcdef0123456789abcdef", VERIFY = "lbv_test_verify_token", TOKEN = "IGAAmockValid00000000000000000000";
const BIZ = "17840000000000001";
let owner = "", byPk = "", byHandle = "", mock: ChildProcess | null = null;

function signed(body: object, opts: { secret?: string; header?: string } = {}) {
  const raw = JSON.stringify(body);
  const sig = opts.header ?? "sha256=" + createHmac("sha256", opts.secret ?? APP_SECRET).update(raw).digest("hex");
  return new Request("http://x/api/webhooks/instagram/" + owner, { method: "POST", body: raw, headers: { "x-hub-signature-256": sig, "content-type": "application/json" } });
}
const post = (r: Request, id = owner) => POST(r, { params: Promise.resolve({ owner: id }) });
const dm = (from: string, mid: string, text: string, opts: { echo?: boolean; ts?: number } = {}) => ({
  object: "instagram",
  entry: [{ id: BIZ, time: Date.now(), messaging: [opts.echo
    ? { sender: { id: BIZ }, recipient: { id: from }, timestamp: opts.ts ?? Date.now(), message: { mid, text, is_echo: true } }
    : { sender: { id: from }, recipient: { id: BIZ }, timestamp: opts.ts ?? Date.now(), message: { mid, text } }] }],
});
const conv = async (ig: string) => (await admin().from("conversations").select("*").eq("owner_id", owner).eq("ig_user_id", ig).maybeSingle()).data;

beforeAll(async () => {
  mock = spawn(process.execPath, ["tests/mock-instagram.mjs"], { stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch("http://127.0.0.1:4012/__health")).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
  process.env.INSTAGRAM_GRAPH_URL = "http://127.0.0.1:4012/v23.0";
  owner = await resetData();
  const a = admin();
  byPk = (await a.from("creators").insert({ owner_id: owner, name: "Pk Lead", handle: "pklead", instagram_pk: "9900009", stage_id: await stageId("Outreach Sent") }).select("id").single()).data!.id;
  byHandle = (await a.from("creators").insert({ owner_id: owner, name: "Mia Mock", handle: "mia.mock", stage_id: await stageId("Lead Found") }).select("id").single()).data!.id;
  await setSecret(owner, "ig_app_secret", APP_SECRET);
  await setSecret(owner, "ig_verify_token", VERIFY);
  await setSecret(owner, "ig_access_token", TOKEN);
});
afterAll(() => { mock?.kill(); });

describe("Instagram webhook", () => {
  it("GET answers Meta's verify check only with the right token", async () => {
    const get = (q: string, id = owner) => GET(new Request(`http://x/api/webhooks/instagram/${id}?${q}`), { params: Promise.resolve({ owner: id }) });
    const ok = await get(`hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=12345`);
    expect(ok.status).toBe(200);
    expect(await ok.text()).toBe("12345");
    expect((await get(`hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1`)).status).toBe(403);
    expect((await get(`hub.mode=unsubscribe&hub.verify_token=${VERIFY}&hub.challenge=1`)).status).toBe(403);
    expect((await get(`hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=1`, randomUUID())).status).toBe(403);
    expect((await get("x=1", "nope")).status).toBe(404);
  });

  it("rejects a bad signature, another secret, a missing header and unknown owners", async () => {
    expect((await post(signed(dm("9900009", "bad1", "x"), { header: "sha256=00" }))).status).toBe(401);
    expect((await post(signed(dm("9900009", "bad2", "x"), { secret: "ffffffffffffffffffffffffffffffff" }))).status).toBe(401);
    const r = signed(dm("9900009", "bad3", "x")); r.headers.delete("x-hub-signature-256");
    expect((await post(r)).status).toBe(401);
    expect((await post(signed(dm("9900009", "bad4", "x")), randomUUID())).status).toBe(401); // owner with no app secret
    expect((await post(signed(dm("9900009", "bad5", "x")), "not-a-uuid")).status).toBe(404);
    expect((await admin().from("messages").select("id").like("ig_mid", "bad%")).data).toHaveLength(0);
  });

  it("stores an incoming DM, links the lead by Instagram PK and updates the CRM", async () => {
    const res = await post(signed(dm("9900009", "m-pk-1", "Hey, saw your DM")));
    expect(res.status).toBe(200);
    const c = await conv("9900009");
    expect(c).toMatchObject({ creator_id: byPk, unread: true });
    expect(c!.last_inbound_at).not.toBeNull();
    const lead = (await admin().from("creators").select("last_contacted_at, stage_id").eq("id", byPk).single()).data!;
    expect(lead.last_contacted_at).not.toBeNull();
    expect(lead.stage_id).toBe(await stageId("Outreach Sent")); // moving on reply is off by default
    const acts = (await admin().from("activities").select("type, detail").eq("creator_id", byPk)).data!;
    expect(acts).toContainEqual({ type: "dm.received", detail: "Pk Lead · Hey, saw your DM" });
  });

  it("is idempotent on the message id", async () => {
    expect((await post(signed(dm("9900009", "m-pk-1", "Hey, saw your DM")))).status).toBe(200);
    expect((await admin().from("messages").select("id").eq("ig_mid", "m-pk-1")).data).toHaveLength(1);
    expect((await admin().from("activities").select("id").eq("creator_id", byPk).eq("type", "dm.received")).data).toHaveLength(1);
  });

  it("links by handle via the username lookup, and moves the lead when that setting is on", async () => {
    await admin().from("settings").upsert({ owner_id: owner, dm_reply_stage_id: await stageId("Interested") }); // the workspace row may not exist yet in a fresh test DB
    expect((await post(signed(dm("9900001", "m-mia-1", "interested!")))).status).toBe(200);
    expect(await conv("9900001")).toMatchObject({ creator_id: byHandle, ig_username: "mia.mock" });
    const lead = (await admin().from("creators").select("stage_id").eq("id", byHandle).single()).data!;
    expect(lead.stage_id).toBe(await stageId("Interested"));
    expect((await admin().from("tasks").select("title").eq("creator_id", byHandle).is("done_at", null)).data).toEqual([{ title: "Follow up (Interested)" }]);
    // never backwards: a lead already past the target stays put
    await admin().from("creators").update({ stage_id: await stageId("Qualified") }).eq("id", byHandle);
    await post(signed(dm("9900001", "m-mia-2", "one more thing")));
    expect((await admin().from("creators").select("stage_id").eq("id", byHandle).single()).data!.stage_id).toBe(await stageId("Qualified"));
    await admin().from("settings").update({ dm_reply_stage_id: null }).eq("owner_id", owner);
  });

  it("an echo (sent from the Instagram app) is stored as outgoing and doesn't open the reply window", async () => {
    await post(signed(dm("9900002", "m-noah-out", "cold opener", { echo: true })));
    const c = await conv("9900002");
    expect(c).toMatchObject({ creator_id: null, ig_username: "noah.mock", unread: false, last_inbound_at: null });
    expect((await admin().from("messages").select("direction").eq("ig_mid", "m-noah-out").single()).data!.direction).toBe("out");
  });

  it("a DM you send from the Instagram app works like Log DM: today's auto follow-up done, the next one scheduled", async () => {
    const a = admin();
    await a.from("tasks").insert({ owner_id: owner, creator_id: byPk, title: "Follow up (Outreach Sent)", due_at: new Date(Date.now() - 3600_000).toISOString(), auto: true });
    expect((await post(signed(dm("9900009", "m-pk-out", "following up!", { echo: true })))).status).toBe(200);
    const tasks = (await a.from("tasks").select("done_at, due_at").eq("creator_id", byPk).order("created_at")).data!;
    expect(tasks).toHaveLength(2);
    expect(tasks[0].done_at).not.toBeNull();
    expect(tasks[1].done_at).toBeNull();
    expect(Date.parse(tasks[1].due_at)).toBeGreaterThan(Date.now() + 2 * 24 * 3600_000); // followup_days (3) out
    expect((await a.from("activities").select("type, title").eq("creator_id", byPk).eq("type", "dm.sent")).data).toEqual([{ type: "dm.sent", title: "DM sent from Instagram" }]);
  });

  it("links an unknown sender later, once a lead with that handle exists", async () => {
    await post(signed(dm("9900002", "m-noah-1", "who's this?")));
    expect((await conv("9900002"))!.creator_id).toBeNull();
    expect((await admin().from("activities").select("detail").eq("owner_id", owner).eq("type", "dm.received").is("creator_id", null)).data).toContainEqual({ detail: "@noah.mock · who's this?" });
    const noah = (await admin().from("creators").insert({ owner_id: owner, name: "Noah Mock", handle: "noah.mock" }).select("id").single()).data!.id;
    await post(signed(dm("9900002", "m-noah-2", "still there?")));
    expect((await conv("9900002"))!.creator_id).toBe(noah);
  });

  it("a message can't be attached to another owner's conversation", async () => {
    const { data: u } = await admin().auth.admin.createUser({ email: `ig-other-${randomUUID().slice(0, 8)}@launchback.test`, password: "Other-" + randomUUID(), email_confirm: true });
    try {
      const c = await conv("9900009");
      const { error } = await admin().from("messages").insert({ owner_id: u.user!.id, conversation_id: c!.id, direction: "in", text: "x", ig_mid: "cross-1" });
      expect(error?.message).toContain("conversation not found");
    } finally { await admin().auth.admin.deleteUser(u.user!.id); }
  });
});
