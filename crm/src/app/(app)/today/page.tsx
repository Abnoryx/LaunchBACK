import type { Metadata } from "next";
import Link from "next/link";
import { Sun } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/misc";
import { Card, CardHeader } from "@/components/ui/card";
import { TaskRow } from "@/components/tasks/task-row";
import { selectAll } from "@/lib/supabase/paging";
import { zonedDayBounds } from "@/lib/dates";
import { localDay } from "@/lib/dashboard";
import { quietBoard, type Dm } from "@/lib/quiet";
import { lateMoney } from "@/lib/today";
import { monthLabel } from "@/lib/statements";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { CALL_LABEL, type Call } from "@/lib/calls";
import type { Task } from "@/lib/types";

export const metadata: Metadata = { title: "Today" };

/** One list each morning: calls today, follow-ups due, leads gone quiet, statements to send, money over 30 days late. */
export default async function TodayPage() {
  const { sb, settings } = await requireUser();
  const tz = settings.timezone, cur = settings.currency, now = new Date();
  const { start: dayStart, end: dayEnd } = zonedDayBounds(now, tz);
  const end = dayEnd.toISOString();
  const [{ data: tasks }, { data: dms }, { data: creators }, { data: drafts }, { data: owed }, { data: pays }, { data: sales }] = await Promise.all([
    sb.from("tasks").select("*, creators(name)").is("done_at", null).lte("due_at", end).order("due_at").limit(100),
    selectAll<Dm>((f, t) => sb.from("activities").select("creator_id, type, created_at, template_id").in("type", ["dm.sent", "dm.received"]).order("id").range(f, t)),
    selectAll<{ id: string; name: string; stages: unknown }>((f, t) => sb.from("creators").select("id, name, stages(kind)").order("id").range(f, t)),
    sb.from("statements").select("id, creator_id, period, closing_cents").eq("status", "draft").order("period", { ascending: false }).limit(100),
    sb.from("creator_balances").select("creator_id, owed_cents").gt("owed_cents", 0),
    selectAll<{ creator_id: string; received_on: string }>((f, t) => sb.from("creator_payments").select("creator_id, received_on").order("id").range(f, t)),
    selectAll<{ creator_id: string; occurred_at: string }>((f, t) => sb.from("sales").select("creator_id, occurred_at").in("status", ["paid", "partially_refunded"]).order("id").range(f, t)),
  ]);
  const { data: callsData } = await sb.from("calls").select("id, creator_id, scheduled_at, status, duration_min, notes").eq("status", "scheduled").gte("scheduled_at", dayStart.toISOString()).lte("scheduled_at", end).order("scheduled_at");
  const calls = (callsData ?? []) as Call[];
  const name = new Map(creators.map((c) => [c.id, c.name]));
  const open = new Set(creators.filter((c) => ((c.stages as { kind: string } | null)?.kind ?? "open") === "open").map((c) => c.id));
  const board = quietBoard(dms, open, now);
  const quiet = [...(board.get(30) ?? []), ...(board.get(7) ?? []), ...(board.get(3) ?? [])];
  const lastPaid = new Map<string, string>(), oldest = new Map<string, string>();
  for (const p of pays) if (!lastPaid.has(p.creator_id) || p.received_on > lastPaid.get(p.creator_id)!) lastPaid.set(p.creator_id, p.received_on);
  for (const s of sales) if (!oldest.has(s.creator_id) || s.occurred_at < oldest.get(s.creator_id)!) oldest.set(s.creator_id, s.occurred_at);
  const late = lateMoney(owed ?? [], lastPaid, oldest, localDay(now, tz), now);
  const list = (tasks ?? []) as (Task & { creators: { name: string } | null })[];
  const empty = !calls.length && !list.length && !quiet.length && !(drafts ?? []).length && !late.length;
  const link = "label-lg text-primary";

  return (
    <div className="mx-auto flex max-w-[960px] flex-col gap-4">
      <PageHeader title="Today" sub={`${calls.length} call${calls.length === 1 ? "" : "s"} · ${list.length} follow-up${list.length === 1 ? "" : "s"} due · ${quiet.length} gone quiet · ${(drafts ?? []).length} statement${(drafts ?? []).length === 1 ? "" : "s"} to send · ${late.length} late`} />
      {empty && <EmptyState icon={<Sun className="size-7" />} title="Nothing needs you today" body="Calls, follow-ups, quiet leads, statements and late money show up here." />}
      {calls.length > 0 && (
        <Card><CardHeader title="Calls today" action={<Link href="/calls" className={link}>All calls</Link>} />
          <ul className="px-5 pb-4">{calls.map((k) => <li key={k.id} className="flex justify-between border-b border-outline-variant/60 py-2 last:border-0 body-md"><Link href={`/leads/${k.creator_id}`} className="hover:underline">{name.get(k.creator_id) ?? "Deleted lead"}</Link><span className="text-on-surface-variant">{formatDate(k.scheduled_at, tz, true)} · {CALL_LABEL[k.status]}</span></li>)}</ul></Card>
      )}
      {list.length > 0 && (
        <Card><CardHeader title="Follow-ups due" action={<Link href="/follow-ups" className={link}>All follow-ups</Link>} />
          <ul className="px-2 pb-2">{list.map((t) => <TaskRow key={t.id} task={t} tz={tz} creatorName={t.creators?.name} />)}</ul></Card>
      )}
      {quiet.length > 0 && (
        <Card><CardHeader title="Gone quiet (3+ days)" sub="Your DM was the last one. Check the chat before you write again." action={<Link href="/follow-ups?view=quiet" className={link}>Board</Link>} />
          <ul className="px-5 pb-4">{quiet.slice(0, 20).map((q) => <li key={q.creator_id} className="flex justify-between border-b border-outline-variant/60 py-2 last:border-0 body-md"><Link href={`/leads/${q.creator_id}`} className="hover:underline">{name.get(q.creator_id)}</Link><span className="text-on-surface-variant">{q.days} days</span></li>)}</ul></Card>
      )}
      {(drafts ?? []).length > 0 && (
        <Card><CardHeader title="Statements to send" action={<Link href="/payments?tab=statements" className={link}>Statements</Link>} />
          <ul className="px-5 pb-4">{(drafts ?? []).map((s) => <li key={s.id} className="flex justify-between border-b border-outline-variant/60 py-2 last:border-0 body-md"><Link href={`/payments/statements/${s.id}`} className="hover:underline">{name.get(s.creator_id) ?? "Deleted creator"} · {monthLabel(s.period)}</Link><span className="tabular-nums">{formatMoney(s.closing_cents, cur)}</span></li>)}</ul></Card>
      )}
      {late.length > 0 && (
        <Card><CardHeader title="Money over 30 days late" sub="They owe you and haven't paid anything in 30 days." action={<Link href="/payments" className={link}>Payments</Link>} />
          <ul className="px-5 pb-4">{late.map((b) => <li key={b.creator_id} className="flex justify-between border-b border-outline-variant/60 py-2 last:border-0 body-md"><Link href={`/leads/${b.creator_id}`} className="hover:underline">{name.get(b.creator_id)}</Link><span className="tabular-nums text-error">{formatMoney(b.owed_cents, cur)}</span></li>)}</ul></Card>
      )}
      <p className="body-sm text-on-surface-variant">Want help? <Link href="/ai?q=What%20should%20I%20do%20today%3F" className="text-primary underline">Ask AI what to do today</Link>. It can suggest stage moves, follow-ups and notes, and you confirm each one.</p>
    </div>
  );
}
