"use client";
import { useState, useTransition } from "react";
import { Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea, Select, FormError } from "@/components/ui/field";
import { logDm, deleteCreator } from "@/app/(app)/leads/actions";

export function LogDmButton({ creatorId, openers = [] }: { creatorId: string; openers?: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [replied, setReplied] = useState(false);
  const [opener, setOpener] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen} title="Log a DM" description={replied ? "Adds their reply to the timeline and takes them off Gone quiet." : "Marks the lead as contacted now and reschedules auto follow-ups."}
      trigger={<Button size="sm"><Send className="size-4" />Log DM</Button>}>
      <fieldset className="mb-3 flex gap-4 body-md"><legend className="sr-only">Who wrote</legend>
        <label className="flex items-center gap-2"><input type="radio" name="dir" checked={!replied} onChange={() => setReplied(false)} className="size-4 accent-[var(--md-primary)]" />I sent a DM</label>
        <label className="flex items-center gap-2"><input type="radio" name="dir" checked={replied} onChange={() => setReplied(true)} className="size-4 accent-[var(--md-primary)]" />They replied</label>
      </fieldset>
      {!replied && openers.length > 0 && (
        <Field label="Opener used (optional)" hint="For reply rates per opener"><Select value={opener} onChange={(e) => setOpener(e.target.value)}><option value="">None / my own words</option>{openers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>
      )}
      <Field label={replied ? "What did they say? (optional)" : "What did you send? (optional)"} className="mt-3"><Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
      <FormError message={err} />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="text" onClick={() => setOpen(false)}>Cancel</Button>
        <Button disabled={pending} onClick={() => start(async () => { const r = await logDm(creatorId, note || undefined, { replied, templateId: opener || null }); if (r.error) { setErr(r.error); return; } setErr(null); setNote(""); setOpener(""); setReplied(false); setOpen(false); })}>{pending ? "Saving…" : replied ? "Log reply" : "Log DM"}</Button>
      </div>
    </Dialog>
  );
}

export function DeleteLeadButton({ creatorId, name }: { creatorId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen} title={`Delete ${name}?`} description="This also deletes their deals, sales, payments and follow-ups. This can't be undone."
      trigger={<Button variant="text" size="sm" className="text-error"><Trash2 className="size-4" />Delete</Button>}>
      <div className="flex justify-end gap-2">
        <Button variant="text" onClick={() => setOpen(false)}>Cancel</Button>
        <Button variant="danger" disabled={pending} onClick={() => start(() => deleteCreator(creatorId))}>{pending ? "Deleting…" : "Delete lead"}</Button>
      </div>
    </Dialog>
  );
}
