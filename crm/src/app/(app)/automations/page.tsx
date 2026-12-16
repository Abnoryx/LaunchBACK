import type { Metadata } from "next";
import { Workflow } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/misc";
import { NewRule, RuleControls, type Rule } from "@/components/automations/automations";
import { TRIGGERS, ACTIONS } from "@/lib/automation-labels";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Automations" };

export default async function AutomationsPage() {
  const { sb } = await requireUser();
  const [{ data: rules }, { data: stages }] = await Promise.all([
    sb.from("automations").select("*").order("created_at"),
    sb.from("stages").select("id, name").order("position"),
  ]);
  const st = new Map((stages ?? []).map((s) => [s.id, s.name]));
  const list = (rules ?? []) as Rule[];
  const describe = (r: Rule) => {
    const when = r.trigger === "stage" ? `a lead enters ${st.get(r.trigger_stage_id!) ?? "a deleted stage"}` : r.trigger === "quiet" ? `a lead is quiet ${r.trigger_days} days after your DM` : TRIGGERS[r.trigger].toLowerCase();
    const then = r.action === "move_stage" ? `move them to ${st.get(r.action_stage_id!) ?? "a deleted stage"}` : r.action === "note" ? `add the note "${r.action_text}"` : `add the follow-up "${r.action_text}" due in ${r.action_days} day${r.action_days === 1 ? "" : "s"}`;
    return `When ${when}, ${then}.`;
  };
  return (
    <div className="mx-auto flex max-w-[960px] flex-col gap-4">
      <PageHeader title="Automations" sub="Simple rules that run by themselves. They can add follow-ups and notes or move a stage. They never send DMs." actions={<NewRule stages={stages ?? []} />} />
      {list.length === 0 ? <EmptyState icon={<Workflow className="size-7" />} title="No automations yet" body="For example: when a lead goes quiet for 3 days after your DM, add a follow-up to check in." /> : (
        <ul className="flex flex-col gap-2">
          {list.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-low p-4">
              <div className="min-w-0 flex-1">
                <p className={r.enabled ? "title-md" : "title-md text-on-surface-variant"}>{r.name}</p>
                <p className="body-md text-on-surface-variant">{describe(r)}</p>
                <p className="body-sm text-on-surface-variant">{r.runs ? `Ran ${r.runs} time${r.runs === 1 ? "" : "s"}, last ${timeAgo(r.last_run_at!)}` : "Hasn't run yet"} · {ACTIONS[r.action]}</p>
              </div>
              <RuleControls rule={r} stages={stages ?? []} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
