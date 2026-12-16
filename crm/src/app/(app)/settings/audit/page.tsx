import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, History } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { AUDIT_TABLES, auditIds, auditLines, auditName } from "@/lib/audit";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Audit log" };
const PAGE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ table?: string; before?: string }> }) {
  const sp = await searchParams;
  const { sb, user, settings } = await requireUser();
  const table = sp.table && sp.table in AUDIT_TABLES ? sp.table : undefined;
  const before = sp.before && /^\d+$/.test(sp.before) ? sp.before : undefined;
  let q = sb.from("audit_log").select("id, actor, table_name, row_id, action, changes, at").order("id", { ascending: false }).limit(PAGE + 1);
  if (table) q = q.eq("table_name", table);
  if (before) q = q.lt("id", before);
  const { data } = await q;
  const rows = (data ?? []).slice(0, PAGE);
  const more = (data ?? []).length > PAGE;
  // names for the stage, lead and deal ids in these changes, so no raw ids show
  const ids = auditIds(rows.map((r) => (r.changes ?? {}) as Record<string, unknown>));
  const names: Record<string, string> = {};
  if (ids.length) {
    const found = await Promise.all((["stages", "creators", "deals"] as const).map((t) => sb.from(t).select("id, name").in("id", ids)));
    for (const f of found) for (const x of (f.data ?? []) as { id: string; name: string }[]) names[x.id] = x.name;
  }
  const ctx = { tz: settings.timezone, names };
  const href = (o: { table?: string; before?: string }) => "/settings/audit?" + new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <div className="mx-auto flex max-w-[960px] flex-col gap-4">
      <Link href="/settings" className="inline-flex items-center gap-1 label-lg text-on-surface-variant"><ArrowLeft className="size-4" />Settings</Link>
      <PageHeader title="Audit log" sub="Every change to leads, deals, money, stages and follow-ups. It can't be edited." />
      <nav aria-label="Filter by type" className="flex gap-2 overflow-x-auto pb-1">
        {[["", "All"], ...Object.entries(AUDIT_TABLES)].map(([k, l]) => (
          <Link key={k} href={href({ table: k || undefined })} aria-current={(table ?? "") === k ? "page" : undefined}
            className={cn("state shrink-0 rounded-lg border px-3 py-1.5 label-lg", (table ?? "") === k ? "border-primary bg-secondary-container text-on-secondary-container" : "border-outline-variant text-on-surface-variant")}>{l}</Link>
        ))}
      </nav>
      {rows.length === 0 ? <EmptyState icon={<History className="size-7" />} title="Nothing logged yet" body="Changes show up here as soon as you, a sync or a webhook make them." /> : (
        <Card className="p-0">
          <ol className="divide-y divide-outline-variant">
            {rows.map((r) => {
              const ch = (r.changes ?? {}) as Record<string, unknown>; const name = auditName(ch);
              return (
                <li key={r.id} className="flex flex-col gap-1 px-4 py-3">
                  <p className="body-md"><span className="font-semibold">{AUDIT_TABLES[r.table_name] ?? r.table_name}{name ? ` · ${name}` : ""}</span> <span className="text-on-surface-variant">{r.action === "insert" ? "added" : r.action === "update" ? "changed" : "deleted"}</span>
                    {r.table_name === "creators" && r.action !== "delete" && r.row_id && <> · <Link className="text-primary" href={`/leads/${r.row_id}`}>Open</Link></>}</p>
                  <ul className="body-sm break-words text-on-surface-variant">{auditLines(r.action, ch, ctx).map((l) => <li key={l}>{l}</li>)}</ul>
                  <p className="body-sm text-on-surface-variant">{formatDate(r.at, settings.timezone, true)} · {r.actor === user.id ? "You" : r.actor ? "Another login" : "Automatic (sync, webhook or import)"}</p>
                </li>);
            })}
          </ol>
        </Card>
      )}
      {more && <Link className="self-start label-lg text-primary" href={href({ table, before: String(rows[rows.length - 1].id) })}>Older changes</Link>}
    </div>
  );
}
