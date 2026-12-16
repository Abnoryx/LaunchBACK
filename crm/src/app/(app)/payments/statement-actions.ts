"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { freezeStatements } from "@/lib/statements-db";
import { lastMonth, monthLabel } from "@/lib/statements";
import { logActivity } from "@/lib/activity";
import type { ActionResult } from "@/lib/types";

const STATUSES = ["draft", "sent", "paid", "disputed"] as const;

export async function freezeMonth(period?: string): Promise<ActionResult & { frozen?: number; kept?: number }> {
  const { sb, user, settings } = await requireUser();
  const p = period ?? lastMonth(new Date(), settings.timezone);
  if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(p) || p > lastMonth(new Date(), settings.timezone)) return { error: "Pick a month that has finished." };
  try {
    const r = await freezeStatements(sb, user.id, p, settings.timezone, settings.currency);
    await logActivity(sb, { type: "statements.frozen", title: `Statements for ${monthLabel(p)}`, detail: `${r.frozen} ready${r.kept ? ` · ${r.kept} already sent, left as they were` : ""}` }, { forward: false });
    revalidatePath("/payments");
    return { ok: true, ...r };
  } catch (e) { return { error: e instanceof Error ? e.message : "Couldn't make the statements." }; }
}

export async function setStatementStatus(id: string, status: string): Promise<ActionResult> {
  if (!(STATUSES as readonly string[]).includes(status)) return { error: "Unknown status" };
  const { sb } = await requireUser();
  const { data, error } = await sb.from("statements").update({ status }).eq("id", id).select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "That statement no longer exists." };
  revalidatePath("/payments");
  return { ok: true };
}
