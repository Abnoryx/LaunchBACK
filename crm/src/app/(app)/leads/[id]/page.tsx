import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Handshake, MessagesSquare } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { autoSyncAirtable } from "@/lib/airtable-sync";
import { Card, CardHeader } from "@/components/ui/card";
import { Avatar, KV, EmptyState } from "@/components/ui/misc";
import { CreatorDialog } from "@/components/leads/creator-form";
import { StageMenu } from "@/components/leads/stage-menu";
import { LogDmButton, DeleteLeadButton } from "@/components/leads/lead-actions";
import { TaskDialog } from "@/components/tasks/task-dialog";
import { CallDialog, CallControls } from "@/components/calls/calls";
import { CALL_LABEL, type Call } from "@/lib/calls";
import { TaskRow } from "@/components/tasks/task-row";
import { ActivityList } from "@/components/activity/activity-list";
import { MessageList, type Msg } from "@/components/conversations/thread";
import { compactNumber, formatDate, timeAgo } from "@/lib/utils";
import { formatMoney, formatPct } from "@/lib/money";
import { addDaysIso, isoToLocalInput } from "@/lib/dates";
import type { Activity, Creator, Deal, Stage, Task } from "@/lib/types";
import { DealTermsLine } from "@/components/deals/deal-terms";
import { PortalLink } from "@/components/leads/portal-link";
import { dealTerms, trailingMonthlyShare } from "@/lib/terms";
import { localDay } from "@/lib/dashboard";

export const metadata: Metadata = { title: "Lead" };

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { sb, user, settings } = await requireUser();
  await autoSyncAirtable(sb, user.id, settings.airtable_base_id); // keep leads matching Airtable
  const [{ data: c }, { data: stagesData }, { data: deals }, { data: tasks }, { data: acts }, { data: bal }, { data: dealBal }, { data: untagged }, { data: conv }] = await Promise.all([
    sb.from("creators").select("*").eq("id", id).maybeSingle<Creator>(),
    sb.from("stages").select("*").order("position"),
    sb.from("deals").select("*").eq("creator_id", id).order("created_at"),
    sb.from("tasks").select("*").eq("creator_id", id).is("done_at", null).order("due_at"),
    sb.from("activities").select("*").eq("creator_id", id).order("created_at", { ascending: false }).limit(30),
    sb.from("creator_balances").select("*").eq("creator_id", id).maybeSingle(),
    sb.from("deal_balances").select("*"),
    sb.from("creator_payments").select("amount_cents").eq("creator_id", id).is("deal_id", null),
    sb.from("conversations").select("id").eq("creator_id", id).order("last_message_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle(),
  ]);
  const { data: dms } = conv ? await sb.from("messages").select("id, direction, text, sent_at").eq("conversation_id", conv.id).order("sent_at", { ascending: false }).limit(5) : { data: [] };
  if (!c) notFound();
  const { data: calls } = await sb.from("calls").select("id, creator_id, scheduled_at, status, duration_min, notes").eq("creator_id", id).order("scheduled_at", { ascending: false }).limit(10);
  const { data: openers } = await sb.from("templates").select("id, name").eq("archived", false).order("name");
  const { data: recent } = await sb.from("sales").select("deal_id, occurred_at, share_cents, status").eq("creator_id", id).not("deal_id", "is", null)
    .gte("occurred_at", new Date(Date.now() - 90 * 86400000).toISOString()).limit(5000);
  const today = localDay(new Date(), settings.timezone);
  const stages = (stagesData ?? []) as Stage[];
  const stage = stages.find((s) => s.id === c.stage_id);
  const cur = settings.currency;
  const dealEarned = new Map((dealBal ?? []).map((d) => [d.deal_id, d]));
  const defaultDue = isoToLocalInput(addDaysIso(new Date(), settings.followup_days), settings.timezone);

  return (
    <div className="mx-auto max-w-[1400px]">
      <Link href="/leads" className="mb-3 inline-flex items-center gap-1 label-lg text-on-surface-variant"><ArrowLeft className="size-4" />Leads</Link>
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-start gap-4">
              <Avatar name={c.name} size={56} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><h1 className="headline-sm truncate">{c.name}</h1><StageMenu creatorId={c.id} stages={stages} current={stage} /></div>
                <p className="body-md mt-1 text-on-surface-variant">
                  {c.platform}{c.handle ? ` · @${c.handle}` : ""}{c.source_tool ? ` · ${c.source_tool}` : ""} · added {formatDate(c.created_at, settings.timezone)}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <LogDmButton creatorId={c.id} openers={openers ?? []} />
              <TaskDialog creatorId={c.id} defaultDue={defaultDue} compact />
              <CallDialog creatorId={c.id} defaultWhen={defaultDue} compact />
              <CreatorDialog stages={stages} creator={c} />
              {c.profile_url && <a href={c.profile_url} target="_blank" rel="noopener noreferrer" className="state inline-flex h-9 items-center gap-2 rounded-full border border-outline px-4 label-lg text-primary"><ExternalLink className="size-4" />Profile</a>}
              <DeleteLeadButton creatorId={c.id} name={c.name} />
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[["Followers", compactNumber(c.followers)], ["Engagement", formatPct(c.engagement_rate)], ["Lead score", c.lead_score ?? "—"], ["Owed to you", formatMoney(bal?.owed_cents ?? 0, cur)]].map(([k, v]) => (
              <Card key={k as string} className="p-4"><p className="body-sm text-on-surface-variant">{k}</p><p className="title-lg mt-1 tabular-nums">{v}</p></Card>
            ))}
          </div>

          {(tasks ?? []).length > 0 && (
            <Card><CardHeader title="Next follow-ups" />
              <ul className="px-2 pb-2">{(tasks as Task[]).map((t) => <TaskRow key={t.id} task={t} tz={settings.timezone} />)}</ul>
            </Card>
          )}

          {(calls ?? []).length > 0 && (
            <Card><CardHeader title="Calls" action={<Link href="/calls" className="label-lg text-primary">All calls</Link>} />
              <ul className="px-5 pb-3">{(calls as Call[]).map((k) => (
                <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 py-2 last:border-0">
                  <div><p className="font-semibold">{formatDate(k.scheduled_at, settings.timezone, true)} · {CALL_LABEL[k.status]}</p>{k.notes && <p className="body-sm text-on-surface-variant">{k.notes}</p>}</div>
                  <CallControls call={k} />
                </li>))}</ul>
            </Card>
          )}

          <Card>
            <CardHeader title="Deals" sub="Products you build for this creator" action={<Link href={`/deals?new=${c.id}`} className="label-lg text-primary">New deal</Link>} />
            {(deals ?? []).length === 0 ? (
              <div className="p-4 pt-0"><EmptyState icon={<Handshake className="size-6" />} title="No deal yet" body="Create one when they agree to a product and your % share." className="py-8" /></div>
            ) : (
              <ul className="px-5 pb-3">
                {(deals as Deal[]).map((d) => { const b = dealEarned.get(d.id); return (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 py-3 last:border-0">
                    <div><p className="font-semibold">{d.name}</p><p className="body-sm text-on-surface-variant">{d.share_pct}% of net · {d.status}</p></div>
                    <div className="text-right body-sm"><p>Net sales <b className="tabular-nums">{formatMoney(b?.net_sales_cents ?? 0, cur)}</b></p><p>Earned <b className="tabular-nums">{formatMoney(b?.earned_cents ?? 0, cur)}</b></p></div>
                    <div className="w-full"><DealTermsLine d={d} t={dealTerms(d, trailingMonthlyShare((recent ?? []).filter((s) => s.deal_id === d.id), new Date()), today)} cur={cur} /></div>
                  </li>); })}
              </ul>
            )}
          </Card>

          {(c.notes || c.additional_info) && (
            <Card><CardHeader title="Notes" />
              <div className="flex flex-col gap-3 px-5 pb-5 body-md whitespace-pre-wrap">
                {c.notes && <p>{c.notes}</p>}
                {c.additional_info && <div><p className="label-md mb-1 text-on-surface-variant">Additional info</p><p>{c.additional_info}</p></div>}
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Messages" sub="Instagram DMs with this lead" action={conv ? <Link href={`/conversations?c=${conv.id}`} className="label-lg text-primary">Open conversation</Link> : undefined} />
            {conv
              ? <div className="pb-2"><MessageList msgs={((dms ?? []) as Msg[]).reverse()} tz={settings.timezone} compact /></div>
              : <div className="p-4 pt-0"><EmptyState icon={<MessagesSquare className="size-6" />} title="No DMs yet" body="DMs show up here once Instagram is connected in Settings and they message you." className="py-8" /></div>}
          </Card>

          <Card><CardHeader title="Creator page" />
            <div className="px-5 pb-5"><PortalLink creatorId={c.id} active={!!(c as Creator & { portal_token_hash?: string | null }).portal_token_hash} /></div>
          </Card>

          <Card><CardHeader title="Timeline" />
            <div className="px-3 pb-3"><ActivityList items={(acts ?? []) as Activity[]} currency={cur} empty="Nothing yet. Log a DM or move the stage." /></div>
          </Card>
        </div>

        <Card className="h-fit p-5 xl:sticky xl:top-5">
          <h2 className="label-md mb-2 text-on-surface-variant uppercase">Lead details</h2>
          <dl>
            <KV label="Stage">{stage?.name ?? "—"}</KV>
            <KV label="In stage since">{timeAgo(c.stage_changed_at)}</KV>
            <KV label="Platform">{c.platform}</KV>
            <KV label="Niche">{c.niche ?? "—"}</KV>
            <KV label="Email">{c.email ? <a className="text-primary" href={`mailto:${c.email}`}>{c.email}</a> : "—"}</KV>
            <KV label="Source">{c.source_tool ?? "—"}</KV>
            <KV label="Preferred contact">{c.preferred_contact.length ? c.preferred_contact.join(", ") : "—"}</KV>
            <KV label="Last DM">{c.last_contacted_at ? formatDate(c.last_contacted_at, settings.timezone, true) : "Never"}</KV>
            <KV label="Closed">{c.closed_at ? formatDate(c.closed_at, settings.timezone) : "—"}</KV>
            <KV label="Earned (all time)">{formatMoney(bal?.earned_cents ?? 0, cur)}</KV>
            <KV label="Received">{formatMoney(bal?.received_cents ?? 0, cur)}</KV>
            {(untagged ?? []).length > 0 && <KV label="Received, no deal">{formatMoney((untagged ?? []).reduce((a, p) => a + Number(p.amount_cents), 0), cur)}</KV>}
            {c.airtable_id && <KV label="Airtable">{c.airtable_table}</KV>}
          </dl>
        </Card>
      </div>
    </div>
  );
}
