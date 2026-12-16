"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Plus, Trash2, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { Button, SubmitButton, IconButton } from "@/components/ui/button";
import { Field, Input, Select, Textarea, FormError } from "@/components/ui/field";
import { ActionForm } from "@/components/ui/action-form";
import { addSale, recordPayment, addExpense, deleteRow, assignSaleDeal } from "@/app/(app)/payments/actions";
import type { ActionResult } from "@/lib/types";

type Opt = { id: string; name: string };
type DealOpt = { id: string; name: string; creator_id: string; share_pct: number };

function useDialogAction(fn: (s: ActionResult, f: FormData) => Promise<ActionResult>) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult, FormData>(fn, {});
  useEffect(() => { if (state.ok) setOpen(false); }, [state]);
  return { open, setOpen, state, action, pending, fe: state.fieldErrors ?? {} };
}

/** `today` is the workspace's local date (YYYY-MM-DD), so the default isn't the browser's or UTC's day. */
export function SaleDialog({ creators, deals, today }: { creators: Opt[]; deals: DealOpt[]; today: string }) {
  const d = useDialogAction(addSale);
  const [creator, setCreator] = useState("");
  const mine = deals.filter((x) => x.creator_id === creator);
  return (
    <Dialog open={d.open} onOpenChange={d.setOpen} title="Add a sale" description="For sales not coming in through Whop. Your share is calculated on net."
      trigger={<Button><Plus className="size-5" />Add sale</Button>}>
      <ActionForm action={d.action} pending={d.pending} className="grid grid-cols-2 gap-3">
        <Field label="Creator *" error={d.fe.creator_id} className="col-span-2"><Select name="creator_id" value={creator} onChange={(e) => setCreator(e.target.value)} aria-invalid={!!d.fe.creator_id}><option value="">Choose…</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Deal" error={d.fe.deal_id} className="col-span-2" hint={creator && !mine.length ? "No deal for this creator, so your default % is used" : undefined}>
          <Select name="deal_id" disabled={!mine.length} key={creator}>{mine.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.share_pct}%)</option>)}{!mine.length && <option value="">—</option>}</Select>
        </Field>
        <Field label="Date *" error={d.fe.occurred_on}><Input name="occurred_on" type="date" defaultValue={today} /></Field>
        <Field label="Sale amount *" error={d.fe.gross}><Input name="gross" inputMode="decimal" placeholder="97.00" aria-invalid={!!d.fe.gross} /></Field>
        <Field label="Platform fees" error={d.fe.fees}><Input name="fees" inputMode="decimal" placeholder="0.00" aria-invalid={!!d.fe.fees} /></Field>
        <Field label="Tax" error={d.fe.tax}><Input name="tax" inputMode="decimal" placeholder="0.00" /></Field>
        <Field label="Refunded" error={d.fe.refunded}><Input name="refunded" inputMode="decimal" placeholder="0.00" aria-invalid={!!d.fe.refunded} /></Field>
        <Field label="Note" className="col-span-2"><Input name="note" /></Field>
        <div className="col-span-2"><FormError message={d.state.error} /></div>
        <div className="col-span-2 flex justify-end gap-2"><Button type="button" variant="text" onClick={() => d.setOpen(false)}>Cancel</Button><SubmitButton pendingText="Saving…">Add sale</SubmitButton></div>
      </ActionForm>
    </Dialog>
  );
}

export function PaymentDialog({ creators, deals, today, creatorId, suggested, label = "Record payment" }: { creators: Opt[]; deals: DealOpt[]; today: string; creatorId?: string; suggested?: string; label?: string }) {
  const d = useDialogAction(recordPayment);
  const [creator, setCreator] = useState(creatorId ?? "");
  const mine = deals.filter((x) => x.creator_id === creator);
  return (
    <Dialog open={d.open} onOpenChange={d.setOpen} title="Record a payment from a creator" description="Money a creator sent you toward their share."
      trigger={creatorId ? <Button variant="tonal" size="sm"><Wallet className="size-4" />{label}</Button> : <Button><Plus className="size-5" />{label}</Button>}>
      <ActionForm action={d.action} pending={d.pending} className="grid grid-cols-2 gap-3">
        <Field label="Creator *" error={d.fe.creator_id} className="col-span-2"><Select name="creator_id" value={creator} onChange={(e) => setCreator(e.target.value)} aria-invalid={!!d.fe.creator_id}><option value="">Choose…</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Amount *" error={d.fe.amount}><Input name="amount" inputMode="decimal" defaultValue={suggested} aria-invalid={!!d.fe.amount} /></Field>
        <Field label="Received on *" error={d.fe.received_on}><Input name="received_on" type="date" defaultValue={today} /></Field>
        <Field label="Method"><Select name="method" defaultValue="Whop payout"><option>Whop payout</option><option>Bank transfer</option><option>PayPal</option><option>Cash App</option><option>Wise</option><option>Other</option></Select></Field>
        <Field label="For deal"><Select name="deal_id" key={creator} defaultValue={mine.length === 1 ? mine[0].id : ""}><option value="">No specific deal</option>{mine.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
        <Field label="Note" className="col-span-2"><Input name="note" /></Field>
        <div className="col-span-2"><FormError message={d.state.error} /></div>
        <div className="col-span-2 flex justify-end gap-2"><Button type="button" variant="text" onClick={() => d.setOpen(false)}>Cancel</Button><SubmitButton pendingText="Saving…">Save payment</SubmitButton></div>
      </ActionForm>
    </Dialog>
  );
}

export function ExpenseDialog({ creators, today }: { creators: Opt[]; today: string }) {
  const d = useDialogAction(addExpense);
  return (
    <Dialog open={d.open} onOpenChange={d.setOpen} title="Add an expense" description="Closer commissions and % payouts you pay from your own card. Not taken out of creators' share."
      trigger={<Button><Plus className="size-5" />Add expense</Button>}>
      <ActionForm action={d.action} pending={d.pending} className="grid grid-cols-2 gap-3">
        <Field label="Paid to *" error={d.fe.payee} className="col-span-2"><Input name="payee" aria-invalid={!!d.fe.payee} /></Field>
        <Field label="Category"><Select name="category" defaultValue="closer"><option value="closer">Closer commission</option><option value="percentage">% payout</option><option value="tools">Tools</option><option value="other">Other</option></Select></Field>
        <Field label="Amount *" error={d.fe.amount}><Input name="amount" inputMode="decimal" aria-invalid={!!d.fe.amount} /></Field>
        <Field label="Paid on *" error={d.fe.paid_on}><Input name="paid_on" type="date" defaultValue={today} /></Field>
        <Field label="Related creator"><Select name="creator_id"><option value="">None</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Note" className="col-span-2"><Textarea name="note" rows={2} /></Field>
        <div className="col-span-2"><FormError message={d.state.error} /></div>
        <div className="col-span-2 flex justify-end gap-2"><Button type="button" variant="text" onClick={() => d.setOpen(false)}>Cancel</Button><SubmitButton pendingText="Saving…">Add expense</SubmitButton></div>
      </ActionForm>
    </Dialog>
  );
}

export function DeleteRow({ kind, id, label }: { kind: "sale" | "payment" | "expense"; id: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={setOpen} title={`Delete this ${kind}?`} description={label}
      trigger={<IconButton label={`Delete ${kind}: ${label}`}><Trash2 className="size-4" /></IconButton>}>
      <div className="flex justify-end gap-2"><Button variant="text" onClick={() => setOpen(false)}>Cancel</Button>
        <Button variant="danger" disabled={pending} onClick={() => start(async () => { const r = await deleteRow(kind, id); if (r.error) { setErr(r.error); return; } setOpen(false); router.refresh(); })}>{pending ? "Deleting…" : "Delete"}</Button></div>
      <FormError message={err} />
    </Dialog>
  );
}

export function AssignDeal({ saleId, deals }: { saleId: string; deals: DealOpt[] }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  if (!deals.length) return <span className="body-sm text-error">No deal for this creator yet</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <Select aria-label="Assign deal" disabled={pending} defaultValue="" className="h-9 w-44" onChange={(e) => e.target.value && start(async () => { const r = await assignSaleDeal(saleId, e.target.value); if (r.error) setErr(r.error); })}>
        <option value="">Assign deal…</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.share_pct}%)</option>)}
      </Select>{err && <span className="body-sm text-error">{err}</span>}
    </span>
  );
}
