-- Monthly statement per creator: a frozen copy of one month's numbers, plus the sale ids behind them.
create table public.statements (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  period date not null check (extract(day from period) = 1), -- first day of the month
  currency text not null,
  sales_count int not null default 0,
  gross_cents bigint not null default 0,
  net_cents bigint not null default 0,
  share_cents bigint not null default 0,
  received_cents bigint not null default 0,
  opening_cents bigint not null default 0,  -- owed before the month (negative = credit)
  closing_cents bigint not null default 0,  -- opening + share - received
  buyout_cents bigint not null default 0,   -- live buyout price when frozen
  status text not null default 'draft' check (status in ('draft','sent','paid','disputed')),
  sale_ids uuid[] not null default '{}',
  frozen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (owner_id, creator_id, period)
);
create index statements_owner_period on public.statements (owner_id, period desc);
create trigger statements_same_owner before insert or update on public.statements for each row execute function public.assert_same_owner();
create trigger statements_audit after insert or update or delete on public.statements for each row execute function public.write_audit();
alter table public.statements enable row level security;
revoke all on public.statements from anon;
create policy owner_all on public.statements for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
