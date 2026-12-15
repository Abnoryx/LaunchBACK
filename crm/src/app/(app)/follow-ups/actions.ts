"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { formObject, zodErrors } from "@/lib/forms";
import { localInputToIso, addDaysIso } from "@/lib/dates";
import { logActivity } from "@/lib/activity";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  title: z.string({ error: "Write what to do" }).min(1, "Write what to do").max(200, "Keep it under 200 characters"),
  due: z.string({ error: "Pick a date and time" }),
  creator_id: z.string().uuid().optional(),
});

export async function saveTask(id: string | null, _: unknown, form: FormData): Promise<ActionResult> {
  const { sb, settings } = await requireUser();
  const parsed = schema.safeParse(formObject(form));
  if (!parsed.success) return zodErrors(parsed.error);
  const due_at = localInputToIso(parsed.data.due, settings.timezone);
  if (!due_at) return { error: "Pick a valid date and time.", fieldErrors: { due: "Invalid date" } };
  const row = { title: parsed.data.title, due_at, creator_id: parsed.data.creator_id ?? null };
  const { data: saved, error } = id ? await sb.from("tasks").update(row).eq("id", id).select("id") : await sb.from("tasks").insert(row).select("id");
  if (error) return { error: error.message.includes("creator not found") ? "That lead no longer exists." : error.message };
  if (!saved?.length) return { error: "This follow-up no longer exists. It may have been deleted in another tab." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function completeTask(id: string, done = true): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { data: before } = await sb.from("tasks").select("done_at").eq("id", id).maybeSingle();
  if (!before) return { error: "That follow-up no longer exists." };
  if (!!before.done_at === done) return { ok: true }; // already in that state (double click, second tab)
  const { data, error } = await sb.from("tasks").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id).select("title, creator_id").single();
  if (error) return { error: error.message };
  // through logActivity so "follow-up done" also reaches Make, like every other event
  if (done) await logActivity(sb, { type: "task.done", title: "Follow-up done", detail: data.title, creator_id: data.creator_id });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function snoozeTask(id: string, days: number): Promise<ActionResult> {
  if (![1, 3, 7].includes(days)) return { error: "Bad snooze" };
  const { sb } = await requireUser();
  const { data } = await sb.from("tasks").select("due_at").eq("id", id).single();
  if (!data) return { error: "Not found" };
  const base = new Date(data.due_at) < new Date() ? new Date() : new Date(data.due_at);
  await sb.from("tasks").update({ due_at: addDaysIso(base, days) }).eq("id", id);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteTask(id: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  await sb.from("tasks").delete().eq("id", id);
  revalidatePath("/", "layout");
  return { ok: true };
}
