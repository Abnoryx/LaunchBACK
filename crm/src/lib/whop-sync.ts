import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mapWhopPayment, type WhopPayment } from "./whop";
import { saleStatus } from "./sales";
import { formatMoney } from "./money";
import { logActivity } from "./activity";

type Db = SupabaseClient;
export type UpsertResult = { kind: "inserted" | "updated" | "unchanged" | "ignored" | "raced"; note?: string };

export async function succeededRefunds(db: Db, saleId: string) {
  const { data } = await db.from("refunds").select("amount_cents, status").eq("sale_id", saleId);
  return (data ?? []).filter((r) => r.status === "succeeded").reduce((a, r) => a + Number(r.amount_cents), 0);
}

export async function pickDeal(db: Db, owner: string, creator: string, productId: string | null) {
  const [{ data: deals }, { data: st }] = await Promise.all([
    db.from("deals").select("id, share_pct, status, whop_product_ids").eq("owner_id", owner).eq("creator_id", creator),
    db.from("settings").select("default_share_pct").eq("owner_id", owner).single(),
  ]);
  const list = deals ?? [];
  const byProduct = productId ? list.find((d) => (d.whop_product_ids ?? []).includes(productId)) : undefined;
  const live = list.filter((d) => d.status !== "ended");
  const pick = byProduct ?? (live.length === 1 ? live[0] : undefined);
  return { deal_id: pick?.id ?? null, pct: Number(pick?.share_pct ?? st?.default_share_pct ?? 25) };
}

/** Insert or update one Whop payment as a sale. Shared by the webhook and the nightly check. Admin client: every query filters by owner. */
export async function upsertWhopPayment(db: Db, owner: string, creator: string, p: WhopPayment): Promise<UpsertResult> {
  if (!p?.id) return { kind: "ignored", note: "no payment id" };
  if (p.status && p.status !== "paid") return { kind: "ignored", note: `status ${p.status} ignored` };
  const m = mapWhopPayment(p);
  const { data: existing } = await db.from("sales").select("id, deal_id, share_pct, status, gross_cents, fees_cents, tax_cents, refunded_cents")
    .eq("owner_id", owner).eq("source", "whop").eq("external_id", m.external_id).maybeSingle();
  const refunded = existing ? Math.max(m.refunded_cents, await succeededRefunds(db, existing.id)) : m.refunded_cents;
  const status = existing?.status === "disputed" ? "disputed" : saleStatus(m.gross_cents, refunded, m.status === "disputed");
  const base = { gross_cents: m.gross_cents, fees_cents: m.fees_cents, tax_cents: m.tax_cents, refunded_cents: Math.min(refunded, m.gross_cents), status, currency: m.currency, occurred_at: m.occurred_at, customer_email: m.customer_email, raw: p };
  if (existing) {
    const same = Number(existing.gross_cents) === base.gross_cents && Number(existing.fees_cents) === base.fees_cents && Number(existing.tax_cents) === base.tax_cents
      && Number(existing.refunded_cents) === base.refunded_cents && existing.status === base.status;
    const { error } = await db.from("sales").update(base).eq("id", existing.id);
    if (error) throw new Error(error.message);
    return { kind: same ? "unchanged" : "updated", note: "updated" };
  }
  const { deal_id, pct } = await pickDeal(db, owner, creator, m.product_id);
  const { data: sale, error } = await db.from("sales").insert({ ...base, owner_id: owner, creator_id: creator, deal_id, source: "whop", external_id: m.external_id, share_pct: pct }).select("share_cents, net_cents").single();
  if (error) { if (error.code === "23505") return { kind: "raced", note: "raced" }; throw new Error(error.message); }
  const { data: c } = await db.from("creators").select("name").eq("id", creator).eq("owner_id", owner).single();
  await logActivity(db, { owner_id: owner, creator_id: creator, type: "sale.created", title: "New Whop sale", detail: `${c?.name ?? "Creator"} · your share ${formatMoney(sale.share_cents, m.currency)}${deal_id ? "" : " · needs a deal"}`, amount_cents: sale.net_cents });
  return { kind: "inserted" };
}

const API = () => (process.env.WHOP_API_URL ?? "https://api.whop.com/api/v1").replace(/\/$/, "");
export class WhopApiError extends Error {}

/** Read payments from Whop's API (read-only key, payment:basic:read) and upsert each. */
export async function checkWhopEndpoint(db: Db, ep: { id: string; owner_id: string; creator_id: string }, apiKey: string, opts: { since?: string | null; maxPages?: number } = {}) {
  const out = { seen: 0, added: 0, fixed: 0 };
  let after: string | null = null;
  for (let page = 0; page < (opts.maxPages ?? 50); page++) {
    const q = new URLSearchParams({ first: "100", order: "created_at", direction: "asc" });
    if (opts.since) q.set("created_after", opts.since);
    if (after) q.set("after", after);
    const res = await fetch(`${API()}/payments?${q}`, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(15000) });
    if (res.status === 401 || res.status === 403) throw new WhopApiError("Whop refused the key. It needs the payment:basic:read permission.");
    if (!res.ok) throw new WhopApiError(`Whop answered ${res.status}. Try again later.`);
    const body = await res.json() as { data?: WhopPayment[]; page_info?: { end_cursor?: string | null; has_next_page?: boolean } };
    for (const p of body.data ?? []) {
      out.seen++;
      const r = await upsertWhopPayment(db, ep.owner_id, ep.creator_id, p);
      if (r.kind === "inserted") out.added++; else if (r.kind === "updated") out.fixed++;
    }
    if (!body.page_info?.has_next_page || !body.page_info.end_cursor) break;
    after = body.page_info.end_cursor;
  }
  return out;
}
