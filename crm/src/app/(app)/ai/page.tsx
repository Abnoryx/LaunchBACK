import type { Metadata } from "next";
import { ConfirmProposal } from "@/components/ai/confirm";
import Link from "next/link";
import { Sparkles, MessageSquare, Plus, Wrench } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { secretHints } from "@/lib/secrets";
import { listModels } from "@/lib/ai/openrouter";
import { PageHeader } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { AiKeyForm, ModelPicker } from "@/components/ai/ai-settings";
import { Composer, DeleteThreadButton } from "@/components/ai/composer";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Ask AI" };
const LABEL: Record<string, string> = { get_summary: "business summary", search_creators: "leads", get_creator: "a creator", list_owed: "money owed", list_sales: "sales", list_followups: "follow-ups", propose_move_stage: "a stage change", propose_follow_up: "a follow-up", propose_note: "a note" };

export default async function AskAI({ searchParams }: { searchParams: Promise<{ t?: string; q?: string }> }) {
  const sp = await searchParams;
  const { sb, user, settings } = await requireUser();
  const hints = await secretHints(user.id);

  if (!hints.openrouter) {
    const models = await listModels();
    return (
      <div className="mx-auto max-w-[720px]">
        <PageHeader title="Ask AI" sub="Ask questions about your leads, deals and money in plain English." />
        <Card className="flex flex-col gap-4 p-6">
          <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-2xl bg-primary-container text-on-primary-container"><Sparkles className="size-6" /></span>
            <div><h2 className="title-lg">Connect an AI model</h2><p className="body-md text-on-surface-variant">launchback uses OpenRouter, so you can pick any model. You pay OpenRouter per question (usually a fraction of a cent).</p></div></div>
          <ol className="list-decimal pl-5 body-md text-on-surface-variant">
            <li>Create an account at openrouter.ai and add a little credit (an adult may need to own the account and card).</li>
            <li>Create a key under Keys and paste it below.</li>
          </ol>
          <AiKeyForm />
          <ModelPicker value={settings.ai_model} models={models} />
          <p className="body-sm text-on-surface-variant">The AI reads your data. It can suggest moving a stage, a follow-up or a note, and nothing changes until you press Confirm. It never sends or deletes anything.</p>
        </Card>
      </div>
    );
  }

  const { data: threads } = await sb.from("ai_threads").select("id, title, created_at").order("created_at", { ascending: false }).limit(50);
  const current = sp.t ? (threads ?? []).find((t) => t.id === sp.t) : undefined;
  const { data: messages } = current
    ? await sb.from("ai_messages").select("id, role, content, tool_calls, created_at").eq("thread_id", current.id).order("created_at")
    : { data: [] };
  const list = (
    <ul className="flex flex-col gap-1">
      {(threads ?? []).map((t) => (
        <li key={t.id}><Link href={`/ai?t=${t.id}`} aria-current={t.id === current?.id ? "page" : undefined}
          className={cn("state flex items-center gap-2 rounded-full px-3 py-2 body-md", t.id === current?.id ? "bg-secondary-container text-on-secondary-container" : "text-on-surface-variant")}>
          <MessageSquare className="size-4 shrink-0" /><span className="flex-1 truncate">{t.title}</span><span className="body-sm">{timeAgo(t.created_at)}</span></Link></li>
      ))}
    </ul>
  );

  return (
    <div className="mx-auto grid max-w-[1200px] gap-6 md:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="hidden md:block">
        <Link href="/ai" className="state mb-3 flex items-center gap-2 rounded-2xl bg-primary-container px-4 py-3 label-lg text-on-primary-container"><Plus className="size-5" />New chat</Link>
        {list}
      </aside>
      <section className="flex min-h-[calc(100dvh-160px)] flex-col">
        <div className="mb-4 flex items-center gap-2">
          <h1 className="headline-sm flex-1 truncate">{current?.title ?? "Ask AI"}</h1>
          {current && <DeleteThreadButton id={current.id} />}
          {current && <Link href="/ai" className="state rounded-full px-3 py-1.5 label-md text-primary md:hidden">New chat</Link>}
        </div>
        {(threads ?? []).length > 0 && <details className="mb-4 md:hidden"><summary className="label-lg text-on-surface-variant">Past chats ({threads!.length})</summary><div className="mt-2">{list}</div></details>}
        <div className="flex flex-1 flex-col gap-4">
          {!current && <p className="body-md text-on-surface-variant">Ask anything about your business. Answers come from your own data in launchback using <span className="font-mono">{settings.ai_model}</span> (change it in <Link href="/settings#ai" className="text-primary underline">Settings</Link>).</p>}
          {(messages ?? []).map((m) => m.role === "user" ? (
            <p key={m.id} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary-container px-4 py-2 body-md text-on-primary-container whitespace-pre-wrap">{m.content}</p>
          ) : (
            <div key={m.id} className="max-w-[92%]">
              <div className="rounded-2xl rounded-bl-md bg-surface-low px-4 py-3 body-md whitespace-pre-wrap">{m.content}</div>
              {Array.isArray(m.tool_calls) && (m.tool_calls as { proposal?: { label: string }; done_at?: string }[]).map((t, i) => t.proposal ? (
                <div key={i} className="mt-2"><ConfirmProposal messageId={m.id} index={i} label={t.proposal.label} done={!!t.done_at} /></div>) : null)}
              {Array.isArray(m.tool_calls) && m.tool_calls.length > 0 && (
                <p className="mt-1 flex items-center gap-1 px-2 body-sm text-on-surface-variant"><Wrench className="size-3.5" />Looked at {[...new Set((m.tool_calls as { name: string }[]).map((t) => LABEL[t.name] ?? t.name))].join(", ")}</p>
              )}
            </div>
          ))}
        </div>
        <div className="sticky bottom-24 mt-4 bg-surface pt-2 lg:bottom-4">
          <Composer key={current?.id ?? "new"} threadId={current?.id} initial={current ? undefined : sp.q?.slice(0, 4000)} showSuggestions={!current} />
        </div>
      </section>
    </div>
  );
}
