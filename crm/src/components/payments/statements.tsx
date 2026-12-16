"use client";
import { useState, useTransition } from "react";
import { Check, Copy, FileStack } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Select, FormError } from "@/components/ui/field";
import { freezeMonth, setStatementStatus } from "@/app/(app)/payments/statement-actions";

export function FreezeButton({ label }: { label: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="tonal" disabled={pending} onClick={() => start(async () => {
        const r = await freezeMonth();
        setMsg(r.error ? { err: r.error } : { ok: `${r.frozen} statement${r.frozen === 1 ? "" : "s"} ready${r.kept ? `, ${r.kept} already sent left as they were` : ""}.` });
      })}><FileStack className="size-4" />{pending ? "Working…" : label}</Button>
      {msg.ok && <p role="status" className="body-sm text-primary">{msg.ok}</p>}
      <FormError message={msg.err} />
    </div>
  );
}

export function StatusPicker({ id, value, name }: { id: string; value: string; name: string }) {
  const [pending, start] = useTransition();
  const [v, setV] = useState(value);
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="flex flex-col gap-1">
      <Select aria-label={`Status of ${name}'s statement`} value={v} disabled={pending} className="h-9 w-32" onChange={(e) => {
        const next = e.target.value, prev = v; setV(next);
        start(async () => { const r = await setStatementStatus(id, next); if (r.error) { setV(prev); setErr(r.error); } else setErr(null); });
      }}>
        <option value="draft">Draft</option><option value="sent">Sent</option><option value="paid">Paid</option><option value="disputed">Disputed</option>
      </Select>
      {err && <span role="alert" className="body-sm text-error">{err}</span>}
    </span>
  );
}

export function CopyDm({ text, name }: { text: string; name: string }) {
  const [done, setDone] = useState(false);
  return <IconButton label={`Copy DM summary for ${name}`} onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true), () => setDone(false))}>{done ? <Check className="size-4 text-primary" /> : <Copy className="size-4" />}</IconButton>;
}

export function PrintButton() {
  return <Button variant="tonal" className="print:hidden" onClick={() => window.print()}>Print or save as PDF</Button>;
}
