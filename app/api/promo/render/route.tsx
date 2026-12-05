import { ImageResponse } from "next/og";
import { koreanFonts } from "@/lib/ogFont";
import { SITE_HOST } from "@/lib/site";
import type { CardPayload } from "@/lib/promo/content";

export const runtime = "edge";

/**
 * SNS 홍보 카드를 그리는 쪽(1080×1350 PNG). 데이터를 import하지 않고 ?d= 로 받은 카드 내용만 그린다(엣지 함수 크기 최소화).
 * 직접 부르지 않는다 — /api/promo/card 가 lib/promo/content.ts로 내용을 만들어 이 경로를 부르고 JPEG로 바꿔 내보낸다.
 * 디자인은 에브리타임 카드(ANIMA/FIREZOK/everytime/cards/cards.html)와 같다: 번호 · 두 줄 제목(둘째 줄 주황) · 설명 · 둥근 패널.
 */

const W = 1080;
const H = 1350;
const UP = "#F04452";
const DOWN = "#3182F6";
const MUTED = "#8B9099";
const LINE = "#26282E";
const PANEL = "#111215";
const BRAND = "#FF8A5B";
const INK = "#F4F4F5";
const SERIES = [BRAND, "#9AA7B8"];
const INNER = 824; // 패널 안쪽 폭 (1080 − 84×2 − 44×2)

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
  // 주석(note)이 있으면 그만큼 차트를 낮춘다. 안 그러면 주석이 하단 그라데이션(아래 170px)에 묻혀 바닥글과 붙는다.
  const height = (card.stats ? 400 : 440) - (card.note ? 64 : 0);
  const y = (value: number) => height - ((value - min) / (max - min || 1)) * (height - 12) - 6;
  const x = (index: number, length: number) => (index / (length - 1)) * INNER;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {card.stats ? (
        <div style={{ display: "flex", border: `2px solid ${LINE}`, borderRadius: 28, overflow: "hidden" }}>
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
              <div style={{ width: 26, height: 7, borderRadius: 4, background: SERIES[index % 2] }} />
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
              <stop offset="0" stopColor={BRAND} stopOpacity="0.34" />
              <stop offset="1" stopColor={BRAND} stopOpacity="0" />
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
                stroke={SERIES[index % 2]}
                strokeWidth="6"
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
  const rowHeight = bars.length > 6 ? 58 : 100;
  const labelWidth = bars.some((bar) => bar.label.length > 5) ? 230 : 110;
  const track = INNER - labelWidth - 190;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {bars.map((bar) => (
        <div key={bar.label} style={{ display: "flex", alignItems: "center", height: rowHeight }}>
          <span style={{ width: labelWidth, fontSize: 27, color: MUTED, fontWeight: 500 }}>{bar.label.slice(0, 9)}</span>
          <div style={{ display: "flex", width: track, height: 28, background: "#1B1C21", borderRadius: 8 }}>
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
  // 5행 표에 주석이 붙으면 주석이 하단 그라데이션(아래 170px)과 바닥글에 묻힌다. 주석이 있는 5행 이상 표는 행을 낮춰 자리를 만든다.
  const compact = Boolean(card.note) && rows.length >= 5;
  const rowHeight = rank ? (compact ? 104 : 124) : compact ? 102 : 118;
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
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", fontSize: Math.max(72, Math.min(150, Math.floor(1300 / Math.max(big.length, 1)))), fontWeight: 800, letterSpacing: -4, color: toneColor(card.bigTone) }}>
        {big}
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 36 }}>
        {(card.lines ?? []).map((line, index) => (
          <div key={line} style={{ display: "flex", alignItems: "center", height: 92, borderTop: `2px solid ${LINE}`, fontSize: 30, fontWeight: 500, color: index === 0 ? INK : MUTED }}>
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
        <div style={{ display: "flex", background: INK, color: "#000000", borderRadius: 999, padding: "38px 72px", fontSize: 62, fontWeight: 800 }}>{SITE_HOST}</div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", marginTop: 56 }}>
        {(card.chips ?? []).map((chip) => (
          <div key={chip} style={{ display: "flex", border: `2px solid ${LINE}`, borderRadius: 999, padding: "20px 34px", fontSize: 34, marginRight: 18, marginBottom: 18 }}>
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

  const fonts = await koreanFonts(`${JSON.stringify(card)}${SITE_HOST}${footer}종목100 → 0123456789,./`);

  return new ImageResponse(
    (
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#000000",
          backgroundImage: "radial-gradient(circle at 88% 0%, rgba(255,138,91,0.15), rgba(255,138,91,0) 42%)",
          color: INK,
          padding: "84px 84px 0",
          fontFamily: "NotoKR, sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 24, letterSpacing: 7, color: MUTED, fontWeight: 500 }}>{card.step}</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 26, fontSize: titleSize, fontWeight: 800, lineHeight: 1.16, letterSpacing: -3 }}>
          <span>{card.title[0]}</span>
          <span style={{ color: BRAND }}>{card.title[1]}</span>
        </div>
        <div style={{ display: "flex", marginTop: 26, fontSize: 32, lineHeight: 1.45, color: MUTED, fontWeight: 500 }}>{card.sub}</div>

        {raw ? (
          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, marginTop: 52 }}>{body}</div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flexGrow: 1,
              marginTop: 52,
              border: `2px solid ${LINE}`,
              borderBottom: "none",
              borderTopLeftRadius: 44,
              borderTopRightRadius: 44,
              backgroundColor: PANEL,
              backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0) 180px)",
              padding: "44px 44px 0",
            }}
          >
            {body}
            {card.note && card.kind !== "big" ? <div style={{ display: "flex", marginTop: 26, fontSize: 24, color: MUTED, fontWeight: 500 }}>{card.note}</div> : null}
          </div>
        )}

        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 170, display: "flex", backgroundImage: "linear-gradient(180deg, rgba(0,0,0,0), #000000 62%)" }} />
        <div style={{ position: "absolute", left: 84, right: 84, bottom: 44, display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: raw ? 24 : 26, color: MUTED, fontWeight: 500 }}>
          <span>{footer}</span>
          {raw ? null : <span style={{ color: INK, fontWeight: 800 }}>{SITE_HOST}</span>}
        </div>
      </div>
    ),
    { width: W, height: H, fonts },
  );
}
