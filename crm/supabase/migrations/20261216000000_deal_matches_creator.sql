-- A sale, payment or expense tagged to a deal must be for that deal's creator, and a deal can't move to
-- another creator (its sales and payments would then count for the wrong person).
create or replace function public.assert_deal_creator() returns trigger language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  if new.deal_id is not null and new.creator_id is not null then
    select creator_id into c from deals where id = new.deal_id;
    if c is distinct from new.creator_id then raise exception 'deal belongs to another creator'; end if;
  end if;
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['sales','creator_payments','expenses'] loop
    execute format('create trigger %I_deal_creator before insert or update of deal_id, creator_id on public.%I for each row execute function public.assert_deal_creator()', t, t);
  end loop;
end $$;

create or replace function public.keep_deal_creator() returns trigger language plpgsql as $$
begin
  if new.creator_id is distinct from old.creator_id then raise exception 'a deal cannot move to another creator'; end if;
  return new;
end $$;
create trigger deals_keep_creator before update of creator_id on public.deals for each row execute function public.keep_deal_creator();
