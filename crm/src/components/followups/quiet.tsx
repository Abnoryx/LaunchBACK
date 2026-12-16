import Link from "next/link";
import { MessageCircleOff } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { selectAll } from "@/lib/supabase/paging";
import { BUCKETS, quietBoard, replyRates, type Dm } from "@/lib/quiet";
import { cn } from "@/lib/utils";

const LABEL: Record<number, string> = { 1: "1+ day", 3: "3+ days", 7: "1+ week", 30: "30+ days" };
const pct = (r: { sent: number; replied: number }) => `${Math.round((r.replied / r.sent) * 100)}%`;

/** Server component: creators whose last DM was yours, and reply rates per opener and niche. */
export async function GoneQuiet({ sb }: { sb: SupabaseClient }) {
  const [{ data: dms }, { data: creators }, { data: templates }] = await Promise.all([
    selectAll<Dm>((f, t) => sb.from("activities").select("creator_id, type, created_at, template_id").in("type", ["dm.sent", "dm.received"]).order("id").range(f, t)),
    selectAll<{ id: string; name: string; handle: string | null; niche: string | null; stages: unknown }>((f, t) => sb.from("creators").select("id, name, handle, niche, stages(kind)").order("id").range(f, t)),
    sb.from("templates").select("id, name"),
  ]);
  const byId = new Map(creators.map((c) => [c.id, c]));
  const open = new Set(creators.filter((c) => ((c.stages as { kind: string } | null)?.kind ?? "open") === "open").map((c) => c.id));
  const board = quietBoard(dms, open, new Date());
  const rates = replyRates(dms, new Map(creators.map((c) => [c.id, c.niche])));
  const tName = new Map((templates ?? []).map((t) => [t.id, t.name]));
  const total = [...board.values()].reduce((a, g) => a + g.length, 0);
  const table = (title: string, m: Map<string, { sent: number; replied: number }>, name: (k: string) => string) => (
    <Card className="p-4">
      <h3 className="title-md mb-2">{title}</h3>
      {m.size === 0 ? <p className="body-sm text-on-surface-variant">No DMs logged yet.</p> : (
        <table className="w-full body-md"><thead><tr className="text-left text-on-surface-variant label-md"><th className="py-1 font-medium">Name</th><th className="py-1 text-right font-medium">Sent</th><th className="py-1 text-right font-medium">Replied</th><th className="py-1 text-right font-medium">Rate</th></tr></thead>
          <tbody>{[...m].sort((a, b) => b[1].replied / b[1].sent - a[1].replied / a[1].sent || b[1].sent - a[1].sent).map(([k, r]) => (
            <tr key={k} className="border-t border-outline-variant/60"><td className="py-1.5 pr-2">{name(k)}</td><td className="py-1.5 text-right tabular-nums">{r.sent}</td><td className="py-1.5 text-right tabular-nums">{r.replied}</td><td className="py-1.5 text-right tabular-nums font-semibold">{pct(r)}</td></tr>))}</tbody></table>
      )}
    </Card>
  );
  return (
    <div className="flex flex-col gap-4">
      <p className="body-sm text-on-surface-variant">Open leads where your DM was the last one. Log their reply (Log DM → They replied) to take them off.</p>
      {total === 0 ? <EmptyState icon={<MessageCircleOff className="size-7" />} title="Nobody has gone quiet" body="When a lead doesn't answer your DM for a day or more, they show up here." /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {[...BUCKETS].reverse().map((b) => { const g = board.get(b)!; return (
            <section key={b} aria-label={`Quiet ${LABEL[b]}`} className="flex flex-col gap-2 rounded-xl bg-surface-low p-3">
              <h2 className={cn("title-md", b >= 7 && "text-error")}>{LABEL[b]} <span className="body-md text-on-surface-variant">({g.length})</span></h2>
              <ul className="flex flex-col gap-1">{g.slice(0, 50).map((x) => { const c = byId.get(x.creator_id); return (
                <li key={x.creator_id} className="flex items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2"><Link href={`/leads/${x.creator_id}`} className="min-w-0 truncate body-md hover:underline">{c?.name}{c?.handle ? <span className="text-on-surface-variant"> @{c.handle}</span> : null}</Link><span className="shrink-0 body-sm text-on-surface-variant">{x.days}d</span></li>); })}
                {g.length > 50 && <li className="body-sm text-on-surface-variant">and {g.length - 50} more</li>}</ul>
            </section>); })}
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {table("Reply rate by opener", rates.opener, (k) => k === "none" ? "No opener picked" : tName.get(k) ?? "Deleted opener")}
        {table("Reply rate by niche", rates.niche, (k) => k)}
      </div>
    </div>
  );
}
