import { describe, it, expect, beforeAll } from "vitest";
import { createHmac, randomUUID } from "node:crypto";
import { POST } from "@/app/api/webhooks/whop/[id]/route";
import { setSecret } from "@/lib/secrets";
import { admin, resetData } from "../e2e/helpers";

const SECRET = "ws_test_" + "a".repeat(40);
let owner = "", creator = "", endpoint = "", dealA = "", dealB = "";

function signed(body: object, opts: { id?: string; secret?: string; ts?: number } = {}) {
  const raw = JSON.stringify(body), id = opts.id ?? "msg_" + randomUUID(), ts = String(opts.ts ?? Math.floor(Date.now() / 1000));
  const sig = createHmac("sha256", Buffer.from(opts.secret ?? SECRET, "utf8")).update(`${id}.${ts}.${raw}`).digest("base64");
  return new Request("http://x/api/webhooks/whop/" + endpoint, { method: "POST", body: raw, headers: { "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": `v1,${sig}`, "content-type": "application/json" } });
}
const call = (r: Request, id = endpoint) => POST(r, { params: Promise.resolve({ id }) });
const pay = (id: string, extra: object = {}) => ({ type: "payment.succeeded", data: { id, status: "paid", currency: "usd", product_id: "prod_A", paid_at: "2026-12-10T15:00:00Z", total: { amount: "100.00" }, amount_after_fees: { amount: "90.00" }, tax: { amount: "0.00" }, refunded_amount: { amount: "0.00" }, ...extra } });
const sale = async (ext: string) => (await admin().from("sales").select("*").eq("external_id", ext).single()).data!;

beforeAll(async () => {
  owner = await resetData();
  const a = admin();
  creator = (await a.from("creators").insert({ owner_id: owner, name: "Hook Test", handle: "hooktest" }).select("id").single()).data!.id;
  dealA = (await a.from("deals").insert({ owner_id: owner, creator_id: creator, name: "Course", share_pct: 30, status: "live", whop_product_ids: ["prod_A"] }).select("id").single()).data!.id;
  dealB = (await a.from("deals").insert({ owner_id: owner, creator_id: creator, name: "Coaching", share_pct: 20, status: "live" }).select("id").single()).data!.id;
  endpoint = (await a.from("whop_endpoints").insert({ owner_id: owner, creator_id: creator, has_secret: true }).select("id").single()).data!.id;
  await setSecret(owner, `whop:${endpoint}`, SECRET);
});

describe("Whop webhook", () => {
  it("rejects unknown endpoint, bad signature, wrong secret and stale timestamp", async () => {
    expect((await call(signed(pay("pay_x")), "not-a-uuid")).status).toBe(404);
    expect((await call(signed(pay("pay_x")), randomUUID())).status).toBe(404);
    const r = signed(pay("pay_x")); r.headers.set("webhook-signature", "v1,AAAA");
    expect((await call(r)).status).toBe(401);
    expect((await call(signed(pay("pay_x"), { secret: "ws_other" }))).status).toBe(401);
    expect((await call(signed(pay("pay_x"), { ts: Math.floor(Date.now() / 1000) - 600 }))).status).toBe(401);
    expect((await admin().from("sales").select("id").eq("external_id", "pay_x")).data).toHaveLength(0);
  });

  it("creates a sale matched by product, with fees and share on net", async () => {
    const res = await call(signed(pay("pay_1")));
    expect(res.status).toBe(200);
    const s = await sale("pay_1");
    expect(s).toMatchObject({ deal_id: dealA, gross_cents: 10000, fees_cents: 1000, net_cents: 9000, share_cents: 2700, status: "paid", source: "whop" });
    expect(Number(s.share_pct)).toBe(30);
  });

  it("is idempotent on redelivery of the same message id and on a new id for the same payment", async () => {
    const id = "msg_dupe_" + randomUUID();
    expect((await call(signed(pay("pay_2"), { id }))).status).toBe(200);
    const again = await call(signed(pay("pay_2"), { id }));
    expect(await again.json()).toMatchObject({ duplicate: true });
    expect((await call(signed(pay("pay_2")))).status).toBe(200);
    expect((await admin().from("sales").select("id").eq("external_id", "pay_2")).data).toHaveLength(1);
  });

  it("leaves the deal empty when no product matches and several deals are live", async () => {
    await call(signed(pay("pay_3", { product_id: "prod_Z" })));
    const s = await sale("pay_3");
    expect(s.deal_id).toBeNull();
    expect(Number(s.share_pct)).toBe(25);
  });

  it("applies partial then full refunds, and asks for a retry if the payment is unknown", async () => {
    expect((await call(signed({ type: "refund.created", data: { id: "rf_0", payment_id: "pay_unknown", amount: "5.00", status: "succeeded" } }))).status).toBe(503);
    await call(signed({ type: "refund.created", data: { id: "rf_1", payment_id: "pay_1", amount: "40.00", status: "pending" } }));
    expect((await sale("pay_1")).refunded_cents).toBe(0);
    await call(signed({ type: "refund.updated", data: { id: "rf_1", payment_id: "pay_1", amount: "40.00", status: "succeeded" } }));
    let s = await sale("pay_1");
    expect(s).toMatchObject({ refunded_cents: 4000, net_cents: 5000, share_cents: 1500, status: "partially_refunded" });
    await call(signed({ type: "refund.created", data: { id: "rf_2", payment_id: "pay_1", amount: "60.00", status: "succeeded" } }));
    s = await sale("pay_1");
    expect(s).toMatchObject({ refunded_cents: 10000, net_cents: 0, share_cents: 0, status: "refunded" });
  });

  it("puts disputed sales on hold, restores on win, zeroes on loss", async () => {
    await call(signed(pay("pay_4")));
    await call(signed({ type: "dispute.created", data: { id: "dp_1", payment: { id: "pay_4" }, status: "needs_response" } }));
    expect((await sale("pay_4")).status).toBe("disputed");
    let b = (await admin().from("creator_balances").select("*").eq("creator_id", creator).single()).data!;
    expect(b.on_hold_cents).toBe(2700);
    await call(signed({ type: "dispute.updated", data: { id: "dp_1", payment: { id: "pay_4" }, status: "won" } }));
    expect((await sale("pay_4")).status).toBe("paid");
    await call(signed({ type: "dispute.updated", data: { id: "dp_1", payment: { id: "pay_4" }, status: "lost" } }));
    expect(await sale("pay_4")).toMatchObject({ status: "refunded", share_cents: 0 });
    b = (await admin().from("creator_balances").select("*").eq("creator_id", creator).single()).data!;
    expect(b.on_hold_cents).toBe(0);
  });

  it("acknowledges events it doesn't handle", async () => {
    const r = await call(signed({ type: "membership.went_valid", data: {} }));
    expect(r.status).toBe(200);
    expect(dealB).toBeTruthy();
  });
});
