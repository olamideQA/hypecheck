import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { brandConfig } from "@/config/brand";
import { getPublishedBattleBySlug } from "@/lib/battle-queries";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  await connection();
  const { slug } = await context.params;
  const battle = await getPublishedBattleBySlug(slug);

  if (!battle) {
    return new Response("Battle not found", { status: 404 });
  }

  const [s1, s2] = battle.sides;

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
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                display: "flex",
                background: "#141414",
                color: "#F4EFE4",
                padding: "6px 14px",
                fontSize: 20,
                fontWeight: 700,
                fontFamily: "monospace",
              }}
            >
              NO.01
            </div>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 900 }}>
              {brandConfig.appName}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 18,
              fontFamily: "monospace",
              fontWeight: 700,
              textTransform: "uppercase",
              border: "2px solid #141414",
              background: "#FFFDF8",
              padding: "8px 18px",
            }}
          >
            {`${battle.category} rivalry`}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
          <div style={{ display: "flex", fontSize: 66, fontWeight: 900, lineHeight: 1.05 }}>
            {battle.title}
          </div>
          <div style={{ display: "flex", gap: "20px", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                background: "#FFFDF8",
                border: "3px solid #141414",
                borderLeft: `10px solid ${s1.accentHex}`,
                padding: "16px 28px",
                fontSize: 30,
                fontWeight: 800,
              }}
            >
              {s1.name}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 26,
                fontStyle: "italic",
                color: "#575045",
                fontWeight: 700,
              }}
            >
              vs.
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                background: "#FFFDF8",
                border: "3px solid #141414",
                borderLeft: `10px solid ${s2.accentHex}`,
                padding: "16px 28px",
                fontSize: 30,
                fontWeight: 800,
              }}
            >
              {s2.name}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "2px solid #141414",
            paddingTop: "18px",
            fontSize: 20,
            fontFamily: "monospace",
            fontWeight: 700,
            color: "#3F3A31",
          }}
        >
          <div style={{ display: "flex" }}>
            5 QUESTIONS • 50 POINTS MAX • EQUAL-WEIGHT LEDGER
          </div>
          <div style={{ display: "flex", color: "#0369A1" }}>PICK YOUR SIDE →</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
