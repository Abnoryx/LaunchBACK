"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Dialog } from "./dialog";
import { Button, IconButton } from "./button";
import { FormError } from "./field";
import type { ActionResult } from "@/lib/types";

/** A trash button that asks in the app's own dialog (not the browser's popup), runs the action, then refreshes. */
export function ConfirmDelete({ label, title, body, run }: { label: string; title: string; body?: string; run: () => Promise<ActionResult> }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setErr(null); }} title={title} description={body}
      trigger={<IconButton label={label}><Trash2 className="size-4" /></IconButton>}>
      <FormError message={err} />
      <div className="mt-2 flex justify-end gap-2"><Button variant="text" onClick={() => setOpen(false)}>Cancel</Button>
        <Button variant="danger" disabled={pending} onClick={() => start(async () => { const r = await run(); if (r.error) { setErr(r.error); return; } setOpen(false); router.refresh(); })}>{pending ? "Deleting…" : "Delete"}</Button></div>
    </Dialog>
  );
}
