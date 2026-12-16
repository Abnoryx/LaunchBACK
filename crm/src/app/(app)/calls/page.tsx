import type { Metadata } from "next";
import Link from "next/link";
import { PhoneCall, CalendarDays } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { selectAll } from "@/lib/supabase/paging";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/ui/misc";
import { Badge } from "@/components/ui/chip";
import { CallDialog, CallControls, EventDialog, EventControls, GuestControls, type EventRow } from "@/components/calls/calls";
import { showRate, needsOutcome, CALL_LABEL, type Call } from "@/lib/calls";
import { formatDate } from "@/lib/utils";
import { addDaysIso, isoToLocalInput } from "@/lib/dates";

export const metadata: Metadata = { title: "Calls & events" };

type Guest = { event_id: string; creator_id: string; status: "invited" | "attended" | "no_show" };

export default async function CallsPage() {
  const { sb, settings } = await requireUser();
  const tz = settings.timezone;
  const since = new Date(Date.now() - 90 * 86400000).toISOString();
  const [{ data: calls }, { data: events }, { data: guests }, { data: creators }] = await Promise.all([
    sb.from("calls").select("id, creator_id, scheduled_at, status, duration_min, notes").gte("scheduled_at", since).order("scheduled_at").limit(2000),
    sb.from("events").select("id, title, starts_at, link, notes").gte("starts_at", since).order("starts_at").limit(200),
    sb.from("event_guests").select("event_id, creator_id, status").limit(5000),
    selectAll<{ id: string; name: string }>((from, to) => sb.from("creators").select("id, name").order("name").range(from, to)),
  ]);
  const names = new Map((creators ?? []).map((c) => [c.id, c.name]));
  const all = (calls ?? []) as Call[];
  const now = Date.now();
  const upcoming = all.filter((c) => c.status === "scheduled" && Date.parse(c.scheduled_at) >= now);
  const late = needsOutcome(all, now);
  const past = all.filter((c) => c.status !== "scheduled").reverse().slice(0, 30);
  const rate = showRate(all);
  const defaultWhen = isoToLocalInput(addDaysIso(new Date(), 1), tz);
  const byEvent = new Map<string, Guest[]>();
  for (const g of (guests ?? []) as Guest[]) byEvent.set(g.event_id, [...(byEvent.get(g.event_id) ?? []), g]);
  const lead = (id: string) => <Link href={`/leads/${id}`} className="font-semibold text-primary">{names.get(id) ?? "Deleted lead"}</Link>;
  const row = (c: Call) => (
    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 py-2 last:border-0">
      <div className="min-w-0"><p>{lead(c.creator_id)} · {formatDate(c.scheduled_at, tz, true)}{c.status !== "scheduled" && <> · {CALL_LABEL[c.status]}</>}</p>{c.notes && <p className="body-sm text-on-surface-variant">{c.notes}</p>}</div>
      <div className="flex items-center gap-1"><CallDialog call={{ ...c, when: isoToLocalInput(c.scheduled_at, tz) }} creators={creators ?? []} defaultWhen={defaultWhen} /><CallControls call={c} /></div>
    </li>
  );

  return (
    <div className="mx-auto flex max-w-[960px] flex-col gap-4">
      <PageHeader title="Calls & events" sub="Calls you book with leads, and lives or workshops you run. Nothing here dials or sends anything." actions={<><EventDialog defaultWhen={defaultWhen} /><CallDialog creators={creators ?? []} defaultWhen={defaultWhen} /></>} />
      <div className="grid grid-cols-3 gap-3">
        {[["Booked", upcoming.length], ["Show rate, 90 days", rate.rate === null ? "—" : `${rate.rate}%`], ["No-shows", rate.noShow]].map(([k, v]) => (
          <Card key={k as string} className="p-4"><p className="body-sm text-on-surface-variant">{k}</p><p className="title-lg mt-1 tabular-nums">{v}</p></Card>
        ))}
      </div>
      {late.length > 0 && <Card><CardHeader title="Did these happen?" sub="Booked calls whose time has passed" /><ul className="px-5 pb-3">{late.map(row)}</ul></Card>}
      <Card><CardHeader title="Coming up" />
        {upcoming.length === 0 ? <div className="p-4 pt-0"><EmptyState icon={<PhoneCall className="size-6" />} title="No calls booked" body="Book one from here or from a lead's page." className="py-8" /></div>
          : <ul className="px-5 pb-3">{upcoming.map(row)}</ul>}
      </Card>
      {past.length > 0 && <Card><CardHeader title="Recent calls" /><ul className="px-5 pb-3">{past.map(row)}</ul></Card>}
      <Card><CardHeader title="Events" sub="Invite leads and mark who came" />
        {(events ?? []).length === 0 ? <div className="p-4 pt-0"><EmptyState icon={<CalendarDays className="size-6" />} title="No events yet" body="Add a live or workshop, then invite leads to it." className="py-8" /></div> : (
          <ul className="px-5 pb-3">{((events ?? []) as EventRow[]).map((e) => { const gs = byEvent.get(e.id) ?? []; const came = gs.filter((g) => g.status === "attended").length; return (
            <li key={e.id} className="flex flex-col gap-2 border-b border-outline-variant/60 py-3 last:border-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="font-semibold">{e.title}</p><p className="body-sm text-on-surface-variant">{formatDate(e.starts_at, tz, true)} · {gs.length} invited · {came} came{e.link && <> · <a href={e.link} target="_blank" rel="noopener noreferrer" className="text-primary">Link</a></>}</p></div>
                <div className="flex items-center gap-1"><EventDialog event={{ ...e, when: isoToLocalInput(e.starts_at, tz) }} defaultWhen={defaultWhen} /><EventControls eventId={e.id} creators={(creators ?? []).filter((c) => !gs.some((g) => g.creator_id === c.id))} /></div>
              </div>
              {gs.length > 0 && <ul className="flex flex-col gap-1">{gs.map((g) => (
                <li key={g.creator_id} className="flex items-center justify-between gap-2 rounded-lg bg-surface-container px-3 py-1">{lead(g.creator_id)}{g.status === "attended" ? <Badge tone="good">Came</Badge> : null}<GuestControls eventId={e.id} creatorId={g.creator_id} status={g.status} /></li>
              ))}</ul>}
            </li>); })}</ul>
        )}
      </Card>
    </div>
  );
}
