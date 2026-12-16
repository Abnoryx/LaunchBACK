import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { selectAll } from "./supabase/paging";
import { freeze, monthBounds } from "./statements";
import { buyoutCents, trailingMonthlyShare } from "./terms";

type Sale = { id: string; creator_id: string; deal_id: string | null; occurred_at: string; status: string; gross_cents: number; net_cents: number; share_cents: number };

/**
 * Freeze `period` for every creator with money on record. Drafts are rewritten; sent, paid and disputed
 * statements are left exactly as they were. `sb` is the signed-in client, or the admin client with ownerId set.
 */
export async function freezeStatements(sb: SupabaseClient, ownerId: string, period: string, tz: string, currency: string) {
  const [{ data: sales }, { data: pays }, { data: deals }, { data: existing }] = await Promise.all([
    selectAll<Sale>((f, t) => sb.from("sales").select("id, creator_id, deal_id, occurred_at, status, gross_cents, net_cents, share_cents").eq("owner_id", ownerId).order("id").range(f, t)),
    selectAll<{ creator_id: string; received_on: string; amount_cents: number }>((f, t) => sb.from("creator_payments").select("creator_id, received_on, amount_cents").eq("owner_id", ownerId).order("id").range(f, t)),
    selectAll<{ id: string; creator_id: string; buyout_multiple: number }>((f, t) => sb.from("deals").select("id, creator_id, buyout_multiple").eq("owner_id", ownerId).order("id").range(f, t)),
    selectAll<{ creator_id: string; status: string }>((f, t) => sb.from("statements").select("creator_id, status").eq("owner_id", ownerId).eq("period", period).order("id").range(f, t)),
  ]);
  const locked = new Set(existing.filter((s) => s.status !== "draft").map((s) => s.creator_id));
  const { end } = monthBounds(period, tz);
  const ids = new Set([...sales.map((s) => s.creator_id), ...pays.map((p) => p.creator_id)]);
  const rows = [];
  for (const id of ids) {
    if (locked.has(id)) continue;
    const mine = sales.filter((s) => s.creator_id === id && Date.parse(s.occurred_at) < end.getTime());
    const f = freeze(period, tz, mine, pays.filter((p) => p.creator_id === id));
    if (!f.sales_count && !f.received_cents && !f.opening_cents) continue; // nothing to say this month
    const buyout = deals.filter((d) => d.creator_id === id)
      .reduce((a, d) => a + buyoutCents(trailingMonthlyShare(mine.filter((s) => s.deal_id === d.id), end), Number(d.buyout_multiple)), 0);
    rows.push({ owner_id: ownerId, creator_id: id, period, currency, ...f, buyout_cents: buyout, status: "draft", frozen_at: new Date().toISOString() });
  }
  if (rows.length) {
    const { error } = await sb.from("statements").upsert(rows, { onConflict: "owner_id,creator_id,period" });
    if (error) throw new Error(error.message);
  }
  return { frozen: rows.length, kept: locked.size };
}
