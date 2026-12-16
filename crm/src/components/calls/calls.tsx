"use client";
import { ActionForm } from "@/components/ui/action-form";
import { useActionState, useEffect, useState, useTransition } from "react";
import { PhoneCall, Pencil, CalendarPlus, Trash2, UserPlus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button, SubmitButton, IconButton } from "@/components/ui/button";
import { Field, Input, Select, Textarea, FormError } from "@/components/ui/field";
import { saveCall, setCallStatus, deleteCall, saveEvent, deleteEvent, addGuest, setGuest } from "@/app/(app)/calls/actions";
import type { ActionResult } from "@/lib/types";
import { CALL_LABEL, type Call } from "@/lib/calls";


export function CallDialog({ creatorId, creators, call, defaultWhen, compact }: {
  creatorId?: string; creators?: { id: string; name: string }[]; call?: Call & { when: string }; defaultWhen: string; compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveCall, {});
  useEffect(() => { if (state.ok) setOpen(false); }, [state]);
  const fe = state.fieldErrors ?? {};
  return (
    <Dialog open={open} onOpenChange={setOpen} title={call ? "Edit call" : "Book or log a call"}
      trigger={call ? <IconButton label="Edit call"><Pencil className="size-4" /></IconButton>
        : compact ? <Button variant="outlined" size="sm"><PhoneCall className="size-4" />Call</Button>
        : <Button><PhoneCall className="size-5" />Add call</Button>}>
      <ActionForm action={action} pending={pending} className="flex flex-col gap-3">
        {call && <input type="hidden" name="id" value={call.id} />}
        {creatorId ? <input type="hidden" name="creator_id" value={creatorId} />
          : <Field label="Lead *" error={fe.creator_id}><Select name="creator_id" defaultValue={call?.creator_id ?? ""} aria-invalid={!!fe.creator_id}><option value="">Pick a lead</option>{(creators ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
        <Field label="When *" error={fe.when}><Input name="when" type="datetime-local" required defaultValue={call?.when ?? defaultWhen} aria-invalid={!!fe.when} /></Field>
        <Field label="Status"><Select name="status" defaultValue={call?.status ?? "scheduled"}>{Object.entries(CALL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Minutes" error={fe.duration_min}><Input name="duration_min" inputMode="numeric" defaultValue={call?.duration_min ?? ""} aria-invalid={!!fe.duration_min} /></Field>
        <Field label="Notes" error={fe.notes}><Textarea name="notes" rows={3} defaultValue={call?.notes ?? ""} /></Field>
        <FormError message={state.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="text" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
      </ActionForm>
    </Dialog>
  );
}

function useRun() {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const run = (fn: () => Promise<ActionResult>) => start(async () => { const r = await fn(); setErr(r.error ?? null); });
  return { pending, err, run };
}

export function CallControls({ call }: { call: Call }) {
  const { pending, err, run } = useRun();
  return (
    <div className="flex flex-wrap items-center gap-1">
      {call.status === "scheduled" && <>
        <Button size="sm" variant="tonal" disabled={pending} onClick={() => run(() => setCallStatus(call.id, "done"))}>Happened</Button>
        <Button size="sm" variant="text" disabled={pending} onClick={() => run(() => setCallStatus(call.id, "no_show"))}>No-show</Button>
      </>}
      <IconButton label="Delete call" disabled={pending} onClick={() => { if (confirm("Delete this call?")) run(() => deleteCall(call.id)); }}><Trash2 className="size-4" /></IconButton>
      {err && <span role="alert" className="body-sm text-error">{err}</span>}
    </div>
  );
}

export type EventRow = { id: string; title: string; starts_at: string; link: string | null; notes: string | null };

export function EventDialog({ event, defaultWhen }: { event?: EventRow & { when: string }; defaultWhen: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveEvent, {});
  useEffect(() => { if (state.ok) setOpen(false); }, [state]);
  const fe = state.fieldErrors ?? {};
  return (
    <Dialog open={open} onOpenChange={setOpen} title={event ? "Edit event" : "New event"}
      trigger={event ? <IconButton label="Edit event"><Pencil className="size-4" /></IconButton> : <Button variant="outlined"><CalendarPlus className="size-5" />New event</Button>}>
      <ActionForm action={action} pending={pending} className="flex flex-col gap-3">
        {event && <input type="hidden" name="id" value={event.id} />}
        <Field label="Name *" error={fe.title}><Input name="title" defaultValue={event?.title ?? ""} placeholder="Live workshop" aria-invalid={!!fe.title} /></Field>
        <Field label="Starts *" error={fe.when}><Input name="when" type="datetime-local" required defaultValue={event?.when ?? defaultWhen} aria-invalid={!!fe.when} /></Field>
        <Field label="Link" error={fe.link} hint="The Zoom, Meet or live link"><Input name="link" type="url" defaultValue={event?.link ?? ""} aria-invalid={!!fe.link} /></Field>
        <Field label="Notes" error={fe.notes}><Textarea name="notes" rows={3} defaultValue={event?.notes ?? ""} /></Field>
        <FormError message={state.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="text" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
      </ActionForm>
    </Dialog>
  );
}

export function EventControls({ eventId, creators }: { eventId: string; creators: { id: string; name: string }[] }) {
  const { pending, err, run } = useRun();
  const [pick, setPick] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select aria-label="Invite a lead" value={pick} onChange={(e) => setPick(e.target.value)} className="max-w-56"><option value="">Invite a lead…</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
      <IconButton label="Add guest" disabled={!pick || pending} onClick={() => run(async () => { const r = await addGuest(eventId, pick); if (r.ok) setPick(""); return r; })}><UserPlus className="size-4" /></IconButton>
      <IconButton label="Delete event" disabled={pending} onClick={() => { if (confirm("Delete this event and its guest list?")) run(() => deleteEvent(eventId)); }}><Trash2 className="size-4" /></IconButton>
      {err && <span role="alert" className="body-sm text-error">{err}</span>}
    </div>
  );
}

export function GuestControls({ eventId, creatorId, status }: { eventId: string; creatorId: string; status: "invited" | "attended" | "no_show" }) {
  const { pending, run } = useRun();
  return (
    <Select aria-label="Guest status" disabled={pending} value={status} className="h-8 max-w-36"
      onChange={(e) => run(() => setGuest(eventId, creatorId, e.target.value as "invited"))}>
      <option value="invited">Invited</option><option value="attended">Came</option><option value="no_show">Didn&apos;t come</option><option value="remove">Remove</option>
    </Select>
  );
}
