import { afterAll, beforeAll, expect, it } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { runWhopCheck } from "@/lib/whop-check";
import { setSecret } from "@/lib/secrets";
import { admin, resetData } from "../e2e/helpers";

const KEY = "apik_test_" + "k".repeat(30);
let owner = "", creator = "", endpoint = "", server: http.Server;
const calls: URLSearchParams[] = [];
const pay = (id: string, extra: object = {}) => ({ id, status: "paid", currency: "usd", product_id: "prod_A", paid_at: "2026-12-10T15:00:00Z", total: { amount: "100.00" }, amount_after_fees: { amount: "90.00" }, tax: { amount: "0.00" }, refunded_amount: { amount: "0.00" }, ...extra });
let pages: { data: object[]; next: string | null }[] = [];

beforeAll(async () => {
  server = http.createServer((req, res) => {
    const u = new URL(req.url!, "http://x"); calls.push(u.searchParams);
    if (req.headers.authorization !== `Bearer ${KEY}`) { res.writeHead(401).end("{}"); return; }
    const i = u.searchParams.get("after") ? Number(u.searchParams.get("after")) : 0;
    const p = pages[i] ?? { data: [], next: null };
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ data: p.data, page_info: { end_cursor: p.next, has_next_page: !!p.next } }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  process.env.WHOP_API_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  owner = await resetData(); const a = admin();
  creator = (await a.from("creators").insert({ owner_id: owner, name: "Check Test", handle: "checktest" }).select("id").single()).data!.id;
  await a.from("deals").insert({ owner_id: owner, creator_id: creator, name: "Course", share_pct: 30, status: "live", whop_product_ids: ["prod_A"] });
  endpoint = (await a.from("whop_endpoints").insert({ owner_id: owner, creator_id: creator, has_secret: true, has_api_key: true }).select("id").single()).data!.id;
});
afterAll(async () => { server.close(); delete process.env.WHOP_API_URL; await resetData(); });
const ep = async () => (await admin().from("whop_endpoints").select("id, owner_id, creator_id, last_check_at, last_check_note").eq("id", endpoint).single()).data!;

it("needs a key", async () => expect(await runWhopCheck(admin(), await ep())).toEqual({ error: "No API key saved for this webhook." }));

it("backfills on the first run, then adds missed sales and fixes wrong ones without double counting", async () => {
  await setSecret(owner, `whop_api:${endpoint}`, KEY);
  pages = [{ data: [pay("pay_1"), pay("pay_2", { status: "open" })], next: "1" }, { data: [pay("pay_3")], next: null }];
  const r1 = await runWhopCheck(admin(), await ep());
  expect(r1).toMatchObject({ ok: true, seen: 3, added: 2, fixed: 0 });
  expect(calls.at(-2)!.get("created_after")).toBeNull(); // first run: everything
  const e = await ep(); expect(e.last_check_at).not.toBeNull(); expect(e.last_check_note).toContain("2 missed and added");

  // same data again: nothing new; then a refund on pay_1 shows up as a correction
  pages = [{ data: [pay("pay_1"), pay("pay_3")], next: null }];
  expect(await runWhopCheck(admin(), await ep())).toMatchObject({ added: 0, fixed: 0 });
  expect(calls.at(-1)!.get("created_after")).toMatch(/^\d{4}-/); // later runs look back 60 days
  pages = [{ data: [pay("pay_1", { refunded_amount: { amount: "40.00" } })], next: null }];
  expect(await runWhopCheck(admin(), await ep())).toMatchObject({ added: 0, fixed: 1 });
  const { data } = await admin().from("sales").select("external_id, refunded_cents, status, share_cents").eq("owner_id", owner).order("external_id");
  expect(data).toEqual([
    { external_id: "pay_1", refunded_cents: 4000, status: "partially_refunded", share_cents: 1500 }, // (100 − 10 − 40) × 30%
    { external_id: "pay_3", refunded_cents: 0, status: "paid", share_cents: 2700 },
  ]);
});

it("reports a refused key without changing anything", async () => {
  await setSecret(owner, `whop_api:${endpoint}`, "apik_wrong_" + "x".repeat(30));
  expect(await runWhopCheck(admin(), await ep())).toEqual({ error: "Whop refused the key. It needs the payment:basic:read permission." });
  expect((await ep()).last_check_note).toContain("refused");
});
