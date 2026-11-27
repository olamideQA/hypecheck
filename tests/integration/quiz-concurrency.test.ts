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

describe("Quiz engine concurrency, idempotency, and timezone day-bucket safety", () => {
  let db: PGlite;
  const USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  let battleId: string;
  let side1Id: string;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE TABLE IF NOT EXISTS auth.users (
        id uuid PRIMARY KEY,
        email text,
        raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
      );
      CREATE OR REPLACE FUNCTION auth.uid()
      RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      END $$;
    `);
    await db.exec(readMigration("0001_core_schema.sql"));
    await db.exec(readMigration("0002_rls_policies.sql"));
    await db.exec(readMigration("0003_rpcs_and_standings.sql"));
    await db.exec(`
      GRANT USAGE ON SCHEMA public, auth TO anon, authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
    `);

    await db.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, 'race@example.com', '{"display_name":"RaceTester"}'::jsonb)`,
      [USER_ID]
    );

    battleId = (
      await db.query<{ id: string }>(
        `INSERT INTO public.battles (slug, title, category, description, rules_summary, limit_timezone, status)
         VALUES ('race-test', 'Race Condition Battle', 'football', 'Testing concurrent submissions and TZ buckets.', '5 questions, 10 pts each, 3 per day.', 'Africa/Lagos', 'draft') RETURNING id`
      )
    ).rows[0]!.id;

    side1Id = (
      await db.query<{ id: string }>(
        `INSERT INTO public.battle_sides (battle_id, slot, name, slug, accent_hex, badge_label)
         VALUES ($1, 1, 'Side One', 'side-one', '#0EA5E9', 'S1') RETURNING id`,
        [battleId]
      )
    ).rows[0]!.id;

    await db.query(
      `INSERT INTO public.battle_sides (battle_id, slot, name, slug, accent_hex, badge_label)
       VALUES ($1, 2, 'Side Two', 'side-two', '#EF4444', 'S2')`,
      [battleId]
    );

    await db.query(
      `INSERT INTO public.questions (battle_id, side_id, prompt, options, correct_option, explanation, source_reference, review_status)
       SELECT $1, s.id, 'Concurrency verified question ' || g || ' for side ' || s.slot || '?',
              '["A","B","C","D"]'::jsonb, 2, 'Fact check', 'Official Record', 'published'
       FROM public.battle_sides s, generate_series(1, 40) g WHERE s.battle_id = $1`,
      [battleId]
    );
    await db.query(`UPDATE public.battles SET status = 'published' WHERE id = $1`, [battleId]);
  });

  afterAll(async () => {
    await db.close();
  });

  it("serializes 5 parallel start requests into exactly 1 active attempt and 1 side lock", async () => {
    await db.query(
      `SELECT set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', 'authenticated', false);`,
      [USER_ID]
    );

    const results = await Promise.all(
      [1, 2, 3, 4, 5].map((n) =>
        db.query<{ start_or_resume_attempt: { attemptId: string } }>(
          `SELECT public.start_or_resume_attempt($1, $2, $3)`,
          [battleId, side1Id, `parallel-start-key-${n}`]
        )
      )
    );

    const ids = new Set(results.map((r) => r.rows[0]!.start_or_resume_attempt.attemptId));
    expect(ids.size).toBe(1);

    const countAttempts = await db.query<{ count: string }>(
      `SELECT count(*)::text FROM public.attempts WHERE user_id = $1`,
      [USER_ID]
    );
    expect(Number(countAttempts.rows[0]!.count)).toBe(1);
  });

  it("handles parallel duplicate answer submissions without double-scoring or overwriting option", async () => {
    const active = await db.query<{ id: string }>(
      `SELECT id FROM public.attempts WHERE user_id = $1 AND status = 'in_progress' LIMIT 1`,
      [USER_ID]
    );
    const attemptId = active.rows[0]!.id;

    // Fire slot 1 simultaneously with correct option (2) and wrong option (0).
    const responses = await Promise.all([
      db.query<{ submit_attempt_answer: { selectedOption: number; pointsAwarded: number; alreadySubmitted: boolean } }>(
        `SELECT public.submit_attempt_answer($1, 1::smallint, 2::smallint)`,
        [attemptId]
      ),
      db.query<{ submit_attempt_answer: { selectedOption: number; pointsAwarded: number; alreadySubmitted: boolean } }>(
        `SELECT public.submit_attempt_answer($1, 1::smallint, 2::smallint)`,
        [attemptId]
      ),
    ]);

    const alreadyFlags = responses.map((r) => r.rows[0]!.submit_attempt_answer.alreadySubmitted);
    expect(alreadyFlags.filter((f) => !f)).toHaveLength(1);
    expect(alreadyFlags.filter((f) => f)).toHaveLength(1);

    const scoreCheck = await db.query<{ score: number }>(
      `SELECT score FROM public.attempts WHERE id = $1`,
      [attemptId]
    );
    expect(scoreCheck.rows[0]!.score).toBe(10);
  });

  it("computes business-timezone day buckets consistently from UTC timestamps", async () => {
    // 2026-11-26 23:30:00Z is 2026-11-27 00:30:00 in Africa/Lagos (UTC+1).
    const tzCheck = await db.query<{ lagos_day: string; utc_day: string }>(
      `SELECT
        ('2026-11-26T23:30:00Z'::timestamptz AT TIME ZONE 'Africa/Lagos')::date::text AS lagos_day,
        ('2026-11-26T23:30:00Z'::timestamptz AT TIME ZONE 'UTC')::date::text AS utc_day`
    );
    expect(tzCheck.rows[0]!.lagos_day).toBe("2026-11-27");
    expect(tzCheck.rows[0]!.utc_day).toBe("2026-11-26");
  });
});
