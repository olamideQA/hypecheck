import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { z } from "zod";
import { brandConfig } from "@/config/brand";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { VerifiedResultCard } from "@/types/domain";

export async function GET(
  _request: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  await connection();
  const { attemptId } = await context.params;
  if (!z.string().uuid().safeParse(attemptId).success) {
    return new Response("Invalid attempt ID", { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("get_verified_result_card", {
    p_attempt_id: attemptId,
  });

  const card = data as VerifiedResultCard | null;
  if (!card) {
    return new Response("Result not found", { status: 404 });
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#090c12",
          color: "#f8fafc",
          padding: "56px",
          borderTop: `12px solid ${card.sideAccentHex}`,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: "#38bdf8" }}>
            {`${brandConfig.appName} • Verified Result`}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 20,
              color: card.isOfficial ? "#34d399" : "#fbbf24",
              border: "1px solid rgba(255,255,255,0.18)",
              borderRadius: 999,
              padding: "8px 18px",
            }}
          >
            {card.isOfficial ? "Official Battle" : "Provisional Standings"}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "740px" }}>
            <div style={{ display: "flex", fontSize: 28, color: "#94a3b8" }}>{card.battleTitle}</div>
            <div style={{ display: "flex", fontSize: 54, fontWeight: 800, lineHeight: 1.1 }}>
              {card.playerDisplayName}
            </div>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: card.sideAccentHex }}>
              {`${card.sideName} (${card.sideBadge})`}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: "#121722",
              border: `3px solid ${card.sideAccentHex}`,
              borderRadius: "24px",
              padding: "32px 44px",
            }}
          >
            <div style={{ display: "flex", fontSize: 82, fontWeight: 900, lineHeight: 1 }}>
              {String(card.score)}
            </div>
            <div style={{ display: "flex", fontSize: 26, color: "#94a3b8", marginTop: "6px" }}>
              {`out of ${card.maxScore}`}
            </div>
          </div>
        </div>

        <div style={{ fontSize: 22, color: "#cbd5e1" }}>
          Server-verified trivia score • Can you beat it?
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
