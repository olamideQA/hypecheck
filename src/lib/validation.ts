import { z } from "zod";

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Display name must be at least 2 characters.")
  .max(32, "Display name must be 32 characters or fewer.")
  .regex(
    /^[a-zA-Z0-9 _.-]+$/,
    "Display name may contain only letters, numbers, spaces, _, -, and ."
  );

export const reportSubmissionSchema = z.object({
  battleId: z.string().uuid().optional(),
  questionId: z.string().uuid().optional(),
  reason: z
    .string()
    .trim()
    .min(3, "Select or enter a valid reason.")
    .max(120),
  details: z
    .string()
    .trim()
    .min(10, "Please describe the issue (at least 10 characters).")
    .max(2000),
  contactEmail: z
    .string()
    .trim()
    .email("Enter a valid contact email.")
    .optional()
    .or(z.literal("")),
});

export function sanitizeNextPath(rawNext: string | null | undefined): string {
  if (!rawNext) return "/";
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/";
  }
  return trimmed;
}
