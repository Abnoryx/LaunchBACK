"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Send, Sparkles } from "lucide-react";
import { ask, deleteThread } from "@/app/(app)/ai/actions";
import { FormError } from "@/components/ui/field";

const SUGGESTIONS = ["Who owes me the most?", "Which follow-ups are overdue?", "Give me a summary of the business", "Which interested leads haven't closed yet?"];

/** Question box: shows the question and a "Thinking…" bubble while the server action runs, then refreshes the thread. */
export function Composer({ threadId, initial, showSuggestions }: { threadId?: string; initial?: string; showSuggestions?: boolean }) {
  const [text, setText] = useState(initial ?? "");
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const box = useRef<HTMLTextAreaElement>(null);

  const send = (q: string) => {
    const question = q.trim();
    if (!question || pending) return;
    setError(null); setSent(question); setText("");
    start(async () => {
      const fd = new FormData(); fd.set("q", question); if (threadId) fd.set("thread_id", threadId);
      const r = await ask(null, fd);
      if (r.error) { setError(r.error); setText(question); }
      setSent(null);
      if (r.id && r.id !== threadId) router.push(`/ai?t=${r.id}`); else router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {pending && sent && (
        <div aria-live="polite" className="flex flex-col gap-3">
          <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary-container px-4 py-2 body-md text-on-primary-container whitespace-pre-wrap">{sent}</p>
          <p className="flex items-center gap-2 body-md text-on-surface-variant"><Sparkles className="size-4 animate-pulse text-primary" />Thinking…</p>
        </div>
      )}
      {showSuggestions && !pending && (
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)} className="state rounded-lg border border-outline px-3 py-1.5 label-lg text-on-surface-variant">{s}</button>)}
        </div>
      )}
      <FormError message={error} />
      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-end gap-2 rounded-3xl border border-outline bg-surface p-2 focus-within:border-primary">
        <textarea ref={box} value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={4000} aria-label="Ask a question"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
          placeholder="Ask about leads, deals, money owed…" className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 body-md focus:outline-none" />
        <button type="submit" aria-label="Send" disabled={pending || !text.trim()} className="state grid size-10 shrink-0 place-items-center rounded-full bg-primary text-on-primary disabled:opacity-40"><Send className="size-4" /></button>
      </form>
    </div>
  );
}

export function DeleteThreadButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => { await deleteThread(id); router.push("/ai"); })}
      className="state rounded-full px-3 py-1.5 label-md text-error">{pending ? "Deleting…" : "Delete chat"}</button>
  );
}
