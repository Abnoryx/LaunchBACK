import type { Metadata } from "next";
import { selectAll } from "@/lib/supabase/paging";
import { requireUser } from "@/lib/supabase/server";
import { autoSyncAirtable } from "@/lib/airtable-sync";
import { PageHeader } from "@/components/ui/misc";
import { Board, type Card } from "@/components/pipeline/board";
import { CreatorDialog } from "@/components/leads/creator-form";
import type { Stage } from "@/lib/types";

export const metadata: Metadata = { title: "Pipeline" };

export default async function PipelinePage() {
  const { sb, user, settings } = await requireUser();
  await autoSyncAirtable(sb, user.id, settings.airtable_base_id); // keep leads matching Airtable
  const [{ data: stages }, { data: creators }, { data: tasks }] = await Promise.all([
    sb.from("stages").select("*").order("position"),
    selectAll((f, t) => sb.from("creators").select("id, name, handle, followers, lead_score, stage_id, stage_changed_at").order("stage_changed_at", { ascending: false }).order("id").range(f, t)),
    sb.from("tasks").select("creator_id, due_at").is("done_at", null).not("creator_id", "is", null).order("due_at"),
  ]);
  const next = new Map<string, string>();
  for (const t of tasks ?? []) if (!next.has(t.creator_id!)) next.set(t.creator_id!, t.due_at);
  const cards: Card[] = (creators ?? []).map((c) => ({ ...c, next_due: next.get(c.id) ?? null }));
  return (
    <div className="flex h-full flex-col">
      <PageHeader title="Pipeline" sub="Drag a card, or use its menu, to move a creator between stages." actions={<CreatorDialog stages={(stages ?? []) as Stage[]} />} />
      <Board stages={(stages ?? []) as Stage[]} cards={cards} tz={settings.timezone} />
    </div>
  );
}
