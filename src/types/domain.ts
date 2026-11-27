export type UserRole = "user" | "admin";
export type UserStatus = "active" | "banned";
export const BATTLE_CATEGORIES = [
  "football",
  "music",
  "sports",
  "entertainment",
  "gaming",
  "tech",
  "culture",
] as const;

export type BattleCategory = (typeof BATTLE_CATEGORIES)[number];
export type BattleStatus = "draft" | "published" | "archived";
export type QuestionReviewStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "published"
  | "rejected"
  | "retired";

export type AttemptStatus = "in_progress" | "completed" | "expired";
export type WinnerStatus =
  | "insufficient_participation"
  | "draw"
  | "official_winner";

export interface Profile {
  id: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  isTestAccount: boolean;
  createdAt: string;
}

export interface BattleSide {
  id: string;
  battleId: string;
  slot: 1 | 2;
  name: string;
  slug: string;
  accentHex: string;
  badgeLabel: string;
  imageUrl: string | null;
  imageAttribution: string | null;
}

export interface Battle {
  id: string;
  slug: string;
  title: string;
  category: BattleCategory;
  description: string;
  rulesSummary: string;
  limitTimezone: string;
  minEligiblePerSide: number;
  status: BattleStatus;
  startsAt: string | null;
  endsAt: string | null;
  publishedAt: string | null;
  sides: [BattleSide, BattleSide];
}

export interface SafeAttemptQuestion {
  order: 1 | 2 | 3 | 4 | 5;
  questionId: string;
  prompt: string;
  options: [string, string, string, string];
  selectedOption: number | null;
  isCorrect: boolean | null;
  points: number;
  correctOption: number | null;
  explanation: string | null;
  sourceReference: string | null;
}

export interface AttemptState {
  attemptId: string;
  battleId: string;
  battleSlug: string;
  battleTitle: string;
  sideId: string;
  sideName: string;
  sideAccentHex: string;
  status: AttemptStatus;
  score: number;
  dayBucket: string;
  attemptsCompletedToday: number;
  dailyLimit: number;
  startedAt: string;
  completedAt: string | null;
  questions: SafeAttemptQuestion[];
}

export interface SubmitAnswerResult {
  attemptId: string;
  questionOrder: number;
  selectedOption: number;
  isCorrect: boolean;
  correctOption: number;
  explanation: string | null;
  sourceReference: string;
  pointsAwarded: 0 | 10;
  attemptCompleted: boolean;
  totalScore: number;
  alreadySubmitted: boolean;
}

export interface SideStanding {
  sideId: string;
  slot: 1 | 2;
  name: string;
  slug: string;
  accentHex: string;
  badgeLabel: string;
  eligiblePlayers: number;
  sideAverage: number;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  sideId: string;
  sideName: string;
  sideBadge: string;
  sideAccentHex: string;
  avgScore: number;
  attemptsCompleted: number;
}

export interface BattleStandings {
  battleId: string;
  minEligiblePerSide: number;
  isOfficial: boolean;
  winnerStatus: WinnerStatus;
  winnerSideId: string | null;
  sides: SideStanding[];
  leaderboard: LeaderboardEntry[];
}

export interface VerifiedResultCard {
  attemptId: string;
  battleId: string;
  battleSlug: string;
  battleTitle: string;
  sideId: string;
  sideName: string;
  sideBadge: string;
  sideAccentHex: string;
  playerDisplayName: string;
  score: number;
  maxScore: number;
  completedAt: string;
  isOfficial: boolean;
  winnerStatus: WinnerStatus;
}
