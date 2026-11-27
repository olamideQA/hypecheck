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
          background: "#F4EFE4",
          color: "#141414",
          padding: "48px",
          border: "8px solid #141414",
          borderTop: `16px solid ${card.sideAccentHex}`,
          fontFamily: "serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "3px solid #141414",
            paddingBottom: "20px",
          }}
        >
          <div style={{ display: "flex", fontSize: 28, fontWeight: 900 }}>
            {`${brandConfig.appName} • Verdict Receipt`}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 18,
              fontFamily: "monospace",
              fontWeight: 700,
              textTransform: "uppercase",
              color: card.isOfficial ? "#15803D" : "#92400E",
              background: card.isOfficial ? "#DCFCE7" : "#FEF3C7",
              border: "2px solid #141414",
              padding: "8px 18px",
            }}
          >
            {card.challenger
              ? card.challenger.outcome === "won"
                ? `BEAT ${card.challenger.playerDisplayName.toUpperCase()}`
                : card.challenger.outcome === "tied"
                  ? "1V1 TIE"
                  : "1V1 DUEL"
              : card.isOfficial
                ? "Official Verdict"
                : "Provisional Ledger"}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "740px" }}>
            <div
              style={{
                display: "flex",
                fontSize: 22,
                fontFamily: "monospace",
                textTransform: "uppercase",
                color: "#575045",
              }}
            >
              {card.battleTitle}
            </div>
            <div style={{ display: "flex", fontSize: 56, fontWeight: 900, lineHeight: 1.08 }}>
              {card.playerDisplayName}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 26,
                fontFamily: "monospace",
                fontWeight: 700,
                borderLeft: `8px solid ${card.sideAccentHex}`,
                paddingLeft: "14px",
              }}
            >
              {`${card.sideName} (${card.sideBadge})`}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: "#FFFDF8",
              border: "4px solid #141414",
              padding: "32px 44px",
            }}
          >
            <div style={{ display: "flex", fontSize: 82, fontWeight: 900, lineHeight: 1, fontFamily: "monospace" }}>
              {String(card.score)}
            </div>
            <div style={{ display: "flex", fontSize: 22, fontFamily: "monospace", color: "#575045", marginTop: "8px" }}>
              {`OUT OF ${card.maxScore}`}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "2px solid #141414",
            paddingTop: "16px",
            fontSize: 20,
            fontFamily: "monospace",
            fontWeight: 700,
            color: "#3F3A31",
          }}
        >
          <div style={{ display: "flex" }}>SERVER-VERIFIED PROOF RECEIPT</div>
          <div style={{ display: "flex", color: "#0369A1" }}>BEAT THIS SCORE OR CONCEDE →</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
