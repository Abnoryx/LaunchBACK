import { beforeAll, expect, it } from "vitest";
import { POST } from "@/app/api/forms/[id]/route";
import { admin, resetData, stageId } from "../e2e/helpers";

let owner = "", form = "";
const T1 = "a".repeat(32), T2 = "b".repeat(32), T3 = "c".repeat(32);
const send = (body: object, id = () => form) => POST(new Request("http://x/api/forms/" + id(), { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id: id() }) });

beforeAll(async () => {
  owner = await resetData();
  form = (await admin().from("forms").insert({ owner_id: owner, name: "Work with us", questions: ["What do you sell?"], stage_id: await stageId("Manual Check") }).select("id").single()).data!.id;
});

it("saves partial answers, then a finished form makes the lead", async () => {
  const a = admin();
  expect((await send({ token: T1, answers: { name: "Fo", evil: "x" } })).status).toBe(200);
  expect((await send({ token: T1, answers: { name: "Form Flo", handle: "@Form.Flo", followers: "12k", q0: "Nothing yet" } })).status).toBe(200);
  const partial = (await a.from("form_responses").select("answers, completed_at").eq("form_id", form)).data!;
  expect(partial).toEqual([{ answers: { name: "Form Flo", handle: "@Form.Flo", followers: "12k", q0: "Nothing yet" }, completed_at: null }]);
  const bad = await send({ token: T1, answers: { name: "", handle: "no good!" }, finish: true });
  expect(bad.status).toBe(422);
  expect((await bad.json()).fieldErrors).toMatchObject({ name: "Enter your name" });
  expect((await send({ token: T1, answers: { name: "Form Flo", handle: "@Form.Flo", followers: "12k", q0: "Nothing yet" }, finish: true })).status).toBe(200);
  const c = (await a.from("creators").select("id, name, handle, followers, source_tool, additional_info, stages(name)").eq("owner_id", owner).eq("handle", "form.flo").single()).data!;
  expect(c).toMatchObject({ name: "Form Flo", followers: 12000, source_tool: "Form: Work with us", stages: { name: "Manual Check" } });
  expect(c.additional_info).toContain("What do you sell?\nNothing yet");
  expect((await send({ token: T1, answers: { name: "x", handle: "x" }, finish: true })).status).toBe(409); // can't send twice
  // a second application from the same handle updates the lead instead of duplicating it
  expect((await send({ token: T2, answers: { name: "Flo again", handle: "form.flo", email: "flo@example.com" }, finish: true })).status).toBe(200);
  const all = (await a.from("creators").select("name, email").eq("owner_id", owner).eq("handle", "form.flo")).data!;
  expect(all).toEqual([{ name: "Form Flo", email: "flo@example.com" }]);
});

it("tags the lead with where the form link was shared", async () => {
  expect((await send({ token: "d".repeat(32), answers: { name: "Src Sam", handle: "src.sam" }, finish: true, src: "IG-Bio" })).status).toBe(200);
  expect((await send({ token: "e".repeat(32), answers: { name: "Bad Src", handle: "bad.src" }, finish: true, src: "<b>x</b>" })).status).toBe(200);
  const rows = (await admin().from("creators").select("handle, source_tool").eq("owner_id", owner).in("handle", ["src.sam", "bad.src"]).order("handle")).data!;
  expect(rows).toEqual([{ handle: "bad.src", source_tool: "Form: Work with us" }, { handle: "src.sam", source_tool: "Form: Work with us · ig-bio" }]);
});

it("ignores bots and refuses closed, unknown or tokenless requests", async () => {
  const a = admin();
  expect((await send({ token: T3, answers: { name: "Bot", handle: "bot" }, finish: true, website: "spam.example" })).status).toBe(200);
  expect((await a.from("creators").select("id").eq("owner_id", owner).eq("handle", "bot")).data).toEqual([]);
  expect((await send({ answers: {} })).status).toBe(400);
  expect((await send({ token: T3, answers: {} }, () => "00000000-0000-0000-0000-000000000000")).status).toBe(404);
  await a.from("forms").update({ enabled: false }).eq("id", form);
  expect((await send({ token: T3, answers: {} })).status).toBe(404);
});
