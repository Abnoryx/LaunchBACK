import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { PrintButton } from "@/components/payments/statements";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { monthLabel } from "@/lib/statements";

export const metadata: Metadata = { title: "Statement" };

export default async function StatementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { sb, settings } = await requireUser();
  const { data: s } = await sb.from("statements").select("*, creators(name, handle)").eq("id", id).maybeSingle();
  if (!s) notFound();
  const ids: string[] = s.sale_ids ?? [];
  const { data: sales } = ids.length ? await sb.from("sales").select("id, occurred_at, gross_cents, net_cents, share_pct, share_cents, external_id, source").in("id", ids.slice(0, 1000)).order("occurred_at") : { data: [] };
  const c = s.creators as { name: string; handle: string | null } | null;
  const m = (v: number) => formatMoney(v, s.currency);
  const rows: [string, string][] = [
    ["Owed at the start of the month", s.opening_cents < 0 ? `${m(-s.opening_cents)} credit` : m(s.opening_cents)],
    [`Sales (${s.sales_count})`, `${m(s.gross_cents)} gross · ${m(s.net_cents)} net`],
    ["Your share of net", m(s.share_cents)],
    ["Paid to you this month", m(s.received_cents)],
    ["Balance carried", s.closing_cents < 0 ? `${m(-s.closing_cents)} credit` : m(s.closing_cents)],
    ["Buyout price when made", m(s.buyout_cents)],
  ];
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link href="/payments?tab=statements" className="inline-flex items-center gap-1 label-lg text-on-surface-variant print:hidden"><ArrowLeft className="size-4" />Statements</Link>
      <Card className="p-6">
        <p className="label-md text-on-surface-variant uppercase">{settings.business_name} · statement</p>
        <h1 className="headline-sm mt-1">{c?.name ?? "Deleted creator"}{c?.handle ? ` (@${c.handle})` : ""}</h1>
        <p className="body-md text-on-surface-variant">{monthLabel(s.period)} · status {s.status} · made {formatDate(s.frozen_at, settings.timezone)}</p>
        <dl className="mt-5 flex flex-col">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-outline-variant py-2 last:border-0"><dt className="body-md">{k}</dt><dd className="body-md font-semibold tabular-nums">{v}</dd></div>)}
        </dl>
        {(sales ?? []).length > 0 && (
          <table className="mt-6 w-full body-sm">
            <caption className="mb-2 text-left label-lg">Sales behind these numbers</caption>
            <thead><tr className="text-left text-on-surface-variant"><th className="py-1 font-medium">Date</th><th className="py-1 font-medium">Ref</th><th className="py-1 text-right font-medium">Net</th><th className="py-1 text-right font-medium">Share</th></tr></thead>
            <tbody>{(sales ?? []).map((x) => (
              <tr key={x.id} className="border-t border-outline-variant/60"><td className="py-1">{formatDate(x.occurred_at, settings.timezone)}</td><td className="py-1 break-all">{x.external_id ?? x.source}</td><td className="py-1 text-right tabular-nums">{m(x.net_cents)}</td><td className="py-1 text-right tabular-nums">{m(x.share_cents)} ({Number(x.share_pct)}%)</td></tr>))}</tbody>
          </table>
        )}
      </Card>
      <PrintButton />
    </div>
  );
}
