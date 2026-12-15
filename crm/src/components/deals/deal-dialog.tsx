"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button, SubmitButton, IconButton } from "@/components/ui/button";
import { Field, Input, Select, Textarea, FormError } from "@/components/ui/field";
import { ActionForm } from "@/components/ui/action-form";
import { saveDeal, deleteDeal } from "@/app/(app)/deals/actions";
import type { ActionResult, Deal } from "@/lib/types";

const TYPES = ["Course", "Ebook / guide", "Templates", "Coaching program", "Community", "Membership", "Other"];

export function DealDialog({ creators, deal, defaultPct, initialCreator }: {
  creators: { id: string; name: string; won: boolean }[]; deal?: Deal; defaultPct: number; initialCreator?: string;
}) {
  const [open, setOpen] = useState(!!initialCreator && !deal);
  const [pct, setPct] = useState(String(deal?.share_pct ?? defaultPct));
  const [creator, setCreator] = useState(deal?.creator_id ?? initialCreator ?? "");
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveDeal.bind(null, deal?.id ?? null), {});
  const [delErr, setDelErr] = useState<string | null>(null);
  const [delPending, startDel] = useTransition();
  useEffect(() => { if (state.ok) setOpen(false); }, [state]);
  const fe = state.fieldErrors ?? {};
  const n = Number(pct);
  const warn = Number.isFinite(n) && pct !== "" && (n < 20 || n > 30) && n >= 0 && n <= 100;
  const selected = creators.find((c) => c.id === creator);
  return (
    <Dialog open={open} onOpenChange={setOpen} title={deal ? "Edit deal" : "New deal"} description="Your share is taken from net sales: after Whop fees, tax and refunds."
      trigger={deal ? <IconButton label={`Edit ${deal.name}`}><Pencil className="size-4" /></IconButton> : <Button><Plus className="size-5" />New deal</Button>}>
      {creators.length === 0 ? <p className="body-md">Add a lead first, then create their deal.</p> : (
      <ActionForm action={action} pending={pending} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Creator *" error={fe.creator_id} className="sm:col-span-2">
          <Select name="creator_id" value={creator} onChange={(e) => setCreator(e.target.value)} aria-invalid={!!fe.creator_id} disabled={!!deal}>
            <option value="">Choose…</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          {deal && <input type="hidden" name="creator_id" value={deal.creator_id} />}
        </Field>
        <Field label="Product name *" error={fe.name} className="sm:col-span-2"><Input name="name" defaultValue={deal?.name} placeholder="e.g. 30-day glute program" aria-invalid={!!fe.name} /></Field>
        <Field label="Type"><Select name="product_type" defaultValue={deal?.product_type ?? "Course"}>{TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
        <Field label="Your share (%) *" error={fe.share_pct} hint={warn ? "Outside your usual 20–30%" : "Of net sales"}>
          <Input name="share_pct" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} aria-invalid={!!fe.share_pct} className={warn ? "border-warning" : ""} />
        </Field>
        <Field label="Status"><Select name="status" defaultValue={deal?.status ?? "building"}><option value="building">Building</option><option value="live">Live</option><option value="paused">Paused</option><option value="ended">Ended</option></Select></Field>
        <Field label="Started" error={fe.started_on}><Input name="started_on" type="date" defaultValue={deal?.started_on ?? ""} /></Field>
        <Field label="Whop product ids" error={fe.whop_product_ids} hint="Matches incoming Whop sales to this deal" className="sm:col-span-2">
          <Input name="whop_product_ids" defaultValue={deal?.whop_product_ids.join(", ") ?? ""} placeholder="prod_abc123, prod_def456" aria-invalid={!!fe.whop_product_ids} />
        </Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea name="notes" defaultValue={deal?.notes ?? ""} /></Field>
        {!deal && selected && !selected.won && (
          <label className="flex items-center gap-3 body-md sm:col-span-2"><input type="checkbox" name="mark_closed" defaultChecked className="size-5 accent-[var(--md-primary)]" />Move {selected.name} to Closed</label>
        )}
        <div className="sm:col-span-2"><FormError message={state.error ?? delErr} /></div>
        <div className="flex items-center justify-end gap-2 sm:col-span-2">
          {deal && <Button type="button" variant="text" className="mr-auto text-error" disabled={delPending} onClick={() => startDel(async () => { const r = await deleteDeal(deal.id); if (r.error) setDelErr(r.error); else setOpen(false); })}><Trash2 className="size-4" />Delete</Button>}
          <Button type="button" variant="text" onClick={() => setOpen(false)}>Cancel</Button>
          <SubmitButton pendingText="Saving…">{deal ? "Save" : "Create deal"}</SubmitButton>
        </div>
      </ActionForm>)}
    </Dialog>
  );
}
