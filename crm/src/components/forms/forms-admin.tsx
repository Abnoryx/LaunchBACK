"use client";
import { useActionState, useState, useTransition } from "react";
import { Check, Copy, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { Button, IconButton, SubmitButton } from "@/components/ui/button";
import { Field, Input, Select, Textarea, FormError } from "@/components/ui/field";
import { ActionForm } from "@/components/ui/action-form";
import { saveForm, setFormEnabled, deleteResponse, deleteForm } from "@/app/(app)/forms/actions";
import { ConfirmDelete } from "@/components/ui/confirm";
import type { ActionResult } from "@/lib/types";

export type FormRow = { id: string; name: string; intro: string | null; questions: string[]; stage_id: string | null; enabled: boolean };

export function FormDialog({ f, stages, trigger }: { f?: FormRow; stages: { id: string; name: string }[]; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionResult, FormData>(async (p, d) => { const r = await saveForm(p, d); if (r.ok) { setOpen(false); router.refresh(); } return r; }, {});
  const fe = state.fieldErrors ?? {};
  return (
    <Dialog open={open} onOpenChange={setOpen} title={f ? "Edit form" : "New form"} description="Every form asks for name, Instagram username, email, followers and niche. Add your own questions below." trigger={trigger}>
      <ActionForm action={action} pending={pending} className="flex flex-col gap-3">
        {f && <input type="hidden" name="id" value={f.id} />}
        <Field label="Title" error={fe.name}><Input name="name" defaultValue={f?.name} placeholder="e.g. Work with us" aria-invalid={!!fe.name} /></Field>
        <Field label="Intro (optional)" error={fe.intro}><Textarea name="intro" defaultValue={f?.intro ?? ""} aria-invalid={!!fe.intro} /></Field>
        <Field label="Extra questions, one per line" error={fe.questions} hint="Up to 10"><Textarea name="questions" rows={4} defaultValue={(f?.questions ?? []).join("\n")} aria-invalid={!!fe.questions} /></Field>
        <Field label="New leads go to"><Select name="stage_id" defaultValue={f?.stage_id ?? ""}><option value="">First open stage</option>{stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <FormError message={state.error && !state.fieldErrors ? state.error : null} />
        <div className="flex justify-end gap-2"><Button type="button" variant="text" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
      </ActionForm>
    </Dialog>
  );
}

export function FormControls({ f, url, stages }: { f: FormRow; url: string; stages: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  return (
    <span className="flex flex-wrap items-center gap-1">
      <IconButton label={`Copy link to ${f.name}`} onClick={() => navigator.clipboard?.writeText(url).then(() => setCopied(true), () => {})}>{copied ? <Check className="size-4 text-primary" /> : <Copy className="size-4" />}</IconButton>
      <FormDialog f={f} stages={stages} trigger={<IconButton label={`Edit ${f.name}`}><Pencil className="size-4" /></IconButton>} />
      <label className="flex items-center gap-2 body-sm"><input type="checkbox" className="size-5 accent-[var(--md-primary)]" checked={f.enabled} disabled={pending} aria-label={`${f.name} open`} onChange={(e) => { const v = e.target.checked; start(async () => { await setFormEnabled(f.id, v); router.refresh(); }); }} />Open</label>
      <ConfirmDelete label={`Delete ${f.name}`} title={`Delete ${f.name}?`} body="Its link stops working and its answers are deleted. Leads it made stay." run={() => deleteForm(f.id)} />
    </span>
  );
}

export function DeleteResponse({ id }: { id: string }) {
  return <ConfirmDelete label="Delete this answer" title="Delete this answer?" body="The lead it made stays." run={() => deleteResponse(id)} />;
}

export const NewForm = ({ stages }: { stages: { id: string; name: string }[] }) => <FormDialog stages={stages} trigger={<Button><Plus className="size-5" />New form</Button>} />;
