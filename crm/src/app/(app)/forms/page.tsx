import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/misc";
import { NewForm, FormControls, DeleteResponse, type FormRow } from "@/components/forms/forms-admin";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Forms" };

export default async function FormsPage() {
  const { sb } = await requireUser();
  const [{ data: forms }, { data: stages }, { data: responses }] = await Promise.all([
    sb.from("forms").select("id, name, intro, questions, stage_id, enabled").order("created_at"),
    sb.from("stages").select("id, name").order("position"),
    sb.from("form_responses").select("id, form_id, answers, completed_at, creator_id, updated_at").order("updated_at", { ascending: false }).limit(200),
  ]);
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const list = (forms ?? []) as FormRow[];
  return (
    <div className="mx-auto flex max-w-[960px] flex-col gap-4">
      <PageHeader title="Forms" sub="Application forms creators fill in from a link (bio, story, DM). Answers save as they type; a sent form adds or updates the lead." actions={<NewForm stages={stages ?? []} />} />
      {list.length === 0 ? <EmptyState icon={<ClipboardList className="size-7" />} title="No forms yet" body="Make one, copy its link and put it in your bio or send it in a DM." /> : list.map((f) => {
        const mine = (responses ?? []).filter((r) => r.form_id === f.id);
        const url = `${base}/f/${f.id}`;
        return (
          <section key={f.id} aria-label={f.name} className="flex flex-col gap-3 rounded-xl bg-surface-low p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1"><p className="title-md">{f.name}</p><p className="body-sm text-on-surface-variant break-all">{url}</p></div>
              <FormControls f={f} url={url} stages={stages ?? []} />
            </div>
            {mine.length === 0 ? <p className="body-sm text-on-surface-variant">No answers yet.</p> : (
              <ul className="flex flex-col divide-y divide-outline-variant rounded-lg bg-surface">
                {mine.map((r) => { const a = (r.answers ?? {}) as Record<string, string>; return (
                  <li key={r.id} className="flex items-start gap-2 px-3 py-2">
                    <div className="min-w-0 flex-1 body-md">
                      <p><span className="font-semibold">{a.name || "No name yet"}</span>{a.handle ? <span className="text-on-surface-variant"> @{a.handle.replace(/^@/, "")}</span> : null}</p>
                      <p className="body-sm text-on-surface-variant">{r.completed_at ? "Sent" : "Started, not sent"} · {timeAgo(r.updated_at)}{r.creator_id ? <> · <Link href={`/leads/${r.creator_id}`} className="text-primary">Open lead</Link></> : null}</p>
                      {f.questions.map((q, i) => a[`q${i}`] ? <p key={i} className="body-sm"><span className="text-on-surface-variant">{q}:</span> {a[`q${i}`]}</p> : null)}
                    </div>
                    <DeleteResponse id={r.id} />
                  </li>); })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
