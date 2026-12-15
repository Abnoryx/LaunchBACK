// Whop webhooks follow Standard Webhooks, but the `ws_` secret is used raw (UTF-8), not base64-decoded.
// See https://docs.whop.com/developer/guides/webhooks.md ("Verify without an SDK").
import { createHmac, timingSafeEqual } from "node:crypto";
import { toCents } from "./money";

export const WHOP_TOLERANCE_SEC = 5 * 60;

export function verifyWhopSignature(opts: {
  rawBody: string; id: string | null; timestamp: string | null; signature: string | null; secret: string;
  nowSec?: number; toleranceSec?: number;
}): { ok: true } | { ok: false; reason: string } {
  const { rawBody, id, timestamp, signature, secret } = opts;
  if (!id || !timestamp || !signature) return { ok: false, reason: "missing headers" };
  if (!/^\d+$/.test(timestamp)) return { ok: false, reason: "bad timestamp" };
  const now = opts.nowSec ?? Math.floor(Date.now() / 1000);
  const tol = opts.toleranceSec ?? WHOP_TOLERANCE_SEC;
  if (Math.abs(now - Number(timestamp)) > tol) return { ok: false, reason: "timestamp outside tolerance" };
  const expected = createHmac("sha256", Buffer.from(secret, "utf8")).update(`${id}.${timestamp}.${rawBody}`).digest();
  // header may carry several space-separated signatures: "v1,abc v1,def"
  for (const part of signature.split(" ")) {
    const [ver, sig] = part.split(",");
    if (ver !== "v1" || !sig) continue;
    const got = Buffer.from(sig, "base64");
    if (got.length === expected.length && timingSafeEqual(got, expected)) return { ok: true };
  }
  return { ok: false, reason: "signature mismatch" };
}

type Money = { amount: string; currency?: string } | null | undefined;
const c = (m: Money) => (m ? toCents(m.amount) ?? 0 : 0);

export type WhopPayment = {
  id: string; status?: string; currency?: string; product_id?: string | null; paid_at?: string | null;
  created_at?: string; customer_email?: string | null; total?: Money; amount_after_fees?: Money;
  tax?: Money; refunded_amount?: Money; dispute_created_at?: string | null; substatus?: string;
};

/** Map a Whop Payment object to our sale columns. */
export function mapWhopPayment(p: WhopPayment) {
  const gross = c(p.total);
  const afterFees = p.amount_after_fees ? c(p.amount_after_fees) : gross;
  const fees = Math.max(0, gross - afterFees);
  const tax = c(p.tax);
  const refunded = c(p.refunded_amount);
  let status: "paid" | "refunded" | "partially_refunded" | "disputed" = "paid";
  if (refunded > 0) status = refunded >= gross ? "refunded" : "partially_refunded";
  if (p.substatus && /dispute/i.test(p.substatus) && !/won/i.test(p.substatus)) status = "disputed";
  return {
    external_id: p.id,
    occurred_at: p.paid_at ?? p.created_at ?? new Date().toISOString(),
    currency: (p.currency ?? "usd").toUpperCase(),
    gross_cents: gross, fees_cents: fees, tax_cents: tax, refunded_cents: refunded,
    status, product_id: p.product_id ?? null, customer_email: p.customer_email ?? null,
  };
}
