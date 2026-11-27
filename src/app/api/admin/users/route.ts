import { NextResponse } from "next/server";
import { AuthError, requireAdminUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  try {
    await requireAdminUser();
    const url = new URL(request.url);
    const search = url.searchParams.get("q")?.trim() ?? "";

    const admin = createSupabaseAdminClient();
    let query = admin
      .from("profiles")
      .select("id, display_name, role, status, is_test_account, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (search.length > 0) {
      query = query.ilike("display_name", `%${search}%`);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const users = (data ?? []).map((row) => ({
      id: row.id,
      displayName: row.display_name,
      role: row.role,
      status: row.status,
      isTestAccount: row.is_test_account,
      createdAt: row.created_at,
    }));

    return NextResponse.json({ users });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load users." }, { status: 500 });
  }
}
