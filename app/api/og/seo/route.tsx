import { ImageResponse } from "next/og";

export const runtime = "edge";

/**
 * SEO 페이지 공유 카드. 데이터를 import하지 않고 쿼리로 받은 값만 그린다(엣지 함수 크기 최소화).
 *   ?t=제목&k=큰숫자&kl=큰숫자설명&s=부제&up=1&p=0,3,8,...(0~100 정규화 경로)
 * 한글 글리프는 Google Fonts에서 이 카드에 쓰인 글자만 잘라 받아온다.
 * User-Agent를 보내지 않아야 TTF를 준다(브라우저 UA면 WOFF2 → satori가 못 읽음).
 */
async function loadKoreanFont(text: string, weight: number) {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@${weight}&text=${encodeURIComponent(text)}`,
    ).then((r) => r.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
    if (!url) return null;
    return await fetch(url).then((r) => r.arrayBuffer());
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const title = (q.get("t") ?? "FIRE LIFE").slice(0, 60);
  const big = (q.get("k") ?? "").slice(0, 16);
  const bigLabel = (q.get("kl") ?? "").slice(0, 30);
  const sub = (q.get("s") ?? "").slice(0, 80);
  const up = q.get("up") !== "0";
  const path = (q.get("p") ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isFinite(n))
    .slice(0, 160);

  const color = up ? "#F04452" : "#3182F6";
  const text = `${title}${big}${bigLabel}${sub}🔥FIRE LIFE 과거 데이터 기반 백테스트 firelife.vercel.app`;
  const [bold, regular] = await Promise.all([loadKoreanFont(text, 800), loadKoreanFont(text, 500)]);
  const fonts = [
    ...(bold ? [{ name: "NotoKR", data: bold, weight: 800 as const, style: "normal" as const }] : []),
    ...(regular ? [{ name: "NotoKR", data: regular, weight: 500 as const, style: "normal" as const }] : []),
  ];

  const W = 1080;
  const H = 170;
  const pts =
    path.length > 1
      ? path.map((v, i) => `${((i / (path.length - 1)) * W).toFixed(1)},${(H - (v / 100) * H).toFixed(1)}`).join(" ")
      : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #111114 0%, #1d1d24 100%)",
          color: "#fff",
          padding: "56px 60px 44px",
          fontFamily: "NotoKR, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "#B0B8C1", fontWeight: 500 }}>
          <span style={{ color: "#FF6B35", fontWeight: 800 }}>🔥 FIRE LIFE</span>
          <span>과거 데이터 기반 백테스트</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 54, fontWeight: 800, lineHeight: 1.2 }}>{title}</div>
          <div style={{ display: "flex", alignItems: "baseline", marginTop: 18 }}>
            {big ? <span style={{ fontSize: 96, fontWeight: 800, color }}>{big}</span> : null}
            {bigLabel ? <span style={{ fontSize: 34, marginLeft: 20, color: "#B0B8C1", fontWeight: 500 }}>{bigLabel}</span> : null}
          </div>
          {sub ? <div style={{ fontSize: 30, color: "#d4d4d8", marginTop: 6, fontWeight: 500 }}>{sub}</div> : null}
        </div>
        {pts ? (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ marginTop: 10 }}>
            <polyline points={pts} fill="none" stroke={color} strokeWidth="6" strokeLinejoin="round" />
          </svg>
        ) : (
          <div style={{ display: "flex", height: 10 }} />
        )}
        <div style={{ display: "flex", fontSize: 22, color: "#8B95A1", fontWeight: 500 }}>firelife.vercel.app</div>
      </div>
    ),
    { width: 1200, height: 630, fonts: fonts.length ? fonts : undefined },
  );
}
