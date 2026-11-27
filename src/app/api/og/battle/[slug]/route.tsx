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
          background: "#090c12",
          color: "#f8fafc",
          padding: "56px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 28, fontWeight: 700, color: "#38bdf8" }}>
            {brandConfig.appName}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 20,
              textTransform: "uppercase",
              color: "#94a3b8",
              border: "1px solid rgba(255,255,255,0.18)",
              borderRadius: 999,
              padding: "8px 18px",
            }}
          >
            {`${battle.category} rivalry`}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1 }}>
            {battle.title}
          </div>
          <div style={{ display: "flex", gap: "20px", alignItems: "center", marginTop: "8px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                background: "#121722",
                borderLeft: `8px solid ${s1.accentHex}`,
                padding: "16px 28px",
                borderRadius: "14px",
                fontSize: 30,
                fontWeight: 700,
              }}
            >
              {s1.name}
            </div>
            <div style={{ fontSize: 26, color: "#94a3b8", fontWeight: 700 }}>VS</div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                background: "#121722",
                borderLeft: `8px solid ${s2.accentHex}`,
                padding: "16px 28px",
                borderRadius: "14px",
                fontSize: 30,
                fontWeight: 700,
              }}
            >
              {s2.name}
            </div>
          </div>
        </div>

        <div style={{ fontSize: 24, color: "#cbd5e1" }}>
          5 Questions • 50 Points Max • Choose Your Side & Compete
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
