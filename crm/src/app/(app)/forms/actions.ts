"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { formObject, zodErrors } from "@/lib/forms";
import { MAX_QUESTIONS } from "@/lib/forms-public";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  name: z.string({ error: "Name the form" }).min(1, "Name the form").max(80, "Keep it under 80 characters"),
  intro: z.string().max(1000, "Keep it under 1,000 characters").optional(),
  questions: z.string().optional().transform((v, ctx) => {
    const qs = (v ?? "").split(/\r?\n/).map((q) => q.trim()).filter(Boolean);
    if (qs.length > MAX_QUESTIONS) { ctx.addIssue({ code: "custom", message: `Up to ${MAX_QUESTIONS} questions` }); return z.NEVER; }
    if (qs.some((q) => q.length > 200)) { ctx.addIssue({ code: "custom", message: "Keep each question under 200 characters" }); return z.NEVER; }
    return qs;
  }),
  stage_id: z.string().uuid().optional(),
});

export async function saveForm(_: unknown, form: FormData): Promise<ActionResult> {
  const o = formObject(form);
  const p = schema.safeParse(o);
  if (!p.success) return zodErrors(p.error);
  const row = { name: p.data.name, intro: p.data.intro ?? null, questions: p.data.questions, stage_id: p.data.stage_id ?? null };
  const { sb } = await requireUser();
  const res = o.id ? await sb.from("forms").update(row).eq("id", o.id).select("id") : await sb.from("forms").insert(row).select("id");
  if (res.error) return { error: res.error.message.includes("stage not found") ? "That stage no longer exists." : res.error.message };
  if (!res.data?.length) return { error: "That form no longer exists." };
  revalidatePath("/forms");
  return { ok: true, id: res.data[0].id };
}

export async function setFormEnabled(id: string, enabled: boolean): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { data } = await sb.from("forms").update({ enabled }).eq("id", id).select("id");
  if (!data?.length) return { error: "That form no longer exists." };
  revalidatePath("/forms");
  return { ok: true };
}

/** Deletes the form and its answers. Leads it made stay. */
export async function deleteForm(id: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { data, error } = await sb.from("forms").delete().eq("id", id).select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "That form no longer exists." };
  revalidatePath("/forms");
  return { ok: true };
}

export async function deleteResponse(id: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { error } = await sb.from("form_responses").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/forms");
  return { ok: true };
}
