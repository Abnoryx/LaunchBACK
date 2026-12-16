-- Calls (booked or logged by hand; no dialer) and events (lives, workshops) with the creators invited.
create table public.calls (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','done','no_show','cancelled')),
  duration_min int check (duration_min is null or duration_min between 0 and 600),
  notes text check (notes is null or length(notes) <= 2000),
  created_at timestamptz not null default now()
);
create index calls_owner_time on public.calls (owner_id, scheduled_at);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  starts_at timestamptz not null,
  link text check (link is null or (link ~ '^https://' and length(link) <= 500)),
  notes text check (notes is null or length(notes) <= 2000),
  created_at timestamptz not null default now()
);
create table public.event_guests (
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  event_id uuid not null references public.events on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  status text not null default 'invited' check (status in ('invited','attended','no_show')),
  primary key (event_id, creator_id)
);

create or replace function public.assert_event_owner() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  select owner_id into o from events where id = new.event_id;
  if o is distinct from new.owner_id then raise exception 'event not found'; end if;
  return new;
end $$;
create trigger calls_same_owner before insert or update on public.calls for each row execute function public.assert_same_owner();
create trigger event_guests_same_owner before insert or update on public.event_guests for each row execute function public.assert_same_owner();
create trigger event_guests_event_owner before insert or update on public.event_guests for each row execute function public.assert_event_owner();
create trigger calls_audit after insert or update or delete on public.calls for each row execute function public.write_audit();

do $$ declare t text; begin
  foreach t in array array['calls','events','event_guests'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
  end loop;
end $$;
