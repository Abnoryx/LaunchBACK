import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MessagesSquare, UserRound } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { selectAll } from "@/lib/supabase/paging";
import { canReply, MAX_DM_LENGTH, REPLY_WINDOW_MS, WINDOW_CLOSED } from "@/lib/instagram";
import { PageHeader, EmptyState, Avatar } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { MessageList, ReplyForm, type Msg } from "@/components/conversations/thread";
import { cn, formatDate, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Conversations" };
const UUID = /^[0-9a-f-]{36}$/i;
type Row = { id: string; ig_username: string | null; ig_user_id: string; last_message_at: string | null; last_inbound_at: string | null; unread: boolean; creator_id: string | null; creators: { name: string } | null };
const title = (c: Row) => c.creators?.name ?? (c.ig_username ? `@${c.ig_username}` : "Instagram user");

export default async function ConversationsPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c: sel } = await searchParams;
  const { sb, settings } = await requireUser();
  const { data } = await selectAll((f, t) => sb.from("conversations").select("id, ig_username, ig_user_id, last_message_at, last_inbound_at, unread, creator_id, creators(name)")
    .order("last_message_at", { ascending: false, nullsFirst: false }).order("id").range(f, t));
  const list = data as unknown as Row[];
  const open = sel && UUID.test(sel) ? list.find((c) => c.id === sel) ?? null : null;
  let msgs: Msg[] = [];
  if (open) {
    const { data: m } = await sb.from("messages").select("id, direction, text, sent_at").eq("conversation_id", open.id).order("sent_at", { ascending: false }).limit(200);
    msgs = ((m ?? []) as Msg[]).reverse();
    if (open.unread) await sb.from("conversations").update({ unread: false }).eq("id", open.id);
  }
  const replyOk = open ? canReply(open.last_inbound_at) : false;
  const closesAt = open?.last_inbound_at ? new Date(Date.parse(open.last_inbound_at) + REPLY_WINDOW_MS).toISOString() : null;

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-4">
      <PageHeader title="Conversations" sub="Instagram DMs to your account. Replies work for 24 hours after their last message." />
      {list.length === 0 ? (
        <Card><EmptyState icon={<MessagesSquare className="size-6" />} title="No DMs yet" body="Connect Instagram in Settings. New DMs then show up here and on the lead." action={<Link href="/settings#instagram" className="label-lg text-primary">Open Settings</Link>} className="py-12" /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-[320px_1fr]">
          <Card className={cn("h-fit overflow-hidden", open && "hidden md:block")}>
            <ul aria-label="Conversations" className="stagger">
              {list.map((c) => (
                <li key={c.id}>
                  <Link href={`/conversations?c=${c.id}`} aria-current={c.id === open?.id ? "page" : undefined}
                    className={cn("state flex items-center gap-3 border-b border-outline-variant/60 px-4 py-3", c.id === open?.id && "bg-secondary-container")}>
                    <Avatar name={title(c)} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate body-md", c.unread && "font-semibold")}>{title(c)}</span>
                      <span className="block truncate body-sm text-on-surface-variant">{c.creators ? (c.ig_username ? `@${c.ig_username}` : "Lead") : "Not a lead yet"}</span>
                    </span>
                    {c.last_message_at && <time className="body-sm shrink-0 text-on-surface-variant" dateTime={c.last_message_at} suppressHydrationWarning>{timeAgo(c.last_message_at)}</time>}
                    {c.unread && <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          {open ? (
            <Card className="flex min-w-0 flex-col">
              <div className="flex flex-wrap items-center gap-3 border-b border-outline-variant px-4 py-3">
                <Link href="/conversations" className="md:hidden" aria-label="All conversations"><ArrowLeft className="size-5" /></Link>
                <h2 className="title-md min-w-0 flex-1 truncate">{title(open)}</h2>
                {open.creator_id
                  ? <Link href={`/leads/${open.creator_id}`} className="state inline-flex h-9 items-center gap-2 rounded-full border border-outline px-4 label-lg text-primary"><UserRound className="size-4" />Open lead</Link>
                  : <span className="body-sm text-on-surface-variant">No lead with this handle yet</span>}
              </div>
              <MessageList msgs={msgs} tz={settings.timezone} />
              <div className="border-t border-outline-variant p-3">
                {replyOk
                  ? <ReplyForm conversationId={open.id} max={MAX_DM_LENGTH} note={closesAt ? `You can reply until ${formatDate(closesAt, settings.timezone, true)}.` : undefined} />
                  : <p role="note" className="body-sm text-on-surface-variant">{WINDOW_CLOSED}</p>}
              </div>
            </Card>
          ) : (
            <Card className="hidden md:block"><EmptyState icon={<MessagesSquare className="size-6" />} title="Pick a conversation" className="py-16" /></Card>
          )}
        </div>
      )}
    </div>
  );
}
