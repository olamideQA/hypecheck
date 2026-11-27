import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = process.cwd();

function readMigration(filename: string): string {
  return fs.readFileSync(
    path.join(ROOT, "supabase", "migrations", filename),
    "utf8"
  );
}

describe("PostgreSQL schema, RLS policies, and authoritative RPCs", () => {
  let db: PGlite;

  const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
  const USER_A_ID = "22222222-2222-4222-8222-222222222222";
  const USER_B_ID = "33333333-3333-4333-8333-333333333333";
  const BANNED_ID = "44444444-4444-4444-8444-444444444444";

  let battleId: string;
  let side1Id: string;
  let side2Id: string;

  async function asUser<T>(
    role: "anon" | "authenticated",
    userId: string | null,
    fn: () => Promise<T>
  ): Promise<T> {
    await db.exec("BEGIN");
    try {
      await db.exec(`SET LOCAL ROLE ${role};`);
      if (userId) {
        await db.query(
          `SELECT set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true);`,
          [userId, role]
        );
      } else {
        await db.query(
          `SELECT set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', $1, true);`,
          [role]
        );
      }
      const res = await fn();
      await db.exec("COMMIT");
      return res;
    } catch (err) {
      await db.exec("ROLLBACK");
      throw err;
    }
  }

  beforeAll(async () => {
    db = new PGlite();

    // Minimal Supabase auth & role shim so verbatim migrations execute inside real PostgreSQL.
    await db.exec(`
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE TABLE IF NOT EXISTS auth.users (
        id uuid PRIMARY KEY,
        email text,
        raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
      );
      CREATE OR REPLACE FUNCTION auth.uid()
      RETURNS uuid
      LANGUAGE sql
      STABLE
      AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;

      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
          CREATE ROLE anon NOLOGIN;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
          CREATE ROLE authenticated NOLOGIN;
        END IF;
      END $$;
    `);

    await db.exec(readMigration("0001_core_schema.sql"));
    await db.exec(readMigration("0002_rls_policies.sql"));
    await db.exec(readMigration("0003_rpcs_and_standings.sql"));
    await db.exec(readMigration("0004_table_grants.sql"));
    await db.exec(readMigration("0005_expand_categories.sql"));
    await db.exec(readMigration("0006_banter_proof_community.sql"));

    await db.exec(`
      GRANT USAGE ON SCHEMA auth TO anon, authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;
    `);

    // Create test auth users (even with forged admin metadata, trigger must enforce role='user').
    await db.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
       ($1, 'admin@example.com', '{"display_name":"AdminMod"}'::jsonb),
       ($2, 'usera@example.com', '{"display_name":"PlayerAlpha","role":"admin"}'::jsonb),
       ($3, 'userb@example.com', '{"display_name":"PlayerBeta"}'::jsonb),
       ($4, 'banned@example.com', '{"display_name":"BannedUser"}'::jsonb);`,
      [ADMIN_ID, USER_A_ID, USER_B_ID, BANNED_ID]
    );

    // Promote only ADMIN_ID via privileged SQL migration/service context and ban BANNED_ID.
    await db.query(`UPDATE public.profiles SET role = 'admin' WHERE id = $1`, [ADMIN_ID]);
    await db.query(`UPDATE public.profiles SET status = 'banned' WHERE id = $1`, [BANNED_ID]);

    // Seed 1 draft battle + 2 sides.
    const battleRes = await db.query<{ id: string }>(
      `INSERT INTO public.battles (slug, title, category, description, rules_summary, limit_timezone, min_eligible_per_side, status)
       VALUES ('messi-vs-ronaldo', 'Messi vs Ronaldo', 'football', 'Classic football trivia showdown between two eras.', '5 questions per attempt, 10 pts each, 3 attempts per day.', 'Africa/Lagos', 30, 'draft')
       RETURNING id;`
    );
    battleId = battleRes.rows[0]!.id;

    const side1Res = await db.query<{ id: string }>(
      `INSERT INTO public.battle_sides (battle_id, slot, name, slug, accent_hex, badge_label)
       VALUES ($1, 1, 'Team Messi', 'team-messi', '#0EA5E9', 'LM10') RETURNING id;`,
      [battleId]
    );
    side1Id = side1Res.rows[0]!.id;

    const side2Res = await db.query<{ id: string }>(
      `INSERT INTO public.battle_sides (battle_id, slot, name, slug, accent_hex, badge_label)
       VALUES ($1, 2, 'Team Ronaldo', 'team-ronaldo', '#F43F5E', 'CR7') RETURNING id;`,
      [battleId]
    );
    side2Id = side2Res.rows[0]!.id;
  });

  afterAll(async () => {
    await db.close();
  });

  it("forces default role='user' on signup metadata injection and blocks self-privilege escalation", async () => {
    const profileRes = await db.query<{ role: string }>(
      `SELECT role FROM public.profiles WHERE id = $1`,
      [USER_A_ID]
    );
    expect(profileRes.rows[0]?.role).toBe("user");

    await expect(
      asUser("authenticated", USER_A_ID, () =>
        db.query(`UPDATE public.profiles SET role = 'admin' WHERE id = $1`, [USER_A_ID])
      )
    ).rejects.toThrow(/PRIVILEGED_COLUMN_MODIFICATION_DENIED/);
  });

  it("enforces the 40-published-questions-per-side gate before a battle can be published", async () => {
    // Insert 40 published questions for Side 1, only 39 for Side 2.
    for (let i = 1; i <= 40; i++) {
      await db.query(
        `INSERT INTO public.questions (battle_id, side_id, prompt, options, correct_option, explanation, source_reference, review_status)
         VALUES ($1, $2, $3, $4::jsonb, 1, 'Verified trivia note', 'FIFA Archives', 'published')`,
        [battleId, side1Id, `Side 1 verified football question number ${i}?`, JSON.stringify(["Opt A", "Opt B", "Opt C", "Opt D"])]
      );
    }
    for (let i = 1; i <= 39; i++) {
      await db.query(
        `INSERT INTO public.questions (battle_id, side_id, prompt, options, correct_option, explanation, source_reference, review_status)
         VALUES ($1, $2, $3, $4::jsonb, 2, 'Verified trivia note', 'UEFA Archives', 'published')`,
        [battleId, side2Id, `Side 2 verified football question number ${i}?`, JSON.stringify(["Opt A", "Opt B", "Opt C", "Opt D"])]
      );
    }

    await expect(
      db.query(`UPDATE public.battles SET status = 'published' WHERE id = $1`, [battleId])
    ).rejects.toThrow(/BATTLE_PUBLISH_REQUIRES_40_QUESTIONS_PER_SIDE/);

    // Add the 40th published question to Side 2 -> publish now succeeds.
    await db.query(
      `INSERT INTO public.questions (battle_id, side_id, prompt, options, correct_option, explanation, source_reference, review_status)
       VALUES ($1, $2, $3, $4::jsonb, 2, 'Verified trivia note', 'UEFA Archives', 'published')`,
      [battleId, side2Id, `Side 2 verified football question number 40?`, JSON.stringify(["Opt A", "Opt B", "Opt C", "Opt D"])]
    );

    await db.query(`UPDATE public.battles SET status = 'published' WHERE id = $1`, [battleId]);
    const check = await db.query<{ status: string }>(
      `SELECT status FROM public.battles WHERE id = $1`,
      [battleId]
    );
    expect(check.rows[0]?.status).toBe("published");
  });

  it("blocks anon and authenticated users from reading questions/correct_option or mutating attempts/audit logs", async () => {
    await expect(
      asUser("anon", null, () =>
        db.query(`SELECT id, correct_option FROM public.questions`)
      )
    ).rejects.toThrow(/permission denied/);

    const playerQuestions = await asUser("authenticated", USER_A_ID, () =>
      db.query(`SELECT id, correct_option FROM public.questions`)
    );
    expect(playerQuestions.rows).toHaveLength(0);

    await expect(
      asUser("authenticated", USER_A_ID, () =>
        db.query(
          `INSERT INTO public.attempts (battle_id, user_id, side_id, day_bucket, status, score, idempotency_key)
           VALUES ($1, $2, $3, current_date, 'completed', 50, 'cheat-key-1234')`,
          [battleId, USER_A_ID, side1Id]
        )
      )
    ).rejects.toThrow(/permission denied|row-level security/);

    // Audit log is append-only even for admins.
    const auditRes = await asUser("authenticated", ADMIN_ID, () =>
      db.query<{ id: string }>(
        `INSERT INTO public.admin_audit_log (actor_id, action, target_table, target_id)
         VALUES ($1, 'publish_battle', 'battles', $2) RETURNING id`,
        [ADMIN_ID, battleId]
      )
    );
    const auditId = auditRes.rows[0]!.id;

    await expect(
      asUser("authenticated", ADMIN_ID, () =>
        db.query(`DELETE FROM public.admin_audit_log WHERE id = $1 RETURNING id`, [auditId])
      )
    ).rejects.toThrow(/permission denied/);

    await expect(
      asUser("authenticated", ADMIN_ID, () =>
        db.query(`UPDATE public.admin_audit_log SET action = 'tampered' WHERE id = $1`, [auditId])
      )
    ).rejects.toThrow(/permission denied/);
  });

  it("runs full quiz flow: hides correctOption before submit, enforces side lock, idempotency, scoring (10/0 max 50), and daily 3-attempt limit", async () => {
    // Banned user is rejected.
    await expect(
      asUser("authenticated", BANNED_ID, () =>
        db.query(`SELECT public.start_or_resume_attempt($1, $2, 'banned-key-1')`, [battleId, side1Id])
      )
    ).rejects.toThrow(/USER_BANNED_OR_MISSING/);

    // Start attempt 1 for USER_A on side1.
    const start1 = await asUser("authenticated", USER_A_ID, () =>
      db.query<{ start_or_resume_attempt: { attemptId: string; questions: Array<{ order: number; correctOption: number | null; explanation: string | null }> } }>(
        `SELECT public.start_or_resume_attempt($1, $2, 'attempt-key-0001')`,
        [battleId, side1Id]
      )
    );
    const attempt1 = start1.rows[0]!.start_or_resume_attempt;
    expect(attempt1.questions).toHaveLength(5);
    expect(attempt1.questions.every((q) => q.correctOption === null && q.explanation === null)).toBe(true);

    // Calling again with different key while in_progress resumes exact same attempt (no question reroll).
    const resume1 = await asUser("authenticated", USER_A_ID, () =>
      db.query<{ start_or_resume_attempt: { attemptId: string } }>(
        `SELECT public.start_or_resume_attempt($1, $2, 'attempt-key-0001-reroll')`,
        [battleId, side1Id]
      )
    );
    expect(resume1.rows[0]!.start_or_resume_attempt.attemptId).toBe(attempt1.attemptId);

    // Attempting to switch to side2 raises SIDE_LOCKED.
    await expect(
      asUser("authenticated", USER_A_ID, () =>
        db.query(`SELECT public.start_or_resume_attempt($1, $2, 'attempt-key-switch')`, [battleId, side2Id])
      )
    ).rejects.toThrow(/SIDE_LOCKED/);

    // Cross-user access to attempt state or submission must fail with FORBIDDEN.
    await expect(
      asUser("authenticated", USER_B_ID, () =>
        db.query(`SELECT public.get_attempt_state($1)`, [attempt1.attemptId])
      )
    ).rejects.toThrow(/FORBIDDEN/);

    await expect(
      asUser("authenticated", USER_B_ID, () =>
        db.query(`SELECT public.submit_attempt_answer($1, 1::smallint, 1::smallint)`, [attempt1.attemptId])
      )
    ).rejects.toThrow(/FORBIDDEN/);

    // Answer all 5 questions (side1 questions have correct_option = 1): 4 right + 1 wrong = 40 pts.
    for (let order = 1; order <= 5; order++) {
      const choice = order <= 4 ? 1 : 0;
      const ans = await asUser("authenticated", USER_A_ID, () =>
        db.query<{ submit_attempt_answer: { pointsAwarded: number; totalScore: number; attemptCompleted: boolean; alreadySubmitted: boolean } }>(
          `SELECT public.submit_attempt_answer($1, $2::smallint, $3::smallint)`,
          [attempt1.attemptId, order, choice]
        )
      );
      expect(ans.rows[0]!.submit_attempt_answer.pointsAwarded).toBe(order <= 4 ? 10 : 0);
      expect(ans.rows[0]!.submit_attempt_answer.attemptCompleted).toBe(order === 5);
      expect(ans.rows[0]!.submit_attempt_answer.alreadySubmitted).toBe(false);
    }

    // Replaying slot 1 with a different option is idempotent and does not change score.
    const replay = await asUser("authenticated", USER_A_ID, () =>
      db.query<{ submit_attempt_answer: { selectedOption: number; totalScore: number; alreadySubmitted: boolean } }>(
        `SELECT public.submit_attempt_answer($1, 1::smallint, 3::smallint)`,
        [attempt1.attemptId]
      )
    );
    expect(replay.rows[0]!.submit_attempt_answer.alreadySubmitted).toBe(true);
    expect(replay.rows[0]!.submit_attempt_answer.selectedOption).toBe(1);
    expect(replay.rows[0]!.submit_attempt_answer.totalScore).toBe(40);

    // Complete 2 more attempts today (total 3).
    for (const k of ["attempt-key-0002", "attempt-key-0003"]) {
      const s = await asUser("authenticated", USER_A_ID, () =>
        db.query<{ start_or_resume_attempt: { attemptId: string } }>(
          `SELECT public.start_or_resume_attempt($1, $2, $3)`,
          [battleId, side1Id, k]
        )
      );
      const id = s.rows[0]!.start_or_resume_attempt.attemptId;
      for (let order = 1; order <= 5; order++) {
        await asUser("authenticated", USER_A_ID, () =>
          db.query(`SELECT public.submit_attempt_answer($1, $2::smallint, 1::smallint)`, [id, order])
        );
      }
    }

    // 4th attempt on the same day must be rejected.
    await expect(
      asUser("authenticated", USER_A_ID, () =>
        db.query(`SELECT public.start_or_resume_attempt($1, $2, 'attempt-key-0004')`, [battleId, side1Id])
      )
    ).rejects.toThrow(/DAILY_LIMIT_REACHED/);
  });

  it("computes equal-weight side averages, excludes admins/test accounts, and enforces 30-player threshold and draw rules", async () => {
    // USER_B completes 1 attempt on side1 scoring 20 (2 right, 3 wrong).
    const sB = await asUser("authenticated", USER_B_ID, () =>
      db.query<{ start_or_resume_attempt: { attemptId: string } }>(
        `SELECT public.start_or_resume_attempt($1, $2, 'userb-key-0001')`,
        [battleId, side1Id]
      )
    );
    const idB = sB.rows[0]!.start_or_resume_attempt.attemptId;
    for (let order = 1; order <= 5; order++) {
      await asUser("authenticated", USER_B_ID, () =>
        db.query(`SELECT public.submit_attempt_answer($1, $2::smallint, $3::smallint)`, [
          idB,
          order,
          order <= 2 ? 1 : 0,
        ])
      );
    }

    // Admin plays on side2 scoring 50 -> must be excluded from standings.
    const sAdmin = await asUser("authenticated", ADMIN_ID, () =>
      db.query<{ start_or_resume_attempt: { attemptId: string } }>(
        `SELECT public.start_or_resume_attempt($1, $2, 'admin-key-0001')`,
        [battleId, side2Id]
      )
    );
    const idAdmin = sAdmin.rows[0]!.start_or_resume_attempt.attemptId;
    for (let order = 1; order <= 5; order++) {
      await asUser("authenticated", ADMIN_ID, () =>
        db.query(`SELECT public.submit_attempt_answer($1, $2::smallint, 2::smallint)`, [idAdmin, order])
      );
    }

    const standingsRes = await db.query<{
      get_battle_standings: {
        isOfficial: boolean;
        winnerStatus: string;
        sides: Array<{ sideId: string; eligiblePlayers: number; sideAverage: number }>;
      };
    }>(`SELECT public.get_battle_standings($1)`, [battleId]);
    const st = standingsRes.rows[0]!.get_battle_standings;

    // USER_A avg = (40 + 50 + 50)/3 = 46.67; USER_B avg = 20.00 -> equal-weight side average = (46.67 + 20.00)/2 = 33.34
    const s1 = st.sides.find((s) => s.sideId === side1Id)!;
    const s2 = st.sides.find((s) => s.sideId === side2Id)!;

    expect(s1.eligiblePlayers).toBe(2);
    expect(s1.sideAverage).toBe(33.34);
    expect(s2.eligiblePlayers).toBe(0); // Admin excluded
    expect(st.isOfficial).toBe(false);
    expect(st.winnerStatus).toBe("insufficient_participation");

    // Verify draw and 30-player threshold on a second test battle with min_eligible_per_side=30.
    // Insert 30 active users on side1 (all score 30) and 29 on side2 (all score 30) -> still insufficient.
    const b2 = (
      await db.query<{ id: string }>(
        `INSERT INTO public.battles (slug, title, category, description, rules_summary, min_eligible_per_side, status)
         VALUES ('draw-test-battle', 'Draw Test', 'music', 'Music trivia threshold verification battle.', 'Rules text minimum length check.', 30, 'draft') RETURNING id`
      )
    ).rows[0]!.id;
    const b2s1 = (
      await db.query<{ id: string }>(
        `INSERT INTO public.battle_sides (battle_id, slot, name, slug, accent_hex, badge_label)
         VALUES ($1, 1, 'Side 1', 'side-1', '#111111', 'S1') RETURNING id`,
        [b2]
      )
    ).rows[0]!.id;
    const b2s2 = (
      await db.query<{ id: string }>(
        `INSERT INTO public.battle_sides (battle_id, slot, name, slug, accent_hex, badge_label)
         VALUES ($1, 2, 'Side 2', 'side-2', '#222222', 'S2') RETURNING id`,
        [b2]
      )
    ).rows[0]!.id;

    // Insert 40 published questions per side on b2 and publish it.
    await db.query(
      `INSERT INTO public.questions (battle_id, side_id, prompt, options, correct_option, explanation, source_reference, review_status)
       SELECT $1, s.id, 'Verified music trivia question number ' || g || ' for side ' || s.slot || '?',
              '["A","B","C","D"]'::jsonb, 0, 'Source verified', 'Official Charts', 'published'
       FROM public.battle_sides s, generate_series(1, 40) g
       WHERE s.battle_id = $1`,
      [b2]
    );
    await db.query(`UPDATE public.battles SET status = 'published' WHERE id = $1`, [b2]);

    for (let i = 1; i <= 60; i++) {
      const uid = `55555555-5555-4555-8555-${String(i).padStart(12, "0")}`;
      await db.query(
        `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3::jsonb)`,
        [uid, `p${i}@example.com`, JSON.stringify({ display_name: `Player${i}` })]
      );
      const side = i <= 30 ? b2s1 : b2s2;
      if (i <= 59) {
        await db.query(
          `INSERT INTO public.attempts (battle_id, user_id, side_id, day_bucket, status, score, idempotency_key, completed_at)
           VALUES ($1, $2, $3, current_date, 'completed', 30, $4, now())`,
          [b2, uid, side, `seed-key-${String(i).padStart(4, "0")}`]
        );
      }
    }

    // Must still be insufficient at 30 vs 29.
    const preDraw = (
      await db.query<{ get_battle_standings: { winnerStatus: string; isOfficial: boolean } }>(
        `SELECT public.get_battle_standings($1)`,
        [b2]
      )
    ).rows[0]!.get_battle_standings;
    expect(preDraw.isOfficial).toBe(false);
    expect(preDraw.winnerStatus).toBe("insufficient_participation");

    // 60th user completes attempt on side2 with score 30 -> now 30 vs 30 with equal average = draw!
    await db.query(
      `INSERT INTO public.attempts (battle_id, user_id, side_id, day_bucket, status, score, idempotency_key, completed_at)
       VALUES ($1, '55555555-5555-4555-8555-000000000060', $2, current_date, 'completed', 30, 'seed-key-0060', now())`,
      [b2, b2s2]
    );
    const drawRes = (
      await db.query<{ get_battle_standings: { winnerStatus: string; isOfficial: boolean; winnerSideId: string | null } }>(
        `SELECT public.get_battle_standings($1)`,
        [b2]
      )
    ).rows[0]!.get_battle_standings;
    expect(drawRes.isOfficial).toBe(true);
    expect(drawRes.winnerStatus).toBe("draw");
    expect(drawRes.winnerSideId).toBeNull();

    // Test account (is_test_account = true) must also be excluded from standings.
    const testUserId = "66666666-6666-4666-8666-000000000001";
    await db.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, 'qa@example.com', '{"display_name":"QATester"}'::jsonb)`,
      [testUserId]
    );
    await db.query(`UPDATE public.profiles SET is_test_account = true WHERE id = $1`, [testUserId]);
    const qaAttempt = await db.query<{ id: string }>(
      `INSERT INTO public.attempts (battle_id, user_id, side_id, day_bucket, status, score, idempotency_key, completed_at)
       VALUES ($1, $2, $3, current_date, 'completed', 50, 'qa-test-key-0001', now()) RETURNING id`,
      [b2, testUserId, b2s1]
    );
    const afterQa = (
      await db.query<{ get_battle_standings: { winnerStatus: string; sides: Array<{ sideId: string; eligiblePlayers: number; sideAverage: number }> } }>(
        `SELECT public.get_battle_standings($1)`,
        [b2]
      )
    ).rows[0]!.get_battle_standings;
    expect(afterQa.winnerStatus).toBe("draw");
    expect(afterQa.sides.find((s) => s.sideId === b2s1)?.eligiblePlayers).toBe(30);

    // Verified result card must return non-null for completed attempt and null for missing/in_progress.
    const cardRes = (
      await db.query<{ get_verified_result_card: { score: number; battleSlug: string; isOfficial: boolean } | null }>(
        `SELECT public.get_verified_result_card($1)`,
        [qaAttempt.rows[0]!.id]
      )
    ).rows[0]!.get_verified_result_card;
    expect(cardRes?.score).toBe(50);
    expect(cardRes?.battleSlug).toBe("draw-test-battle");
    expect(cardRes?.isOfficial).toBe(true);
  });

  it("enforces Earn Your Mic takes wall, 1v1 callout duels, global leaderboard, and shared community debate creation", async () => {
    const SPEAKER_NEW_ID = "77777777-7777-4777-8777-000000000001";
    const DUELER_ID = "77777777-7777-4777-8777-000000000002";
    await db.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
       ($1, 'newbie@example.com', '{"display_name":"FreshFan"}'::jsonb),
       ($2, 'dueler@example.com', '{"display_name":"DuelRival"}'::jsonb)`,
      [SPEAKER_NEW_ID, DUELER_ID]
    );

    // 1. User who has NOT completed a round on battleId cannot post a take.
    await expect(
      asUser("authenticated", SPEAKER_NEW_ID, () =>
        db.query(`SELECT public.submit_battle_take($1, 'My unproven hot take')`, [battleId])
      )
    ).rejects.toThrow(/USER_MUST_COMPLETE_ROUND_TO_SPEAK/);

    // 2. USER_A completed rounds earlier -> can post pinned take, cannot endorse own take, USER_B can endorse.
    const takeSubmit = await asUser("authenticated", USER_A_ID, () =>
      db.query<{ submit_battle_take: { takeId: string; body: string } }>(
        `SELECT public.submit_battle_take($1, 'Receipts prove the numbers never lie.')`,
        [battleId]
      )
    );
    const takeId = takeSubmit.rows[0]!.submit_battle_take.takeId;

    await expect(
      asUser("authenticated", USER_A_ID, () =>
        db.query(`SELECT public.toggle_take_endorsement($1)`, [takeId])
      )
    ).rejects.toThrow(/CANNOT_ENDORSE_OWN_TAKE/);

    const endorseRes = await asUser("authenticated", USER_B_ID, () =>
      db.query<{ toggle_take_endorsement: { endorsed: boolean; endorsementsCount: number } }>(
        `SELECT public.toggle_take_endorsement($1)`,
        [takeId]
      )
    );
    expect(endorseRes.rows[0]!.toggle_take_endorsement.endorsed).toBe(true);
    expect(endorseRes.rows[0]!.toggle_take_endorsement.endorsementsCount).toBe(1);

    const takesWall = (
      await db.query<{ get_battle_takes: Array<{ displayName: string; avgScore: number; endorsementsCount: number }> }>(
        `SELECT public.get_battle_takes($1, 10)`,
        [battleId]
      )
    ).rows[0]!.get_battle_takes;
    expect(takesWall).toHaveLength(1);
    expect(takesWall[0]?.displayName).toBe("PlayerAlpha");
    expect(takesWall[0]?.endorsementsCount).toBe(1);

    // 3. 1v1 Callout Duel: DUELER challenges USER_B's 20/50 attempt and scores 50/50 -> outcome = 'won'.
    const userBAttempt = (
      await db.query<{ id: string }>(
        `SELECT id FROM public.attempts WHERE battle_id = $1 AND user_id = $2 AND status = 'completed' LIMIT 1`,
        [battleId, USER_B_ID]
      )
    ).rows[0]!.id;

    const duelStart = await asUser("authenticated", DUELER_ID, () =>
      db.query<{ start_or_resume_attempt: { attemptId: string } }>(
        `SELECT public.start_or_resume_attempt($1, $2, 'dueler-key-0001', $3)`,
        [battleId, side2Id, userBAttempt]
      )
    );
    const duelAttemptId = duelStart.rows[0]!.start_or_resume_attempt.attemptId;
    for (let order = 1; order <= 5; order++) {
      await asUser("authenticated", DUELER_ID, () =>
        db.query(`SELECT public.submit_attempt_answer($1, $2::smallint, 2::smallint)`, [
          duelAttemptId,
          order,
        ])
      );
    }

    const duelCard = (
      await db.query<{
        get_verified_result_card: {
          score: number;
          challenger: { playerDisplayName: string; score: number; outcome: string } | null;
        } | null;
      }>(`SELECT public.get_verified_result_card($1)`, [duelAttemptId])
    ).rows[0]!.get_verified_result_card;
    expect(duelCard?.score).toBe(50);
    expect(duelCard?.challenger?.playerDisplayName).toBe("PlayerBeta");
    expect(duelCard?.challenger?.score).toBe(20);
    expect(duelCard?.challenger?.outcome).toBe("won");

    // 4. Global leaderboard & proof profile.
    const globalRes = (
      await db.query<{
        get_global_leaderboard: {
          totalCompetitors: number;
          entries: Array<{ userId: string; duelWins: number; proofScore: number }>;
        };
      }>(`SELECT public.get_global_leaderboard(50)`)
    ).rows[0]!.get_global_leaderboard;
    expect(globalRes.totalCompetitors).toBeGreaterThanOrEqual(3);
    const duelerRow = globalRes.entries.find((e) => e.userId === DUELER_ID);
    expect(duelerRow?.duelWins).toBe(1);
    expect(globalRes.entries.some((e) => e.userId === ADMIN_ID)).toBe(false);

    const selfProfile = await asUser("authenticated", DUELER_ID, () =>
      db.query<{ get_user_proof_profile: { rank: number; campAlerts: unknown[] } }>(
        `SELECT public.get_user_proof_profile(NULL)`
      )
    );
    expect(selfProfile.rows[0]!.get_user_proof_profile.rank).toBeGreaterThanOrEqual(1);
    expect(selfProfile.rows[0]!.get_user_proof_profile.campAlerts.length).toBeGreaterThanOrEqual(1);

    // Cross-user proof profile view hides private campAlerts.
    const otherProfile = await asUser("authenticated", USER_A_ID, () =>
      db.query<{ get_user_proof_profile: { campAlerts: unknown[] } }>(
        `SELECT public.get_user_proof_profile($1)`,
        [DUELER_ID]
      )
    );
    expect(otherProfile.rows[0]!.get_user_proof_profile.campAlerts).toHaveLength(0);

    // 5. Community debate creation with shared 8-question pool vs failing 7 questions.
    const makeQs = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        sideSlot: null,
        prompt: `Verified shared debate trivia question #${i + 1}?`,
        options: ["Choice A", "Choice B", "Choice C", "Choice D"],
        correctOption: 0,
        explanation: "Community factual check.",
        sourceReference: "Public Records",
      }));

    await expect(
      asUser("authenticated", SPEAKER_NEW_ID, () =>
        db.query(
          `SELECT public.create_community_debate(
            'too-short-debate', 'Too Short Debate', 'culture',
            'Checking minimum shared question validation gate.',
            'Standard community rules.', 'shared', 'public', 5,
            '{"name":"Camp 1","slug":"camp-1","accentHex":"#0369A1","badgeLabel":"C1"}'::jsonb,
            '{"name":"Camp 2","slug":"camp-2","accentHex":"#BE123C","badgeLabel":"C2"}'::jsonb,
            $1::jsonb
          )`,
          [JSON.stringify(makeQs(7))]
        )
      )
    ).rejects.toThrow(/BATTLE_PUBLISH_REQUIRES_8_SHARED_QUESTIONS/);

    const created = await asUser("authenticated", SPEAKER_NEW_ID, () =>
      db.query<{ create_community_debate: { battleId: string; slug: string } }>(
        `SELECT public.create_community_debate(
          'jollof-nigeria-vs-ghana', 'Nigerian Jollof vs Ghanaian Jollof', 'culture',
          'Settle the West African culinary debate with verified culinary facts.',
          '5 questions from shared neutral pool.', 'shared', 'public', 5,
          '{"name":"Nigeria Jollof","slug":"ng-jollof","accentHex":"#15803D","badgeLabel":"NG"}'::jsonb,
          '{"name":"Ghana Jollof","slug":"gh-jollof","accentHex":"#B45309","badgeLabel":"GH"}'::jsonb,
          $1::jsonb
        )`,
        [JSON.stringify(makeQs(8))]
      )
    );
    const commBattleId = created.rows[0]!.create_community_debate.battleId;
    const sidesRows = await db.query<{ id: string }>(
      `SELECT id FROM public.battle_sides WHERE battle_id = $1 ORDER BY slot asc`,
      [commBattleId]
    );
    const playShared = await asUser("authenticated", SPEAKER_NEW_ID, () =>
      db.query<{ start_or_resume_attempt: { questions: unknown[] } }>(
        `SELECT public.start_or_resume_attempt($1, $2, 'shared-play-key-1')`,
        [commBattleId, sidesRows.rows[0]!.id]
      )
    );
    expect(playShared.rows[0]!.start_or_resume_attempt.questions).toHaveLength(5);
  });
});
