"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { toggleStep, addOnboarding } from "@/app/(app)/deals/actions";

type Step = { id: string; title: string; done_at: string | null };

/** The creator's onboarding checklist on a deal card. */
export function Onboarding({ dealId, name, steps }: { dealId: string; name: string; steps: Step[] }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const done = steps.filter((s) => s.done_at).length;
  if (!steps.length) return <div><Button size="sm" variant="text" disabled={pending} onClick={() => start(async () => { const r = await addOnboarding(dealId); setErr(r.error ?? null); })}>Add onboarding checklist</Button><FormError message={err} /></div>;
  return (
    <div className="rounded-lg bg-surface p-3">
      <button type="button" className="flex w-full items-center justify-between label-lg" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>Onboarding {done}/{steps.length}</span><span className="body-sm text-primary">{open ? "Hide" : "Show"}</span>
      </button>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-highest" aria-hidden><div className="h-full bg-primary" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
      {open && (
        <ul className="mt-2 flex flex-col gap-1" aria-busy={pending}>
          {steps.map((s) => (
            <li key={s.id}><label className="flex items-start gap-2 body-md">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--md-primary)]" checked={!!s.done_at} disabled={pending} aria-label={`${s.title} (${name})`}
                onChange={(e) => { const v = e.target.checked; start(async () => { const r = await toggleStep(s.id, v); setErr(r.error ?? null); }); }} />
              <span className={s.done_at ? "text-on-surface-variant line-through" : ""}>{s.title}</span></label></li>
          ))}
        </ul>
      )}
      <FormError message={err} />
    </div>
  );
}
