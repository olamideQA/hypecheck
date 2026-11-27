export interface HttpMappedError {
  status: number;
  code: string;
  message: string;
}

const RPC_ERROR_MAP: Record<string, HttpMappedError> = {
  UNAUTHENTICATED: {
    status: 401,
    code: "UNAUTHENTICATED",
    message: "Please sign in to compete.",
  },
  USER_BANNED_OR_MISSING: {
    status: 403,
    code: "USER_BANNED_OR_MISSING",
    message: "Your account cannot participate in competitive play.",
  },
  FORBIDDEN: {
    status: 403,
    code: "FORBIDDEN",
    message: "You do not have access to this attempt.",
  },
  BATTLE_NOT_PUBLISHED: {
    status: 404,
    code: "BATTLE_NOT_PUBLISHED",
    message: "This battle is not currently open.",
  },
  BATTLE_OUTSIDE_ACTIVE_WINDOW: {
    status: 409,
    code: "BATTLE_OUTSIDE_ACTIVE_WINDOW",
    message: "This battle is not active right now.",
  },
  ATTEMPT_NOT_FOUND: {
    status: 404,
    code: "ATTEMPT_NOT_FOUND",
    message: "Competitive attempt not found.",
  },
  QUESTION_SLOT_NOT_FOUND: {
    status: 404,
    code: "QUESTION_SLOT_NOT_FOUND",
    message: "Question slot not found for this attempt.",
  },
  SIDE_LOCKED: {
    status: 409,
    code: "SIDE_LOCKED",
    message: "Your side is already locked for this battle.",
  },
  DAILY_LIMIT_REACHED: {
    status: 429,
    code: "DAILY_LIMIT_REACHED",
    message: "You have used all 3 competitive attempts for today.",
  },
  INSUFFICIENT_PUBLISHED_QUESTIONS: {
    status: 409,
    code: "INSUFFICIENT_PUBLISHED_QUESTIONS",
    message: "This battle does not yet have enough published questions.",
  },
  ATTEMPT_NOT_IN_PROGRESS: {
    status: 409,
    code: "ATTEMPT_NOT_IN_PROGRESS",
    message: "This attempt has already ended.",
  },
  INVALID_SIDE: {
    status: 400,
    code: "INVALID_SIDE",
    message: "Selected side does not belong to this battle.",
  },
  INVALID_IDEMPOTENCY_KEY: {
    status: 400,
    code: "INVALID_IDEMPOTENCY_KEY",
    message: "Invalid attempt request key.",
  },
  INVALID_QUESTION_ORDER: {
    status: 400,
    code: "INVALID_QUESTION_ORDER",
    message: "Question order must be between 1 and 5.",
  },
  INVALID_OPTION: {
    status: 400,
    code: "INVALID_OPTION",
    message: "Selected option must be between 0 and 3.",
  },
  USER_MUST_COMPLETE_ROUND_TO_SPEAK: {
    status: 403,
    code: "USER_MUST_COMPLETE_ROUND_TO_SPEAK",
    message: "Earn your mic first: finish at least 1 round in this battle before posting a take.",
  },
  INVALID_TAKE_LENGTH: {
    status: 400,
    code: "INVALID_TAKE_LENGTH",
    message: "Take must be between 3 and 180 characters.",
  },
  TAKE_NOT_FOUND: {
    status: 404,
    code: "TAKE_NOT_FOUND",
    message: "Take not found.",
  },
  CANNOT_ENDORSE_OWN_TAKE: {
    status: 400,
    code: "CANNOT_ENDORSE_OWN_TAKE",
    message: "You cannot endorse your own take.",
  },
  DAILY_DEBATE_LIMIT_REACHED: {
    status: 429,
    code: "DAILY_DEBATE_LIMIT_REACHED",
    message: "You can launch up to 5 community debates per 24 hours.",
  },
  DEBATE_SLUG_TAKEN: {
    status: 409,
    code: "DEBATE_SLUG_TAKEN",
    message: "A debate with that URL slug already exists. Pick a slightly different title or slug.",
  },
  BATTLE_PUBLISH_REQUIRES_8_SHARED_QUESTIONS: {
    status: 400,
    code: "BATTLE_PUBLISH_REQUIRES_8_SHARED_QUESTIONS",
    message: "Shared community debates need at least 8 valid questions.",
  },
  BATTLE_PUBLISH_REQUIRES_5_QUESTIONS_PER_SIDE: {
    status: 400,
    code: "BATTLE_PUBLISH_REQUIRES_5_QUESTIONS_PER_SIDE",
    message: "Side-specific community debates need at least 5 valid questions per side.",
  },
};

export function mapRpcError(rawMessage: string | undefined): HttpMappedError {
  if (rawMessage) {
    for (const [key, mapped] of Object.entries(RPC_ERROR_MAP)) {
      if (rawMessage.includes(key)) {
        return mapped;
      }
    }
  }
  return {
    status: 500,
    code: "INTERNAL_ERROR",
    message: "An unexpected competition server error occurred.",
  };
}
