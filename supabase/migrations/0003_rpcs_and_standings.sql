-- 0003_rpcs_and_standings.sql
-- Server-authoritative quiz RPCs, safe DTO getters, and standings math.

-- Helper: return sanitized attempt state (never exposes correct_option/explanation for unanswered in_progress slots).
create or replace function public.get_attempt_state(p_attempt_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_attempt public.attempts%rowtype;
  v_battle public.battles%rowtype;
  v_side public.battle_sides%rowtype;
  v_attempts_used integer;
  v_questions jsonb;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_attempt
  from public.attempts a
  where a.id = p_attempt_id;

  if not found then
    raise exception 'ATTEMPT_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_attempt.user_id <> v_user_id and not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select * into v_battle from public.battles where id = v_attempt.battle_id;
  select * into v_side from public.battle_sides where id = v_attempt.side_id;

  select count(*) into v_attempts_used
  from public.attempts a
  where a.user_id = v_attempt.user_id
    and a.battle_id = v_attempt.battle_id
    and a.day_bucket = v_attempt.day_bucket
    and a.status = 'completed';

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'order', aq.question_order,
        'questionId', q.id,
        'prompt', q.prompt,
        'options', q.options,
        'selectedOption', aq.selected_option,
        'isCorrect', case when aq.selected_option is not null or v_attempt.status = 'completed' then aq.is_correct else null end,
        'points', aq.points,
        'correctOption', case when aq.selected_option is not null or v_attempt.status = 'completed' then q.correct_option else null end,
        'explanation', case when aq.selected_option is not null or v_attempt.status = 'completed' then q.explanation else null end,
        'sourceReference', case when aq.selected_option is not null or v_attempt.status = 'completed' then q.source_reference else null end
      )
      order by aq.question_order asc
    ),
    '[]'::jsonb
  )
  into v_questions
  from public.attempt_questions aq
  join public.questions q on q.id = aq.question_id
  where aq.attempt_id = v_attempt.id;

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'battleId', v_attempt.battle_id,
    'battleSlug', v_battle.slug,
    'battleTitle', v_battle.title,
    'sideId', v_side.id,
    'sideName', v_side.name,
    'sideAccentHex', v_side.accent_hex,
    'status', v_attempt.status,
    'score', v_attempt.score,
    'dayBucket', v_attempt.day_bucket,
    'attemptsCompletedToday', v_attempts_used,
    'dailyLimit', 3,
    'startedAt', v_attempt.started_at,
    'completedAt', v_attempt.completed_at,
    'questions', v_questions
  );
end;
$$;

revoke all on function public.get_attempt_state(uuid) from public;
grant execute on function public.get_attempt_state(uuid) to authenticated;

-- Atomic start or resume attempt (enforces side lock, daily 3-attempt limit, no question reroll, idempotency).
create or replace function public.start_or_resume_attempt(
  p_battle_id uuid,
  p_side_id uuid,
  p_idempotency_key text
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

  -- Resume existing in_progress attempt for this battle (prevents question reroll or parallel attempts).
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

  -- Pick 5 published questions for the locked side, prioritizing least-recently-seen by this user.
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
      and q.side_id = p_side_id
      and q.review_status = 'published'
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
    battle_id, user_id, side_id, day_bucket, status, score, idempotency_key
  ) values (
    p_battle_id, v_user_id, p_side_id, v_day_bucket, 'in_progress', 0, p_idempotency_key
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

revoke all on function public.start_or_resume_attempt(uuid, uuid, text) from public;
grant execute on function public.start_or_resume_attempt(uuid, uuid, text) to authenticated;

-- Atomic server-side grading for a single question slot (idempotent on duplicate submission).
create or replace function public.submit_attempt_answer(
  p_attempt_id uuid,
  p_question_order smallint,
  p_selected_option smallint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_attempt public.attempts%rowtype;
  v_aq public.attempt_questions%rowtype;
  v_q public.questions%rowtype;
  v_is_correct boolean;
  v_points smallint;
  v_remaining integer;
  v_total_score smallint;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  if p_question_order < 1 or p_question_order > 5 then
    raise exception 'INVALID_QUESTION_ORDER' using errcode = '22023';
  end if;

  if p_selected_option < 0 or p_selected_option > 3 then
    raise exception 'INVALID_OPTION' using errcode = '22023';
  end if;

  select * into v_attempt
  from public.attempts a
  where a.id = p_attempt_id
  for update;

  if not found then
    raise exception 'ATTEMPT_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_attempt.user_id <> v_user_id then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select * into v_aq
  from public.attempt_questions aq
  where aq.attempt_id = p_attempt_id
    and aq.question_order = p_question_order
  for update;

  if not found then
    raise exception 'QUESTION_SLOT_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into v_q
  from public.questions q
  where q.id = v_aq.question_id;

  -- Idempotency: if this slot was already answered, return recorded outcome without re-scoring or mutating.
  if v_aq.selected_option is not null then
    return jsonb_build_object(
      'attemptId', v_attempt.id,
      'questionOrder', v_aq.question_order,
      'selectedOption', v_aq.selected_option,
      'isCorrect', v_aq.is_correct,
      'correctOption', v_q.correct_option,
      'explanation', v_q.explanation,
      'sourceReference', v_q.source_reference,
      'pointsAwarded', v_aq.points,
      'attemptCompleted', (v_attempt.status = 'completed'),
      'totalScore', v_attempt.score,
      'alreadySubmitted', true
    );
  end if;

  if v_attempt.status <> 'in_progress' then
    raise exception 'ATTEMPT_NOT_IN_PROGRESS' using errcode = 'P0001';
  end if;

  v_is_correct := (p_selected_option = v_q.correct_option);
  v_points := case when v_is_correct then 10 else 0 end;

  update public.attempt_questions
  set selected_option = p_selected_option,
      is_correct = v_is_correct,
      points = v_points,
      answered_at = now()
  where attempt_id = p_attempt_id
    and question_order = p_question_order;

  select
    count(*) filter (where selected_option is null),
    coalesce(sum(points), 0)::smallint
  into v_remaining, v_total_score
  from public.attempt_questions
  where attempt_id = p_attempt_id;

  if v_remaining = 0 then
    update public.attempts
    set status = 'completed',
        score = v_total_score,
        completed_at = now()
    where id = p_attempt_id;

    insert into public.analytics_events (battle_id, attempt_id, user_id, event_type)
    values (v_attempt.battle_id, v_attempt.id, v_user_id, 'challenge_complete');
  else
    update public.attempts
    set score = v_total_score
    where id = p_attempt_id;
  end if;

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'questionOrder', p_question_order,
    'selectedOption', p_selected_option,
    'isCorrect', v_is_correct,
    'correctOption', v_q.correct_option,
    'explanation', v_q.explanation,
    'sourceReference', v_q.source_reference,
    'pointsAwarded', v_points,
    'attemptCompleted', (v_remaining = 0),
    'totalScore', v_total_score,
    'alreadySubmitted', false
  );
end;
$$;

revoke all on function public.submit_attempt_answer(uuid, smallint, smallint) from public;
grant execute on function public.submit_attempt_answer(uuid, smallint, smallint) to authenticated;

-- Authoritative Battle Standings (equal weight per eligible player, 30-player threshold, 2-decimal precision).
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
    group by a.side_id, s.name, s.badge_label, s.accent_hex, a.user_id, p.display_name
    order by avg_score desc, attempts_completed desc, last_completed_at asc
    limit 50
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'userId', e.user_id,
        'displayName', e.display_name,
        'sideId', e.side_id,
        'sideName', e.side_name,
        'sideBadge', e.side_badge,
        'sideAccentHex', e.side_accent_hex,
        'avgScore', e.avg_score,
        'attemptsCompleted', e.attempts_completed
      )
      order by e.avg_score desc, e.attempts_completed desc, e.last_completed_at asc
    ),
    '[]'::jsonb
  )
  into v_leaderboard
  from eligible_user_avgs e;

  return jsonb_build_object(
    'battleId', p_battle_id,
    'minEligiblePerSide', v_battle.min_eligible_per_side,
    'isOfficial', (v_winner_status <> 'insufficient_participation'),
    'winnerStatus', v_winner_status,
    'winnerSideId', v_winner_side_id,
    'sides', coalesce(v_sides, '[]'::jsonb),
    'leaderboard', v_leaderboard
  );
end;
$$;

revoke all on function public.get_battle_standings(uuid) from public;
grant execute on function public.get_battle_standings(uuid) to anon, authenticated;

-- Public verified share card DTO (ignores query parameters; reads strictly from DB).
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
    'winnerStatus', v_standings ->> 'winnerStatus'
  );
end;
$$;

revoke all on function public.get_verified_result_card(uuid) from public;
grant execute on function public.get_verified_result_card(uuid) to anon, authenticated;
