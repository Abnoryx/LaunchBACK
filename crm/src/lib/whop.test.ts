import { describe, expect, it } from "vitest";
import { verifyWhopSignature, mapWhopPayment } from "./whop";

// Official test vector from docs.whop.com/developer/guides/webhooks.md
const vec = {
  secret: "ws_0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  id: "msg_bQPHmO2eBnHYtWWuxAN9K3Xd", timestamp: "1786381404",
  rawBody: '{"id":"msg_bQPHmO2eBnHYtWWuxAN9K3Xd","type":"payment.succeeded","api_version":"v1"}',
  signature: "v1,046B11XXOpx7zrQSTM+XYW8FwYZ+NqHCuvMDAF5Wr/A=",
};

describe("verifyWhopSignature", () => {
  it("accepts the documented vector", () =>
    expect(verifyWhopSignature({ ...vec, nowSec: 1786381404 })).toEqual({ ok: true }));
  it("rejects tampered body", () =>
    expect(verifyWhopSignature({ ...vec, rawBody: vec.rawBody.replace("v1", "v2"), nowSec: 1786381404 }).ok).toBe(false));
  it("rejects wrong secret", () =>
    expect(verifyWhopSignature({ ...vec, secret: vec.secret + "x", nowSec: 1786381404 }).ok).toBe(false));
  it("rejects stale timestamp (replay)", () =>
    expect(verifyWhopSignature({ ...vec, nowSec: 1786381404 + 301 })).toEqual({ ok: false, reason: "timestamp outside tolerance" }));
  it("rejects missing headers", () =>
    expect(verifyWhopSignature({ ...vec, signature: null }).ok).toBe(false));
  it("accepts when one of several signatures matches", () =>
    expect(verifyWhopSignature({ ...vec, signature: "v1,AAAA " + vec.signature, nowSec: 1786381404 }).ok).toBe(true));
});

describe("mapWhopPayment", () => {
  const base = { id: "pay_1", currency: "usd", product_id: "prod_1", paid_at: "2026-12-01T10:00:00Z",
    total: { amount: "100.00" }, amount_after_fees: { amount: "96.80" }, tax: { amount: "0.00" }, refunded_amount: null };
  it("derives fees from total - amount_after_fees", () => {
    const m = mapWhopPayment(base);
    expect(m).toMatchObject({ gross_cents: 10000, fees_cents: 320, tax_cents: 0, refunded_cents: 0, status: "paid", currency: "USD" });
  });
  it("partial and full refunds", () => {
    expect(mapWhopPayment({ ...base, refunded_amount: { amount: "40.00" } }).status).toBe("partially_refunded");
    expect(mapWhopPayment({ ...base, refunded_amount: { amount: "100.00" } }).status).toBe("refunded");
  });
  it("disputes", () => expect(mapWhopPayment({ ...base, substatus: "dispute_open" }).status).toBe("disputed"));
});
