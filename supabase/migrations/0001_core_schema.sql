-- 0001_core_schema.sql
-- Core relational schema, constraints, indexes, and privilege-escalation guards.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 2 and 32),
  role text not null default 'user' check (role in ('user', 'admin')),
  status text not null default 'active' check (status in ('active', 'banned')),
  is_test_account boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.status = 'active'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow service_role or SQL migrations, block regular authenticated users from changing privileged columns.
  if (current_user = 'authenticated' or current_setting('request.jwt.claim.role', true) = 'authenticated')
     and not public.is_admin() then
    if new.role is distinct from old.role
       or new.status is distinct from old.status
       or new.is_test_account is distinct from old.is_test_account then
      raise exception 'PRIVILEGED_COLUMN_MODIFICATION_DENIED'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_profiles_no_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raw_name text;
  v_display_name text;
begin
  v_raw_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), '');
  if char_length(v_raw_name) >= 2 then
    v_display_name := left(v_raw_name, 32);
  else
    v_display_name := 'Fan-' || left(replace(new.id::text, '-', ''), 6);
  end if;

  insert into public.profiles (id, display_name, role, status, is_test_account)
  values (new.id, v_display_name, 'user', 'active', false)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Battles & Battle Sides
create table if not exists public.battles (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(trim(title)) between 3 and 120),
  category text not null check (category in ('football', 'music')),
  description text not null check (char_length(trim(description)) >= 10),
  rules_summary text not null check (char_length(trim(rules_summary)) >= 10),
  limit_timezone text not null default 'Africa/Lagos',
  min_eligible_per_side integer not null default 30 check (min_eligible_per_side >= 1),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  starts_at timestamptz,
  ends_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create trigger trg_battles_updated_at
  before update on public.battles
  for each row execute function public.set_updated_at();

create table if not exists public.battle_sides (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.battles(id) on delete cascade,
  slot smallint not null check (slot in (1, 2)),
  name text not null check (char_length(trim(name)) between 1 and 60),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  accent_hex text not null check (accent_hex ~ '^#[0-9A-Fa-f]{6}$'),
  badge_label text not null check (char_length(trim(badge_label)) between 1 and 12),
  image_url text,
  image_attribution text,
  created_at timestamptz not null default now(),
  unique (battle_id, slot),
  unique (battle_id, slug),
  unique (id, battle_id)
);

-- 3. Questions (Strict editorial workflow; answer key isolated from public clients)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.battles(id) on delete cascade,
  side_id uuid not null,
  foreign key (side_id, battle_id) references public.battle_sides(id, battle_id) on delete cascade,
  prompt text not null check (char_length(trim(prompt)) >= 10),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_option smallint not null check (correct_option between 0 and 3),
  explanation text,
  source_reference text not null check (char_length(trim(source_reference)) >= 3),
  tags text[] not null default '{}',
  review_status text not null default 'draft'
    check (review_status in ('draft', 'pending_review', 'approved', 'published', 'rejected', 'retired')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  retired_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_questions_serving
  on public.questions (battle_id, side_id, review_status);

create trigger trg_questions_updated_at
  before update on public.questions
  for each row execute function public.set_updated_at();

-- Gate: A battle cannot be published unless it has 2 sides and >= 40 published questions per side.
create or replace function public.enforce_battle_publish_requirements()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_side_count integer;
  v_min_questions integer;
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    select count(*) into v_side_count
    from public.battle_sides s
    where s.battle_id = new.id;

    if v_side_count <> 2 then
      raise exception 'BATTLE_PUBLISH_REQUIRES_TWO_SIDES';
    end if;

    select coalesce(min(q_count), 0) into v_min_questions
    from (
      select s.id, count(q.id) as q_count
      from public.battle_sides s
      left join public.questions q
        on q.side_id = s.id
       and q.battle_id = new.id
       and q.review_status = 'published'
      where s.battle_id = new.id
      group by s.id
    ) counts;

    if v_min_questions < 40 then
      raise exception 'BATTLE_PUBLISH_REQUIRES_40_QUESTIONS_PER_SIDE';
    end if;

    if new.published_at is null then
      new.published_at := now();
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_battles_publish_gate
  before insert or update on public.battles
  for each row execute function public.enforce_battle_publish_requirements();

-- 4. Immutable Side Lock Table
create table if not exists public.battle_memberships (
  battle_id uuid not null references public.battles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  side_id uuid not null,
  locked_at timestamptz not null default now(),
  primary key (battle_id, user_id),
  foreign key (side_id, battle_id) references public.battle_sides(id, battle_id)
);

-- 5. Competitive Attempts & Locked 5-Question Slots
create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.battles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  side_id uuid not null,
  foreign key (side_id, battle_id) references public.battle_sides(id, battle_id),
  day_bucket date not null,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'expired')),
  score smallint not null default 0 check (score >= 0 and score <= 50),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 128),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_id, idempotency_key)
);

create unique index if not exists uq_attempts_one_in_progress
  on public.attempts (user_id, battle_id)
  where status = 'in_progress';

create index if not exists idx_attempts_daily
  on public.attempts (user_id, battle_id, day_bucket, status);

create index if not exists idx_attempts_standings
  on public.attempts (battle_id, side_id, user_id)
  where status = 'completed';

create table if not exists public.attempt_questions (
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_order smallint not null check (question_order between 1 and 5),
  question_id uuid not null references public.questions(id),
  selected_option smallint check (selected_option between 0 and 3),
  is_correct boolean,
  points smallint not null default 0 check (points in (0, 10)),
  answered_at timestamptz,
  primary key (attempt_id, question_order),
  unique (attempt_id, question_id)
);

-- 6. Funnel & Referral Analytics
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid references public.battles(id) on delete set null,
  attempt_id uuid references public.attempts(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null,
  referral_code text check (referral_code is null or char_length(referral_code) <= 64),
  event_type text not null check (
    event_type in (
      'battle_visit',
      'challenge_start',
      'challenge_complete',
      'repeat_play',
      'share_click',
      'referred_visit',
      'referred_start'
    )
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_analytics_battle_event
  on public.analytics_events (battle_id, event_type, created_at desc);

-- 7. Reports & Moderation
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_user_id uuid references public.profiles(id) on delete set null,
  battle_id uuid references public.battles(id) on delete set null,
  question_id uuid references public.questions(id) on delete set null,
  target_user_id uuid references public.profiles(id) on delete set null,
  reason text not null check (char_length(trim(reason)) between 3 and 120),
  details text not null check (char_length(trim(details)) between 5 and 2000),
  contact_email text,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  moderator_id uuid references public.profiles(id) on delete set null,
  resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- 8. Append-Only Admin Audit Log
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles(id),
  action text not null check (char_length(trim(action)) between 2 and 80),
  target_table text not null check (char_length(trim(target_table)) between 2 and 60),
  target_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_log_created
  on public.admin_audit_log (created_at desc);
