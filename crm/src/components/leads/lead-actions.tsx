"use client";
import { useState, useTransition } from "react";
import { Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";
import { logDm, deleteCreator } from "@/app/(app)/leads/actions";

export function LogDmButton({ creatorId }: { creatorId: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen} title="Log a DM" description="Marks the lead as contacted now and reschedules auto follow-ups."
      trigger={<Button size="sm"><Send className="size-4" />Log DM</Button>}>
      <Field label="What did you send? (optional)"><Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="text" onClick={() => setOpen(false)}>Cancel</Button>
        <Button disabled={pending} onClick={() => start(async () => { await logDm(creatorId, note || undefined); setNote(""); setOpen(false); })}>{pending ? "Saving…" : "Log DM"}</Button>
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
