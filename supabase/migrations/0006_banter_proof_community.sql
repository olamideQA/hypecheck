-- 0006_banter_proof_community.sql
-- Adds 1v1 callout duels, "Earn Your Mic" verified debate takes, global Proof Leaderboard & streaks,
-- shared question pools, and user-created community debate workflows.

-- 1. Expand battles for flagship vs community tiering, visibility, and shared vs side-specific questions.
alter table public.battles
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists battle_tier text not null default 'flagship' check (battle_tier in ('flagship', 'community')),
  add column if not exists visibility text not null default 'public' check (visibility in ('public', 'unlisted')),
  add column if not exists question_scope text not null default 'side_specific' check (question_scope in ('side_specific', 'shared'));

create index if not exists idx_battles_tier_vis_status
  on public.battles (battle_tier, visibility, status, published_at desc);

-- Allow shared neutral question pools where side_id is null.
alter table public.questions
  alter column side_id drop not null;

-- Track 1v1 callout targets on attempts.
alter table public.attempts
  add column if not exists challenged_attempt_id uuid references public.attempts(id) on delete set null;

create index if not exists idx_attempts_challenged
  on public.attempts (challenged_attempt_id)
  where challenged_attempt_id is not null;

create index if not exists idx_attempts_user_day_completed
  on public.attempts (user_id, day_bucket)
  where status = 'completed';

-- 2. Update publish requirement trigger for flagship vs community vs shared pools.
create or replace function public.enforce_battle_publish_requirements()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_side_count integer;
  v_min_questions integer;
  v_total_shared integer;
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    select count(*) into v_side_count
    from public.battle_sides s
    where s.battle_id = new.id;

    if v_side_count <> 2 then
      raise exception 'BATTLE_PUBLISH_REQUIRES_TWO_SIDES';
    end if;

    if new.question_scope = 'shared' then
      select count(*) into v_total_shared
      from public.questions q
      where q.battle_id = new.id
        and q.review_status = 'published';

      if v_total_shared < 8 then
        raise exception 'BATTLE_PUBLISH_REQUIRES_8_SHARED_QUESTIONS';
      end if;
    else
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

      if new.battle_tier = 'community' then
        if v_min_questions < 5 then
          raise exception 'BATTLE_PUBLISH_REQUIRES_5_QUESTIONS_PER_SIDE';
        end if;
      else
        if v_min_questions < 40 then
          raise exception 'BATTLE_PUBLISH_REQUIRES_40_QUESTIONS_PER_SIDE';
        end if;
      end if;
    end if;

    if new.published_at is null then
      new.published_at := now();
    end if;
  end if;
  return new;
end;
$$;

-- 3. Update start_or_resume_attempt to support shared question pools & 1v1 callout attachments.
drop function if exists public.start_or_resume_attempt(uuid, uuid, text);

create or replace function public.start_or_resume_attempt(
  p_battle_id uuid,
  p_side_id uuid,
  p_idempotency_key text,
  p_challenged_attempt_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_battle public.battles%rowtype;
  v_side public.battle_sides%rowtype;
  v_membership public.battle_memberships%rowtype;
  v_existing public.attempts%rowtype;
  v_challenger public.attempts%rowtype;
  v_valid_challenged_id uuid := null;
  v_day_bucket date;
  v_completed_today integer;
  v_total_completed_before integer;
  v_selected_q_ids uuid[];
  v_new_attempt_id uuid;
  v_i integer;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  if p_idempotency_key is null or char_length(trim(p_idempotency_key)) < 8 or char_length(p_idempotency_key) > 128 then
    raise exception 'INVALID_IDEMPOTENCY_KEY' using errcode = '22023';
  end if;

  -- Serialize concurrent requests per (user, battle).
  perform pg_advisory_xact_lock(hashtext(v_user_id::text || ':' || p_battle_id::text));

  select * into v_profile from public.profiles where id = v_user_id;
  if not found or v_profile.status <> 'active' then
    raise exception 'USER_BANNED_OR_MISSING' using errcode = '42501';
  end if;

  -- Idempotency replay check first.
  select * into v_existing
  from public.attempts a
  where a.user_id = v_user_id
    and a.idempotency_key = p_idempotency_key;

  if found then
    return public.get_attempt_state(v_existing.id);
  end if;

  select * into v_battle from public.battles where id = p_battle_id;
  if not found or v_battle.status <> 'published' then
    raise exception 'BATTLE_NOT_PUBLISHED' using errcode = 'P0002';
  end if;

  if (v_battle.starts_at is not null and now() < v_battle.starts_at)
     or (v_battle.ends_at is not null and now() > v_battle.ends_at) then
    raise exception 'BATTLE_OUTSIDE_ACTIVE_WINDOW' using errcode = 'P0001';
  end if;

  select * into v_side
  from public.battle_sides s
  where s.id = p_side_id and s.battle_id = p_battle_id;
  if not found then
    raise exception 'INVALID_SIDE' using errcode = '22023';
  end if;

  -- Side lock check / creation.
  select * into v_membership
  from public.battle_memberships m
  where m.battle_id = p_battle_id and m.user_id = v_user_id;

  if found then
    if v_membership.side_id <> p_side_id then
      raise exception 'SIDE_LOCKED' using errcode = 'P0001';
    end if;
  else
    insert into public.battle_memberships (battle_id, user_id, side_id)
    values (p_battle_id, v_user_id, p_side_id);
  end if;

  -- Resume existing in_progress attempt for this battle.
  select * into v_existing
  from public.attempts a
  where a.user_id = v_user_id
    and a.battle_id = p_battle_id
    and a.status = 'in_progress'
  limit 1;

  if found then
    return public.get_attempt_state(v_existing.id);
  end if;

  -- Enforce daily 3-attempt limit in configured business timezone.
  v_day_bucket := (now() at time zone v_battle.limit_timezone)::date;

  select count(*) into v_completed_today
  from public.attempts a
  where a.user_id = v_user_id
    and a.battle_id = p_battle_id
    and a.day_bucket = v_day_bucket
    and a.status = 'completed';

  if v_completed_today >= 3 then
    raise exception 'DAILY_LIMIT_REACHED' using errcode = 'P0001';
  end if;

  -- Validate optional 1v1 callout attempt (same battle, completed, not self).
  if p_challenged_attempt_id is not null then
    select * into v_challenger
    from public.attempts c
    where c.id = p_challenged_attempt_id
      and c.battle_id = p_battle_id
      and c.status = 'completed'
      and c.user_id <> v_user_id;

    if found then
      v_valid_challenged_id := v_challenger.id;
    end if;
  end if;

  -- Pick 5 published questions (supports both side-specific and shared neutral question banks).
  select array_agg(q.id) into v_selected_q_ids
  from (
    select q.id
    from public.questions q
    left join (
      select aq.question_id, max(a.started_at) as last_seen
      from public.attempt_questions aq
      join public.attempts a on a.id = aq.attempt_id
      where a.user_id = v_user_id and a.battle_id = p_battle_id
      group by aq.question_id
    ) seen on seen.question_id = q.id
    where q.battle_id = p_battle_id
      and q.review_status = 'published'
      and (
        (v_battle.question_scope = 'shared' and (q.side_id is null or q.side_id = p_side_id))
        or (v_battle.question_scope = 'side_specific' and q.side_id = p_side_id)
      )
    order by (seen.last_seen is not null) asc, seen.last_seen asc nulls first, random()
    limit 5
  ) q;

  if coalesce(array_length(v_selected_q_ids, 1), 0) < 5 then
    raise exception 'INSUFFICIENT_PUBLISHED_QUESTIONS' using errcode = 'P0001';
  end if;

  select count(*) into v_total_completed_before
  from public.attempts a
  where a.user_id = v_user_id
    and a.battle_id = p_battle_id
    and a.status = 'completed';

  insert into public.attempts (
    battle_id, user_id, side_id, day_bucket, status, score, idempotency_key, challenged_attempt_id
  ) values (
    p_battle_id, v_user_id, p_side_id, v_day_bucket, 'in_progress', 0, p_idempotency_key, v_valid_challenged_id
  )
  returning id into v_new_attempt_id;

  for v_i in 1..5 loop
    insert into public.attempt_questions (attempt_id, question_order, question_id)
    values (v_new_attempt_id, v_i::smallint, v_selected_q_ids[v_i]);
  end loop;

  insert into public.analytics_events (battle_id, attempt_id, user_id, event_type)
  values (
    p_battle_id,
    v_new_attempt_id,
    v_user_id,
    case when v_total_completed_before > 0 then 'repeat_play' else 'challenge_start' end
  );

  return public.get_attempt_state(v_new_attempt_id);
end;
$$;

revoke all on function public.start_or_resume_attempt(uuid, uuid, text, uuid) from public;
grant execute on function public.start_or_resume_attempt(uuid, uuid, text, uuid) to authenticated;

-- 4. Update get_battle_standings to include top Camp Captain per side.
create or replace function public.get_battle_standings(p_battle_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_battle public.battles%rowtype;
  v_sides jsonb;
  v_leaderboard jsonb;
  v_camp_captains jsonb;
  v_s1_eligible integer;
  v_s2_eligible integer;
  v_s1_avg numeric(5,2);
  v_s2_avg numeric(5,2);
  v_s1_id uuid;
  v_s2_id uuid;
  v_winner_status text;
  v_winner_side_id uuid := null;
begin
  select * into v_battle from public.battles where id = p_battle_id;
  if not found or (v_battle.status <> 'published' and not public.is_admin()) then
    raise exception 'BATTLE_NOT_FOUND' using errcode = 'P0002';
  end if;

  with eligible_user_avgs as (
    select
      a.side_id,
      a.user_id,
      p.display_name,
      round(avg(a.score)::numeric, 2) as user_avg,
      count(*)::integer as attempts_completed,
      max(a.completed_at) as last_completed_at
    from public.attempts a
    join public.profiles p on p.id = a.user_id
    where a.battle_id = p_battle_id
      and a.status = 'completed'
      and p.status = 'active'
      and p.role <> 'admin'
      and p.is_test_account = false
    group by a.side_id, a.user_id, p.display_name
  ),
  side_stats as (
    select
      s.id as side_id,
      s.slot,
      s.name,
      s.slug,
      s.accent_hex,
      s.badge_label,
      count(e.user_id)::integer as eligible_players,
      coalesce(round(avg(e.user_avg)::numeric, 2), 0.00)::numeric(5,2) as side_average
    from public.battle_sides s
    left join eligible_user_avgs e on e.side_id = s.id
    where s.battle_id = p_battle_id
    group by s.id, s.slot, s.name, s.slug, s.accent_hex, s.badge_label
    order by s.slot asc
  )
  select
    jsonb_agg(
      jsonb_build_object(
        'sideId', ss.side_id,
        'slot', ss.slot,
        'name', ss.name,
        'slug', ss.slug,
        'accentHex', ss.accent_hex,
        'badgeLabel', ss.badge_label,
        'eligiblePlayers', ss.eligible_players,
        'sideAverage', ss.side_average
      )
      order by ss.slot asc
    ),
    max(case when ss.slot = 1 then ss.side_id::text end)::uuid,
    max(case when ss.slot = 2 then ss.side_id::text end)::uuid,
    coalesce(max(case when ss.slot = 1 then ss.eligible_players end), 0),
    coalesce(max(case when ss.slot = 2 then ss.eligible_players end), 0),
    coalesce(max(case when ss.slot = 1 then ss.side_average end), 0.00),
    coalesce(max(case when ss.slot = 2 then ss.side_average end), 0.00)
  into v_sides, v_s1_id, v_s2_id, v_s1_eligible, v_s2_eligible, v_s1_avg, v_s2_avg
  from side_stats ss;

  if v_s1_eligible < v_battle.min_eligible_per_side or v_s2_eligible < v_battle.min_eligible_per_side then
    v_winner_status := 'insufficient_participation';
  elsif v_s1_avg = v_s2_avg then
    v_winner_status := 'draw';
  elsif v_s1_avg > v_s2_avg then
    v_winner_status := 'official_winner';
    v_winner_side_id := v_s1_id;
  else
    v_winner_status := 'official_winner';
    v_winner_side_id := v_s2_id;
  end if;

  with eligible_user_avgs as (
    select
      a.side_id,
      s.slot as side_slot,
      s.name as side_name,
      s.badge_label as side_badge,
      s.accent_hex as side_accent_hex,
      a.user_id,
      p.display_name,
      round(avg(a.score)::numeric, 2)::numeric(5,2) as avg_score,
      count(*)::integer as attempts_completed,
      max(a.completed_at) as last_completed_at
    from public.attempts a
    join public.profiles p on p.id = a.user_id
    join public.battle_sides s on s.id = a.side_id
    where a.battle_id = p_battle_id
      and a.status = 'completed'
      and p.status = 'active'
      and p.role <> 'admin'
      and p.is_test_account = false
    group by a.side_id, s.slot, s.name, s.badge_label, s.accent_hex, a.user_id, p.display_name
  ),
  ranked_captains as (
    select distinct on (e.side_id)
      e.side_id,
      e.side_slot,
      e.side_name,
      e.side_badge,
      e.side_accent_hex,
      e.user_id,
      e.display_name,
      e.avg_score,
      e.attempts_completed
    from eligible_user_avgs e
    order by e.side_id, e.avg_score desc, e.attempts_completed desc, e.last_completed_at asc
  ),
  top_fifty as (
    select *
    from eligible_user_avgs
    order by avg_score desc, attempts_completed desc, last_completed_at asc
    limit 50
  )
  select
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'userId', t.user_id,
            'displayName', t.display_name,
            'sideId', t.side_id,
            'sideName', t.side_name,
            'sideBadge', t.side_badge,
            'sideAccentHex', t.side_accent_hex,
            'avgScore', t.avg_score,
            'attemptsCompleted', t.attempts_completed
          )
          order by t.avg_score desc, t.attempts_completed desc, t.last_completed_at asc
        )
        from top_fifty t
      ),
      '[]'::jsonb
    ),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'userId', c.user_id,
            'displayName', c.display_name,
            'sideId', c.side_id,
            'sideName', c.side_name,
            'sideBadge', c.side_badge,
            'sideAccentHex', c.side_accent_hex,
            'avgScore', c.avg_score,
            'attemptsCompleted', c.attempts_completed
          )
          order by c.side_slot asc
        )
        from ranked_captains c
      ),
      '[]'::jsonb
    )
  into v_leaderboard, v_camp_captains;

  return jsonb_build_object(
    'battleId', p_battle_id,
    'minEligiblePerSide', v_battle.min_eligible_per_side,
    'isOfficial', (v_winner_status <> 'insufficient_participation'),
    'winnerStatus', v_winner_status,
    'winnerSideId', v_winner_side_id,
    'sides', coalesce(v_sides, '[]'::jsonb),
    'leaderboard', v_leaderboard,
    'campCaptains', v_camp_captains
  );
end;
$$;

-- 5. Update get_verified_result_card to include 1v1 callout comparison & live standings snapshot.
create or replace function public.get_verified_result_card(p_attempt_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_attempt public.attempts%rowtype;
  v_battle public.battles%rowtype;
  v_side public.battle_sides%rowtype;
  v_profile public.profiles%rowtype;
  v_standings jsonb;
  v_challenger_attempt public.attempts%rowtype;
  v_challenger_side public.battle_sides%rowtype;
  v_challenger_profile public.profiles%rowtype;
  v_challenger_json jsonb := null;
  v_outcome text;
begin
  select * into v_attempt
  from public.attempts a
  where a.id = p_attempt_id and a.status = 'completed';

  if not found then
    return null;
  end if;

  select * into v_battle from public.battles where id = v_attempt.battle_id;
  if not found or v_battle.status <> 'published' then
    return null;
  end if;

  select * into v_side from public.battle_sides where id = v_attempt.side_id;
  select * into v_profile from public.profiles where id = v_attempt.user_id;
  v_standings := public.get_battle_standings(v_battle.id);

  if v_attempt.challenged_attempt_id is not null then
    select * into v_challenger_attempt
    from public.attempts ca
    where ca.id = v_attempt.challenged_attempt_id
      and ca.status = 'completed'
      and ca.battle_id = v_battle.id;

    if found then
      select * into v_challenger_side from public.battle_sides where id = v_challenger_attempt.side_id;
      select * into v_challenger_profile from public.profiles where id = v_challenger_attempt.user_id;

      if v_attempt.score > v_challenger_attempt.score then
        v_outcome := 'won';
      elsif v_attempt.score < v_challenger_attempt.score then
        v_outcome := 'lost';
      else
        v_outcome := 'tied';
      end if;

      v_challenger_json := jsonb_build_object(
        'attemptId', v_challenger_attempt.id,
        'playerDisplayName', case when v_challenger_profile.status = 'active' then v_challenger_profile.display_name else 'Player' end,
        'sideName', v_challenger_side.name,
        'sideBadge', v_challenger_side.badge_label,
        'sideAccentHex', v_challenger_side.accent_hex,
        'score', v_challenger_attempt.score,
        'outcome', v_outcome
      );
    end if;
  end if;

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'battleId', v_battle.id,
    'battleSlug', v_battle.slug,
    'battleTitle', v_battle.title,
    'sideId', v_side.id,
    'sideName', v_side.name,
    'sideBadge', v_side.badge_label,
    'sideAccentHex', v_side.accent_hex,
    'playerDisplayName', case when v_profile.status = 'active' then v_profile.display_name else 'Player' end,
    'score', v_attempt.score,
    'maxScore', 50,
    'completedAt', v_attempt.completed_at,
    'isOfficial', (v_standings ->> 'isOfficial')::boolean,
    'winnerStatus', v_standings ->> 'winnerStatus',
    'challenger', v_challenger_json,
    'standingsSnapshot', jsonb_build_object(
      'minEligiblePerSide', (v_standings ->> 'minEligiblePerSide')::integer,
      'winnerSideId', v_standings ->> 'winnerSideId',
      'sides', v_standings -> 'sides'
    )
  );
end;
$$;

-- 6. "Earn Your Mic" Debate Takes & Endorsements
create table if not exists public.battle_takes (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.battles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  side_id uuid not null,
  foreign key (side_id, battle_id) references public.battle_sides(id, battle_id) on delete cascade,
  body text not null check (char_length(trim(body)) between 3 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (battle_id, user_id)
);

create index if not exists idx_battle_takes_battle
  on public.battle_takes (battle_id, updated_at desc);

create trigger trg_battle_takes_updated_at
  before update on public.battle_takes
  for each row execute function public.set_updated_at();

create table if not exists public.take_endorsements (
  take_id uuid not null references public.battle_takes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (take_id, user_id)
);

alter table public.battle_takes enable row level security;
alter table public.take_endorsements enable row level security;

create policy battle_takes_select_published
  on public.battle_takes for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.battles b
      where b.id = battle_id
        and (b.status = 'published' or public.is_admin())
    )
  );

create policy take_endorsements_select_public
  on public.take_endorsements for select
  to anon, authenticated
  using (true);

grant select on public.battle_takes, public.take_endorsements to anon, authenticated;

-- Submit or update a verified fan's pinned 1-sentence take (requires >= 1 completed round in battle).
create or replace function public.submit_battle_take(
  p_battle_id uuid,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_battle public.battles%rowtype;
  v_membership public.battle_memberships%rowtype;
  v_completed_count integer;
  v_clean_body text;
  v_take_id uuid;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_profile from public.profiles where id = v_user_id;
  if not found or v_profile.status <> 'active' then
    raise exception 'USER_BANNED_OR_MISSING' using errcode = '42501';
  end if;

  select * into v_battle from public.battles where id = p_battle_id;
  if not found or v_battle.status <> 'published' then
    raise exception 'BATTLE_NOT_PUBLISHED' using errcode = 'P0002';
  end if;

  select * into v_membership
  from public.battle_memberships m
  where m.battle_id = p_battle_id and m.user_id = v_user_id;
  if not found then
    raise exception 'USER_MUST_COMPLETE_ROUND_TO_SPEAK' using errcode = 'P0001';
  end if;

  select count(*) into v_completed_count
  from public.attempts a
  where a.battle_id = p_battle_id
    and a.user_id = v_user_id
    and a.status = 'completed';

  if v_completed_count < 1 then
    raise exception 'USER_MUST_COMPLETE_ROUND_TO_SPEAK' using errcode = 'P0001';
  end if;

  v_clean_body := regexp_replace(trim(coalesce(p_body, '')), '\s+', ' ', 'g');
  if char_length(v_clean_body) < 3 or char_length(v_clean_body) > 180 then
    raise exception 'INVALID_TAKE_LENGTH' using errcode = '22023';
  end if;

  insert into public.battle_takes (battle_id, user_id, side_id, body)
  values (p_battle_id, v_user_id, v_membership.side_id, v_clean_body)
  on conflict (battle_id, user_id) do update
    set body = excluded.body,
        updated_at = now()
  returning id into v_take_id;

  return jsonb_build_object(
    'takeId', v_take_id,
    'battleId', p_battle_id,
    'body', v_clean_body
  );
end;
$$;

revoke all on function public.submit_battle_take(uuid, text) from public;
grant execute on function public.submit_battle_take(uuid, text) to authenticated;

create or replace function public.toggle_take_endorsement(p_take_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_take public.battle_takes%rowtype;
  v_endorsed boolean;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_profile from public.profiles where id = v_user_id;
  if not found or v_profile.status <> 'active' then
    raise exception 'USER_BANNED_OR_MISSING' using errcode = '42501';
  end if;

  select t.* into v_take
  from public.battle_takes t
  join public.battles b on b.id = t.battle_id
  where t.id = p_take_id
    and b.status = 'published';

  if not found then
    raise exception 'TAKE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_take.user_id = v_user_id then
    raise exception 'CANNOT_ENDORSE_OWN_TAKE' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.take_endorsements te
    where te.take_id = p_take_id and te.user_id = v_user_id
  ) then
    delete from public.take_endorsements
    where take_id = p_take_id and user_id = v_user_id;
    v_endorsed := false;
  else
    insert into public.take_endorsements (take_id, user_id)
    values (p_take_id, v_user_id);
    v_endorsed := true;
  end if;

  select count(*)::integer into v_count
  from public.take_endorsements te
  where te.take_id = p_take_id;

  return jsonb_build_object(
    'takeId', p_take_id,
    'endorsed', v_endorsed,
    'endorsementsCount', v_count
  );
end;
$$;

revoke all on function public.toggle_take_endorsement(uuid) from public;
grant execute on function public.toggle_take_endorsement(uuid) to authenticated;

create or replace function public.get_battle_takes(
  p_battle_id uuid,
  p_limit integer default 30
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_viewer_id uuid := auth.uid();
  v_battle public.battles%rowtype;
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_rows jsonb;
begin
  select * into v_battle from public.battles where id = p_battle_id;
  if not found or (v_battle.status <> 'published' and not public.is_admin()) then
    return '[]'::jsonb;
  end if;

  with battle_user_stats as (
    select
      a.user_id,
      round(avg(a.score)::numeric, 2)::numeric(5,2) as avg_score,
      max(a.score)::integer as best_score,
      count(*)::integer as attempts_completed
    from public.attempts a
    where a.battle_id = p_battle_id
      and a.status = 'completed'
    group by a.user_id
  ),
  user_days as (
    select distinct a.user_id, a.day_bucket
    from public.attempts a
    where a.status = 'completed'
  ),
  grouped_days as (
    select
      user_id,
      day_bucket,
      day_bucket - (row_number() over (partition by user_id order by day_bucket asc))::integer as grp
    from user_days
  ),
  user_streaks as (
    select
      user_id,
      coalesce(max(cnt) filter (where max_day >= v_today - 1), 0)::integer as current_streak
    from (
      select user_id, grp, count(*)::integer as cnt, max(day_bucket) as max_day
      from grouped_days
      group by user_id, grp
    ) s
    group by user_id
  ),
  take_rows as (
    select
      t.id as take_id,
      t.user_id,
      p.display_name,
      t.side_id,
      s.name as side_name,
      s.badge_label as side_badge,
      s.accent_hex as side_accent_hex,
      t.body,
      t.created_at,
      t.updated_at,
      coalesce(bus.avg_score, 0.00) as avg_score,
      coalesce(bus.best_score, 0) as best_score,
      coalesce(bus.attempts_completed, 0) as attempts_completed,
      coalesce(us.current_streak, 0) as current_streak,
      (select count(*)::integer from public.take_endorsements te where te.take_id = t.id) as endorsements_count,
      (
        v_viewer_id is not null
        and exists (
          select 1 from public.take_endorsements te
          where te.take_id = t.id and te.user_id = v_viewer_id
        )
      ) as viewer_endorsed
    from public.battle_takes t
    join public.profiles p on p.id = t.user_id
    join public.battle_sides s on s.id = t.side_id
    left join battle_user_stats bus on bus.user_id = t.user_id
    left join user_streaks us on us.user_id = t.user_id
    where t.battle_id = p_battle_id
      and p.status = 'active'
      and coalesce(bus.attempts_completed, 0) >= 1
    order by endorsements_count desc, t.updated_at desc
    limit greatest(1, least(coalesce(p_limit, 30), 100))
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'takeId', r.take_id,
        'userId', r.user_id,
        'displayName', r.display_name,
        'sideId', r.side_id,
        'sideName', r.side_name,
        'sideBadge', r.side_badge,
        'sideAccentHex', r.side_accent_hex,
        'body', r.body,
        'avgScore', r.avg_score,
        'bestScore', r.best_score,
        'attemptsCompleted', r.attempts_completed,
        'currentStreakDays', r.current_streak,
        'endorsementsCount', r.endorsements_count,
        'viewerEndorsed', r.viewer_endorsed,
        'updatedAt', r.updated_at
      )
      order by r.endorsements_count desc, r.updated_at desc
    ),
    '[]'::jsonb
  )
  into v_rows
  from take_rows r;

  return v_rows;
end;
$$;

revoke all on function public.get_battle_takes(uuid, integer) from public;
grant execute on function public.get_battle_takes(uuid, integer) to anon, authenticated;

-- 7. Global Top Users Proof Leaderboard & Streaks
create or replace function public.get_global_leaderboard(p_limit integer default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_entries jsonb;
  v_total_competitors integer;
begin
  with eligible_attempts as (
    select
      a.id,
      a.user_id,
      a.battle_id,
      a.score,
      a.day_bucket,
      a.challenged_attempt_id,
      a.completed_at,
      p.display_name
    from public.attempts a
    join public.profiles p on p.id = a.user_id
    where a.status = 'completed'
      and p.status = 'active'
      and p.role <> 'admin'
      and p.is_test_account = false
  ),
  user_days as (
    select distinct user_id, day_bucket
    from eligible_attempts
  ),
  grouped_days as (
    select
      user_id,
      day_bucket,
      day_bucket - (row_number() over (partition by user_id order by day_bucket asc))::integer as grp
    from user_days
  ),
  streaks as (
    select
      user_id,
      max(cnt)::integer as longest_streak,
      coalesce(max(cnt) filter (where max_day >= v_today - 1), 0)::integer as current_streak,
      bool_or(max_day = v_today) as active_today
    from (
      select user_id, grp, count(*)::integer as cnt, max(day_bucket) as max_day
      from grouped_days
      group by user_id, grp
    ) g
    group by user_id
  ),
  duel_victories as (
    select user_id, count(distinct opponent_id)::integer as duel_wins
    from (
      select a.user_id, c.user_id as opponent_id
      from public.attempts a
      join public.attempts c on c.id = a.challenged_attempt_id
      where a.status = 'completed'
        and c.status = 'completed'
        and a.user_id <> c.user_id
        and a.score > c.score
      union
      select c.user_id, a.user_id as opponent_id
      from public.attempts a
      join public.attempts c on c.id = a.challenged_attempt_id
      where a.status = 'completed'
        and c.status = 'completed'
        and a.user_id <> c.user_id
        and c.score > a.score
    ) w
    group by user_id
  ),
  aggregated as (
    select
      ea.user_id,
      ea.display_name,
      round(avg(ea.score)::numeric, 2)::numeric(5,2) as overall_avg,
      round((avg(ea.score) * 2)::numeric, 1)::numeric(5,1) as accuracy_pct,
      count(distinct ea.battle_id)::integer as battles_played,
      count(*)::integer as total_attempts,
      count(*) filter (where ea.score = 50)::integer as perfect_scores,
      max(ea.completed_at) as last_completed_at,
      coalesce(dv.duel_wins, 0)::integer as duel_wins,
      coalesce(st.current_streak, 0)::integer as current_streak,
      coalesce(st.longest_streak, 0)::integer as longest_streak,
      coalesce(st.active_today, false) as active_today
    from eligible_attempts ea
    left join duel_victories dv on dv.user_id = ea.user_id
    left join streaks st on st.user_id = ea.user_id
    group by ea.user_id, ea.display_name, dv.duel_wins, st.current_streak, st.longest_streak, st.active_today
  ),
  scored as (
    select
      ag.*,
      round(
        (ag.overall_avg * 12.0)
        + (0.4 + 0.6 * (ag.overall_avg / 50.0)) * (
            least(ag.battles_played, 10) * 25.0
            + least(ag.perfect_scores, 10) * 18.0
            + least(ag.duel_wins, 10) * 25.0
            + least(ag.current_streak, 14) * 10.0
          )
      )::integer as proof_score
    from aggregated ag
  ),
  ranked as (
    select
      s.*,
      row_number() over (order by s.proof_score desc, s.overall_avg desc, s.total_attempts desc, s.last_completed_at asc)::integer as rank_num
    from scored s
  )
  select
    (select count(*)::integer from ranked),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'rank', r.rank_num,
            'userId', r.user_id,
            'displayName', r.display_name,
            'proofScore', r.proof_score,
            'overallAvg', r.overall_avg,
            'accuracyPct', r.accuracy_pct,
            'battlesPlayed', r.battles_played,
            'totalAttempts', r.total_attempts,
            'perfectScores', r.perfect_scores,
            'duelWins', r.duel_wins,
            'currentStreakDays', r.current_streak,
            'longestStreakDays', r.longest_streak,
            'activeToday', r.active_today
          )
          order by r.rank_num asc
        )
        from (select * from ranked order by rank_num asc limit greatest(1, least(coalesce(p_limit, 50), 100))) r
      ),
      '[]'::jsonb
    )
  into v_total_competitors, v_entries;

  return jsonb_build_object(
    'totalCompetitors', coalesce(v_total_competitors, 0),
    'entries', coalesce(v_entries, '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_global_leaderboard(integer) from public;
grant execute on function public.get_global_leaderboard(integer) to anon, authenticated;

-- Single competitor proof dossier + active streak state + camp return alerts.
create or replace function public.get_user_proof_profile(p_user_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_viewer_id uuid := auth.uid();
  v_target_id uuid := coalesce(p_user_id, auth.uid());
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_entry jsonb := null;
  v_rank integer := null;
  v_camp_alerts jsonb := '[]'::jsonb;
  v_created_count integer := 0;
begin
  if v_target_id is null then
    return null;
  end if;

  with eligible_attempts as (
    select
      a.id,
      a.user_id,
      a.battle_id,
      a.score,
      a.day_bucket,
      a.challenged_attempt_id,
      a.completed_at,
      p.display_name
    from public.attempts a
    join public.profiles p on p.id = a.user_id
    where a.status = 'completed'
      and p.status = 'active'
      and p.role <> 'admin'
      and p.is_test_account = false
  ),
  user_days as (
    select distinct user_id, day_bucket
    from eligible_attempts
  ),
  grouped_days as (
    select
      user_id,
      day_bucket,
      day_bucket - (row_number() over (partition by user_id order by day_bucket asc))::integer as grp
    from user_days
  ),
  streaks as (
    select
      user_id,
      max(cnt)::integer as longest_streak,
      coalesce(max(cnt) filter (where max_day >= v_today - 1), 0)::integer as current_streak,
      bool_or(max_day = v_today) as active_today
    from (
      select user_id, grp, count(*)::integer as cnt, max(day_bucket) as max_day
      from grouped_days
      group by user_id, grp
    ) g
    group by user_id
  ),
  duel_victories as (
    select user_id, count(distinct opponent_id)::integer as duel_wins
    from (
      select a.user_id, c.user_id as opponent_id
      from public.attempts a
      join public.attempts c on c.id = a.challenged_attempt_id
      where a.status = 'completed'
        and c.status = 'completed'
        and a.user_id <> c.user_id
        and a.score > c.score
      union
      select c.user_id, a.user_id as opponent_id
      from public.attempts a
      join public.attempts c on c.id = a.challenged_attempt_id
      where a.status = 'completed'
        and c.status = 'completed'
        and a.user_id <> c.user_id
        and c.score > a.score
    ) w
    group by user_id
  ),
  aggregated as (
    select
      ea.user_id,
      ea.display_name,
      round(avg(ea.score)::numeric, 2)::numeric(5,2) as overall_avg,
      round((avg(ea.score) * 2)::numeric, 1)::numeric(5,1) as accuracy_pct,
      count(distinct ea.battle_id)::integer as battles_played,
      count(*)::integer as total_attempts,
      count(*) filter (where ea.score = 50)::integer as perfect_scores,
      max(ea.completed_at) as last_completed_at,
      coalesce(dv.duel_wins, 0)::integer as duel_wins,
      coalesce(st.current_streak, 0)::integer as current_streak,
      coalesce(st.longest_streak, 0)::integer as longest_streak,
      coalesce(st.active_today, false) as active_today
    from eligible_attempts ea
    left join duel_victories dv on dv.user_id = ea.user_id
    left join streaks st on st.user_id = ea.user_id
    group by ea.user_id, ea.display_name, dv.duel_wins, st.current_streak, st.longest_streak, st.active_today
  ),
  scored as (
    select
      ag.*,
      round(
        (ag.overall_avg * 12.0)
        + (0.4 + 0.6 * (ag.overall_avg / 50.0)) * (
            least(ag.battles_played, 10) * 25.0
            + least(ag.perfect_scores, 10) * 18.0
            + least(ag.duel_wins, 10) * 25.0
            + least(ag.current_streak, 14) * 10.0
          )
      )::integer as proof_score
    from aggregated ag
  ),
  ranked as (
    select
      s.*,
      row_number() over (order by s.proof_score desc, s.overall_avg desc, s.total_attempts desc, s.last_completed_at asc)::integer as rank_num
    from scored s
  )
  select
    r.rank_num,
    jsonb_build_object(
      'rank', r.rank_num,
      'userId', r.user_id,
      'displayName', r.display_name,
      'proofScore', r.proof_score,
      'overallAvg', r.overall_avg,
      'accuracyPct', r.accuracy_pct,
      'battlesPlayed', r.battles_played,
      'totalAttempts', r.total_attempts,
      'perfectScores', r.perfect_scores,
      'duelWins', r.duel_wins,
      'currentStreakDays', r.current_streak,
      'longestStreakDays', r.longest_streak,
      'activeToday', r.active_today
    )
  into v_rank, v_entry
  from ranked r
  where r.user_id = v_target_id;

  select count(*)::integer into v_created_count
  from public.battles b
  where b.created_by = v_target_id
    and b.status = 'published';

  -- Private action alerts strictly for the logged-in owner
  if v_viewer_id is not null and v_viewer_id = v_target_id then
    with joined_battles as (
      select
        bm.battle_id,
        bm.side_id as my_side_id,
        b.slug as battle_slug,
        b.title as battle_title,
        b.limit_timezone,
        ms.name as my_side_name,
        ms.accent_hex as my_side_accent_hex,
        rs.id as rival_side_id,
        rs.name as rival_side_name,
        (
          select count(*)::integer
          from public.attempts a2
          where a2.battle_id = bm.battle_id
            and a2.user_id = v_target_id
            and a2.status = 'completed'
            and a2.day_bucket = (now() at time zone b.limit_timezone)::date
        ) as runs_today
      from public.battle_memberships bm
      join public.battles b on b.id = bm.battle_id
      join public.battle_sides ms on ms.id = bm.side_id
      join public.battle_sides rs on rs.battle_id = bm.battle_id and rs.id <> bm.side_id
      where bm.user_id = v_target_id
        and b.status = 'published'
    ),
    battle_avgs as (
      select
        jb.*,
        coalesce((
          select round(avg(user_avg)::numeric, 2)
          from (
            select avg(a3.score) as user_avg
            from public.attempts a3
            join public.profiles p3 on p3.id = a3.user_id
            where a3.battle_id = jb.battle_id
              and a3.side_id = jb.my_side_id
              and a3.status = 'completed'
              and p3.status = 'active'
              and p3.role <> 'admin'
              and p3.is_test_account = false
            group by a3.user_id
          ) u1
        ), 0.00)::numeric(5,2) as my_side_avg,
        coalesce((
          select round(avg(user_avg)::numeric, 2)
          from (
            select avg(a4.score) as user_avg
            from public.attempts a4
            join public.profiles p4 on p4.id = a4.user_id
            where a4.battle_id = jb.battle_id
              and a4.side_id = jb.rival_side_id
              and a4.status = 'completed'
              and p4.status = 'active'
              and p4.role <> 'admin'
              and p4.is_test_account = false
            group by a4.user_id
          ) u2
        ), 0.00)::numeric(5,2) as rival_side_avg
      from joined_battles jb
    )
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'battleId', ba.battle_id,
          'battleSlug', ba.battle_slug,
          'battleTitle', ba.battle_title,
          'mySideName', ba.my_side_name,
          'mySideAccentHex', ba.my_side_accent_hex,
          'rivalSideName', ba.rival_side_name,
          'mySideAvg', ba.my_side_avg,
          'rivalSideAvg', ba.rival_side_avg,
          'runsLeftToday', greatest(0, 3 - ba.runs_today)
        )
        order by (ba.my_side_avg - ba.rival_side_avg) asc
      ),
      '[]'::jsonb
    )
    into v_camp_alerts
    from battle_avgs ba;
  end if;

  return jsonb_build_object(
    'rank', v_rank,
    'stats', v_entry,
    'debatesCreated', v_created_count,
    'campAlerts', coalesce(v_camp_alerts, '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_user_proof_profile(uuid) from public;
grant execute on function public.get_user_proof_profile(uuid) to anon, authenticated;

-- 8. Atomic Community Debate Creation RPC (enforces user auth, rate quota, & publish gate trigger)
create or replace function public.create_community_debate(
  p_slug text,
  p_title text,
  p_category text,
  p_description text,
  p_rules_summary text,
  p_question_scope text,
  p_visibility text,
  p_min_eligible_per_side integer,
  p_side1 jsonb,
  p_side2 jsonb,
  p_questions jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_recent_count integer;
  v_battle_id uuid;
  v_s1_id uuid;
  v_s2_id uuid;
  v_q jsonb;
  v_side_slot integer;
  v_target_side_id uuid;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_profile from public.profiles where id = v_user_id;
  if not found or v_profile.status <> 'active' then
    raise exception 'USER_BANNED_OR_MISSING' using errcode = '42501';
  end if;

  if v_profile.role <> 'admin' then
    select count(*) into v_recent_count
    from public.battles b
    where b.created_by = v_user_id
      and b.created_at > now() - interval '24 hours';

    if v_recent_count >= 5 then
      raise exception 'DAILY_DEBATE_LIMIT_REACHED' using errcode = 'P0001';
    end if;
  end if;

  if exists (select 1 from public.battles where slug = p_slug) then
    raise exception 'DEBATE_SLUG_TAKEN' using errcode = '23505';
  end if;

  if p_question_scope not in ('shared', 'side_specific') then
    raise exception 'INVALID_QUESTION_SCOPE' using errcode = '22023';
  end if;

  if p_visibility not in ('public', 'unlisted') then
    raise exception 'INVALID_VISIBILITY' using errcode = '22023';
  end if;

  if p_min_eligible_per_side < 5 or p_min_eligible_per_side > 100 then
    raise exception 'INVALID_STAKE_THRESHOLD' using errcode = '22023';
  end if;

  insert into public.battles (
    slug, title, category, description, rules_summary, limit_timezone,
    min_eligible_per_side, status, created_by, battle_tier, visibility, question_scope
  ) values (
    p_slug, trim(p_title), p_category, trim(p_description), trim(p_rules_summary), 'Africa/Lagos',
    p_min_eligible_per_side, 'draft', v_user_id, 'community', p_visibility, p_question_scope
  )
  returning id into v_battle_id;

  insert into public.battle_sides (battle_id, slot, name, slug, accent_hex, badge_label)
  values (
    v_battle_id,
    1,
    trim(p_side1 ->> 'name'),
    p_side1 ->> 'slug',
    p_side1 ->> 'accentHex',
    upper(trim(p_side1 ->> 'badgeLabel'))
  )
  returning id into v_s1_id;

  insert into public.battle_sides (battle_id, slot, name, slug, accent_hex, badge_label)
  values (
    v_battle_id,
    2,
    trim(p_side2 ->> 'name'),
    p_side2 ->> 'slug',
    p_side2 ->> 'accentHex',
    upper(trim(p_side2 ->> 'badgeLabel'))
  )
  returning id into v_s2_id;

  if jsonb_typeof(p_questions) <> 'array' then
    raise exception 'INVALID_QUESTIONS_PAYLOAD' using errcode = '22023';
  end if;

  for v_q in select * from jsonb_array_elements(p_questions)
  loop
    v_side_slot := case when v_q ->> 'sideSlot' is null then null else (v_q ->> 'sideSlot')::integer end;

    if p_question_scope = 'shared' then
      v_target_side_id := null;
    elsif v_side_slot = 1 then
      v_target_side_id := v_s1_id;
    elsif v_side_slot = 2 then
      v_target_side_id := v_s2_id;
    else
      raise exception 'INVALID_SIDE_SLOT' using errcode = '22023';
    end if;

    insert into public.questions (
      battle_id, side_id, prompt, options, correct_option, explanation, source_reference, review_status
    ) values (
      v_battle_id,
      v_target_side_id,
      trim(v_q ->> 'prompt'),
      v_q -> 'options',
      (v_q ->> 'correctOption')::smallint,
      nullif(trim(coalesce(v_q ->> 'explanation', '')), ''),
      coalesce(nullif(trim(coalesce(v_q ->> 'sourceReference', '')), ''), 'Community Creator Source'),
      'published'
    );
  end loop;

  -- Trigger enforces >= 8 shared OR >= 5 per side before flipping published.
  update public.battles
  set status = 'published'
  where id = v_battle_id;

  return jsonb_build_object(
    'battleId', v_battle_id,
    'slug', p_slug,
    'title', trim(p_title),
    'visibility', p_visibility
  );
end;
$$;

revoke all on function public.create_community_debate(text, text, text, text, text, text, text, integer, jsonb, jsonb, jsonb) from public;
grant execute on function public.create_community_debate(text, text, text, text, text, text, text, integer, jsonb, jsonb, jsonb) to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant all privileges on table public.battle_takes, public.take_endorsements to service_role';
    execute 'grant all privileges on all routines in schema public to service_role';
  end if;
end $$;

