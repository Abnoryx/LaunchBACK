-- Move a pipeline stage one place up (-1) or down (+1) in one transaction. Locks the owner's stages first,
-- so two moves at the same time (two tabs) run one after the other instead of the second undoing the first.
create or replace function public.move_stage(p_id uuid, p_dir int) returns void language plpgsql security invoker set search_path = public as $$
declare me_pos int; other_id uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_dir not in (-1, 1) then raise exception 'bad direction'; end if;
  perform 1 from stages where owner_id = auth.uid() order by id for update;
  -- renumber 0..n-1 so positions are distinct before swapping
  with o as (select id, (row_number() over (order by position, id) - 1)::int as rn from stages where owner_id = auth.uid())
  update stages s set position = o.rn from o where s.id = o.id and s.position is distinct from o.rn;
  select position into me_pos from stages where id = p_id and owner_id = auth.uid();
  if me_pos is null then raise exception 'stage not found'; end if;
  select id into other_id from stages where owner_id = auth.uid() and position = me_pos + p_dir;
  if other_id is null then return; end if;
  update stages set position = case when id = p_id then me_pos + p_dir else me_pos end where id in (p_id, other_id);
end $$;
grant execute on function public.move_stage(uuid, int) to authenticated;
revoke execute on function public.move_stage(uuid, int) from anon, public;
