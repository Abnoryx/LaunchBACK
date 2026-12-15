"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { getSecret, setSecret, deleteSecret } from "@/lib/secrets";
import { chat, AiError, type ChatMsg } from "@/lib/ai/openrouter";
import { runTool, toolSpecs } from "@/lib/ai/tools";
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
    { role: "system", content: `You are the assistant inside launchback, the CRM of ${settings.business_name}. The business finds Instagram creators, closes them by DM, builds their digital products and takes a % of each sale's net (after fees, tax and refunds). Creators collect the money and owe the business its share. Today is ${today} (${settings.timezone}); money is in ${settings.currency}. Use the tools for every number and never guess; if the data doesn't say, say so. You can only read data, not change it. Answer briefly with plain text and short lists.` },
    ...((history ?? []).reverse() as ChatMsg[]),
    { role: "user", content: parsed.data.q },
  ];
  const used: { name: string; args: unknown }[] = [];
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
        const out = await runTool(sb, call.function.name, args, { currency: settings.currency, tz: settings.timezone }).catch(() => ({ error: "tool failed" }));
        used.push({ name: call.function.name, args });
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
