import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Sparkles, Send } from "lucide-react";
import { selectAll } from "@/lib/supabase/paging";
import { requireUser } from "@/lib/supabase/server";
import { PageHeader, Avatar } from "@/components/ui/misc";
import { Card, CardHeader } from "@/components/ui/card";
import { StageChip, type StageKind } from "@/components/ui/chip";
import { CashChart, type Bucket } from "@/components/dashboard/cash-chart";
import { LiveActivity } from "@/components/dashboard/live-activity";
import { formatMoney, formatPct } from "@/lib/money";
import { zonedDayBounds } from "@/lib/dates";
import { RANGES, parseRange, rangeLabel, periodBounds, delta, localDay, bucketKey, bucketKeys, bucketLabel, unitFor, spanDays } from "@/lib/dashboard";
import { cn, formatDate } from "@/lib/utils";
import type { Activity } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };
const COUNTED = new Set(["paid", "partially_refunded"]);

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const range = parseRange((await searchParams).range);
  const { sb, settings } = await requireUser();
  const cur = settings.currency, tz = settings.timezone, now = new Date();
  const { start, prevStart } = periodBounds(range, now, tz);
  const since = prevStart?.toISOString();
  const sinceDay = prevStart ? localDay(prevStart, tz) : undefined;
  const today = zonedDayBounds(now, tz);

  // every row in the period, page by page (the API caps a request at 1000 rows)
  const salesQ = selectAll((f, t) => { const q = sb.from("sales").select("occurred_at, net_cents, share_cents, status"); return (since ? q.gte("occurred_at", since) : q).order("id").range(f, t); });
  const payQ = selectAll((f, t) => { const q = sb.from("creator_payments").select("received_on, amount_cents"); return (since ? q.gte("received_on", sinceDay!) : q).order("id").range(f, t); });
  const actQ = selectAll((f, t) => { const q = sb.from("activities").select("type, creator_id, created_at").in("type", ["dm.sent", "lead.closed"]); return (since ? q.gte("created_at", since) : q).order("id").range(f, t); });
  const [{ data: sales }, { data: pays }, { data: acts }, { data: bal }, { count: due }, { count: overdue }, { data: recent }, { data: feed }] = await Promise.all([
    salesQ, payQ, actQ,
    selectAll((f, t) => sb.from("creator_balances").select("owed_cents").order("creator_id").range(f, t)),
    sb.from("tasks").select("id", { count: "exact", head: true }).is("done_at", null).lte("due_at", today.end.toISOString()),
    sb.from("tasks").select("id", { count: "exact", head: true }).is("done_at", null).lt("due_at", today.start.toISOString()),
    sb.from("creators").select("id, name, handle, source_tool, created_at, stages(name, kind), deals(share_pct, status)").order("created_at", { ascending: false }).limit(8),
    sb.from("activities").select("*").order("created_at", { ascending: false }).limit(25),
  ]);

  // split rows into current vs previous period
  const inCur = (t: string) => !start || t >= start.toISOString();
  const curDayStart = start ? localDay(start, tz) : "";
  const sum = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((a, r) => a + f(r), 0);
  const counted = (sales ?? []).filter((s) => COUNTED.has(s.status));
  const [sCur, sPrev] = [counted.filter((s) => inCur(s.occurred_at)), counted.filter((s) => !inCur(s.occurred_at))];
  const [pCur, pPrev] = [(pays ?? []).filter((p) => !start || p.received_on >= curDayStart), (pays ?? []).filter((p) => start && p.received_on < curDayStart)];
  const rate = (rows: { type: string; creator_id: string | null }[]) => {
    const dm = new Set(rows.filter((r) => r.type === "dm.sent").map((r) => r.creator_id)), won = new Set(rows.filter((r) => r.type === "lead.closed").map((r) => r.creator_id));
    return dm.size ? won.size / dm.size : null;
  };
  const aCur = (acts ?? []).filter((a) => inCur(a.created_at)), aPrev = (acts ?? []).filter((a) => !inCur(a.created_at));
  const hasPrev = range !== "all";
  const k = {
    net: [sum(sCur, (s) => s.net_cents), hasPrev ? sum(sPrev, (s) => s.net_cents) : null],
    earned: [sum(sCur, (s) => s.share_cents), hasPrev ? sum(sPrev, (s) => s.share_cents) : null],
    received: [sum(pCur, (p) => p.amount_cents), hasPrev ? sum(pPrev, (p) => p.amount_cents) : null],
    close: [rate(aCur), hasPrev ? rate(aPrev) : null],
  } as const;
  const owing = (bal ?? []).filter((b) => b.owed_cents > 0);
  const owed = sum(owing, (b) => b.owed_cents);

  // chart buckets for the current period
  const days = [...sCur.map((s) => localDay(s.occurred_at, tz)), ...pCur.map((p) => p.received_on)].sort();
  const todayDay = localDay(now, tz);
  const first = start ? curDayStart : (days[0] ?? todayDay);
  const unit = unitFor(range, spanDays(first, todayDay));
  const buckets: Bucket[] = bucketKeys(first, todayDay, unit).map((key) => ({ key, label: bucketLabel(key, unit), earned: 0, received: 0 }));
  const idx = new Map(buckets.map((b, i) => [b.key, i]));
  for (const s of sCur) { const i = idx.get(bucketKey(localDay(s.occurred_at, tz), unit)); if (i !== undefined) buckets[i].earned += s.share_cents; }
  for (const p of pCur) { const i = idx.get(bucketKey(p.received_on, unit)); if (i !== undefined) buckets[i].received += p.amount_cents; }

  const vs = hasPrev ? `vs previous ${range} days` : "";
  return (
    <div className="mx-auto grid max-w-[1600px] gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        <PageHeader title="Dashboard" sub={`${settings.business_name} · ${rangeLabel(range)}`}
          actions={<nav aria-label="Date range" className="flex rounded-full border border-outline p-1">
            {RANGES.map((r) => <Link key={r} href={r === "30" ? "/" : `/?range=${r}`} aria-current={r === range ? "page" : undefined}
              className={cn("state rounded-full px-3 py-1.5 label-lg", r === range ? "bg-secondary-container text-on-secondary-container" : "text-on-surface-variant")}>{r === "all" ? "All" : `${r}d`}</Link>)}
          </nav>} />

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
          <Kpi label="Creator sales (net)" value={formatMoney(k.net[0], cur)} d={delta(k.net[0], k.net[1])} vs={vs} />
          <Kpi label="You earned" value={formatMoney(k.earned[0], cur)} d={delta(k.earned[0], k.earned[1])} vs={vs} />
          <Kpi label="Received" value={formatMoney(k.received[0], cur)} d={delta(k.received[0], k.received[1])} vs={vs} />
          <Kpi label="Owed now" value={formatMoney(owed, cur)} sub={`${owing.length} creator${owing.length === 1 ? "" : "s"}`} href="/payments" primary />
          <Kpi label="Close rate" value={k.close[0] === null ? "—" : formatPct(k.close[0], 0)} d={k.close[0] !== null && k.close[1] !== null ? delta(k.close[0], k.close[1]) : null} vs={vs} title="Creators closed ÷ creators DM'd in the period" />
          <Kpi label="Follow-ups due" value={String(due ?? 0)} sub={overdue ? `${overdue} overdue` : "none overdue"} href="/follow-ups" />
        </div>

        <Card className="mt-4 p-4">
          <CardHeader title="Earned vs received" sub={unit === "day" ? "By day" : unit === "week" ? "By week (Mon–Sun)" : "By month"} />
          <CashChart data={buckets} currency={cur} />
        </Card>

        <Card className="mt-4 overflow-x-auto p-0">
          <div className="p-4 pb-2"><CardHeader title="Recent creators" action={<Link href="/leads" className="label-lg text-primary">View all</Link>} /></div>
          {(recent ?? []).length === 0 ? <p className="px-4 pb-6 body-md text-on-surface-variant">No creators yet. <Link href="/leads" className="text-primary underline">Add your first lead</Link>.</p> : (
            <table className="w-full min-w-[560px]">
              <thead><tr className="border-b border-outline-variant text-left label-md text-on-surface-variant"><th className="px-4 py-2 font-medium">Creator</th><th className="px-4 py-2 font-medium">Stage</th><th className="px-4 py-2 font-medium">Deal</th><th className="px-4 py-2 font-medium">Source</th><th className="px-4 py-2 font-medium">Added</th></tr></thead>
              <tbody>{(recent ?? []).map((c) => {
                const st = c.stages as unknown as { name: string; kind: StageKind } | null;
                const deal = (c.deals as unknown as { share_pct: number; status: string }[]).find((d) => d.status !== "ended");
                return (
                  <tr key={c.id} className="border-b border-outline-variant last:border-0 body-md">
                    <td className="px-4 py-2"><Link href={`/leads/${c.id}`} className="flex items-center gap-3 hover:underline"><Avatar name={c.name} size={32} /><span><span className="block">{c.name}</span>{c.handle && <span className="body-sm text-on-surface-variant">@{c.handle}</span>}</span></Link></td>
                    <td className="px-4 py-2">{st ? <StageChip name={st.name} kind={st.kind} /> : "—"}</td>
                    <td className="px-4 py-2 tabular-nums">{deal ? `${Number(deal.share_pct)}%` : "—"}</td>
                    <td className="px-4 py-2 text-on-surface-variant">{c.source_tool ?? "—"}</td>
                    <td className="px-4 py-2 text-on-surface-variant">{formatDate(c.created_at, tz)}</td>
                  </tr>);
              })}</tbody>
            </table>
          )}
        </Card>
      </div>

      <aside className="flex flex-col gap-4">
        <LiveActivity initial={(feed ?? []) as Activity[]} currency={cur} />
        <Card tone="high" className="p-4">
          <div className="mb-2 flex items-center gap-2"><Sparkles className="size-5 text-primary" /><h2 className="title-md">Ask your AI</h2></div>
          <p className="mb-3 body-sm text-on-surface-variant">Ask about your leads, deals and what creators owe you.</p>
          <form action="/ai" className="flex gap-2">
            <input name="q" aria-label="Ask a question" placeholder="Who owes me the most?" className="h-10 min-w-0 flex-1 rounded-full border border-outline bg-surface px-4 text-sm focus:border-primary focus:outline-none" />
            <button aria-label="Ask" className="state grid size-10 place-items-center rounded-full bg-primary text-on-primary"><Send className="size-4" /></button>
          </form>
        </Card>
      </aside>
    </div>
  );
}

function Kpi({ label, value, d, vs, sub, href, primary, title }: { label: string; value: string; d?: number | null; vs?: string; sub?: string; href?: string; primary?: boolean; title?: string }) {
  const body = (
    <Card tone={primary ? "primary" : "low"} className={cn("h-full p-4", href && "state")} title={title}>
      <div className="label-md opacity-80">{label}</div>
      <div className="headline-sm mt-1 tabular-nums">{value}</div>
      <div className="mt-1 flex items-center gap-1 body-sm opacity-80">
        {sub ?? (d === undefined ? null : d === null ? <span aria-label="no previous data to compare">— {vs}</span> : (
          <>{d >= 0 ? <ArrowUpRight className="size-4" aria-hidden /> : <ArrowDownRight className="size-4" aria-hidden />}<span>{d >= 0 ? "+" : ""}{Math.round(d * 100)}% {vs}</span></>
        ))}
      </div>
    </Card>
  );
  return href ? <Link href={href} className="block rounded-xl">{body}</Link> : body;
}
