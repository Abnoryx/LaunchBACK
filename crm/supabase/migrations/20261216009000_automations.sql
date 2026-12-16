-- Automations builder: "when <trigger> → <action>" rules the owner makes in the app.
create table public.automations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  trigger text not null check (trigger in ('stage','sale','deal','reply','quiet')),
  trigger_stage_id uuid references public.stages on delete cascade,  -- for 'stage'
  trigger_days int check (trigger_days is null or trigger_days between 1 and 60), -- for 'quiet'
  action text not null check (action in ('follow_up','move_stage','note')),
  action_stage_id uuid references public.stages on delete cascade,   -- for 'move_stage'
  action_text text check (action_text is null or length(action_text) <= 500), -- follow-up title or note
  action_days int check (action_days is null or action_days between 0 and 60), -- follow-up due in
  enabled boolean not null default true,
  runs int not null default 0,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  check (trigger <> 'stage' or trigger_stage_id is not null),
  check (trigger <> 'quiet' or trigger_days is not null),
  check (action <> 'move_stage' or action_stage_id is not null),
  check (action = 'move_stage' or action_text is not null)
);
-- one quiet-trigger run per creator per quiet spell
create table public.automation_runs (
  owner_id uuid not null references auth.users on delete cascade,
  automation_id uuid not null references public.automations on delete cascade,
  run_key text not null,
  ran_at timestamptz not null default now(),
  primary key (automation_id, run_key)
);

create or replace function public.assert_automation_stages() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if new.trigger_stage_id is not null then select owner_id into o from stages where id = new.trigger_stage_id; if o is distinct from new.owner_id then raise exception 'stage not found'; end if; end if;
  if new.action_stage_id is not null then select owner_id into o from stages where id = new.action_stage_id; if o is distinct from new.owner_id then raise exception 'stage not found'; end if; end if;
  return new;
end $$;
create trigger automations_same_owner before insert or update on public.automations for each row execute function public.assert_automation_stages();
create trigger automations_audit after insert or update or delete on public.automations for each row execute function public.write_audit();

alter table public.automations enable row level security;
alter table public.automation_runs enable row level security;
revoke all on public.automations, public.automation_runs from anon;
create policy owner_all on public.automations for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy owner_read on public.automation_runs for select to authenticated using (owner_id = (select auth.uid()));
