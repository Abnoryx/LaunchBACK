-- launchback core schema. Every table is owner-scoped with RLS (owner_id = auth.uid()).
-- Money is integer cents. Share % is snapshotted per sale.

create extension if not exists pgcrypto;

-- ---------- helpers ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- settings ----------
create table public.settings (
  owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
  business_name text not null default 'Shadow Op',
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'America/New_York',
  default_share_pct numeric(5,2) not null default 25 check (default_share_pct between 0 and 100),
  followup_days int not null default 3 check (followup_days between 1 and 60),
  ai_model text not null default 'anthropic/claude-sonnet-5.5',
  airtable_base_id text,
  updated_at timestamptz not null default now()
);

-- ---------- stages ----------
create table public.stages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  position int not null default 0,
  kind text not null default 'open' check (kind in ('open','won','lost')),
  auto_followup boolean not null default false, -- entering this stage schedules a follow-up in settings.followup_days
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ---------- creators (leads) ----------
create table public.creators (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  handle text check (handle is null or handle ~ '^[a-z0-9._]{1,30}$'),
  instagram_pk text,
  platform text not null default 'Instagram',
  followers int check (followers is null or followers >= 0),
  engagement_rate numeric(7,4) check (engagement_rate is null or engagement_rate >= 0), -- fraction: 0.034 = 3.4%
  niche text,
  email text,
  profile_url text,
  lead_score numeric(6,2),
  stage_id uuid references public.stages on delete restrict,
  stage_changed_at timestamptz not null default now(),
  source_tool text,
  preferred_contact text[] not null default '{}',
  notes text,
  additional_info text,
  last_contacted_at timestamptz,
  closed_at timestamptz,
  lost_reason text,
  airtable_id text,
  airtable_table text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index creators_owner_handle on public.creators (owner_id, handle) where handle is not null;
create unique index creators_owner_airtable on public.creators (owner_id, airtable_id) where airtable_id is not null;
create unique index creators_owner_igpk on public.creators (owner_id, instagram_pk) where instagram_pk is not null;
create index creators_stage on public.creators (owner_id, stage_id);
create trigger creators_touch before update on public.creators for each row execute function public.touch_updated_at();

-- ---------- deals ----------
create table public.deals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  product_type text,
  share_pct numeric(5,2) not null check (share_pct between 0 and 100),
  status text not null default 'building' check (status in ('building','live','paused','ended')),
  started_on date,
  whop_product_ids text[] not null default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index deals_creator on public.deals (creator_id);
create trigger deals_touch before update on public.deals for each row execute function public.touch_updated_at();

-- ---------- whop endpoints ----------
create table public.whop_endpoints (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  label text not null default 'Whop',
  has_secret boolean not null default false,
  last_event_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- sales ----------
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  deal_id uuid references public.deals on delete set null,
  source text not null default 'manual' check (source in ('whop','manual')),
  external_id text,
  occurred_at timestamptz not null default now(),
  currency text not null default 'USD',
  gross_cents bigint not null check (gross_cents >= 0),
  fees_cents bigint not null default 0 check (fees_cents >= 0),
  tax_cents bigint not null default 0 check (tax_cents >= 0),
  refunded_cents bigint not null default 0 check (refunded_cents >= 0),
  status text not null default 'paid' check (status in ('paid','refunded','partially_refunded','disputed')),
  share_pct numeric(5,2) not null check (share_pct between 0 and 100),
  customer_email text,
  note text,
  raw jsonb,
  net_cents bigint generated always as (greatest(0, gross_cents - fees_cents - tax_cents - refunded_cents)) stored,
  -- round half up, integer cents
  share_cents bigint generated always as (
    floor((greatest(0, gross_cents - fees_cents - tax_cents - refunded_cents) * share_pct) / 100 + 0.5)::bigint
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, source, external_id)
);
create index sales_creator on public.sales (creator_id, occurred_at desc);
create index sales_owner_time on public.sales (owner_id, occurred_at desc);
create trigger sales_touch before update on public.sales for each row execute function public.touch_updated_at();

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  sale_id uuid not null references public.sales on delete cascade,
  external_id text not null,
  amount_cents bigint not null check (amount_cents >= 0),
  status text not null,
  created_at timestamptz not null default now(),
  unique (owner_id, external_id)
);

-- ---------- money received / spent ----------
create table public.creator_payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  deal_id uuid references public.deals on delete set null,
  amount_cents bigint not null check (amount_cents > 0),
  received_on date not null default current_date,
  method text,
  note text,
  created_at timestamptz not null default now()
);
create index creator_payments_creator on public.creator_payments (creator_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  creator_id uuid references public.creators on delete set null,
  deal_id uuid references public.deals on delete set null,
  payee text not null check (length(trim(payee)) between 1 and 120),
  category text not null default 'other' check (category in ('closer','percentage','tools','other')),
  amount_cents bigint not null check (amount_cents > 0),
  paid_on date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

-- ---------- follow-ups ----------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  creator_id uuid references public.creators on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  due_at timestamptz not null,
  done_at timestamptz,
  auto boolean not null default false,
  created_at timestamptz not null default now()
);
create index tasks_open on public.tasks (owner_id, due_at) where done_at is null;

-- ---------- activity feed ----------
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  type text not null,
  creator_id uuid references public.creators on delete cascade,
  title text not null,
  detail text,
  amount_cents bigint,
  created_at timestamptz not null default now()
);
create index activities_owner_time on public.activities (owner_id, created_at desc);

-- ---------- webhooks ----------
create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  provider text not null,
  external_id text not null,
  type text,
  payload jsonb,
  processed_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  unique (provider, external_id)
);

-- ---------- Ask AI ----------
create table public.ai_threads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null default 'New chat',
  created_at timestamptz not null default now()
);
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  thread_id uuid not null references public.ai_threads on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  tool_calls jsonb,
  created_at timestamptz not null default now()
);
create index ai_messages_thread on public.ai_messages (thread_id, created_at);

-- ---------- cross-owner integrity: child rows must point at the same owner's parents ----------
create or replace function public.assert_same_owner() returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new); o uuid;
begin
  -- each child row must reference parents owned by the same user (RLS alone doesn't check FK targets)
  if j ? 'creator_id' and j->>'creator_id' is not null then
    select owner_id into o from creators where id = (j->>'creator_id')::uuid;
    if o is distinct from new.owner_id then raise exception 'creator not found'; end if;
  end if;
  if j ? 'deal_id' and j->>'deal_id' is not null then
    select owner_id into o from deals where id = (j->>'deal_id')::uuid;
    if o is distinct from new.owner_id then raise exception 'deal not found'; end if;
  end if;
  if j ? 'stage_id' and j->>'stage_id' is not null then
    select owner_id into o from stages where id = (j->>'stage_id')::uuid;
    if o is distinct from new.owner_id then raise exception 'stage not found'; end if;
  end if;
  if j ? 'sale_id' then
    select owner_id into o from sales where id = (j->>'sale_id')::uuid;
    if o is distinct from new.owner_id then raise exception 'sale not found'; end if;
  end if;
  if j ? 'thread_id' then
    select owner_id into o from ai_threads where id = (j->>'thread_id')::uuid;
    if o is distinct from new.owner_id then raise exception 'thread not found'; end if;
  end if;
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['creators','deals','sales','creator_payments','whop_endpoints','tasks','activities','expenses','refunds','ai_messages'] loop
    execute format('create trigger %I_same_owner before insert or update on public.%I for each row execute function public.assert_same_owner()', t, t);
  end loop;
end $$;

-- ---------- RLS ----------
do $$ declare t text; begin
  foreach t in array array['settings','stages','creators','deals','whop_endpoints','sales','refunds','creator_payments','expenses','tasks','activities','webhook_events','ai_threads','ai_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
  end loop;
end $$;
-- webhook log is written only by the service role; owners may read it
drop policy owner_all on public.webhook_events;
create policy owner_read on public.webhook_events for select to authenticated using (owner_id = (select auth.uid()));

-- ---------- secrets: encrypted API keys / webhook secrets. No policies => only the service role can touch them ----------
create table public.secrets (
  owner_id uuid not null references auth.users on delete cascade,
  name text not null,           -- 'openrouter' | 'airtable' | 'whop:<endpoint id>'
  value_enc text not null,      -- AES-256-GCM, key = APP_ENCRYPTION_KEY (server only)
  hint text,                    -- last 4 chars, safe to show
  updated_at timestamptz not null default now(),
  primary key (owner_id, name)
);
alter table public.secrets enable row level security;
revoke all on public.secrets from anon, authenticated;

-- ---------- reporting views (security_invoker so RLS applies) ----------
create view public.creator_balances with (security_invoker = true) as
select c.id as creator_id, c.owner_id,
  coalesce(s.earned, 0) as earned_cents,
  coalesce(s.on_hold, 0) as on_hold_cents,
  coalesce(s.net, 0) as net_sales_cents,
  coalesce(p.received, 0) as received_cents,
  coalesce(s.earned, 0) - coalesce(p.received, 0) as owed_cents
from public.creators c
left join (
  select creator_id,
    sum(share_cents) filter (where status in ('paid','partially_refunded')) as earned,
    sum(share_cents) filter (where status = 'disputed') as on_hold,
    sum(net_cents) filter (where status in ('paid','partially_refunded')) as net
  from public.sales group by creator_id) s on s.creator_id = c.id
left join (select creator_id, sum(amount_cents) as received from public.creator_payments group by creator_id) p on p.creator_id = c.id;

create view public.deal_balances with (security_invoker = true) as
select d.id as deal_id, d.owner_id,
  coalesce(sum(s.net_cents) filter (where s.status in ('paid','partially_refunded')), 0) as net_sales_cents,
  coalesce(sum(s.share_cents) filter (where s.status in ('paid','partially_refunded')), 0) as earned_cents,
  coalesce((select sum(amount_cents) from public.creator_payments cp where cp.deal_id = d.id), 0) as received_cents
from public.deals d left join public.sales s on s.deal_id = d.id
group by d.id, d.owner_id;

-- ---------- owner bootstrap: settings + default stages on first sign-in ----------
create or replace function public.ensure_workspace() returns void language plpgsql security invoker as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into settings (owner_id) values (auth.uid()) on conflict do nothing;
  if not exists (select 1 from stages where owner_id = auth.uid()) then
    insert into stages (name, position, kind, auto_followup) values
      ('Manual Check', 0, 'open', false), ('Lead Found', 1, 'open', false), ('Outreach Sent', 2, 'open', true),
      ('Interested', 3, 'open', true), ('Qualified', 4, 'open', true), ('Closed', 5, 'won', false),
      ('Not Interested', 6, 'lost', false), ('Disqualified', 7, 'lost', false), ('Rejected', 8, 'lost', false);
  end if;
end $$;
grant execute on function public.ensure_workspace() to authenticated;
revoke execute on function public.ensure_workspace() from anon;
