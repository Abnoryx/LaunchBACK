"use client";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { confirmProposal } from "@/app/(app)/ai/actions";

/** A change the AI suggested. Nothing happens until the owner presses Confirm. */
export function ConfirmProposal({ messageId, index, label, done }: { messageId: string; index: number; label: string; done: boolean }) {
  const [pending, start] = useTransition();
  const [ok, setOk] = useState(done);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-outline-variant px-3 py-2">
      <span className="min-w-0 flex-1 body-md">{label}</span>
      {ok ? <span className="flex items-center gap-1 label-lg text-primary"><Check className="size-4" />Done</span>
        : <Button size="sm" disabled={pending} onClick={() => start(async () => { const r = await confirmProposal(messageId, index); if (r.error) setErr(r.error); else setOk(true); })}>{pending ? "Working…" : "Confirm"}</Button>}
      {err && <p role="alert" className="w-full body-sm text-error">{err}</p>}
    </div>
  );
}
