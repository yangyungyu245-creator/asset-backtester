import { ImageResponse } from "next/og";
import { koreanFonts } from "@/lib/ogFont";
import { SITE_HOST } from "@/lib/site";
import type { CardPayload } from "@/lib/promo/content";

export const runtime = "edge";

/**
 * SNS 홍보 카드를 그리는 쪽(1080×1350 PNG). 데이터를 import하지 않고 ?d= 로 받은 카드 내용만 그린다(엣지 함수 크기 최소화).
 * 직접 부르지 않는다 — /api/promo/card 가 lib/promo/content.ts로 내용을 만들어 이 경로를 부르고 JPEG로 바꿔 내보낸다.
 * 디자인은 쇼츠(scripts/shorts/scene.html)·사이트와 같은 밝은 유리 테마다: 로고 알약 · 두 줄 제목(둘째 줄 주황) · 설명 · 유리 패널 · 바닥글.
 */

const W = 1080;
const H = 1350;
const UP = "#E0263C";
const DOWN = "#1F5FE0";
const MUTED = "#555C6C";
const LINE = "rgba(20,25,45,0.10)";
const BRAND = "#FF4D1C";
const INK = "#0D1017";
const SERIES = ["#2F6BFF", "#FF5A1F"];
const INNER = 872; // 패널 안쪽 폭 (1080 − 56×2 − 48×2)
const GLASS = "linear-gradient(160deg, rgba(255,255,255,0.88), rgba(255,255,255,0.52))";
const BACKDROP = [
  "radial-gradient(circle at 88% 4%, rgba(255,184,158,0.95), rgba(255,184,158,0) 46%)",
  "radial-gradient(circle at 2% 40%, rgba(203,192,255,0.95), rgba(203,192,255,0) 48%)",
  "radial-gradient(circle at 98% 76%, rgba(174,221,255,0.95), rgba(174,221,255,0) 50%)",
  "radial-gradient(circle at 14% 100%, rgba(255,203,226,0.95), rgba(255,203,226,0) 40%)",
].join(", ");

/** 사이트·쇼츠와 같은 글꼴(Pretendard). 못 받으면 노토 산스로 그린다. satori가 읽는 woff 원본을 쓰고, 인스턴스가 살아 있는 동안 다시 받지 않는다. */
const PRETENDARD = "https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff/Pretendard-";
let pretendard: Promise<[ArrayBuffer, ArrayBuffer]> | null = null;
async function cardFonts(text: string) {
  const load = async (name: string) => {
    const response = await fetch(`${PRETENDARD}${name}.woff`);
    if (!response.ok) throw new Error(`font ${response.status}`);
    return response.arrayBuffer();
  };
  try {
    pretendard ??= Promise.all([load("ExtraBold"), load("Medium")]);
    const [bold, medium] = await pretendard;
    return [
      { name: "NotoKR", data: bold, weight: 800 as const, style: "normal" as const },
      { name: "NotoKR", data: medium, weight: 500 as const, style: "normal" as const },
    ];
  } catch {
    pretendard = null;
    return koreanFonts(text);
  }
}

function decode(value: string | null): CardPayload | null {
  if (!value) return null;
  try {
    const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as CardPayload;
  } catch {
    return null;
  }
}

function toneColor(tone?: string) {
  return tone === "up" ? UP : tone === "down" ? DOWN : INK;
}

function Chart({ card }: { card: CardPayload }) {
  const series = card.series ?? [];
  const all = series.flatMap((item) => item.values);
  const max = Math.max(...all);
  const min = Math.min(...all);
  // 주석(note)이 있으면 그만큼 차트를 낮춘다. 안 그러면 패널 밖으로 넘친다.
  const height = (card.stats ? 490 : 528) - (card.note ? 56 : 0);
  const color = (index: number) => (series.length === 1 ? "#FF5A1F" : SERIES[index % 2]);
  const y = (value: number) => height - ((value - min) / (max - min || 1)) * (height - 12) - 6;
  const x = (index: number, length: number) => (index / (length - 1)) * INNER;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {card.stats ? (
        <div style={{ display: "flex", border: `2px solid ${LINE}`, borderRadius: 28, overflow: "hidden", background: "rgba(255,255,255,0.55)" }}>
          {card.stats.map((stat, index) => (
            <div
              key={stat.label}
              style={{ display: "flex", flexDirection: "column", flexGrow: 1, flexBasis: 0, padding: "24px 28px", borderLeft: index ? `2px solid ${LINE}` : "none" }}
            >
              <span style={{ fontSize: 23, color: MUTED, fontWeight: 500 }}>{stat.label}</span>
              <span style={{ fontSize: 42, fontWeight: 800, marginTop: 6, color: toneColor(stat.tone) }}>{stat.value}</span>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column" }}>
          {series.map((item, index) => (
            <div key={item.name} style={{ display: "flex", alignItems: "center", marginTop: index ? 14 : 0 }}>
              <div style={{ width: 26, height: 7, borderRadius: 4, background: color(index) }} />
              <span style={{ fontSize: 30, fontWeight: 500, marginLeft: 14 }}>{item.name}</span>
              <span style={{ fontSize: 32, fontWeight: 800, marginLeft: 16 }}>{`100 → ${item.values[item.values.length - 1].toLocaleString("ko-KR")}`}</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "flex", marginTop: 36 }}>
        <svg width={INNER} height={height} viewBox={`0 0 ${INNER} ${height}`}>
          <defs>
            <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FF5A1F" stopOpacity="0.34" />
              <stop offset="1" stopColor="#FF5A1F" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((ratio) => (
            <line key={ratio} x1="0" x2={INNER} y1={height * ratio} y2={height * ratio} stroke={LINE} strokeWidth="2" strokeDasharray="4 8" />
          ))}
          {series.length === 1 ? (
            <path
              d={`M0,${height} ${series[0].values.map((value, index) => `L${x(index, series[0].values.length).toFixed(1)},${y(value).toFixed(1)}`).join(" ")} L${INNER},${height} Z`}
              fill="url(#fill)"
            />
          ) : null}
          {[...series].reverse().map((item, reversed) => {
            const index = series.length - 1 - reversed;
            return (
              <polyline
                key={item.name}
                points={item.values.map((value, i) => `${x(i, item.values.length).toFixed(1)},${y(value).toFixed(1)}`).join(" ")}
                fill="none"
                stroke={color(index)}
                strokeWidth="7"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            );
          })}
        </svg>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, fontSize: 24, color: MUTED, fontWeight: 500 }}>
        <span>{(card.axis?.[0] ?? "").replace("-", ".")}</span>
        <span>{(card.axis?.[1] ?? "").replace("-", ".")}</span>
      </div>
    </div>
  );
}

function Bars({ card }: { card: CardPayload }) {
  const bars = card.bars ?? [];
  const peak = Math.max(...bars.map((bar) => Math.abs(bar.value)), 0.01);
  const rowHeight = bars.length > 6 ? 62 : 116;
  const labelWidth = bars.some((bar) => bar.label.length > 5) ? 230 : 110;
  const track = INNER - labelWidth - 190;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {bars.map((bar) => (
        <div key={bar.label} style={{ display: "flex", alignItems: "center", height: rowHeight }}>
          <span style={{ width: labelWidth, fontSize: 27, color: MUTED, fontWeight: 500 }}>{bar.label.slice(0, 9)}</span>
          <div style={{ display: "flex", width: track, height: 28, background: "rgba(20,25,45,0.07)", borderRadius: 8 }}>
            <div style={{ width: Math.max(6, (Math.abs(bar.value) / peak) * track), height: 28, background: bar.value >= 0 ? UP : DOWN, borderRadius: 8 }} />
          </div>
          <span style={{ width: 190, display: "flex", justifyContent: "flex-end", fontSize: 30, fontWeight: 800, color: bar.value >= 0 ? UP : DOWN }}>{bar.text}</span>
        </div>
      ))}
    </div>
  );
}

function Table({ card }: { card: CardPayload }) {
  const columns = card.columns ?? [];
  const rows = card.rows ?? [];
  const rank = card.kind === "rank";
  const labelWidth = rank ? 400 : 270;
  const cellWidth = (INNER - labelWidth) / Math.max(columns.length, 1);
  const long = rows.some((row) => row.cells.some((cell) => cell.length > 8));
  // 5행 표에 주석이 붙으면 주석이 패널 밖으로 넘친다. 주석이 있는 5행 이상 표는 행을 낮춰 자리를 만든다.
  const compact = Boolean(card.note) && rows.length >= 5;
  const rowHeight = rank ? (compact ? 116 : 126) : compact ? 114 : 134;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", paddingBottom: 16 }}>
        <span style={{ width: labelWidth, fontSize: 22, color: MUTED, fontWeight: 500, letterSpacing: 2 }}>{rank ? "종목" : ""}</span>
        {columns.map((column, index) => (
          <span
            key={column}
            style={{ width: cellWidth, display: "flex", justifyContent: "flex-end", fontSize: rank ? 22 : 28, fontWeight: rank ? 500 : 800, color: rank ? MUTED : SERIES[index % 2], letterSpacing: rank ? 2 : 0 }}
          >
            {column}
          </span>
        ))}
      </div>
      {rows.map((row) => {
        const [order, name, code] = rank ? row.label.split("|") : ["", row.label, ""];
        return (
          <div key={row.label} style={{ display: "flex", alignItems: "center", height: rowHeight, borderTop: `2px solid ${LINE}` }}>
            {rank ? (
              <div style={{ display: "flex", alignItems: "center", width: labelWidth }}>
                <span style={{ width: 44, fontSize: 30, color: MUTED, fontWeight: 500 }}>{order}</span>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 34, fontWeight: 800 }}>{name.slice(0, 10)}</span>
                  <span style={{ fontSize: 22, color: MUTED, fontWeight: 500 }}>{code.slice(0, 18)}</span>
                </div>
              </div>
            ) : (
              <span style={{ width: labelWidth, fontSize: 28, color: MUTED, fontWeight: 500 }}>{name.slice(0, 12)}</span>
            )}
            {row.cells.map((cell, index) => (
              <span
                key={`${row.label}-${index}`}
                style={{ width: cellWidth, display: "flex", justifyContent: "flex-end", fontSize: long ? 28 : 36, fontWeight: 800, color: toneColor(row.tones?.[index]) }}
              >
                {cell}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function Big({ card }: { card: CardPayload }) {
  const big = card.big ?? "";
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 28 }}>
      <div style={{ display: "flex", fontSize: Math.max(72, Math.min(190, Math.floor(1400 / Math.max(big.length, 1)))), fontWeight: 800, letterSpacing: -4, color: toneColor(card.bigTone) }}>
        {big}
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 44 }}>
        {(card.lines ?? []).map((line, index) => (
          <div key={line} style={{ display: "flex", alignItems: "center", height: 112, borderTop: `2px solid ${LINE}`, fontSize: 33, fontWeight: 500, color: index === 0 ? INK : MUTED }}>
            {line}
          </div>
        ))}
      </div>
    </div>
  );
}

function Cta({ card }: { card: CardPayload }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 16 }}>
      <div style={{ display: "flex" }}>
        <div style={{ display: "flex", background: INK, color: "#FFFFFF", borderRadius: 999, padding: "38px 72px", fontSize: 62, fontWeight: 800 }}>{SITE_HOST}</div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", marginTop: 56 }}>
        {(card.chips ?? []).map((chip) => (
          <div key={chip} style={{ display: "flex", border: "2px solid #FFFFFF", background: GLASS, boxShadow: "0 10px 30px rgba(60,50,110,0.12)", borderRadius: 999, padding: "20px 34px", fontSize: 34, marginRight: 18, marginBottom: 18 }}>
            {chip}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", marginTop: 32, fontSize: 28, color: MUTED, fontWeight: 500 }}>{card.note}</div>
    </div>
  );
}

export async function GET(request: Request) {
  const card = decode(new URL(request.url).searchParams.get("d"));
  if (!card) {
    return new Response("bad payload", { status: 400 });
  }

  const longest = Math.max(card.title[0].length, card.title[1].length, 1);
  const titleSize = Math.max(60, Math.min(92, Math.floor(1560 / longest)));
  const raw = card.kind === "cta";
  const body =
    card.kind === "chart" ? <Chart card={card} /> : card.kind === "bars" ? <Bars card={card} /> : card.kind === "big" ? <Big card={card} /> : card.kind === "cta" ? <Cta card={card} /> : <Table card={card} />;
  // 마지막 장(CTA)의 바닥글은 글에 쓰는 면책 문장(lib/promo/content.ts 의 DISCLAIMER)과 같은 문장이다. 길어서 오른쪽 사이트 주소는 뺀다(같은 장에 크게 있다).
  const footer = raw ? "과거 수익률이 미래를 보장하지 않으며, 투자 권유가 아닌 참고용 계산 도구입니다." : card.footer;

  const fonts = await cardFonts(`${JSON.stringify(card)}${SITE_HOST}${footer}파이어족종목100 → 0123456789,./`);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#F3F2FA",
          backgroundImage: BACKDROP,
          color: INK,
          padding: "56px 56px 40px",
          fontFamily: "NotoKR, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div
            style={{ display: "flex", alignItems: "center", height: 64, padding: "0 28px 0 18px", borderRadius: 32, border: "2px solid #FFFFFF", backgroundImage: GLASS, boxShadow: "0 10px 30px rgba(60,50,110,0.14)" }}
          >
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
              <defs>
                <linearGradient id="mark" x1="4" y1="22" x2="20" y2="2" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FF6B35" />
                  <stop offset="1" stopColor="#FFC29E" />
                </linearGradient>
              </defs>
              <path
                d="M12 2.5c.6 3.1 3.9 4.9 5.2 8 1.6 3.8-.4 8.9-5.2 9.9-4.6 1-8.4-2.4-8.2-6.6.1-2.6 1.6-4.3 3-5.4.2 1.6.9 2.8 2.1 3.4-.4-3.7.9-6.8 3.1-9.3Z"
                fill="url(#mark)"
              />
              <path d="M8.4 16.2l2.3-2.4 1.9 1.6 3.2-3.6" stroke="#0B0B0F" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span style={{ marginLeft: 8, fontSize: 30, fontWeight: 800, color: BRAND }}>파이어족</span>
            <span style={{ marginLeft: 12, fontSize: 26, fontWeight: 500, color: MUTED }}>{SITE_HOST}</span>
          </div>
          <span style={{ fontSize: 26, letterSpacing: 4, color: MUTED, fontWeight: 500 }}>{card.step}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 26, fontSize: titleSize, fontWeight: 800, lineHeight: 1.16, letterSpacing: -3 }}>
          <span>{card.title[0]}</span>
          <span style={{ color: BRAND }}>{card.title[1]}</span>
        </div>
        <div style={{ display: "flex", marginTop: 16, fontSize: 30, lineHeight: 1.4, color: MUTED, fontWeight: 500 }}>{card.sub}</div>

        {raw ? (
          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, marginTop: 52 }}>{body}</div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flexGrow: 1,
              marginTop: 28,
              border: "3px solid #FFFFFF",
              borderRadius: 48,
              backgroundImage: GLASS,
              boxShadow: "0 18px 50px rgba(60,50,110,0.16)",
              padding: "40px 45px 0",
            }}
          >
            {body}
            {card.note && card.kind !== "big" ? <div style={{ display: "flex", marginTop: 22, fontSize: 24, lineHeight: 1.35, wordBreak: "keep-all", color: MUTED, fontWeight: 500 }}>{card.note}</div> : null}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "center", marginTop: 26, fontSize: raw ? 25 : 26, color: MUTED, fontWeight: 500 }}>{footer}</div>
      </div>
    ),
    { width: W, height: H, fonts },
  );
}
