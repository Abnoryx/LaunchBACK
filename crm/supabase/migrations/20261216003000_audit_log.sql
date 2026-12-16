-- Audit log: every insert, update and delete on the main tables, with only the fields that changed.
-- Written by triggers (security definer); owners can read their own rows and nobody can edit them.
create table public.audit_log (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users on delete cascade,
  actor uuid,                       -- auth.uid() of the signed-in user; null = the server (webhooks, sync, cron)
  table_name text not null,
  row_id uuid,
  action text not null check (action in ('insert','update','delete')),
  changes jsonb not null default '{}', -- insert/delete: the row; update: {field: [old, new]}
  at timestamptz not null default now()
);
create index audit_log_owner_at on public.audit_log (owner_id, at desc);
create index audit_log_row on public.audit_log (owner_id, row_id);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
create policy owner_read on public.audit_log for select to authenticated using (owner_id = (select auth.uid()));

create or replace function public.write_audit() returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; d jsonb := '{}'; k text; skip text[] := array['updated_at','raw','payload','stage_changed_at'];
begin
  if tg_op = 'UPDATE' then
    o := to_jsonb(old) - skip; n := to_jsonb(new) - skip;
    for k in select jsonb_object_keys(n) loop
      if (o -> k) is distinct from (n -> k) then d := d || jsonb_build_object(k, jsonb_build_array(o -> k, n -> k)); end if;
    end loop;
    if d = '{}' then return new; end if; -- nothing real changed (e.g. a sync re-saving the same values)
    insert into audit_log (owner_id, actor, table_name, row_id, action, changes) values (new.owner_id, auth.uid(), tg_table_name, (n ->> 'id')::uuid, 'update', d);
    return new;
  elsif tg_op = 'INSERT' then
    n := to_jsonb(new) - skip;
    insert into audit_log (owner_id, actor, table_name, row_id, action, changes) values (new.owner_id, auth.uid(), tg_table_name, (n ->> 'id')::uuid, 'insert', jsonb_strip_nulls(n) - 'owner_id');
    return new;
  else
    o := to_jsonb(old) - skip;
    -- rows removed because the owner's account is being deleted have nothing left to log against
    if not exists (select 1 from auth.users where id = old.owner_id) then return old; end if;
    insert into audit_log (owner_id, actor, table_name, row_id, action, changes) values (old.owner_id, auth.uid(), tg_table_name, (o ->> 'id')::uuid, 'delete', jsonb_strip_nulls(o) - 'owner_id');
    return old;
  end if;
end $$;

do $$ declare t text; begin
  foreach t in array array['creators','deals','sales','creator_payments','expenses','stages','tasks','whop_endpoints'] loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.write_audit()', t, t);
  end loop;
end $$;
