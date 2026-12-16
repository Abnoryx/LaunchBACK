-- Openers (DM templates you wrote) and which opener a logged DM used, for reply rates per opener.
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  audience text check (audience is null or length(audience) <= 40), -- e.g. male, female, student
  body text not null default '' check (length(body) <= 2000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);
alter table public.templates enable row level security;
revoke all on public.templates from anon;
create policy owner_all on public.templates for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

alter table public.activities add column template_id uuid references public.templates on delete set null;
create index activities_dm on public.activities (owner_id, creator_id, created_at) where type in ('dm.sent', 'dm.received');

-- the opener on a DM must be the same owner's (extends the cross-owner check)
create or replace function public.assert_same_owner_template() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if new.template_id is not null then
    select owner_id into o from templates where id = new.template_id;
    if o is distinct from new.owner_id then raise exception 'template not found'; end if;
  end if;
  return new;
end $$;
create trigger activities_same_owner_template before insert or update of template_id on public.activities for each row execute function public.assert_same_owner_template();
