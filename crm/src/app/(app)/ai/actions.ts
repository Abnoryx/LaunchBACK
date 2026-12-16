"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { getSecret, setSecret, deleteSecret } from "@/lib/secrets";
import { chat, AiError, type ChatMsg } from "@/lib/ai/openrouter";
import { runTool, toolSpecs, isProposalTool, buildProposal, type Proposal } from "@/lib/ai/tools";
import { moveStage } from "../leads/actions";
import { logActivity } from "@/lib/activity";
import type { ActionResult } from "@/lib/types";

const KEY = /^sk-or-[A-Za-z0-9_-]{16,200}$/;
export async function saveAiKey(_: unknown, form: FormData): Promise<ActionResult> {
  const key = String(form.get("key") ?? "").trim();
  if (!KEY.test(key)) return { error: "That doesn't look like an OpenRouter key (it starts with sk-or-).", fieldErrors: { key: "Paste the key from openrouter.ai → Keys" } };
  const { user } = await requireUser();
  await setSecret(user.id, "openrouter", key);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeAiKey(): Promise<ActionResult> {
  const { user } = await requireUser();
  await deleteSecret(user.id, "openrouter");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveModel(model: string): Promise<ActionResult> {
  if (!/^[a-z0-9._\-/:]{3,100}$/i.test(model)) return { error: "Pick a model from the list." };
  const { sb, user } = await requireUser();
  await sb.from("settings").update({ ai_model: model }).eq("owner_id", user.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

const askSchema = z.object({ q: z.string({ error: "Type a question" }).trim().min(1, "Type a question").max(4000, "Keep it under 4000 characters"), thread_id: z.string().uuid().optional() });
const MAX_ROUNDS = 6;

export async function ask(_: unknown, form: FormData): Promise<ActionResult> {
  const parsed = askSchema.safeParse({ q: form.get("q") ?? undefined, thread_id: form.get("thread_id") || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { sb, user, settings } = await requireUser();
  const key = await getSecret(user.id, "openrouter");
  if (!key) return { error: "Add your OpenRouter key first." };
  let threadId = parsed.data.thread_id;
  const isNew = !threadId;
  if (threadId) {
    const { data } = await sb.from("ai_threads").select("id").eq("id", threadId).maybeSingle();
    if (!data) return { error: "That chat no longer exists." };
  } else {
    const { data, error } = await sb.from("ai_threads").insert({ title: parsed.data.q.slice(0, 80) }).select("id").single();
    if (error) return { error: error.message };
    threadId = data.id;
  }
  const { data: history } = await sb.from("ai_messages").select("role, content").eq("thread_id", threadId).order("created_at", { ascending: false }).limit(20);
  const { data: asked } = await sb.from("ai_messages").insert({ thread_id: threadId, role: "user", content: parsed.data.q }).select("id").single();

  const today = new Intl.DateTimeFormat("en-US", { timeZone: settings.timezone, dateStyle: "full" }).format(new Date());
  const messages: ChatMsg[] = [
    { role: "system", content: `You are the assistant inside launchback, the CRM of ${settings.business_name}. The business finds Instagram creators, closes them by DM, builds their digital products and takes a % of each sale's net (after fees, tax and refunds). Creators collect the money and owe the business its share. Today is ${today} (${settings.timezone}); money is in ${settings.currency}. Use the tools for every number and never guess; if the data doesn't say, say so. You can read data. To change something (move a stage, add a follow-up, add a note), call a propose_ tool: the user sees a Confirm button and nothing changes until they press it, so say it is waiting for their confirmation. Never write DMs for the user. Answer briefly with plain text and short lists.` },
    ...((history ?? []).reverse() as ChatMsg[]),
    { role: "user", content: parsed.data.q },
  ];
  const used: { name: string; args: unknown; proposal?: Proposal; done_at?: string }[] = [];
  try {
    for (let round = 0; ; round++) {
      const msg = await chat(key, settings.ai_model, messages, round < MAX_ROUNDS ? toolSpecs() : []);
      if (!msg.tool_calls?.length) {
        await sb.from("ai_messages").insert({ thread_id: threadId, role: "assistant", content: (msg.content ?? "").trim() || "(no answer)", tool_calls: used.length ? used : null });
        break;
      }
      messages.push({ role: "assistant", content: msg.content ?? null, tool_calls: msg.tool_calls });
      for (const call of msg.tool_calls) {
        let args: Record<string, unknown> = {};
        try { args = JSON.parse(call.function.arguments || "{}"); } catch { /* bad JSON -> empty args */ }
        let out: unknown;
        if (isProposalTool(call.function.name)) {
          const p = await buildProposal(sb, call.function.name, args).catch(() => ({ error: "tool failed" }));
          if ("kind" in p) { used.push({ name: call.function.name, args, proposal: p }); out = { waiting_for_user_confirmation: p.label }; }
          else { used.push({ name: call.function.name, args }); out = p; }
        } else {
          out = await runTool(sb, call.function.name, args, { currency: settings.currency, tz: settings.timezone }).catch(() => ({ error: "tool failed" }));
          used.push({ name: call.function.name, args });
        }
        messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(out).slice(0, 20000) });
      }
    }
  } catch (e) {
    // no answer: take the question back out (the box keeps it for a retry), and drop a chat that only held it
    if (asked) await sb.from("ai_messages").delete().eq("id", asked.id);
    if (isNew) await sb.from("ai_threads").delete().eq("id", threadId);
    revalidatePath("/ai");
    return { error: e instanceof AiError ? e.message : "Something went wrong asking the AI.", ...(isNew ? {} : { id: threadId }) };
  }
  revalidatePath("/ai");
  return { ok: true, id: threadId };
}

export async function deleteThread(id: string): Promise<ActionResult> {
  const { sb } = await requireUser();
  await sb.from("ai_threads").delete().eq("id", id);
  revalidatePath("/ai");
  return { ok: true };
}

/** The user pressed Confirm on a change the AI proposed. Runs once; the button then shows it as done. */
export async function confirmProposal(messageId: string, index: number): Promise<ActionResult> {
  const { sb } = await requireUser();
  const { data: m } = await sb.from("ai_messages").select("id, tool_calls").eq("id", messageId).eq("role", "assistant").maybeSingle();
  const calls = (m?.tool_calls ?? []) as { name: string; proposal?: Proposal; done_at?: string }[];
  const p = calls[index]?.proposal;
  if (!m || !p) return { error: "That suggestion no longer exists." };
  if (calls[index].done_at) return { ok: true };
  // mark it done first, so a second press finds it done
  calls[index] = { ...calls[index], done_at: new Date().toISOString() };
  await sb.from("ai_messages").update({ tool_calls: calls }).eq("id", messageId);
  let r: ActionResult = { ok: true };
  if (p.kind === "move_stage") r = await moveStage(p.creator_id, p.stage_id);
  else if (p.kind === "follow_up") {
    const { error } = await sb.from("tasks").insert({ creator_id: p.creator_id, title: p.title, due_at: new Date(Date.now() + p.days * 86400000).toISOString() });
    if (error) r = { error: error.message.includes("creator not found") ? "That creator no longer exists." : error.message };
  } else if (p.kind === "note") {
    const { data: c } = await sb.from("creators").select("id").eq("id", p.creator_id).maybeSingle();
    if (!c) r = { error: "That creator no longer exists." };
    else await logActivity(sb, { type: "note.added", title: "Note", detail: p.note.slice(0, 1000), creator_id: p.creator_id });
  }
  if (r.error) { calls[index] = { ...calls[index], done_at: undefined }; await sb.from("ai_messages").update({ tool_calls: calls }).eq("id", messageId); return r; }
  revalidatePath("/", "layout");
  return { ok: true };
}
