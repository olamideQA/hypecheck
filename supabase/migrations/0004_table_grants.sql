-- 0004_table_grants.sql
-- Explicit least-privilege schema, table, sequence, and routine grants for API roles.

revoke all on all tables in schema public from anon, authenticated;

grant usage on schema public to anon, authenticated;

-- Anonymous public read scope: published battles, published sides, and SECURITY DEFINER public RPCs only.
grant select on public.battles, public.battle_sides to anon;

-- Authenticated user scope: RLS + column triggers further enforce ownership and admin-only mutations.
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.battles, public.battle_sides, public.questions to authenticated;
grant select on public.battle_memberships, public.attempts to authenticated;
grant select on public.attempt_questions, public.analytics_events to authenticated;
grant select, insert, update on public.reports to authenticated;
grant select, insert on public.admin_audit_log to authenticated;

-- Service-role backend access (exists on Supabase Cloud/CLI; optional in minimal PGlite test shims).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant usage on schema public to service_role';
    execute 'grant all privileges on all tables in schema public to service_role';
    execute 'grant all privileges on all sequences in schema public to service_role';
    execute 'grant all privileges on all routines in schema public to service_role';
  end if;
end $$;
