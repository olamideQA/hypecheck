import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/domain";

export interface AuthSessionContext {
  userId: string;
  email: string | null;
  profile: Profile;
}

interface ProfileRow {
  id: string;
  display_name: string;
  role: "user" | "admin";
  status: "active" | "banned";
  is_test_account: boolean;
  created_at: string;
}

export const getCurrentAuthUser = cache(
  async (): Promise<AuthSessionContext | null> => {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, display_name, role, status, is_test_account, created_at")
      .eq("id", user.id)
      .single<ProfileRow>();

    if (profileError || !profile) {
      return null;
    }

    return {
      userId: user.id,
      email: user.email ?? null,
      profile: {
        id: profile.id,
        displayName: profile.display_name,
        role: profile.role,
        status: profile.status,
        isTestAccount: profile.is_test_account,
        createdAt: profile.created_at,
      },
    };
  }
);

export async function requireAuthenticatedUser(): Promise<AuthSessionContext> {
  const ctx = await getCurrentAuthUser();
  if (!ctx) {
    throw new AuthError("Authentication required.", 401, "UNAUTHENTICATED");
  }
  if (ctx.profile.status !== "active") {
    throw new AuthError("Account is suspended.", 403, "ACCOUNT_BANNED");
  }
  return ctx;
}

export async function requireAdminUser(): Promise<AuthSessionContext> {
  const ctx = await requireAuthenticatedUser();
  if (ctx.profile.role !== "admin") {
    throw new AuthError("Administrator access required.", 403, "FORBIDDEN");
  }
  return ctx;
}

export class AuthError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
