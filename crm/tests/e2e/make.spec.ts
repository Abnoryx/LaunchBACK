import { test, expect } from "@playwright/test";
import { resetData, admin } from "./helpers";

const MOCK = "http://127.0.0.1:4011";
const HOOK = `${MOCK}/make-hook/abcdefghij123`;

test("Make.com: send events out (validation, test, real event, stop) and add leads in (key once, auth, batch, no loop)", async ({ page, request, playwright, baseURL }) => {
  const owner = await resetData(); const a = admin();
  await request.delete(`${MOCK}/__make`);
  const events = async () => (await (await request.get(`${MOCK}/__make`)).json()) as { event: string; creator: { name: string; handle: string; stage: string } | null }[];

  await page.goto("/settings#make");
  const out = page.getByRole("region", { name: "Send events to Make" });
  await out.getByLabel("Make webhook address").fill("https://evil.example.com/hook");
  await out.getByRole("button", { name: "Save" }).click();
  await expect(out.getByText(/Copy address/)).toBeVisible();
  await out.getByLabel("Make webhook address").fill(HOOK);
  await out.getByRole("button", { name: "Save" }).click();
  await expect(out.getByText("Sending to your Make webhook")).toBeVisible();
  expect(await page.content()).not.toContain("abcdefghij123");
  await out.getByRole("button", { name: "Send test event" }).click();
  await expect(out.getByText("Test event sent.")).toBeVisible();
  expect((await events()).map((e) => e.event)).toEqual(["test"]);

  // a real event: adding a lead is forwarded with the creator's details
  await page.goto("/leads");
  await page.getByRole("button", { name: "New lead" }).first().click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Name *").fill("Mona Make");
  await dlg.getByLabel("Handle").fill("monamake");
  await dlg.getByRole("button", { name: "Add lead" }).click();
  await expect(dlg).toBeHidden();
  await expect.poll(async () => (await events()).map((e) => e.event)).toContain("lead.created");
  expect((await events()).find((e) => e.event === "lead.created")!.creator).toMatchObject({ name: "Mona Make", handle: "monamake" });

  // incoming: key shown once, then only its hint
  await page.goto("/settings#make");
  const inn = page.getByRole("region", { name: "Add leads from Make" });
  await expect(inn.locator("code").first()).toHaveText(new RegExp(`/api/hooks/make/${owner}$`));
  await inn.getByRole("button", { name: "Create key" }).click();
  await expect(inn.getByText("Copy it now")).toBeVisible();
  const key = (await inn.locator("code").nth(1).textContent())!;
  expect(key).toMatch(/^lbk_[A-Za-z0-9_-]{32}$/);
  await page.reload();
  expect(await page.content()).not.toContain(key);
  await expect(page.getByRole("region", { name: "Add leads from Make" }).getByText("Key set")).toBeVisible();

  const anon = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const url = `/api/hooks/make/${owner}`;
  const post = (data: unknown, k: string | null = key) => anon.post(url, { data, headers: k ? { "x-launchback-key": k } : {} });
  expect((await post({ "Creator Name": "X" }, null)).status()).toBe(401);
  expect((await post({ "Creator Name": "X" }, key.slice(0, -1) + (key.endsWith("A") ? "B" : "A"))).status()).toBe(401);
  expect((await anon.post(`/api/hooks/make/not-a-uuid`, { data: {}, headers: { "x-launchback-key": key } })).status()).toBe(401);
  expect((await anon.post(url, { data: "not json", headers: { "x-launchback-key": key, "content-type": "application/json" } })).status()).toBe(400);
  expect((await post({ table: "Nope", records: [] })).status()).toBe(400);

  let r = await post({ "Creator Name": "Hook Hana", Handle: "@hookhana", Followers: "12.5K", "Lead Stage": "Interested" });
  expect(await r.json()).toMatchObject({ ok: true, created: 1, updated: 0 });
  r = await post({ table: "Manual Check", records: [{ "Creator Name": "Hook Hana", Handle: "hookhana", Bio: "Yoga" }, { Followers: 3 }, { "Creator Name": "Ivy In", Handle: "ivyin" }] });
  expect(await r.json()).toMatchObject({ ok: true, created: 1, updated: 1, skipped: 1 });
  const { data: hana } = await a.from("creators").select("followers, stages(name)").eq("owner_id", owner).eq("handle", "hookhana");
  expect(hana).toHaveLength(1);
  expect([hana![0].followers, (hana![0].stages as unknown as { name: string }).name]).toEqual([12500, "Interested"]);
  // leads that came in from Make are not sent back out to Make (no loops)
  expect((await events()).filter((e) => e.event === "import.done")).toHaveLength(0);

  // turn both off
  await page.goto("/settings#make");
  await page.getByRole("region", { name: "Add leads from Make" }).getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByRole("region", { name: "Add leads from Make" }).getByRole("button", { name: "Create key" })).toBeVisible();
  expect((await post({ "Creator Name": "Late" })).status()).toBe(401);
  await page.getByRole("region", { name: "Send events to Make" }).getByRole("button", { name: "Stop sending" }).click();
  await expect(page.getByRole("region", { name: "Send events to Make" }).getByLabel("Make webhook address")).toBeVisible();
  await anon.dispose();
});
