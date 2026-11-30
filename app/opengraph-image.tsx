import { ImageResponse } from "next/og";
import { koreanFonts } from "@/lib/ogFont";
import { SITE_HOST, SITE_NAME, SITE_NAME_EN } from "@/lib/site";

export const runtime = "edge";
export const alt = `${SITE_NAME} — 과거로 검증하는 투자 백테스트`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LINE_1 = "과거로 검증하고,";
const LINE_2 = "미래를 설계하세요";
const SUB = "실제 시장 데이터로 돌려보는 무료 투자 백테스트";

export default async function Image() {
  const fonts = await koreanFonts(`${SITE_NAME}${LINE_1}${LINE_2}${SUB}${SITE_HOST}${SITE_NAME_EN}`);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(180deg, #1c0f08 0%, #000000 60%)",
          color: "#F4F4F5",
          padding: "64px 72px",
          fontFamily: "NotoKR, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: 6, color: "#F4F4F5" }}>{`🔥 ${SITE_NAME_EN}`}</span>
          <span style={{ fontSize: 24, fontWeight: 500, color: "#8E8E96" }}>{SITE_NAME}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.15, letterSpacing: -2 }}>
            <span style={{ color: "#FF8A5B" }}>과거</span>
            <span>로 검증하고,</span>
          </div>
          <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.15, letterSpacing: -2 }}>{LINE_2}</div>
          <div style={{ marginTop: 28, fontSize: 30, fontWeight: 500, color: "#A1A1AA" }}>{SUB}</div>
        </div>
        <div style={{ fontSize: 24, fontWeight: 500, color: "#71717A" }}>{SITE_HOST}</div>
      </div>
    ),
    { ...size, fonts },
  );
}
