import { beforeAll, expect, it } from "vitest";
import { runAutomationsFor, runQuietAutomations } from "@/lib/automations";
import { admin, resetData, stageId } from "../e2e/helpers";

let owner = "", creator = "";
beforeAll(async () => {
  owner = await resetData(); const a = admin();
  await a.from("automations").delete().eq("owner_id", owner);
  creator = (await a.from("creators").insert({ owner_id: owner, name: "Auto Al", handle: "auto_al", stage_id: await stageId("Lead Found") }).select("id").single()).data!.id;
});
const acts = async () => ((await admin().from("activities").select("type").eq("creator_id", creator).order("created_at")).data ?? []).map((x) => x.type);

it("runs stage rules only for the matching stage, and never loops on its own moves", async () => {
  const a = admin(), interested = await stageId("Interested"), qualified = await stageId("Qualified");
  await a.from("automations").insert([
    { owner_id: owner, name: "Interested → follow-up", trigger: "stage", trigger_stage_id: interested, action: "follow_up", action_text: "Send pricing", action_days: 1, enabled: true },
    { owner_id: owner, name: "Interested → Qualified", trigger: "stage", trigger_stage_id: interested, action: "move_stage", action_stage_id: qualified, enabled: true },
    { owner_id: owner, name: "Qualified → note", trigger: "stage", trigger_stage_id: qualified, action: "note", action_text: "Should not run", enabled: true },
    { owner_id: owner, name: "Off", trigger: "stage", trigger_stage_id: interested, action: "note", action_text: "disabled", enabled: false },
  ]);
  expect(await runAutomationsFor(owner, "lead.stage", creator)).toBe(0); // still in Lead Found
  await a.from("creators").update({ stage_id: interested }).eq("id", creator);
  expect(await runAutomationsFor(owner, "lead.stage", creator)).toBe(2);
  const c = (await a.from("creators").select("stage_id").eq("id", creator).single()).data!;
  expect(c.stage_id).toBe(qualified); // moved by the rule; the Qualified rule doesn't fire from it
  expect((await a.from("tasks").select("title").eq("creator_id", creator)).data).toEqual([{ title: "Send pricing" }]);
  expect(await acts()).toEqual(expect.arrayContaining(["automation.ran", "automation.stage"]));
  expect((await acts()).includes("automation.note")).toBe(false);
  const runs = (await a.from("automations").select("name, runs").eq("owner_id", owner).order("name")).data!;
  expect(runs.find((r) => r.name === "Interested → Qualified")!.runs).toBe(1);
  expect(await runAutomationsFor(owner, "automation.stage", creator)).toBe(0); // automation activities never trigger
});

it("quiet rules run once per quiet spell", async () => {
  const a = admin();
  await a.from("creators").update({ stage_id: await stageId("Outreach Sent") }).eq("id", creator);
  await a.from("automations").insert({ owner_id: owner, name: "Quiet 3", trigger: "quiet", trigger_days: 3, action: "note", action_text: "Check in" });
  await a.from("activities").insert({ owner_id: owner, creator_id: creator, type: "dm.sent", title: "DM sent", created_at: new Date(Date.now() - 4 * 86400000).toISOString() });
  expect(await runQuietAutomations(owner)).toBe(1);
  expect(await runQuietAutomations(owner)).toBe(0);
  await a.from("activities").insert({ owner_id: owner, creator_id: creator, type: "dm.sent", title: "DM sent", created_at: new Date(Date.now() - 3.5 * 86400000).toISOString() });
  expect(await runQuietAutomations(owner)).toBe(1); // a new DM starts a new spell
});

it("rejects incomplete rules", async () => {
  const a = admin();
  expect((await a.from("automations").insert({ owner_id: owner, name: "x", trigger: "stage", action: "note", action_text: "y" })).error).not.toBeNull();
  expect((await a.from("automations").insert({ owner_id: owner, name: "x", trigger: "sale", action: "move_stage" })).error).not.toBeNull();
});
