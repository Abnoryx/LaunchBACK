"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { getSecret } from "@/lib/secrets";
import { chat, AiError } from "@/lib/ai/openrouter";
import { DM_PROMPT, parseDmReading, matchCreator, type DmReading } from "@/lib/ai/dm-read";
import { logDm, moveStage } from "../leads/actions";
import { selectAll } from "@/lib/supabase/paging";
import type { ActionResult } from "@/lib/types";

export type ReadResult = ActionResult & { reading?: DmReading; match?: { id: string; name: string; stage: string | null } | null };
const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/** Send the screenshot to the owner's own OpenRouter model and propose what to log. Nothing is saved here, and the image isn't kept. */
export async function readDm(dataUrl: string, sharedText?: string): Promise<ReadResult> {
  if (typeof dataUrl !== "string" || dataUrl.length > 5_500_000 || !IMAGE.test(dataUrl)) return { error: "That isn't a picture launchback can read. Use a PNG or JPEG screenshot." };
  const { sb, user, settings } = await requireUser();
  const key = await getSecret(user.id, "openrouter");
  if (!key) return { error: "Add your OpenRouter key in Settings → AI first. Reading screenshots uses your own key." };
  let text: string | null;
  try {
    const msg = await chat(key, settings.ai_model, [
      { role: "system", content: DM_PROMPT },
      { role: "user", content: [{ type: "text", text: sharedText ? `Shared with it: ${sharedText.slice(0, 300)}` : "Read this DM screenshot." }, { type: "image_url", image_url: { url: dataUrl } }] },
    ], []);
    text = msg.content;
  } catch (e) { return { error: e instanceof AiError ? e.message : "Couldn't read the screenshot. Try again." }; }
  const reading = parseDmReading(text);
  if (!reading) return { error: "The AI couldn't read a conversation in that picture. Try a clearer screenshot, or pick a model that reads images in Settings → AI." };
  const { data: creators } = await selectAll<{ id: string; name: string; handle: string | null; stages: unknown }>((f, t) => sb.from("creators").select("id, name, handle, stages(name)").order("id").range(f, t));
  const m = matchCreator(reading, creators);
  return { ok: true, reading, match: m ? { id: m.id, name: m.name, stage: (m.stages as { name: string } | null)?.name ?? null } : null };
}

/** The owner confirmed: log the DM, and optionally move the stage and add a follow-up. */
export async function applyDm(input: { creatorId: string; lastFrom: "me" | "them"; summary: string; stageId?: string | null; followUpDays?: number | null }): Promise<ActionResult> {
  const { sb } = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(input.creatorId ?? "")) return { error: "Pick the lead this DM is with." };
  const summary = String(input.summary ?? "").slice(0, 200) || undefined;
  const r = await logDm(input.creatorId, summary, { replied: input.lastFrom === "them" });
  if (r.error) return r;
  if (input.stageId) { const s = await moveStage(input.creatorId, input.stageId); if (s.error) return s; }
  const days = Number(input.followUpDays);
  const { count: open } = await sb.from("tasks").select("id", { count: "exact", head: true }).eq("creator_id", input.creatorId).is("done_at", null);
  if (Number.isInteger(days) && days >= 1 && days <= 30 && !open) { // a stage move may already have scheduled one
    const { error } = await sb.from("tasks").insert({ creator_id: input.creatorId, title: "Follow up on DM", due_at: new Date(Date.now() + days * 86400000).toISOString() });
    if (error) return { error: error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true, id: input.creatorId };
}
