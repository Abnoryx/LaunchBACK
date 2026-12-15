import type { Metadata } from "next";
import Link from "next/link";
import { Handshake } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { PageHeader, EmptyState, Avatar } from "@/components/ui/misc";
import { DealDialog } from "@/components/deals/deal-dialog";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Deal } from "@/lib/types";

export const metadata: Metadata = { title: "Deals" };
const STATUS: Record<Deal["status"], string> = { building: "bg-tertiary-container text-white", live: "bg-primary-container text-white", paused: "bg-surface-highest text-on-surface-variant", ended: "bg-surface-highest text-on-surface-variant" };

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const sp = await searchParams;
  const { sb, settings } = await requireUser();
  const [{ data: deals }, { data: creators }, { data: bal }, { data: owedBal }] = await Promise.all([
    sb.from("deals").select("*, creators(name, handle)").order("created_at", { ascending: false }),
    sb.from("creators").select("id, name, stages(kind)").order("name").limit(5000),
    sb.from("deal_balances").select("*"),
    sb.from("creator_balances").select("creator_id, owed_cents"),
  ]);
  const opts = (creators ?? []).map((c) => ({ id: c.id, name: c.name, won: (c.stages as unknown as { kind: string } | null)?.kind === "won" }));
  const byDeal = new Map((bal ?? []).map((b) => [b.deal_id, b]));
  // What a creator owes is per creator (Payments → Owed), not per deal: payments don't have to name a deal.
  const owedBy = new Map((owedBal ?? []).map((b) => [b.creator_id, Number(b.owed_cents)]));
  const list = (deals ?? []) as (Deal & { creators: { name: string; handle: string | null } })[];
  const cur = settings.currency;
  const initial = sp.new && opts.some((o) => o.id === sp.new) ? sp.new : undefined;
  const totals = list.reduce((a, d) => { const b = byDeal.get(d.id); a.net += b?.net_sales_cents ?? 0; a.earned += b?.earned_cents ?? 0; return a; }, { net: 0, earned: 0 });

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader title="Deals" sub={`${list.filter((d) => d.status === "live").length} live · ${formatMoney(totals.earned, cur)} earned from ${formatMoney(totals.net, cur)} net sales on deals (sales not yet tied to a deal are under Payments)`}
        actions={<DealDialog creators={opts} defaultPct={settings.default_share_pct} initialCreator={initial} key={initial ?? "x"} />} />
      {list.length === 0 ? (
        <EmptyState icon={<Handshake className="size-7" />} title="No deals yet" body="When a creator says yes, create a deal with the product and your % of net sales." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((d) => { const b = byDeal.get(d.id); const owed = owedBy.get(d.creator_id) ?? 0; return (
            <li key={d.id} className="flex flex-col gap-3 rounded-xl bg-surface-low p-4">
              <div className="flex items-start gap-3">
                <Avatar name={d.creators.name} />
                <div className="min-w-0 flex-1">
                  <p className="title-md truncate">{d.name}</p>
                  <Link href={`/leads/${d.creator_id}`} className="body-sm text-primary">{d.creators.name}</Link>
                  <span className="body-sm text-on-surface-variant"> · {d.product_type ?? "Product"}</span>
                </div>
                <span className={cn("rounded-md px-2 py-0.5 label-md capitalize", STATUS[d.status])}>{d.status}</span>
                <DealDialog creators={opts} deal={d} defaultPct={settings.default_share_pct} />
              </div>
              <dl className="grid grid-cols-4 gap-2 rounded-lg bg-surface p-3 text-center">
                <div><dt className="body-sm text-on-surface-variant">Share</dt><dd className="title-md tabular-nums">{d.share_pct}%</dd></div>
                <div><dt className="body-sm text-on-surface-variant">Net sales</dt><dd className="title-md tabular-nums">{formatMoney(b?.net_sales_cents ?? 0, cur)}</dd></div>
                <div><dt className="body-sm text-on-surface-variant">Earned</dt><dd className="title-md tabular-nums">{formatMoney(b?.earned_cents ?? 0, cur)}</dd></div>
                <div><dt className="body-sm text-on-surface-variant">Received</dt><dd className="title-md tabular-nums">{formatMoney(b?.received_cents ?? 0, cur)}</dd></div>
              </dl>
              <p className="body-sm text-on-surface-variant">{owed > 0 ? <>{d.creators.name} owes you <b className="tabular-nums text-error">{formatMoney(owed, cur)}</b> across all deals</> : owed < 0 ? <>{d.creators.name} is <b className="tabular-nums">{formatMoney(-owed, cur)}</b> in credit</> : <>{d.creators.name} owes you nothing right now</>} · <Link href="/payments" className="text-primary">Payments</Link></p>
              {d.whop_product_ids.length > 0 && <p className="body-sm truncate text-on-surface-variant">Whop: {d.whop_product_ids.join(", ")}</p>}
            </li>); })}
        </ul>
      )}
    </div>
  );
}
