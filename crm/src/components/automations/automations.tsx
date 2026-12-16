"use client";
import { useActionState, useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button, IconButton, SubmitButton } from "@/components/ui/button";
import { Field, Input, Select, FormError } from "@/components/ui/field";
import { ActionForm } from "@/components/ui/action-form";
import { saveAutomation, toggleAutomation, deleteAutomation } from "@/app/(app)/automations/actions";
import type { ActionResult } from "@/lib/types";

export type Rule = { id: string; name: string; trigger: string; trigger_stage_id: string | null; trigger_days: number | null; action: string; action_stage_id: string | null; action_text: string | null; action_days: number | null; enabled: boolean; runs: number; last_run_at: string | null };
type Stage = { id: string; name: string };
export const TRIGGERS: Record<string, string> = { stage: "A lead enters a stage", reply: "A lead replies to a DM", quiet: "A lead goes quiet after your DM", deal: "A deal is created", sale: "A creator makes a sale" };
export const ACTIONS: Record<string, string> = { follow_up: "Add a follow-up", move_stage: "Move the lead to a stage", note: "Add a note to the timeline" };

export function RuleDialog({ rule, stages, trigger }: { rule?: Rule; stages: Stage[]; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [when, setWhen] = useState(rule?.trigger ?? "stage");
  const [what, setWhat] = useState(rule?.action ?? "follow_up");
  const [state, action, pending] = useActionState<ActionResult, FormData>(async (p, f) => { const r = await saveAutomation(p, f); if (r.ok) setOpen(false); return r; }, {});
  const fe = state.fieldErrors ?? {};
  const stageSelect = (name: string, value: string | null, err?: string) => (
    <Select name={name} defaultValue={value ?? ""} aria-invalid={!!err}><option value="">Pick a stage…</option>{stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
  );
  return (
    <Dialog open={open} onOpenChange={setOpen} title={rule ? "Edit automation" : "New automation"} description="When something happens, launchback does one thing for you. Automations never send DMs." trigger={trigger}>
      <ActionForm action={action} pending={pending} className="flex flex-col gap-3">
        {rule && <input type="hidden" name="id" value={rule.id} />}
        <Field label="Name" error={fe.name}><Input name="name" defaultValue={rule?.name} placeholder="e.g. Nudge after 3 quiet days" aria-invalid={!!fe.name} /></Field>
        <Field label="When" error={fe.trigger}><Select name="trigger" value={when} onChange={(e) => setWhen(e.target.value)}>{Object.entries(TRIGGERS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        {when === "stage" && <Field label="Stage" error={fe.trigger_stage_id}>{stageSelect("trigger_stage_id", rule?.trigger_stage_id ?? null, fe.trigger_stage_id)}</Field>}
        {when === "quiet" && <Field label="Quiet for (days)" error={fe.trigger_days} hint="Checked every night; runs once per quiet spell"><Input name="trigger_days" inputMode="numeric" defaultValue={String(rule?.trigger_days ?? 3)} aria-invalid={!!fe.trigger_days} /></Field>}
        <Field label="Then" error={fe.action}><Select name="action" value={what} onChange={(e) => setWhat(e.target.value)}>{Object.entries(ACTIONS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        {what === "move_stage" && <Field label="Move to" error={fe.action_stage_id}>{stageSelect("action_stage_id", rule?.action_stage_id ?? null, fe.action_stage_id)}</Field>}
        {what !== "move_stage" && <Field label={what === "note" ? "Note" : "Follow-up title"} error={fe.action_text}><Input name="action_text" defaultValue={rule?.action_text ?? ""} aria-invalid={!!fe.action_text} /></Field>}
        {what === "follow_up" && <Field label="Due in (days)" error={fe.action_days}><Input name="action_days" inputMode="numeric" defaultValue={String(rule?.action_days ?? 2)} aria-invalid={!!fe.action_days} /></Field>}
        <FormError message={state.error && !state.fieldErrors ? state.error : null} />
        <div className="flex justify-end gap-2"><Button type="button" variant="text" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
      </ActionForm>
    </Dialog>
  );
}

export function RuleControls({ rule, stages }: { rule: Rule; stages: Stage[] }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-1">
      <label className="flex items-center gap-2 body-sm"><input type="checkbox" className="size-5 accent-[var(--md-primary)]" checked={rule.enabled} disabled={pending} aria-label={`${rule.name} on`}
        onChange={(e) => { const v = e.target.checked; start(async () => { const r = await toggleAutomation(rule.id, v); setErr(r.error ?? null); }); }} />On</label>
      <RuleDialog rule={rule} stages={stages} trigger={<IconButton label={`Edit ${rule.name}`}><Pencil className="size-4" /></IconButton>} />
      <IconButton label={`Delete ${rule.name}`} disabled={pending} onClick={() => confirm(`Delete "${rule.name}"?`) && start(async () => { await deleteAutomation(rule.id); })}><Trash2 className="size-4" /></IconButton>
      {err && <span role="alert" className="body-sm text-error">{err}</span>}
    </span>
  );
}

export const NewRule = ({ stages }: { stages: Stage[] }) => <RuleDialog stages={stages} trigger={<Button><Plus className="size-5" />New automation</Button>} />;
