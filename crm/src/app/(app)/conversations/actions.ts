"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { getSecret } from "@/lib/secrets";
import { canReply, igSend, MAX_DM_LENGTH, WINDOW_CLOSED } from "@/lib/instagram";
import { logActivity } from "@/lib/activity";
import { logDm } from "@/app/(app)/leads/actions";
import type { ActionResult } from "@/lib/types";

/** Reply to an Instagram conversation. Blocked outside Instagram's 24-hour window. */
export async function sendDm(_: unknown, form: FormData): Promise<ActionResult> {
  const id = String(form.get("conversation_id") ?? ""), text = String(form.get("text") ?? "").trim();
  if (!text) return { error: "Write a message first.", fieldErrors: { text: "Write a message first" } };
  if (text.length > MAX_DM_LENGTH) return { error: `Keep it under ${MAX_DM_LENGTH} characters.`, fieldErrors: { text: `Max ${MAX_DM_LENGTH} characters` } };
  const { sb, user } = await requireUser();
  const { data: conv } = await sb.from("conversations").select("id, ig_user_id, ig_username, creator_id, last_inbound_at").eq("id", id).maybeSingle(); // RLS: only your own
  if (!conv) return { error: "This conversation no longer exists." };
  if (!canReply(conv.last_inbound_at)) return { error: WINDOW_CLOSED };
  const token = await getSecret(user.id, "ig_access_token");
  if (!token) return { error: "Add your Instagram access token in Settings first." };
  const r = await igSend(token, conv.ig_user_id, text);
  if (!r.ok) return { error: `Not sent: ${r.error}` };
  const now = new Date().toISOString();
  // Instagram echoes the message back to the webhook with the same id; the unique ig_mid skips it there
  const { error } = await sb.from("messages").insert({ conversation_id: conv.id, direction: "out", text, ig_mid: r.mid, sent_at: now });
  await sb.from("conversations").update({ last_message_at: now }).eq("id", conv.id);
  // the echo beat us here: the webhook already stored it and updated the lead
  if (error?.code === "23505") { revalidatePath("/", "layout"); return { ok: true, id: r.mid }; }
  if (conv.creator_id) await logDm(conv.creator_id, text); // last contacted, follow-ups, activity, Airtable
  else await logActivity(sb, { type: "dm.sent", title: "DM sent", detail: `${conv.ig_username ? "@" + conv.ig_username : "Instagram"} · ${text.slice(0, 140)}` });
  revalidatePath("/", "layout");
  return { ok: true, id: r.mid }; // a new id each send clears the reply box
}
