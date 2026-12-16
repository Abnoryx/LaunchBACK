-- Deal terms: rate tier, buyout (multiple of the trailing monthly share, opens after N months) and a
-- non-compete that runs N months after the deal ends. ended_on is stamped when a deal moves to ended.
alter table public.deals
  add column rate_tier text not null default 'custom' check (rate_tier in ('founding','standard','custom')),
  add column buyout_multiple numeric(4,2) not null default 3 check (buyout_multiple between 0 and 20),
  add column buyout_after_months int not null default 12 check (buyout_after_months between 0 and 120),
  add column noncompete_months int not null default 6 check (noncompete_months between 0 and 60),
  add column ended_on date;

create or replace function public.stamp_deal_ended() returns trigger language plpgsql as $$
begin
  if new.status = 'ended' and (tg_op = 'INSERT' or old.status is distinct from 'ended') and new.ended_on is null then new.ended_on = current_date; end if;
  if new.status <> 'ended' then new.ended_on = null; end if;
  return new;
end $$;
create trigger deals_stamp_ended before insert or update of status, ended_on on public.deals for each row execute function public.stamp_deal_ended();
