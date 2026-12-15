"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { formObject, zodErrors } from "@/lib/forms";
import { toCents, formatMoney } from "@/lib/money";
import { saleStatus } from "@/lib/sales";
import { isRealDate, localInputToIso } from "@/lib/dates";
import { localDay } from "@/lib/dashboard";
import { logActivity } from "@/lib/activity";
import type { ActionResult } from "@/lib/types";

const money = (label: string, required = false) => z.string().optional().transform((v, ctx) => {
  if (v === undefined) { if (required) { ctx.addIssue({ code: "custom", message: `Enter ${label}` }); return z.NEVER; } return 0; }
  const c = toCents(v);
  if (c === null) {
    const tooBig = /^\$?[\d,\s]+(\.\d+)?$/.test(v.trim());
    ctx.addIssue({ code: "custom", message: tooBig ? `That's too large for ${label}` : "Use a positive amount, like 97.00" });
    return z.NEVER;
  }
  return c;
});
const date = z.string({ error: "Pick a date" }).refine(isRealDate, "Pick a real date");
const uuid = (msg: string) => z.string({ error: msg }).uuid(msg);

const saleSchema = z.object({
  creator_id: uuid("Pick a creator"), deal_id: z.string().uuid().optional(), occurred_on: date,
  gross: money("the amount", true), fees: money("fees"), tax: money("tax"), refunded: money("refunds"), note: z.string().max(500, "Keep it under 500 characters").optional(),
}).superRefine((d, ctx) => {
  if (d.gross <= 0) ctx.addIssue({ code: "custom", path: ["gross"], message: "Amount must be more than 0" });
  if (d.fees + d.tax > d.gross) ctx.addIssue({ code: "custom", path: ["fees"], message: "Fees + tax can't exceed the sale" });
  if (d.refunded > d.gross) ctx.addIssue({ code: "custom", path: ["refunded"], message: "Refund can't exceed the sale" });
});

export async function addSale(_: unknown, form: FormData): Promise<ActionResult> {
  const { sb, settings } = await requireUser();
  const parsed = saleSchema.safeParse(formObject(form));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  if (d.occurred_on > localDay(new Date(), settings.timezone)) return { error: "Please fix the highlighted fields.", fieldErrors: { occurred_on: "A sale can't be in the future" } };
  let pct = settings.default_share_pct;
  if (d.deal_id) {
    const { data: deal } = await sb.from("deals").select("share_pct, creator_id").eq("id", d.deal_id).single();
    if (!deal || deal.creator_id !== d.creator_id) return { error: "That deal belongs to another creator.", fieldErrors: { deal_id: "Wrong creator" } };
    pct = deal.share_pct;
  }
  const { data, error } = await sb.from("sales").insert({
    creator_id: d.creator_id, deal_id: d.deal_id ?? null, source: "manual", occurred_at: localInputToIso(`${d.occurred_on}T12:00`, settings.timezone)!, // noon on that day in your timezone
    currency: settings.currency, gross_cents: d.gross, fees_cents: d.fees, tax_cents: d.tax, refunded_cents: d.refunded,
    status: saleStatus(d.gross, d.refunded), share_pct: pct, note: d.note ?? null,
  }).select("share_cents, net_cents").single();
  if (error) return { error: error.message.includes("creator not found") ? "That creator no longer exists." : error.message };
  const { data: c } = await sb.from("creators").select("name").eq("id", d.creator_id).single();
  await logActivity(sb, { type: "sale.created", title: "Sale recorded", detail: `${c?.name} · your share ${formatMoney(data.share_cents, settings.currency)}`, amount_cents: data.net_cents, creator_id: d.creator_id });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function assignSaleDeal(saleId: string, dealId: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const [{ data: sale }, { data: deal }] = await Promise.all([
    sb.from("sales").select("creator_id").eq("id", saleId).single(),
    sb.from("deals").select("creator_id, share_pct").eq("id", dealId).single(),
  ]);
  if (!sale || !deal) return { error: "That sale or deal no longer exists." };
  if (sale.creator_id !== deal.creator_id) return { error: "Deal doesn't belong to this sale's creator." };
  await sb.from("sales").update({ deal_id: dealId, share_pct: deal.share_pct }).eq("id", saleId);
  revalidatePath("/", "layout");
  return { ok: true };
}

const paySchema = z.object({ creator_id: uuid("Pick a creator"), deal_id: z.string().uuid().optional(), amount: money("the amount", true), received_on: date, method: z.string().max(40, "Keep it under 40 characters").optional(), note: z.string().max(500, "Keep it under 500 characters").optional() })
  .refine((d) => d.amount > 0, { path: ["amount"], message: "Amount must be more than 0" });

export async function recordPayment(_: unknown, form: FormData): Promise<ActionResult> {
  const { sb, settings } = await requireUser();
  const parsed = paySchema.safeParse(formObject(form));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  if (d.received_on > localDay(new Date(), settings.timezone)) return { error: "Please fix the highlighted fields.", fieldErrors: { received_on: "Can't be in the future" } };
  if (d.deal_id) {
    const { data: deal } = await sb.from("deals").select("creator_id").eq("id", d.deal_id).maybeSingle();
    if (!deal || deal.creator_id !== d.creator_id) return { error: "That deal belongs to another creator.", fieldErrors: { deal_id: "Wrong creator" } };
  }
  const { error } = await sb.from("creator_payments").insert({ creator_id: d.creator_id, deal_id: d.deal_id ?? null, amount_cents: d.amount, received_on: d.received_on, method: d.method ?? null, note: d.note ?? null });
  if (error) return { error: error.message.includes("another creator") ? "That deal belongs to another creator." : error.message.includes("not found") ? "Creator or deal not found." : error.message };
  const { data: c } = await sb.from("creators").select("name").eq("id", d.creator_id).single();
  await logActivity(sb, { type: "payment.received", title: "Payment received", detail: `${c?.name} paid ${formatMoney(d.amount, settings.currency)}`, amount_cents: d.amount, creator_id: d.creator_id });
  revalidatePath("/", "layout");
  return { ok: true };
}

const expSchema = z.object({ payee: z.string({ error: "Who did you pay?" }).min(1, "Who did you pay?").max(120, "Keep it under 120 characters"), category: z.enum(["closer", "percentage", "tools", "other"]), amount: money("the amount", true), paid_on: date, creator_id: z.string().uuid().optional(), note: z.string().max(500, "Keep it under 500 characters").optional() })
  .refine((d) => d.amount > 0, { path: ["amount"], message: "Amount must be more than 0" });

export async function addExpense(_: unknown, form: FormData): Promise<ActionResult> {
  const { sb, settings } = await requireUser();
  const parsed = expSchema.safeParse(formObject(form));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  if (d.paid_on > localDay(new Date(), settings.timezone)) return { error: "Please fix the highlighted fields.", fieldErrors: { paid_on: "Can't be in the future" } };
  const { error } = await sb.from("expenses").insert({ payee: d.payee, category: d.category, amount_cents: d.amount, paid_on: d.paid_on, creator_id: d.creator_id ?? null, note: d.note ?? null });
  if (error) return { error: error.message };
  await logActivity(sb, { type: "expense.created", title: "Expense", detail: `${d.payee} · ${formatMoney(d.amount, settings.currency)}`, amount_cents: d.amount, creator_id: d.creator_id ?? null });
  revalidatePath("/", "layout");
  return { ok: true };
}

const TABLES = { sale: "sales", payment: "creator_payments", expense: "expenses" } as const;
export async function deleteRow(kind: keyof typeof TABLES, id: string): Promise<ActionResult> {
  if (!Object.hasOwn(TABLES, kind)) return { error: "bad kind" };
  const { sb } = await requireUser();
  const { error } = await sb.from(TABLES[kind]).delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}
