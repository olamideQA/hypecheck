-- 0002_rls_policies.sql
-- Default-deny Row Level Security policies for all application tables.

alter table public.profiles enable row level security;
alter table public.battles enable row level security;
alter table public.battle_sides enable row level security;
alter table public.questions enable row level security;
alter table public.battle_memberships enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_questions enable row level security;
alter table public.analytics_events enable row level security;
alter table public.reports enable row level security;
alter table public.admin_audit_log enable row level security;

-- Profiles: users can view and update only their own display_name; admins can read/moderate all.
create policy profiles_select_own_or_admin
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_admin());

create policy profiles_update_own_or_admin
  on public.profiles for update
  to authenticated
  using ((auth.uid() = id and status = 'active') or public.is_admin())
  with check ((auth.uid() = id and status = 'active') or public.is_admin());

-- Battles: public reads published only; admins full access.
create policy battles_select_published_or_admin
  on public.battles for select
  to anon, authenticated
  using (status = 'published' or public.is_admin());

create policy battles_admin_insert
  on public.battles for insert
  to authenticated
  with check (public.is_admin());

create policy battles_admin_update
  on public.battles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy battles_admin_delete
  on public.battles for delete
  to authenticated
  using (public.is_admin());

-- Battle sides: public reads sides of published battles; admins full access.
create policy battle_sides_select_published_or_admin
  on public.battle_sides for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.battles b
      where b.id = battle_id
        and (b.status = 'published' or public.is_admin())
    )
  );

create policy battle_sides_admin_insert
  on public.battle_sides for insert
  to authenticated
  with check (public.is_admin());

create policy battle_sides_admin_update
  on public.battle_sides for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy battle_sides_admin_delete
  on public.battle_sides for delete
  to authenticated
  using (public.is_admin());

-- Questions: STRICTLY admin-only direct access! Anon & players NEVER read correct_option directly.
create policy questions_admin_all
  on public.questions for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Battle memberships: user reads own lock; admin reads all; writes strictly via RPC.
create policy memberships_select_own_or_admin
  on public.battle_memberships for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- Attempts: user reads own attempts; admin reads all; writes strictly via RPC.
create policy attempts_select_own_or_admin
  on public.attempts for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- Attempt questions: admin reads directly; players read safe sanitized state via RPCs only.
create policy attempt_questions_admin_select
  on public.attempt_questions for select
  to authenticated
  using (public.is_admin());

-- Analytics events: admin reads only; writes via server route / RPC.
create policy analytics_admin_select
  on public.analytics_events for select
  to authenticated
  using (public.is_admin());

-- Reports: reporter sees own reports; authenticated can create open reports; admins manage all.
create policy reports_select_own_or_admin
  on public.reports for select
  to authenticated
  using (auth.uid() = reporter_user_id or public.is_admin());

create policy reports_insert_authenticated
  on public.reports for insert
  to authenticated
  with check (
    auth.uid() = reporter_user_id
    and status = 'open'
    and moderator_id is null
  );

create policy reports_admin_update
  on public.reports for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Admin audit log: append-only (SELECT + INSERT for admin; NO UPDATE/DELETE policies for anyone).
create policy audit_log_admin_select
  on public.admin_audit_log for select
  to authenticated
  using (public.is_admin());

create policy audit_log_admin_insert
  on public.admin_audit_log for insert
  to authenticated
  with check (public.is_admin() and actor_id = auth.uid());
