import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, PartyPopper } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { TaskDialog } from "@/components/tasks/task-dialog";
import { TaskRow } from "@/components/tasks/task-row";
import { zonedDayBounds, isoToLocalInput, addDaysIso } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Task } from "@/lib/types";
import { GoneQuiet } from "@/components/followups/quiet";

export const metadata: Metadata = { title: "Follow-ups" };

export default async function FollowUps({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const view = (await searchParams).view;
  const done = view === "done", quiet = view === "quiet";
  const { sb, settings } = await requireUser();
  const tz = settings.timezone;
  const day = zonedDayBounds(new Date(), tz);
  const q = sb.from("tasks").select("*, creators(name)");
  const [{ data: tasks }, { data: creators }] = await Promise.all([
    done ? q.not("done_at", "is", null).order("done_at", { ascending: false }).limit(100) : q.is("done_at", null).order("due_at").limit(1000),
    sb.from("creators").select("id, name").order("name").limit(5000),
  ]);
  const list = (tasks ?? []) as (Task & { creators: { name: string } | null })[];
  const s = day.start.toISOString(), e = day.end.toISOString();
  const groups = done ? [["Done", list] as const] : ([
    ["Overdue", list.filter((t) => t.due_at < s)],
    ["Today", list.filter((t) => t.due_at >= s && t.due_at <= e)],
    ["Upcoming", list.filter((t) => t.due_at > e)],
  ] as const);
  const defaultDue = isoToLocalInput(addDaysIso(new Date(), settings.followup_days), tz);
  const cOpts = (creators ?? []).map((c) => ({ id: c.id, name: c.name }));
  const row = (t: (typeof list)[number]) => (
    <TaskRow key={t.id} task={t} tz={tz} creatorName={t.creators?.name} editSlot={!t.done_at && <TaskDialog task={t} creators={cOpts} defaultDue={defaultDue} />} />
  );

  return (
    <div className={cn("mx-auto", quiet ? "max-w-[1400px]" : "max-w-[960px]")}>
      <PageHeader title="Follow-ups" sub={quiet ? "Leads who haven't answered your last DM" : done ? "Recently completed" : `${groups[0][1].length} overdue · ${groups[1]?.[1].length ?? 0} today`}
        actions={<TaskDialog creators={cOpts} defaultDue={defaultDue} />} />
      <nav aria-label="Follow-up views" className="mb-4 flex gap-1 border-b border-outline-variant">
        {[["", "To do"], ["done", "Done"], ["quiet", "Gone quiet"]].map(([v, l]) => { const on = v === (done ? "done" : quiet ? "quiet" : ""); return (
          <Link key={v} href={v ? `/follow-ups?view=${v}` : "/follow-ups"} aria-current={on ? "page" : undefined}
            className={cn("state whitespace-nowrap border-b-2 px-4 py-3 label-lg", on ? "border-primary text-primary" : "border-transparent text-on-surface-variant")}>{l}</Link>); })}
      </nav>
      {quiet ? <GoneQuiet sb={sb} /> : list.length === 0 ? (
        done ? <EmptyState icon={<BellRing className="size-7" />} title="Nothing completed yet" body="Follow-ups you tick off show up here." />
          : <EmptyState icon={<PartyPopper className="size-7" />} title="All caught up" body="No follow-ups waiting. Moving a lead to Outreach Sent schedules one automatically." />
      ) : (
        <div className="flex flex-col gap-4">
          {groups.filter(([, g]) => g.length).map(([name, g]) => (
            <section key={name} aria-label={name}>
              <h2 className={cn("mb-2 px-1 title-md", name === "Overdue" && "text-error")}>{name} <span className="body-md text-on-surface-variant">({g.length})</span></h2>
              <Card className="p-1"><ul className="stagger">{g.map(row)}</ul></Card>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
