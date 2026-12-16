import type { Metadata } from "next";
import { ScrollCurrent } from "@/components/ui/scroll-current";
import Link from "next/link";
import { Receipt, Wallet, CreditCard, Users } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { PageHeader, EmptyState, Avatar, ExportLink } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { SaleDialog, PaymentDialog, ExpenseDialog, DeleteRow, AssignDeal } from "@/components/payments/dialogs";
import { formatMoney } from "@/lib/money";
import { cn, formatDate } from "@/lib/utils";
import { localDay } from "@/lib/dashboard";
import { selectAll } from "@/lib/supabase/paging";
import { profitRows } from "@/lib/profit";
import { lastMonth, monthLabel, statementDm } from "@/lib/statements";
import { FreezeButton, StatusPicker, CopyDm } from "@/components/payments/statements";

export const metadata: Metadata = { title: "Payments" };
const TABS = [["owed", "Owed to you"], ["sales", "Creator sales"], ["received", "Received"], ["expenses", "Expenses"], ["profit", "Profit"], ["statements", "Statements"]] as const;
type Tab = (typeof TABS)[number][0];
const STATUS: Record<string, { label: string; tone: "good" | "warn" | "error" | "neutral" }> = {
  paid: { label: "Paid", tone: "good" }, partially_refunded: { label: "Part refund", tone: "warn" }, refunded: { label: "Refunded", tone: "neutral" }, disputed: { label: "Disputed · on hold", tone: "error" },
};
const CAT: Record<string, string> = { closer: "Closer commission", percentage: "% payout", tools: "Tools", other: "Other" };
const th = "px-4 py-3 text-left label-md text-on-surface-variant font-medium";
const td = "px-4 py-3 body-md";

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ tab?: string; creator?: string; unassigned?: string }> }) {
  const sp = await searchParams;
  const tab: Tab = (TABS.find(([t]) => t === sp.tab)?.[0]) ?? "owed";
  const { sb, settings } = await requireUser();
  const cur = settings.currency, tz = settings.timezone;
  const todayLocal = localDay(new Date(), tz);
  const [{ data: creators }, { data: deals }, { data: bal }] = await Promise.all([
    sb.from("creators").select("id, name, handle").order("name").limit(5000),
    sb.from("deals").select("id, name, creator_id, share_pct").neq("status", "ended").order("name"),
    sb.from("creator_balances").select("*"),
  ]);
  const cOpts = (creators ?? []).map((c) => ({ id: c.id, name: c.name }));
  const dOpts = (deals ?? []).map((d) => ({ ...d, share_pct: Number(d.share_pct) }));
  const cName = new Map(cOpts.map((c) => [c.id, c.name]));
  const balances = (bal ?? []).filter((b) => b.earned_cents || b.received_cents || b.on_hold_cents);
  const t = balances.reduce((a, b) => ({ earned: a.earned + b.earned_cents, received: a.received + b.received_cents, owed: a.owed + Math.max(0, b.owed_cents), credit: a.credit + Math.max(0, -b.owed_cents), hold: a.hold + b.on_hold_cents }), { earned: 0, received: 0, owed: 0, credit: 0, hold: 0 });
  const creatorFilter = sp.creator && cName.has(sp.creator) ? sp.creator : undefined;
  const q = (s: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ tab, ...s }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader title="Payments" sub="Your share is calculated on each sale's net (after fees, tax and refunds). Closer and % payouts are tracked as expenses and never reduce it."
        actions={<><ExportLink kind={tab === "sales" || tab === "received" || tab === "expenses" ? tab : "sales"} label={tab === "sales" || tab === "received" || tab === "expenses" ? "Export CSV" : "Export sales"} />{tab === "sales" ? <SaleDialog creators={cOpts} deals={dOpts} today={todayLocal} /> : tab === "expenses" ? <ExpenseDialog creators={cOpts} today={todayLocal} /> : <PaymentDialog creators={cOpts} deals={dOpts} today={todayLocal} />}</>} />

      <div className="stagger mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Earned", t.earned], ["Received", t.received], ["Owed now", t.owed], ["On hold (disputes)", t.hold]].map(([l, v]) => (
          <Card key={l as string} tone={l === "Owed now" ? "primary" : "low"} className="p-4"><div className="label-md opacity-80">{l}</div><div className="headline-sm tabular-nums">{formatMoney(v as number, cur)}</div>{l === "Owed now" && t.credit > 0 && <div className="body-sm opacity-80">Not counting {formatMoney(t.credit, cur)} overpaid</div>}</Card>
        ))}
      </div>

      <nav aria-label="Payments sections" className="mb-4 flex gap-1 overflow-x-auto border-b border-outline-variant">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/payments?tab=${k}`} aria-current={tab === k ? "page" : undefined}
            className={cn("state whitespace-nowrap border-b-2 px-4 py-3 label-lg", tab === k ? "border-primary text-primary" : "border-transparent text-on-surface-variant")}>{l}</Link>
        ))}
      </nav>
      <ScrollCurrent nav="Payments sections" />

      {tab === "owed" && (balances.length === 0 ? (
        <EmptyState icon={<Wallet className="size-7" />} title="Nothing owed yet" body="When a creator's product makes sales (from Whop or added by hand), what they owe you shows up here." />
      ) : (
        <>
        <ul className="flex flex-col gap-2 md:hidden">
          {balances.map((b) => (
            <li key={b.creator_id} className="rounded-xl bg-surface-low p-4">
              <div className="flex items-center gap-3"><Avatar name={cName.get(b.creator_id) ?? "?"} size={36} /><Link href={`/leads/${b.creator_id}`} className="title-md flex-1 truncate">{cName.get(b.creator_id)}</Link>
                <span className={cn("title-md tabular-nums", b.owed_cents > 0 ? "text-primary" : b.owed_cents < 0 ? "text-error" : "")}>{b.owed_cents < 0 ? `${formatMoney(-b.owed_cents, cur)} overpaid` : formatMoney(b.owed_cents, cur)}</span></div>
              <div className="mt-2 flex items-center justify-between gap-2 body-sm text-on-surface-variant"><span>Earned {formatMoney(b.earned_cents, cur)} · Received {formatMoney(b.received_cents, cur)}{b.on_hold_cents > 0 ? ` · ${formatMoney(b.on_hold_cents, cur)} on hold` : ""}</span>
                {b.owed_cents > 0 && <PaymentDialog creators={cOpts} deals={dOpts} today={todayLocal} creatorId={b.creator_id} suggested={(b.owed_cents / 100).toFixed(2)} label="Record" />}</div>
            </li>
          ))}
        </ul>
        <Card className="hidden overflow-x-auto p-0 md:block">
          <table className="w-full min-w-[720px]">
            <thead><tr className="border-b border-outline-variant"><th className={th}>Creator</th><th className={cn(th, "text-right")}>Net sales</th><th className={cn(th, "text-right")}>Earned</th><th className={cn(th, "text-right")}>Received</th><th className={cn(th, "text-right")}>Owed</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {balances.sort((a, b) => b.owed_cents - a.owed_cents).map((b) => (
                <tr key={b.creator_id} className="border-b border-outline-variant last:border-0">
                  <td className={td}><Link href={`/leads/${b.creator_id}`} className="flex items-center gap-3 hover:underline"><Avatar name={cName.get(b.creator_id) ?? "?"} size={32} />{cName.get(b.creator_id)}</Link>
                    {b.on_hold_cents > 0 && <Badge tone="error" className="ml-11 mt-1">{formatMoney(b.on_hold_cents, cur)} on hold</Badge>}</td>
                  <td className={cn(td, "text-right tabular-nums")}>{formatMoney(b.net_sales_cents, cur)}</td>
                  <td className={cn(td, "text-right tabular-nums")}>{formatMoney(b.earned_cents, cur)}</td>
                  <td className={cn(td, "text-right tabular-nums")}>{formatMoney(b.received_cents, cur)}</td>
                  <td className={cn(td, "text-right tabular-nums font-medium", b.owed_cents > 0 ? "text-primary" : b.owed_cents < 0 ? "text-error" : "")}>{b.owed_cents < 0 ? `${formatMoney(-b.owed_cents, cur)} overpaid` : formatMoney(b.owed_cents, cur)}</td>
                  <td className={cn(td, "text-right")}>{b.owed_cents > 0 && <PaymentDialog creators={cOpts} deals={dOpts} today={todayLocal} creatorId={b.creator_id} suggested={(b.owed_cents / 100).toFixed(2)} label="Record" />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </>
      ))}

      {tab === "sales" && <Sales sb={sb} cur={cur} tz={tz} creatorFilter={creatorFilter} unassigned={sp.unassigned === "1"} cOpts={cOpts} dOpts={dOpts} cName={cName} q={q} />}
      {tab === "received" && <Received sb={sb} cur={cur} tz={tz} cName={cName} />}
      {tab === "expenses" && <Expenses sb={sb} cur={cur} tz={tz} cName={cName} />}
      {tab === "profit" && <Profit sb={sb} cur={cur} cName={cName} balances={bal ?? []} />}
      {tab === "statements" && <Statements sb={sb} cur={cur} cName={cName} tz={tz} />}
    </div>
  );
}

type SB = Awaited<ReturnType<typeof requireUser>>["sb"];
type DOpt = { id: string; name: string; creator_id: string; share_pct: number };

async function Sales({ sb, cur, tz, creatorFilter, unassigned, cOpts, dOpts, cName, q }: { sb: SB; cur: string; tz: string; creatorFilter?: string; unassigned: boolean; cOpts: { id: string; name: string }[]; dOpts: DOpt[]; cName: Map<string, string>; q: (s: Record<string, string | undefined>) => string }) {
  let query = sb.from("sales").select("id, creator_id, deal_id, source, occurred_at, currency, gross_cents, fees_cents, tax_cents, refunded_cents, net_cents, share_pct, share_cents, status, customer_email, deals(name)").order("occurred_at", { ascending: false }).limit(200);
  if (creatorFilter) query = query.eq("creator_id", creatorFilter);
  if (unassigned) query = query.is("deal_id", null);
  const [{ data: sales }, { count: queue }] = await Promise.all([query, sb.from("sales").select("id", { count: "exact", head: true }).is("deal_id", null)]);
  const list = sales ?? [];
  return (
    <>
      <form className="mb-3 flex flex-wrap items-center gap-2" action="/payments">
        <input type="hidden" name="tab" value="sales" />
        <select name="creator" defaultValue={creatorFilter ?? ""} aria-label="Filter by creator" className="h-10 rounded-sm border border-outline bg-surface px-3 text-sm">
          <option value="">All creators</option>{cOpts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button className="state h-10 rounded-full border border-outline px-4 label-lg">Filter</button>
        {(queue ?? 0) > 0 && <Link href={q({ unassigned: unassigned ? undefined : "1", creator: creatorFilter })} className={cn("state h-10 rounded-full px-4 label-lg inline-flex items-center", unassigned ? "bg-secondary-container text-on-secondary-container" : "bg-error-container text-on-error-container")}>Needs a deal ({queue})</Link>}
      </form>
      {list.length === 0 ? (
        <EmptyState icon={<Receipt className="size-7" />} title={creatorFilter || unassigned ? "No sales match" : "No sales yet"} body="Connect a creator's Whop in Settings to bring sales in automatically, or add one by hand." />
      ) : (
        <>
        <ul className="flex flex-col gap-2 md:hidden">
          {list.map((s) => (
            <li key={s.id} className="rounded-xl bg-surface-low p-4">
              <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><div className="title-md truncate">{cName.get(s.creator_id)}</div>
                <div className="body-sm text-on-surface-variant">{formatDate(s.occurred_at, tz)} · {s.source === "whop" ? "Whop" : "Manual"}{s.deal_id ? ` · ${(s.deals as unknown as { name: string } | null)?.name ?? ""}` : ""}</div></div>
                <div className="text-right"><div className="title-md tabular-nums">{formatMoney(s.share_cents, s.currency)}</div><div className="body-sm text-on-surface-variant">your {Number(s.share_pct)}%</div></div></div>
              <div className="mt-2 flex flex-wrap items-center gap-2 body-sm text-on-surface-variant">
                <span>Sale {formatMoney(s.gross_cents, s.currency)} · Net {formatMoney(s.net_cents, s.currency)}</span><Badge tone={STATUS[s.status]?.tone}>{STATUS[s.status]?.label ?? s.status}</Badge>
                {!s.deal_id && <AssignDeal saleId={s.id} deals={dOpts.filter((d) => d.creator_id === s.creator_id)} />}
                {s.source === "manual" && <span className="ml-auto"><DeleteRow kind="sale" id={s.id} label={`${cName.get(s.creator_id)} · ${formatMoney(s.gross_cents, s.currency)}`} /></span>}
              </div>
            </li>
          ))}
        </ul>
        <Card className="hidden overflow-x-auto p-0 md:block">
          <table className="w-full min-w-[900px]">
            <thead><tr className="border-b border-outline-variant"><th className={th}>Date</th><th className={th}>Creator · deal</th><th className={cn(th, "text-right")}>Sale</th><th className={cn(th, "text-right")}>Fees + tax</th><th className={cn(th, "text-right")}>Refunded</th><th className={cn(th, "text-right")}>Net</th><th className={cn(th, "text-right")}>Your share</th><th className={th}>Status</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} className="border-b border-outline-variant last:border-0">
                  <td className={cn(td, "whitespace-nowrap")}>{formatDate(s.occurred_at, tz)}<div className="body-sm text-on-surface-variant">{s.source === "whop" ? "Whop" : "Manual"}</div></td>
                  <td className={td}>{cName.get(s.creator_id)}<div className="body-sm text-on-surface-variant">{s.deal_id ? (s.deals as unknown as { name: string } | null)?.name : <AssignDeal saleId={s.id} deals={dOpts.filter((d) => d.creator_id === s.creator_id)} />}</div></td>
                  <td className={cn(td, "text-right tabular-nums")}>{formatMoney(s.gross_cents, s.currency)}</td>
                  <td className={cn(td, "text-right tabular-nums text-on-surface-variant")}>{formatMoney(s.fees_cents + s.tax_cents, s.currency)}</td>
                  <td className={cn(td, "text-right tabular-nums text-on-surface-variant")}>{s.refunded_cents ? formatMoney(s.refunded_cents, s.currency) : "—"}</td>
                  <td className={cn(td, "text-right tabular-nums")}>{formatMoney(s.net_cents, s.currency)}</td>
                  <td className={cn(td, "text-right tabular-nums font-medium")}>{formatMoney(s.share_cents, s.currency)}<div className="body-sm text-on-surface-variant">{Number(s.share_pct)}%</div></td>
                  <td className={td}><Badge tone={STATUS[s.status]?.tone}>{STATUS[s.status]?.label ?? s.status}</Badge></td>
                  <td className={cn(td, "text-right")}>{s.source === "manual" && <DeleteRow kind="sale" id={s.id} label={`${cName.get(s.creator_id)} · ${formatMoney(s.gross_cents, s.currency)}`} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </>
      )}
    </>
  );
}

async function Received({ sb, cur, tz, cName }: { sb: SB; cur: string; tz: string; cName: Map<string, string> }) {
  const { data } = await sb.from("creator_payments").select("id, creator_id, amount_cents, received_on, method, note, deals(name)").order("received_on", { ascending: false }).limit(200);
  const list = data ?? [];
  if (!list.length) return <EmptyState icon={<CreditCard className="size-7" />} title="No payments recorded" body="When a creator sends you your share, record it here so 'Owed' stays right." />;
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full sm:min-w-[640px]">
        <thead><tr className="border-b border-outline-variant"><th className={th}>Received</th><th className={th}>Creator</th><th className={cn(th, "hidden sm:table-cell")}>Method</th><th className={cn(th, "text-right")}>Amount</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{list.map((p) => (
          <tr key={p.id} className="border-b border-outline-variant last:border-0">
            <td className={td}>{formatDate(`${p.received_on}T12:00:00Z`, tz)}</td>
            <td className={td}>{cName.get(p.creator_id)}{(p.deals as unknown as { name: string } | null)?.name && <div className="body-sm text-on-surface-variant">{(p.deals as unknown as { name: string }).name}</div>}{p.note && <div className="body-sm text-on-surface-variant">{p.note}</div>}</td>
            <td className={cn(td, "hidden sm:table-cell")}>{p.method ?? "—"}</td>
            <td className={cn(td, "text-right tabular-nums font-medium")}>{formatMoney(p.amount_cents, cur)}</td>
            <td className={cn(td, "text-right")}><DeleteRow kind="payment" id={p.id} label={`${cName.get(p.creator_id)} · ${formatMoney(p.amount_cents, cur)}`} /></td>
          </tr>))}</tbody>
      </table>
    </Card>
  );
}

async function Expenses({ sb, cur, tz, cName }: { sb: SB; cur: string; tz: string; cName: Map<string, string> }) {
  const { data } = await sb.from("expenses").select("id, payee, category, amount_cents, paid_on, creator_id, note").order("paid_on", { ascending: false }).limit(200);
  const list = data ?? [];
  if (!list.length) return <EmptyState icon={<Users className="size-7" />} title="No expenses yet" body="Track closer commissions and % payouts you pay from your card. They're shown separately and don't change what creators owe." />;
  const total = list.reduce((a, e) => a + e.amount_cents, 0);
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full sm:min-w-[640px]">
        <thead><tr className="border-b border-outline-variant"><th className={th}>Paid</th><th className={th}>Paid to</th><th className={cn(th, "hidden sm:table-cell")}>Category</th><th className={cn(th, "text-right")}>Amount</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{list.map((e) => (
          <tr key={e.id} className="border-b border-outline-variant last:border-0">
            <td className={td}>{formatDate(`${e.paid_on}T12:00:00Z`, tz)}</td>
            <td className={td}>{e.payee}{e.creator_id && <div className="body-sm text-on-surface-variant">for {cName.get(e.creator_id)}</div>}</td>
            <td className={cn(td, "hidden sm:table-cell")}>{CAT[e.category]}</td>
            <td className={cn(td, "text-right tabular-nums font-medium")}>{formatMoney(e.amount_cents, cur)}</td>
            <td className={cn(td, "text-right")}><DeleteRow kind="expense" id={e.id} label={`${e.payee} · ${formatMoney(e.amount_cents, cur)}`} /></td>
          </tr>))}</tbody>
        <tfoot><tr><td className={cn(td, "label-lg")} colSpan={2}>Total ({list.length})</td><td className="hidden sm:table-cell" /><td className={cn(td, "text-right tabular-nums label-lg")}>{formatMoney(total, cur)}</td><td /></tr></tfoot>
      </table>
    </Card>
  );
}

async function Profit({ sb, cur, cName, balances }: { sb: Awaited<ReturnType<typeof requireUser>>["sb"]; cur: string; cName: Map<string, string>; balances: { creator_id: string; earned_cents: number; received_cents: number }[] }) {
  const [{ data: exp }, { data: deals }] = await Promise.all([
    selectAll<{ creator_id: string | null; amount_cents: number }>((f, t) => sb.from("expenses").select("creator_id, amount_cents").order("id").range(f, t)),
    selectAll<{ creator_id: string; hours_logged: number }>((f, t) => sb.from("deals").select("creator_id, hours_logged").order("id").range(f, t)),
  ]);
  const rows = profitRows(balances, exp, deals);
  if (!rows.length) return <EmptyState icon={<Wallet className="size-7" />} title="No profit to show yet" body="Profit is what creators paid you minus expenses tied to them. Log hours on a deal to see earnings per hour." />;
  const money = (c: number) => <span className={cn("tabular-nums", c < 0 && "text-error")}>{formatMoney(c, cur)}</span>;
  return (
    <>
      <p className="mb-3 body-sm text-on-surface-variant">Profit = received − expenses tied to the creator (cash, not what&apos;s still owed). Hours come from each deal.</p>
      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map((r) => (
          <li key={r.creator_id} className="rounded-xl bg-surface-low p-4">
            <div className="flex items-center gap-3"><Link href={`/leads/${r.creator_id}`} className="title-md flex-1 truncate">{cName.get(r.creator_id) ?? "Deleted creator"}</Link><span className="title-md">{money(r.profit)}</span></div>
            <p className="mt-1 body-sm text-on-surface-variant">Received {formatMoney(r.received, cur)} · Expenses {formatMoney(r.expenses, cur)} · {r.hours}h{r.perHour !== null ? ` · ${formatMoney(r.perHour, cur)}/h` : ""}</p>
          </li>
        ))}
      </ul>
      <Card className="hidden overflow-x-auto p-0 md:block">
        <table className="w-full min-w-[720px]">
          <thead><tr className="border-b border-outline-variant">{["Creator", "Earned", "Received", "Expenses", "Profit", "Hours", "Per hour"].map((h, i) => <th key={h} className={cn(th, i && "text-right")}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.creator_id} className="border-b border-outline-variant last:border-0">
              <td className={td}><Link href={`/leads/${r.creator_id}`} className="hover:underline">{cName.get(r.creator_id) ?? "Deleted creator"}</Link></td>
              <td className={cn(td, "text-right")}>{money(r.earned)}</td><td className={cn(td, "text-right")}>{money(r.received)}</td><td className={cn(td, "text-right")}>{money(r.expenses)}</td>
              <td className={cn(td, "text-right font-semibold")}>{money(r.profit)}</td><td className={cn(td, "text-right tabular-nums")}>{r.hours}</td><td className={cn(td, "text-right")}>{r.perHour === null ? "—" : money(r.perHour)}</td>
            </tr>))}</tbody>
        </table>
      </Card>
    </>
  );
}

async function Statements({ sb, cur, cName, tz }: { sb: Awaited<ReturnType<typeof requireUser>>["sb"]; cur: string; cName: Map<string, string>; tz: string }) {
  const [{ data }, { data: deals }] = await Promise.all([
    sb.from("statements").select("*").order("period", { ascending: false }).order("closing_cents", { ascending: false }).limit(500),
    sb.from("deals").select("creator_id, share_pct").neq("status", "ended"),
  ]);
  const pctOf = (id: string) => [...new Set((deals ?? []).filter((d) => d.creator_id === id).map((d) => `${Number(d.share_pct)}%`))].join(" / ");
  const rows = data ?? [];
  const last = monthLabel(lastMonth(new Date(), tz));
  const m = (c: number) => formatMoney(c, cur);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="body-sm text-on-surface-variant">A statement freezes one month per creator: sales, your share, what they paid and the balance carried. Made automatically on the 1st; drafts are remade if you press the button again, sent ones are never changed.</p>
        <FreezeButton label={`Make ${last} statements`} />
      </div>
      {rows.length === 0 ? <EmptyState icon={<Receipt className="size-7" />} title="No statements yet" body="Make last month's statements to send each creator a record they can check." /> : (
        <ul className="flex flex-col gap-2">
          {rows.map((s) => { const name = cName.get(s.creator_id) ?? "Deleted creator"; return (
            <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-low p-4">
              <div className="min-w-0 flex-1">
                <p className="title-md truncate"><Link href={`/payments/statements/${s.id}`} className="hover:underline">{name} · {monthLabel(s.period)}</Link></p>
                <p className="body-sm text-on-surface-variant">{s.sales_count} sale{s.sales_count === 1 ? "" : "s"} · share {m(s.share_cents)} · paid {m(s.received_cents)} · {s.closing_cents < 0 ? `${m(-s.closing_cents)} credit` : `balance ${m(s.closing_cents)}`}</p>
              </div>
              <CopyDm name={name} text={statementDm(s, pctOf(s.creator_id), m)} />
              <StatusPicker id={s.id} value={s.status} name={name} />
            </li>); })}
        </ul>
      )}
    </div>
  );
}
