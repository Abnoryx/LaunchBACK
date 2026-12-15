"use client";
import { ActionForm } from "@/components/ui/action-form";
import { useActionState, useEffect, useState } from "react";
import { BellPlus, Pencil } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button, SubmitButton, IconButton } from "@/components/ui/button";
import { Field, Input, Select, FormError } from "@/components/ui/field";
import { saveTask } from "@/app/(app)/follow-ups/actions";
import type { ActionResult, Task } from "@/lib/types";

export function TaskDialog({ creatorId, creators, task, defaultDue, compact }: {
  creatorId?: string; creators?: { id: string; name: string }[]; task?: Task; defaultDue: string; compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveTask.bind(null, task?.id ?? null), {});
  useEffect(() => { if (state.ok) setOpen(false); }, [state]);
  const fe = state.fieldErrors ?? {};
  return (
    <Dialog open={open} onOpenChange={setOpen} title={task ? "Edit follow-up" : "Add follow-up"}
      trigger={task ? <IconButton label="Edit follow-up"><Pencil className="size-4" /></IconButton>
        : compact ? <Button variant="outlined" size="sm"><BellPlus className="size-4" />Follow-up</Button>
        : <Button><BellPlus className="size-5" />Add follow-up</Button>}>
      <ActionForm action={action} pending={pending} className="flex flex-col gap-3">
        <Field label="What to do *" error={fe.title}><Input name="title" defaultValue={task?.title ?? "Follow up on DM"} aria-invalid={!!fe.title} /></Field>
        <Field label="Due *" error={fe.due}><Input name="due" type="datetime-local" required defaultValue={defaultDue} aria-invalid={!!fe.due} /></Field>
        {creatorId ? <input type="hidden" name="creator_id" value={creatorId} />
          : creators && <Field label="Lead"><Select name="creator_id" defaultValue={task?.creator_id ?? ""}><option value="">No lead</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
        <FormError message={state.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="text" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
      </ActionForm>
    </Dialog>
  );
}
