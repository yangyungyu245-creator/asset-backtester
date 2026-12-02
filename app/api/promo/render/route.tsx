import { ImageResponse } from "next/og";
import { koreanFonts } from "@/lib/ogFont";
import { SITE_HOST, SITE_NAME_EN } from "@/lib/site";
import type { CardPayload } from "@/lib/promo/content";

export const runtime = "edge";

/**
 * SNS 홍보 카드를 그리는 쪽(1080×1350 PNG). 데이터를 import하지 않고 ?d= 로 받은 카드 내용만 그린다(엣지 함수 크기 최소화).
 * 직접 부르지 않는다 — /api/promo/card 가 lib/promo/content.ts로 내용을 만들어 이 경로를 부르고 JPEG로 바꿔 내보낸다.
 */

const W = 1080;
const H = 1350;
const UP = "#F04452";
const DOWN = "#3182F6";
const MUTED = "#8B8B95";
const LINE = "#26262B";
const EMBER = "#FF6B35";
const INK = "#FAFAFA";
const SERIES = [EMBER, "#C9C9D1"];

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

function Title({ lines, accent, size }: { lines: string[]; accent?: string; size: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", fontSize: size, fontWeight: 800, lineHeight: 1.18, marginTop: 28 }}>
      {lines.map((line) => (
        <span key={line} style={{ color: line === accent ? EMBER : INK }}>
          {line}
        </span>
      ))}
    </div>
  );
}

function fit(lines: string[], base: number) {
  const longest = Math.max(...lines.map((line) => line.length), 1);
  return Math.max(52, Math.min(base, Math.floor(1500 / longest)));
}

export async function GET(request: Request) {
  const card = decode(new URL(request.url).searchParams.get("d"));
  if (!card) {
    return new Response("bad payload", { status: 400 });
  }

  let body: React.ReactNode = null;

  if (card.kind === "cover" || card.kind === "cta") {
    const lines = card.title ?? [];
    body = (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Title lines={lines} accent={card.accent} size={fit(lines, card.kind === "cta" ? 112 : 96)} />
        {card.kind === "cta" ? (
          <div style={{ display: "flex", marginTop: 56 }}>
            <div style={{ display: "flex", background: INK, color: "#000000", borderRadius: 999, padding: "26px 56px", fontSize: 46, fontWeight: 800 }}>
              {SITE_HOST}
            </div>
          </div>
        ) : null}
        {card.sub ? <div style={{ display: "flex", marginTop: 48, fontSize: 38, fontWeight: 500, lineHeight: 1.4 }}>{card.sub}</div> : null}
        {card.note ? <div style={{ display: "flex", marginTop: 20, fontSize: 28, color: MUTED, fontWeight: 500, lineHeight: 1.4 }}>{card.note}</div> : null}
        {card.kind === "cover" ? (
          <div style={{ display: "flex", marginTop: 64, fontSize: 30, color: MUTED, fontWeight: 500 }}>넘겨서 보기 →</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 64, fontSize: 24, color: MUTED, fontWeight: 500, lineHeight: 1.5 }}>
            <span>과거 수익률은 미래 수익률을 보장하지 않습니다.</span>
            <span>투자 권유가 아닙니다.</span>
          </div>
        )}
      </div>
    );
  } else if (card.kind === "lines") {
    const series = card.series ?? [];
    const all = series.flatMap((item) => item.values);
    const max = Math.max(...all);
    const min = Math.min(...all);
    const CW = 936;
    const CH = 440;
    body = (
      <div style={{ display: "flex", flexDirection: "column" }}>
        {card.big ? (
          <div style={{ display: "flex", alignItems: "baseline", marginTop: 20 }}>
            <span style={{ fontSize: 112, fontWeight: 800, color: toneColor(card.bigTone) }}>{card.big}</span>
            {card.sub ? <span style={{ fontSize: 32, color: MUTED, fontWeight: 500, marginLeft: 24 }}>{card.sub}</span> : null}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
            {series.map((item, index) => (
              <div key={item.name} style={{ display: "flex", alignItems: "center", marginTop: 12 }}>
                <div style={{ width: 28, height: 8, borderRadius: 4, background: SERIES[index % 2] }} />
                <span style={{ fontSize: 36, fontWeight: 800, marginLeft: 16 }}>{item.name}</span>
                <span style={{ fontSize: 36, fontWeight: 800, marginLeft: 16, color: SERIES[index % 2] }}>
                  {`100 → ${item.values[item.values.length - 1].toLocaleString("ko-KR")}`}
                </span>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: "flex", marginTop: 48 }}>
          <svg width={CW} height={CH} viewBox={`0 0 ${CW} ${CH}`}>
            <line x1="0" y1={CH} x2={CW} y2={CH} stroke={LINE} strokeWidth="2" />
            {series.map((item, index) => (
              <polyline
                key={item.name}
                points={item.values
                  .map((value, i) => `${((i / (item.values.length - 1)) * CW).toFixed(1)},${(CH - ((value - min) / (max - min || 1)) * (CH - 8) - 4).toFixed(1)}`)
                  .join(" ")}
                fill="none"
                stroke={SERIES[index % 2]}
                strokeWidth="6"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
          </svg>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, fontSize: 26, color: MUTED, fontWeight: 500 }}>
          <span>{(card.axis?.[0] ?? "").replace("-", ".")}</span>
          <span>{(card.axis?.[1] ?? "").replace("-", ".")}</span>
        </div>
        {card.note ? <div style={{ display: "flex", marginTop: 28, fontSize: 26, color: MUTED, fontWeight: 500 }}>{card.note}</div> : null}
      </div>
    );
  } else if (card.kind === "bars") {
    const bars = card.bars ?? [];
    const peak = Math.max(...bars.map((bar) => Math.abs(bar.value)), 0.01);
    const rowHeight = bars.length > 6 ? 62 : 96;
    const labelWidth = bars.some((bar) => bar.label.length > 5) ? 250 : 110;
    const track = 936 - labelWidth - 210;
    body = (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 36 }}>
          {bars.map((bar) => (
            <div key={bar.label} style={{ display: "flex", alignItems: "center", height: rowHeight }}>
              <span style={{ width: labelWidth, fontSize: 28, color: MUTED, fontWeight: 500 }}>{bar.label.slice(0, 9)}</span>
              <div style={{ display: "flex", width: track, height: 30, background: "#111114", borderRadius: 6 }}>
                <div style={{ width: Math.max(6, (Math.abs(bar.value) / peak) * track), height: 30, background: bar.value >= 0 ? UP : DOWN, borderRadius: 6 }} />
              </div>
              <span style={{ width: 210, display: "flex", justifyContent: "flex-end", fontSize: 30, fontWeight: 800, color: bar.value >= 0 ? UP : DOWN }}>{bar.text}</span>
            </div>
          ))}
        </div>
        {card.note ? <div style={{ display: "flex", marginTop: 36, fontSize: 28, color: MUTED, fontWeight: 500, lineHeight: 1.4 }}>{card.note}</div> : null}
      </div>
    );
  } else if (card.kind === "table" || card.kind === "rank") {
    const columns = card.columns ?? [];
    const rows = card.rows ?? [];
    const labelWidth = card.kind === "rank" ? 500 : 300;
    const cellWidth = (936 - labelWidth) / Math.max(columns.length, 1);
    const cellSize = card.kind === "rank" ? 38 : rows.some((row) => row.cells.some((cell) => cell.length > 9)) ? 30 : 40;
    body = (
      <div style={{ display: "flex", flexDirection: "column", marginTop: 36 }}>
        <div style={{ display: "flex", alignItems: "center", height: 72, borderBottom: `2px solid ${LINE}` }}>
          <span style={{ width: labelWidth }} />
          {columns.map((column, index) => (
            <span key={column} style={{ width: cellWidth, display: "flex", justifyContent: "flex-end", fontSize: 30, fontWeight: 800, color: card.kind === "table" ? SERIES[index % 2] : MUTED }}>
              {column}
            </span>
          ))}
        </div>
        {rows.map((row) => (
          <div key={row.label} style={{ display: "flex", alignItems: "center", height: 112, borderBottom: `2px solid ${LINE}` }}>
            <span style={{ width: labelWidth, fontSize: card.kind === "rank" ? 32 : 30, color: card.kind === "rank" ? INK : MUTED, fontWeight: card.kind === "rank" ? 800 : 500 }}>
              {row.label.slice(0, card.kind === "rank" ? 22 : 12)}
            </span>
            {row.cells.map((cell, index) => (
              <span key={`${row.label}-${index}`} style={{ width: cellWidth, display: "flex", justifyContent: "flex-end", fontSize: cellSize, fontWeight: 800, color: toneColor(row.tones?.[index]) }}>
                {cell}
              </span>
            ))}
          </div>
        ))}
        {card.note ? <div style={{ display: "flex", marginTop: 32, fontSize: 26, color: MUTED, fontWeight: 500, lineHeight: 1.4 }}>{card.note}</div> : null}
      </div>
    );
  } else if (card.kind === "big") {
    const lines = card.title ?? [];
    const big = card.big ?? "";
    body = (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Title lines={lines} size={fit(lines, 76)} />
        <div style={{ display: "flex", marginTop: 56, fontSize: Math.max(72, Math.min(148, Math.floor(1500 / Math.max(big.length, 1)))), fontWeight: 800, color: toneColor(card.bigTone) }}>
          {big}
        </div>
        {card.sub ? <div style={{ display: "flex", marginTop: 28, fontSize: 34, fontWeight: 500, lineHeight: 1.4 }}>{card.sub}</div> : null}
        {card.note ? <div style={{ display: "flex", marginTop: 28, fontSize: 28, color: MUTED, fontWeight: 500, lineHeight: 1.4 }}>{card.note}</div> : null}
      </div>
    );
  }

  const fonts = await koreanFonts(`${JSON.stringify(card)}${SITE_NAME_EN}${SITE_HOST}넘겨서 보기 →과거 수익률은 미래 수익률을 보장하지 않습니다.투자 권유가 아닙니다.100 → 0123456789,./`);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#000000",
          color: INK,
          padding: "72px 72px 60px",
          fontFamily: "NotoKR, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 28, fontWeight: 800 }}>
          <span style={{ letterSpacing: 6 }}>{SITE_NAME_EN}</span>
          <span style={{ color: MUTED, fontWeight: 500, letterSpacing: 4 }}>{card.step}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "center" }}>
          <div style={{ display: "flex", fontSize: 30, color: MUTED, fontWeight: 500, letterSpacing: 2 }}>{card.eyebrow}</div>
          {body}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 24, color: MUTED, fontWeight: 500 }}>
          <span>{card.footer}</span>
          <span style={{ color: INK, fontWeight: 800 }}>{SITE_HOST}</span>
        </div>
      </div>
    ),
    { width: W, height: H, fonts },
  );
}
