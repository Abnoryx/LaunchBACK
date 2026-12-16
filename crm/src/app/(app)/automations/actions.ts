"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { formObject, zodErrors, optNum } from "@/lib/forms";
import type { ActionResult } from "@/lib/types";

const uuid = z.string().uuid("Pick a stage").optional();
const schema = z.object({
  name: z.string({ error: "Name it" }).min(1, "Name it").max(80, "Keep it under 80 characters"),
  trigger: z.enum(["stage", "sale", "deal", "reply", "quiet"], { error: "Pick when it runs" }),
  trigger_stage_id: uuid,
  trigger_days: optNum(1, 60, "Days", { int: true }),
  action: z.enum(["follow_up", "move_stage", "note"], { error: "Pick what it does" }),
  action_stage_id: uuid,
  action_text: z.string().max(500, "Keep it under 500 characters").optional(),
  action_days: optNum(0, 60, "Days", { int: true }),
}).superRefine((v, ctx) => {
  if (v.trigger === "stage" && !v.trigger_stage_id) ctx.addIssue({ code: "custom", path: ["trigger_stage_id"], message: "Pick the stage" });
  if (v.trigger === "quiet" && v.trigger_days == null) ctx.addIssue({ code: "custom", path: ["trigger_days"], message: "How many days quiet?" });
  if (v.action === "move_stage" && !v.action_stage_id) ctx.addIssue({ code: "custom", path: ["action_stage_id"], message: "Pick the stage" });
  if (v.action !== "move_stage" && !v.action_text) ctx.addIssue({ code: "custom", path: ["action_text"], message: v.action === "note" ? "Write the note" : "Name the follow-up" });
  if (v.trigger === "stage" && v.action === "move_stage" && v.trigger_stage_id === v.action_stage_id) ctx.addIssue({ code: "custom", path: ["action_stage_id"], message: "Pick a different stage" });
});

export async function saveAutomation(_: unknown, form: FormData): Promise<ActionResult> {
  const o = formObject(form);
  const p = schema.safeParse(o);
  if (!p.success) return zodErrors(p.error);
  const d = p.data;
  const row = {
    name: d.name, trigger: d.trigger, action: d.action,
    trigger_stage_id: d.trigger === "stage" ? d.trigger_stage_id : null, trigger_days: d.trigger === "quiet" ? d.trigger_days : null,
    action_stage_id: d.action === "move_stage" ? d.action_stage_id : null, action_text: d.action === "move_stage" ? null : d.action_text,
    action_days: d.action === "follow_up" ? d.action_days ?? 0 : null,
  };
  const { sb } = await requireUser();
  const res = o.id ? await sb.from("automations").update(row).eq("id", o.id).select("id") : await sb.from("automations").insert(row).select("id");
  if (res.error) return { error: res.error.message.includes("stage not found") ? "That stage no longer exists." : res.error.message };
  if (!res.data?.length) return { error: "That automation no longer exists." };
  revalidatePath("/automations");
  return { ok: true };
}

export async function toggleAutomation(id: string, enabled: boolean): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { data } = await sb.from("automations").update({ enabled }).eq("id", id).select("id");
  if (!data?.length) return { error: "That automation no longer exists." };
  revalidatePath("/automations");
  return { ok: true };
}

export async function deleteAutomation(id: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { error } = await sb.from("automations").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/automations");
  return { ok: true };
}
