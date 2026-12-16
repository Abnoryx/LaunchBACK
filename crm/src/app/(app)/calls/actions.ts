"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { formObject, zodErrors, optNum } from "@/lib/forms";
import { localInputToIso } from "@/lib/dates";
import { logActivity } from "@/lib/activity";
import type { ActionResult } from "@/lib/types";
import { outcomeTooEarly } from "@/lib/calls";

const done = () => { revalidatePath("/calls"); revalidatePath("/", "layout"); };
const CALL_STATUS = ["scheduled", "done", "no_show", "cancelled"] as const;

const callSchema = z.object({
  creator_id: z.string({ error: "Pick a lead" }).uuid("Pick a lead"),
  when: z.string({ error: "Pick a time" }).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a time"),
  status: z.enum(CALL_STATUS).default("scheduled"),
  duration_min: optNum(0, 600, "Minutes", { int: true }),
  notes: z.string().max(2000, "Keep it under 2,000 characters").optional(),
});

export async function saveCall(_: unknown, form: FormData): Promise<ActionResult> {
  const o = formObject(form);
  const p = callSchema.safeParse(o);
  if (!p.success) return zodErrors(p.error);
  const { sb, settings } = await requireUser();
  const at = localInputToIso(p.data.when, settings.timezone);
  if (!at) return { error: "Please fix the highlighted fields.", fieldErrors: { when: "Pick a real date and time" } };
  if (outcomeTooEarly(p.data.status, at)) return { error: "Please fix the highlighted fields.", fieldErrors: { when: "This call is still to come, so it can't be Happened or No-show yet" } };
  const row = { creator_id: p.data.creator_id, scheduled_at: at, status: p.data.status, duration_min: p.data.duration_min, notes: p.data.notes ?? null };
  const res = o.id ? await sb.from("calls").update(row).eq("id", o.id).select("id") : await sb.from("calls").insert(row).select("id");
  if (res.error) return { error: res.error.message.includes("creator not found") ? "That lead no longer exists." : res.error.message };
  if (!res.data?.length) return { error: "That call no longer exists." };
  if (!o.id) await logActivity(sb, { type: p.data.status === "scheduled" ? "call.booked" : "call.logged", title: p.data.status === "scheduled" ? "Call booked" : "Call logged", detail: p.data.notes?.slice(0, 140) ?? null, creator_id: p.data.creator_id });
  done();
  return { ok: true };
}

export async function setCallStatus(id: string, status: string): Promise<ActionResult> {
  if (!(CALL_STATUS as readonly string[]).includes(status)) return { error: "Unknown status" };
  const { sb } = await requireUser();
  const { data: c } = await sb.from("calls").select("scheduled_at").eq("id", id).maybeSingle();
  if (!c) return { error: "That call no longer exists." };
  if (outcomeTooEarly(status, c.scheduled_at)) return { error: "This call is still to come." };
  const { data } = await sb.from("calls").update({ status }).eq("id", id).select("id");
  if (!data?.length) return { error: "That call no longer exists." };
  done();
  return { ok: true };
}

export async function deleteCall(id: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { error } = await sb.from("calls").delete().eq("id", id);
  if (error) return { error: error.message };
  done();
  return { ok: true };
}

const eventSchema = z.object({
  title: z.string({ error: "Name it" }).min(1, "Name it").max(120, "Keep it under 120 characters"),
  when: z.string({ error: "Pick a time" }).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a time"),
  link: z.string().max(500).regex(/^https:\/\/\S+$/, "Use a full https:// link").optional(),
  notes: z.string().max(2000, "Keep it under 2,000 characters").optional(),
});

export async function saveEvent(_: unknown, form: FormData): Promise<ActionResult> {
  const o = formObject(form);
  const p = eventSchema.safeParse(o);
  if (!p.success) return zodErrors(p.error);
  const { sb, settings } = await requireUser();
  const at = localInputToIso(p.data.when, settings.timezone);
  if (!at) return { error: "Please fix the highlighted fields.", fieldErrors: { when: "Pick a real date and time" } };
  const row = { title: p.data.title, starts_at: at, link: p.data.link ?? null, notes: p.data.notes ?? null };
  const res = o.id ? await sb.from("events").update(row).eq("id", o.id).select("id") : await sb.from("events").insert(row).select("id");
  if (res.error) return { error: res.error.message };
  if (!res.data?.length) return { error: "That event no longer exists." };
  done();
  return { ok: true };
}

export async function deleteEvent(id: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { error } = await sb.from("events").delete().eq("id", id);
  if (error) return { error: error.message };
  done();
  return { ok: true };
}

export async function addGuest(eventId: string, creatorId: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { error } = await sb.from("event_guests").upsert({ event_id: eventId, creator_id: creatorId }, { onConflict: "event_id,creator_id", ignoreDuplicates: true });
  if (error) return { error: error.message.includes("not found") ? "That event or lead no longer exists." : error.message };
  done();
  return { ok: true };
}

export async function setGuest(eventId: string, creatorId: string, status: "invited" | "attended" | "no_show" | "remove"): Promise<ActionResult> {
  if (!["invited", "attended", "no_show", "remove"].includes(status)) return { error: "Unknown status" };
  const { sb } = await requireUser();
  const q = status === "remove" ? sb.from("event_guests").delete() : sb.from("event_guests").update({ status });
  await q.eq("event_id", eventId).eq("creator_id", creatorId);
  done();
  return { ok: true };
}
