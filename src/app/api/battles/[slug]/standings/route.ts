import { NextResponse } from "next/server";
import { mapRpcError } from "@/lib/quiz-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { BattleStandings } from "@/types/domain";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();

    const { data: battle, error: battleError } = await supabase
      .from("battles")
      .select("id")
      .eq("slug", slug)
      .eq("status", "published")
      .single<{ id: string }>();

    if (battleError || !battle) {
      return NextResponse.json({ error: "Battle not found." }, { status: 404 });
    }

    const { data: standings, error: standingsError } = await supabase.rpc(
      "get_battle_standings",
      { p_battle_id: battle.id }
    );

    if (standingsError) {
      const mapped = mapRpcError(standingsError.message);
      return NextResponse.json(
        { error: mapped.message, code: mapped.code },
        { status: mapped.status }
      );
    }

    return NextResponse.json({ standings: standings as BattleStandings });
  } catch {
    return NextResponse.json(
      { error: "Unable to load standings." },
      { status: 500 }
    );
  }
}
