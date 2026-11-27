-- 0005_expand_categories.sql
-- Expand battle categories beyond football/music to support sports, entertainment, gaming, tech, and culture.

do $$
declare
  v_constraint record;
begin
  for v_constraint in
    select conname
    from pg_constraint
    where conrelid = 'public.battles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%category%'
  loop
    execute format('alter table public.battles drop constraint if exists %I', v_constraint.conname);
  end loop;
end $$;

alter table public.battles
  add constraint battles_category_check
  check (category in ('football', 'music', 'sports', 'entertainment', 'gaming', 'tech', 'culture'));
