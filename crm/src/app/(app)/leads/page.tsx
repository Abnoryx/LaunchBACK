import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Users, Search } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { autoSyncAirtable } from "@/lib/airtable-sync";
import { PageHeader, EmptyState, Avatar, ExportLink } from "@/components/ui/misc";
import { StageChip } from "@/components/ui/chip";
import { Input, Select } from "@/components/ui/field";
import { AutoSubmit } from "@/components/ui/auto-submit";
import { CreatorDialog } from "@/components/leads/creator-form";
import { compactNumber, formatDate, timeAgo } from "@/lib/utils";
import { formatPct } from "@/lib/money";
import type { Creator, Stage } from "@/lib/types";

export const metadata: Metadata = { title: "Leads" };
const PAGE = 50;
const SORTS: Record<string, { col: string; asc: boolean; label: string; nullsFirst?: boolean }> = {
  added: { col: "created_at", asc: false, label: "Newest" },
  score: { col: "lead_score", asc: false, label: "Lead score" },
  followers: { col: "followers", asc: false, label: "Followers" },
  contacted: { col: "last_contacted_at", asc: true, label: "Least recently contacted", nullsFirst: true }, // never contacted = least recent
  name: { col: "name", asc: true, label: "Name" },
};

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { sb, user, settings } = await requireUser();
  await autoSyncAirtable(sb, user.id, settings.airtable_base_id); // keep leads matching Airtable
  const { data: stagesData } = await sb.from("stages").select("*").order("position");
  const stages = (stagesData ?? []) as Stage[];
  const sort = SORTS[sp.sort ?? "added"] ?? SORTS.added;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q ?? "").replace(/[^\p{L}\p{N}\p{Extended_Pictographic}@._\s-]/gu, "").trim().slice(0, 60);
  const stageFilter = sp.stage === "open" || sp.stage === "all" || stages.some((s) => s.id === sp.stage) ? sp.stage! : "open";

  let query = sb.from("creators").select("*", { count: "exact" }).order(sort.col, { ascending: sort.asc, nullsFirst: sort.nullsFirst ?? false }).order("id").range((page - 1) * PAGE, page * PAGE - 1);
  if (q) { const h = q.replace(/^@/, ""); query = query.or(`name.ilike.%${q}%,handle.ilike.%${h}%,niche.ilike.%${q}%`); }
  if (stageFilter === "open") query = query.in("stage_id", stages.filter((s) => s.kind === "open").map((s) => s.id));
  else if (stageFilter !== "all") query = query.eq("stage_id", stageFilter);
  const { data, count } = await query;
  if (page > 1 && !data?.length) {
    // past the last page (old link, or the last lead on it was deleted): go to the real last page
    let c = sb.from("creators").select("id", { count: "exact", head: true });
    if (q) { const h = q.replace(/^@/, ""); c = c.or(`name.ilike.%${q}%,handle.ilike.%${h}%,niche.ilike.%${q}%`); }
    if (stageFilter === "open") c = c.in("stage_id", stages.filter((s) => s.kind === "open").map((s) => s.id));
    else if (stageFilter !== "all") c = c.eq("stage_id", stageFilter);
    const { count: n } = await c;
    const last = Math.max(1, Math.ceil((n ?? 0) / PAGE));
    redirect("/leads?" + new URLSearchParams({ ...(q && { q }), stage: stageFilter, sort: sp.sort ?? "added", ...(last > 1 && { page: String(last) }) }).toString());
  }
  const creators = (data ?? []) as Creator[];
  // the default view hides closed and lost leads; say so instead of "No leads yet" when some exist
  const { count: hidden } = !creators.length && !q && stageFilter === "open" ? await sb.from("creators").select("id", { count: "exact", head: true }) : { count: 0 };
  const ids = creators.map((c) => c.id);
  const { data: tasks } = ids.length ? await sb.from("tasks").select("creator_id, due_at").in("creator_id", ids).is("done_at", null).order("due_at") : { data: [] };
  const nextDue = new Map<string, string>();
  for (const t of tasks ?? []) if (t.creator_id && !nextDue.has(t.creator_id)) nextDue.set(t.creator_id, t.due_at);
  const stageById = new Map(stages.map((s) => [s.id, s]));
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (o: Record<string, string | number>) => "?" + new URLSearchParams({ ...(q && { q }), stage: stageFilter, sort: sp.sort ?? "added", ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) }).toString();

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader title="Leads" sub={`${total} ${total === 1 ? "creator" : "creators"}`} actions={<><ExportLink kind="leads" /><CreatorDialog stages={stages} /></>} />
      <form className="mb-4 flex flex-wrap items-center gap-2" role="search">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant" />
          <Input name="q" defaultValue={q} placeholder="Search name, @handle, niche" aria-label="Search leads" className="rounded-full pl-9" autoFocus={sp.focus === "search"} />
        </div>
        <Select name="stage" defaultValue={stageFilter} aria-label="Stage" className="w-auto rounded-full">
          <option value="open">Open stages</option><option value="all">All stages</option>
          {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select name="sort" defaultValue={sp.sort ?? "added"} aria-label="Sort" className="w-auto rounded-full">
          {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <AutoSubmit />
      </form>

      {creators.length === 0 ? (
        hidden ? (
          <EmptyState icon={<Users className="size-7" />} title="No open leads"
            body={`${hidden} ${hidden === 1 ? "lead is" : "leads are"} in a closed or lost stage, which this view hides.`}
            action={<Link href="/leads?stage=all" className="label-lg text-primary">Show all stages</Link>} />
        ) : <EmptyState icon={<Users className="size-7" />} title={q || stageFilter !== "open" ? "No leads match" : "No leads yet"}
          body={q || stageFilter !== "open" ? "Try another search or stage." : "Add your first creator, or import from Airtable in Settings."}
          action={q || stageFilter !== "open" ? <Link href="/leads" className="label-lg text-primary">Clear filters</Link> : <CreatorDialog stages={stages} />} />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl bg-surface-low md:block">
            <table className="w-full body-md">
              <thead className="text-left label-md text-on-surface-variant uppercase">
                <tr className="border-b border-outline-variant">
                  <th className="px-5 py-3 font-semibold">Lead</th><th className="px-3 font-semibold">Stage</th>
                  <th className="px-3 text-right font-semibold">Followers</th><th className="px-3 text-right font-semibold">Eng.</th>
                  <th className="px-3 text-right font-semibold">Score</th><th className="px-3 font-semibold">Niche</th>
                  <th className="px-3 font-semibold">Last DM</th><th className="px-5 font-semibold">Next follow-up</th>
                </tr>
              </thead>
              <tbody className="stagger">
                {creators.map((c) => {
                  const st = c.stage_id ? stageById.get(c.stage_id) : undefined; const due = nextDue.get(c.id);
                  return (
                    <tr key={c.id} className="relative border-b border-outline-variant/50 transition-colors last:border-0 hover:bg-surface-container">
                      <td className="px-5 py-2.5"><Link href={`/leads/${c.id}`} className="flex items-center gap-3 after:absolute after:inset-0 after:content-['']"><Avatar name={c.name} size={32} /><span className="min-w-0"><span className="block truncate font-semibold">{c.name}</span>{c.handle && <span className="body-sm text-on-surface-variant">@{c.handle}</span>}</span></Link></td>
                      <td className="px-3">{st ? <StageChip name={st.name} kind={st.kind} /> : "—"}</td>
                      <td className="px-3 text-right tabular-nums">{compactNumber(c.followers)}</td>
                      <td className="px-3 text-right tabular-nums">{formatPct(c.engagement_rate)}</td>
                      <td className="px-3 text-right tabular-nums">{c.lead_score ?? "—"}</td>
                      <td className="max-w-40 truncate px-3">{c.niche ?? "—"}</td>
                      <td className="px-3 text-on-surface-variant">{c.last_contacted_at ? timeAgo(c.last_contacted_at) : "Never"}</td>
                      <td className={`px-5 ${due && new Date(due) < new Date() ? "font-semibold text-error" : ""}`}>{due ? formatDate(due, settings.timezone) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="stagger flex flex-col gap-2 md:hidden">
            {creators.map((c) => {
              const st = c.stage_id ? stageById.get(c.stage_id) : undefined; const due = nextDue.get(c.id);
              return (
                <li key={c.id}><Link href={`/leads/${c.id}`} className="state flex items-center gap-3 rounded-xl bg-surface-low p-3">
                  <Avatar name={c.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{c.name}</p>
                    <p className="body-sm truncate text-on-surface-variant">{c.handle ? `@${c.handle} · ` : ""}{compactNumber(c.followers)} followers{due ? ` · follow up ${formatDate(due, settings.timezone)}` : ""}</p>
                  </div>
                  {st && <StageChip name={st.name} kind={st.kind} />}
                </Link></li>
              );
            })}
          </ul>
          {pages > 1 && (
            <nav className="mt-4 flex items-center justify-center gap-3" aria-label="Pagination">
              {page > 1 ? <Link className="label-lg text-primary" href={qs({ page: page - 1 })}>Previous</Link> : <span className="label-lg opacity-40">Previous</span>}
              <span className="body-md">Page {page} of {pages}</span>
              {page < pages ? <Link className="label-lg text-primary" href={qs({ page: page + 1 })}>Next</Link> : <span className="label-lg opacity-40">Next</span>}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
