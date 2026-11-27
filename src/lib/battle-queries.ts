import "server-only";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AttemptState,
  Battle,
  BattleCategory,
  BattleSide,
  BattleStandings,
} from "@/types/domain";

interface BattleRow {
  id: string;
  slug: string;
  title: string;
  category: BattleCategory;
  description: string;
  rules_summary: string;
  limit_timezone: string;
  min_eligible_per_side: number;
  status: "draft" | "published" | "archived";
  starts_at: string | null;
  ends_at: string | null;
  published_at: string | null;
  battle_sides: Array<{
    id: string;
    battle_id: string;
    slot: 1 | 2;
    name: string;
    slug: string;
    accent_hex: string;
    badge_label: string;
    image_url: string | null;
    image_attribution: string | null;
  }>;
}

function mapBattleRow(row: BattleRow): Battle | null {
  const sortedSides = [...row.battle_sides].sort((a, b) => a.slot - b.slot);
  const s1 = sortedSides[0];
  const s2 = sortedSides[1];
  if (!s1 || !s2) return null;

  const mapSide = (s: BattleRow["battle_sides"][number]): BattleSide => ({
    id: s.id,
    battleId: s.battle_id,
    slot: s.slot,
    name: s.name,
    slug: s.slug,
    accentHex: s.accent_hex,
    badgeLabel: s.badge_label,
    imageUrl: s.image_url,
    imageAttribution: s.image_attribution,
  });

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    description: row.description,
    rulesSummary: row.rules_summary,
    limitTimezone: row.limit_timezone,
    minEligiblePerSide: row.min_eligible_per_side,
    status: row.status,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    publishedAt: row.published_at,
    sides: [mapSide(s1), mapSide(s2)],
  };
}

export async function getPublishedBattles(): Promise<{
  configured: boolean;
  battles: Battle[];
}> {
  await connection();
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return { configured: false, battles: [] };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("battles")
    .select(
      "id, slug, title, category, description, rules_summary, limit_timezone, min_eligible_per_side, status, starts_at, ends_at, published_at, battle_sides(id, battle_id, slot, name, slug, accent_hex, badge_label, image_url, image_attribution)"
    )
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .returns<BattleRow[]>();

  if (error) {
    throw new Error(`Failed to fetch published battles: ${error.message}`);
  }

  const battles = (data ?? [])
    .map(mapBattleRow)
    .filter((b): b is Battle => b !== null);

  return { configured: true, battles };
}

export async function getPublishedBattleBySlug(
  slug: string
): Promise<Battle | null> {
  await connection();
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("battles")
    .select(
      "id, slug, title, category, description, rules_summary, limit_timezone, min_eligible_per_side, status, starts_at, ends_at, published_at, battle_sides(id, battle_id, slot, name, slug, accent_hex, badge_label, image_url, image_attribution)"
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle<BattleRow>();

  if (error || !data) {
    return null;
  }

  return mapBattleRow(data);
}

export async function getBattleStandingsServer(
  battleId: string
): Promise<BattleStandings> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_battle_standings", {
    p_battle_id: battleId,
  });

  if (error || !data) {
    throw new Error(`Failed to compute standings: ${error?.message ?? "unknown"}`);
  }

  return data as BattleStandings;
}

export function getDayBucketInTimezone(timezone: string, date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export interface UserBattleContext {
  lockedSideId: string | null;
  activeAttemptId: string | null;
  attemptsCompletedToday: number;
  dailyLimit: number;
  totalCompletedAttempts: number;
  personalAvgScore: number | null;
}

export async function getUserBattleContext(
  battleId: string,
  userId: string,
  limitTimezone: string
): Promise<UserBattleContext> {
  const supabase = await createSupabaseServerClient();
  const todayBucket = getDayBucketInTimezone(limitTimezone);

  const [{ data: membership }, { data: attempts }] = await Promise.all([
    supabase
      .from("battle_memberships")
      .select("side_id")
      .eq("battle_id", battleId)
      .eq("user_id", userId)
      .maybeSingle<{ side_id: string }>(),
    supabase
      .from("attempts")
      .select("id, status, score, day_bucket")
      .eq("battle_id", battleId)
      .eq("user_id", userId)
      .returns<Array<{ id: string; status: string; score: number; day_bucket: string }>>(),
  ]);

  const rows = attempts ?? [];
  const active = rows.find((a) => a.status === "in_progress");
  const completedRows = rows.filter((a) => a.status === "completed");
  const completedToday = completedRows.filter(
    (a) => a.day_bucket === todayBucket
  ).length;
  const personalAvgScore =
    completedRows.length > 0
      ? Number(
          (
            completedRows.reduce((sum, a) => sum + Number(a.score ?? 0), 0) /
            completedRows.length
          ).toFixed(2)
        )
      : null;

  return {
    lockedSideId: membership?.side_id ?? null,
    activeAttemptId: active?.id ?? null,
    attemptsCompletedToday: completedToday,
    dailyLimit: 3,
    totalCompletedAttempts: completedRows.length,
    personalAvgScore,
  };
}

export async function getActiveAttemptForBattle(
  battleId: string,
  userId: string
): Promise<AttemptState | null> {
  const supabase = await createSupabaseServerClient();
  const { data: active } = await supabase
    .from("attempts")
    .select("id")
    .eq("battle_id", battleId)
    .eq("user_id", userId)
    .eq("status", "in_progress")
    .maybeSingle<{ id: string }>();

  if (!active) return null;

  const { data, error } = await supabase.rpc("get_attempt_state", {
    p_attempt_id: active.id,
  });

  if (error || !data) return null;
  return data as AttemptState;
}
