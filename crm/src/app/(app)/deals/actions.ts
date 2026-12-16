"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { formObject, zodErrors, optNum } from "@/lib/forms";
import { TIERS } from "@/lib/terms";
import { logActivity } from "@/lib/activity";
import { isRealDate } from "@/lib/dates";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  creator_id: z.string({ error: "Pick a creator" }).uuid("Pick a creator"),
  name: z.string({ error: "Name the product" }).min(1, "Name the product").max(120, "Keep it under 120 characters"),
  product_type: z.string().max(40, "Keep it under 40 characters").optional(),
  share_pct: z.string({ error: "Enter the % share" }).transform((v, ctx) => {
    const t = v.trim().replace(/\s*%$/, "");
    const n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; // plain numbers only: no "1e1", "0x1A" or "Infinity"
    if (!Number.isFinite(n) || n < 0 || n > 100) { ctx.addIssue({ code: "custom", message: "Share must be 0–100%" }); return z.NEVER; }
    return Math.round(n * 100) / 100;
  }),
  status: z.enum(["building", "live", "paused", "ended"]).default("building"),
  started_on: z.string().refine(isRealDate, "Pick a real date").optional(),
  whop_product_ids: z.string().optional().transform((v, ctx) => {
    const ids = (v ?? "").split(/[\s,]+/).filter(Boolean);
    if (ids.some((i) => !/^prod_[A-Za-z0-9]+$/.test(i))) { ctx.addIssue({ code: "custom", message: "Whop product ids look like prod_XXXX" }); return z.NEVER; }
    return [...new Set(ids)];
  }),
  notes: z.string().max(5000, "Keep it under 5,000 characters").optional(),
  rate_tier: z.enum(["founding", "standard", "custom"], { error: "Pick a tier" }).default("custom"),
  buyout_multiple: optNum(0, 20, "Buyout multiple"),
  buyout_after_months: optNum(0, 120, "Months", { int: true }),
  noncompete_months: optNum(0, 60, "Months", { int: true }),
  ended_on: z.string().refine(isRealDate, "Pick a real date").optional(),
  hours_logged: optNum(0, 100000, "Hours"),
}).transform((d) => ({ ...d, share_pct: d.rate_tier === "custom" ? d.share_pct : TIERS[d.rate_tier] }));

export async function saveDeal(id: string | null, _: unknown, form: FormData): Promise<ActionResult> {
  const { sb } = await requireUser();
  const parsed = schema.safeParse(formObject(form));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const row = { ...d, product_type: d.product_type ?? null, started_on: d.started_on ?? null, notes: d.notes ?? null,
    buyout_multiple: d.buyout_multiple ?? 3, buyout_after_months: d.buyout_after_months ?? 12, noncompete_months: d.noncompete_months ?? 6, hours_logged: d.hours_logged ?? 0,
    ended_on: d.status === "ended" ? d.ended_on : null };
  if (row.ended_on === undefined) delete row.ended_on; // ended with no date: keep the saved one, or the database stamps today
  if (id) {
    // a deal stays with the creator it was made for: its sales and payments belong to that creator
    const { creator_id: creatorId, ...changes } = row;
    const { data: before } = await sb.from("deals").select("creator_id").eq("id", id).maybeSingle();
    if (!before) return { error: "That deal no longer exists." };
    if (before.creator_id !== creatorId) return { error: "A deal can't move to another creator. Create a new deal instead.", fieldErrors: { creator_id: "Can't change" } };
    const { error } = await sb.from("deals").update(changes).eq("id", id);
    if (error) return { error: error.message };
  } else {
    const { data, error } = await sb.from("deals").insert(row).select("id").single();
    if (error) return { error: error.message.includes("creator not found") ? "Creator not found." : error.message };
    const { data: c } = await sb.from("creators").select("name, stage_id, stages(kind)").eq("id", d.creator_id).single<{ name: string; stage_id: string; stages: { kind: string } | null }>();
    await logActivity(sb, { type: "deal.created", title: "Deal created", detail: `${c?.name} · ${d.name} · ${d.share_pct}%`, creator_id: d.creator_id });
    // a deal means they said yes: move an open lead to the first won stage
    if (c && c.stages?.kind !== "won" && form.get("mark_closed") === "on") {
      const { data: won } = await sb.from("stages").select("id").eq("kind", "won").order("position").limit(1).maybeSingle();
      if (won) {
        const { moveStage } = await import("../leads/actions");
        await moveStage(d.creator_id, won.id);
      }
    }
    revalidatePath("/", "layout");
    return { ok: true, id: data.id };
  }
  revalidatePath("/", "layout");
  return { ok: true, id: id! };
}

export async function deleteDeal(id: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { count } = await sb.from("sales").select("id", { count: "exact", head: true }).eq("deal_id", id);
  if (count) return { error: `This deal has ${count} sale${count === 1 ? "" : "s"}. Set it to "ended" instead.` };
  await sb.from("deals").delete().eq("id", id);
  revalidatePath("/", "layout");
  return { ok: true };
}
