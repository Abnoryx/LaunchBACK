import { test, expect } from "@playwright/test";
import { createHmac } from "node:crypto";
import { resetData, admin } from "./helpers";

const APP_SECRET = "0123456789abcdef0123456789abcdef", TOKEN = "IGAAmockValid00000000000000000000", MOCK = "http://127.0.0.1:4012", BIZ = "17840000000000001";
type Sent = { to: string; text: string; message_id: string };
const sent = async (): Promise<Sent[]> => (await fetch(`${MOCK}/__sent`)).json();
const body = (from: string, mid: string, text: string, ts = Date.now()) =>
  JSON.stringify({ object: "instagram", entry: [{ id: BIZ, time: ts, messaging: [{ sender: { id: from }, recipient: { id: BIZ }, timestamp: ts, message: { mid, text } }] }] });
const sig = (raw: string, secret = APP_SECRET) => "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");

test("Instagram DMs: connect in Settings, receive a signed DM, see the thread, reply, and refuse bad signatures and closed windows", async ({ page, request }) => {
  const owner = await resetData();
  await admin().from("creators").insert({ owner_id: owner, name: "Mia Mock", handle: "mia.mock" });
  await fetch(`${MOCK}/__sent`, { method: "DELETE" });

  // Settings > Instagram: a bad token is refused, the real one is checked with Instagram and saved (hint only)
  await page.goto("/settings#instagram");
  const ig = page.locator("#instagram");
  await expect(ig.getByText(`/api/webhooks/instagram/${owner}`)).toBeVisible();
  await ig.getByRole("button", { name: "Create verify token" }).click();
  await expect(ig.getByText("Your verify token. Copy it now")).toBeVisible();
  await ig.getByLabel("App secret").fill(APP_SECRET);
  await ig.getByLabel("Access token").fill("IGAAwrongToken000000000000000000");
  await ig.getByRole("button", { name: "Save Instagram keys" }).click();
  await expect(ig.getByText(/Instagram didn't accept that token: Invalid OAuth access token/)).toBeVisible();
  await ig.getByLabel("Access token").fill(TOKEN);
  await ig.getByRole("button", { name: "Save Instagram keys" }).click();
  await expect(ig.getByRole("list", { name: "Instagram keys" })).toContainText("Access token…0000");
  await expect(page.locator("body")).not.toContainText(TOKEN);

  // a bad signature is refused and stores nothing
  const hook = `/api/webhooks/instagram/${owner}`;
  const raw = body("9900001", "mid-e2e-1", "Hi! Is the course still open?");
  expect((await request.post(hook, { data: raw, headers: { "content-type": "application/json", "x-hub-signature-256": sig(raw, "f".repeat(32)) } })).status()).toBe(401);
  expect((await admin().from("messages").select("id").eq("owner_id", owner)).data).toHaveLength(0);

  // a signed DM is stored, linked to the lead by handle, and shows as unread
  const res = await request.post(hook, { data: raw, headers: { "content-type": "application/json", "x-hub-signature-256": sig(raw) } });
  expect(res.status()).toBe(200);
  await page.goto("/conversations");
  const row = page.getByRole("list", { name: "Conversations" }).getByRole("link", { name: /Mia Mock/ });
  await expect(row.getByLabel("Unread")).toBeVisible();
  await row.click();
  await expect(page.getByRole("list", { name: "Messages" })).toContainText("Hi! Is the course still open?");
  await expect(page.getByRole("link", { name: "Open lead" })).toBeVisible();

  // reply: goes to Instagram (mock records it), shows in the thread, logs a DM on the lead
  await page.getByLabel("Reply").fill("Yes! Sending details now.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("list", { name: "Messages" })).toContainText("Yes! Sending details now.");
  await expect(page.getByLabel("Reply")).toHaveValue("");
  await expect.poll(sent).toEqual([{ to: "9900001", text: "Yes! Sending details now.", message_id: "mid.mock.1" }]);
  await page.getByRole("link", { name: "Open lead" }).click();
  await expect(page.getByRole("heading", { name: "Messages" })).toBeVisible();
  await expect(page.getByText("DM received", { exact: true })).toBeVisible();
  await expect(page.getByText("DM sent", { exact: true })).toBeVisible();

  // someone whose last message is older than 24 hours: no reply box, a clear note instead
  const old = body("9900002", "mid-e2e-old", "old message", Date.now() - 2 * 24 * 3600 * 1000);
  expect((await request.post(hook, { data: old, headers: { "content-type": "application/json", "x-hub-signature-256": sig(old) } })).status()).toBe(200);
  await page.goto("/conversations");
  await page.getByRole("list", { name: "Conversations" }).getByRole("link", { name: /@noah\.mock/ }).click();
  await expect(page.getByText(/only lets you reply within 24 hours/)).toBeVisible();
  await expect(page.getByLabel("Reply")).toHaveCount(0);
  expect(await sent()).toHaveLength(1);
});
