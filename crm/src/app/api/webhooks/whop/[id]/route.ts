import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSecret } from "@/lib/secrets";
import { verifyWhopSignature, type WhopPayment } from "@/lib/whop";
import { upsertWhopPayment, succeededRefunds } from "@/lib/whop-sync";
import { toCents, formatMoney } from "@/lib/money";
import { logActivity } from "@/lib/activity";
import { saleStatus } from "@/lib/sales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (status: number, body: Record<string, unknown>) => NextResponse.json(body, { status });
type Admin = ReturnType<typeof supabaseAdmin>;
type Ctx = { db: Admin; owner: string; creator: string; endpoint: string };

/** Whop -> launchback. One URL per creator: /api/webhooks/whop/{endpointId}. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return json(404, { error: "unknown endpoint" });
  const raw = await req.text();
  if (raw.length > 1_000_000) return json(413, { error: "too large" });
  const db = supabaseAdmin();
  const { data: ep } = await db.from("whop_endpoints").select("id, owner_id, creator_id").eq("id", id).maybeSingle();
  if (!ep) return json(404, { error: "unknown endpoint" });
  const secret = await getSecret(ep.owner_id, `whop:${ep.id}`);
  if (!secret) return json(401, { error: "endpoint has no secret yet" });
  const h = req.headers;
  const v = verifyWhopSignature({ rawBody: raw, id: h.get("webhook-id"), timestamp: h.get("webhook-timestamp"), signature: h.get("webhook-signature"), secret });
  if (!v.ok) return json(401, { error: "invalid signature" });

  let evt: { type?: string; data?: Record<string, unknown> };
  try { evt = JSON.parse(raw); } catch { return json(400, { error: "bad json" }); }
  const msgId = h.get("webhook-id")!;
  // idempotency: one row per delivery id; skip if already processed
  const { error: insErr } = await db.from("webhook_events").insert({ owner_id: ep.owner_id, provider: "whop", external_id: msgId, type: evt.type ?? null, payload: evt });
  if (insErr) {
    if (insErr.code !== "23505") return json(500, { error: "store failed" });
    const { data: prev } = await db.from("webhook_events").select("processed_at").eq("provider", "whop").eq("external_id", msgId).single();
    if (prev?.processed_at) return json(200, { ok: true, duplicate: true });
  }
  const ctx: Ctx = { db, owner: ep.owner_id, creator: ep.creator_id, endpoint: ep.id };
  let result: { retry?: string; note?: string } = {};
  try {
    const t = evt.type ?? "", d = evt.data ?? {};
    if (t.startsWith("payment.")) result = await onPayment(ctx, d as WhopPayment);
    else if (t.startsWith("refund.")) result = await onRefund(ctx, d);
    else if (t.startsWith("dispute.")) result = await onDispute(ctx, d);
    else result = { note: "ignored" };
  } catch (e) {
    result = { retry: e instanceof Error ? e.message : "error" };
  }
  const now = new Date().toISOString();
  await db.from("webhook_events").update(result.retry ? { error: result.retry } : { processed_at: now, error: null }).eq("provider", "whop").eq("external_id", msgId);
  await db.from("whop_endpoints").update({ last_event_at: now }).eq("id", ep.id);
  // non-2xx makes Whop retry later (e.g. a refund that arrived before its payment)
  return result.retry ? json(503, { error: result.retry }) : json(200, { ok: true, ...(result.note ? { note: result.note } : {}) });
}

async function onPayment({ db, owner, creator }: Ctx, p: WhopPayment) {
  const r = await upsertWhopPayment(db, owner, creator, p);
  return r.note ? { note: r.note } : {};
}

const amt = (v: unknown) => typeof v === "object" && v ? toCents(String((v as { amount?: unknown }).amount ?? "")) ?? 0 : v == null ? 0 : toCents(String(v)) ?? 0;
const paymentIdOf = (d: Record<string, unknown>) => (d.payment_id as string | undefined) ?? ((d.payment as { id?: string } | undefined)?.id);

async function findSale(db: Admin, owner: string, paymentId: string | undefined) {
  if (!paymentId) return null;
  const { data } = await db.from("sales").select("id, gross_cents, refunded_cents, status, currency").eq("owner_id", owner).eq("source", "whop").eq("external_id", paymentId).maybeSingle();
  return data;
}
async function onRefund({ db, owner, creator }: Ctx, d: Record<string, unknown>) {
  const sale = await findSale(db, owner, paymentIdOf(d));
  if (!sale) return { retry: "payment not seen yet" };
  if (typeof d.id !== "string") return { note: "no refund id" };
  const { error } = await db.from("refunds").upsert({ owner_id: owner, sale_id: sale.id, external_id: d.id, amount_cents: amt(d.amount), status: String(d.status ?? "pending") }, { onConflict: "owner_id,external_id" });
  if (error) throw new Error(error.message);
  const refunded = Math.min(sale.gross_cents, await succeededRefunds(db, sale.id));
  const status = sale.status === "disputed" ? "disputed" : saleStatus(sale.gross_cents, refunded);
  await db.from("sales").update({ refunded_cents: refunded, status }).eq("id", sale.id);
  if (refunded > sale.refunded_cents) await logActivity(db, { owner_id: owner, creator_id: creator, type: "sale.refunded", title: "Refund", detail: `${formatMoney(refunded - sale.refunded_cents, sale.currency)} refunded on a Whop sale`, amount_cents: refunded - sale.refunded_cents });
  return {};
}

async function onDispute({ db, owner, creator }: Ctx, d: Record<string, unknown>) {
  const sale = await findSale(db, owner, paymentIdOf(d));
  if (!sale) return { retry: "payment not seen yet" };
  const s = String(d.status ?? "").toLowerCase();
  const refundedNow = await succeededRefunds(db, sale.id);
  let patch: { status: string; refunded_cents?: number };
  if (s.includes("won")) patch = { status: saleStatus(sale.gross_cents, refundedNow) };
  else if (s.includes("lost")) patch = { status: "refunded", refunded_cents: sale.gross_cents };
  else patch = { status: "disputed" };
  await db.from("sales").update(patch).eq("id", sale.id);
  await logActivity(db, { owner_id: owner, creator_id: creator, type: "sale.disputed", title: s.includes("won") ? "Dispute won" : s.includes("lost") ? "Dispute lost" : "Sale disputed", detail: "Disputed sales are on hold and not counted as owed." });
  return {};
}
