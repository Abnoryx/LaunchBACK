"use client";
import { useActionState, useEffect, useRef } from "react";
import { Send } from "lucide-react";
import { SubmitButton } from "@/components/ui/button";
import { Textarea, FormError } from "@/components/ui/field";
import { ActionForm } from "@/components/ui/action-form";
import { sendDm } from "@/app/(app)/conversations/actions";
import { cn, formatDate } from "@/lib/utils";
import type { ActionResult } from "@/lib/types";

export type Msg = { id: string; direction: "in" | "out"; text: string; sent_at: string };

export function MessageList({ msgs, tz, compact }: { msgs: Msg[]; tz: string; compact?: boolean }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!compact) end.current?.scrollIntoView({ block: "end" }); }, [msgs.length, compact]);
  if (!msgs.length) return <p className="body-md px-4 py-6 text-center text-on-surface-variant">No messages yet.</p>;
  return (
    <div className={cn("flex flex-col gap-2 overflow-y-auto px-4 py-3", !compact && "max-h-[60dvh] min-h-48")}>
      <ul aria-label="Messages" className="flex flex-col gap-2">
        {msgs.map((m) => (
          <li key={m.id} className={cn("flex max-w-[85%] flex-col gap-0.5", m.direction === "out" ? "self-end items-end" : "self-start items-start")}>
            <p className={cn("rounded-2xl px-3 py-2 body-md whitespace-pre-wrap break-words", m.direction === "out" ? "bg-primary text-on-primary" : "bg-surface-highest")}>
              <span className="sr-only">{m.direction === "out" ? "You: " : "Them: "}</span>{m.text || "(no text)"}
            </p>
            <time className="body-sm text-on-surface-variant" dateTime={m.sent_at} suppressHydrationWarning>{formatDate(m.sent_at, tz, true)}</time>
          </li>
        ))}
      </ul>
      <div ref={end} />
    </div>
  );
}

export function ReplyForm({ conversationId, note, max }: { conversationId: string; note?: string; max: number }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(sendDm, {});
  return (
    <ActionForm key={state.ok ? state.id : "edit"} action={action} pending={pending} className="flex flex-col gap-2">
      <input type="hidden" name="conversation_id" value={conversationId} />
      <div className="flex items-end gap-2">
        <Textarea name="text" aria-label="Reply" placeholder="Write a reply…" rows={2} maxLength={max} className="min-w-0 flex-1" aria-invalid={!!state.fieldErrors?.text} />
        <SubmitButton pendingText="Sending…"><Send className="size-4" />Send</SubmitButton>
      </div>
      <FormError message={state.error} />
      {note && <p className="body-sm text-on-surface-variant">{note}</p>}
    </ActionForm>
  );
}
