-- Instagram DM inbox: one conversation per Instagram user who DMs the owner's account, and its messages.
-- Filled by the Instagram webhook (service role) and by replies sent from launchback.

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  creator_id uuid references public.creators on delete set null,
  ig_user_id text not null,                 -- the other person's Instagram-scoped id (IGSID)
  ig_username text,
  last_message_at timestamptz,
  last_inbound_at timestamptz,              -- their last message: replies are allowed for 24 hours after it
  unread boolean not null default false,
  created_at timestamptz not null default now(),
  unique (owner_id, ig_user_id)
);
create index conversations_owner_time on public.conversations (owner_id, last_message_at desc nulls last);
create index conversations_creator on public.conversations (creator_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  conversation_id uuid not null references public.conversations on delete cascade,
  direction text not null check (direction in ('in','out')),
  text text not null default '',
  ig_mid text not null,                     -- Instagram message id: webhooks are idempotent on it
  sent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (owner_id, ig_mid)
);
create index messages_conversation_time on public.messages (conversation_id, sent_at);

-- When a lead replies, optionally move them to this stage (null = off, the default).
alter table public.settings add column dm_reply_stage_id uuid references public.stages on delete set null;

-- Same-owner checks: conversations -> creators uses the shared trigger; messages -> conversations needs its own.
create trigger conversations_same_owner before insert or update on public.conversations for each row execute function public.assert_same_owner();
create or replace function public.assert_same_conversation_owner() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  select owner_id into o from conversations where id = new.conversation_id;
  if o is distinct from new.owner_id then raise exception 'conversation not found'; end if;
  return new;
end $$;
create trigger messages_same_owner before insert or update on public.messages for each row execute function public.assert_same_conversation_owner();

do $$ declare t text; begin
  foreach t in array array['conversations','messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
  end loop;
end $$;
