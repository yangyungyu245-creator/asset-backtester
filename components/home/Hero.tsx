import Link from "next/link";
import type { CSSProperties } from "react";
import { StockLogo } from "@/components/asset/StockLogo";
import { MarketPulseLine } from "@/components/market/MarketIndicesWidget";
import { allTickers, categoryLabel, getTicker, periodSeries, type SeoTicker } from "@/lib/seo/data";
import { drop, koDate, pct, won } from "@/lib/seo/format";

/**
 * 첫 화면 (시안 A · 글래스모피즘). 왼쪽에 한 문장, 오른쪽에 실제 10년 결과 카드 3장이 겹쳐 떠 있다.
 * 카드 숫자는 빌드 때 계산된 실제 10년 지표이고, 아래 "10년 전 1,000만 원" 블록과 같은 값이다.
 * backdrop-filter 는 앞 두 장에만 쓴다(맨 뒤 카드는 그라데이션만).
 */

const YEARS = 10;
const PRINCIPAL = 10_000_000;

const STACK: { ticker: string; label: string }[] = [
  { ticker: "QQQ", label: "QQQ" },
  { ticker: "005930.KS", label: "삼성전자" },
  { ticker: "SCHD", label: "SCHD" },
];

type Layer = "back" | "mid" | "front";

function sparkLine(t: SeoTicker, w: number, h: number) {
  const series = periodSeries(t, YEARS).map(([, v]) => v);
  if (series.length < 2) return null;
  const base = series[0];
  const step = Math.max(1, Math.ceil(series.length / 48));
  const s = series.filter((_, i) => i % step === 0 || i === series.length - 1).map((v) => v / base);
  const lo = Math.min.apply(null, s.concat([1]));
  const hi = Math.max.apply(null, s.concat([1]));
  const y = (v: number) => 4 + (h - 8) * (1 - (v - lo) / (hi - lo || 1));
  return {
    line: s.map((v, i) => `${((i / (s.length - 1)) * w).toFixed(1)},${y(v).toFixed(1)}`).join(" "),
    baseY: y(1),
  };
}

function StackCard({ t, label, layer, style }: { t: SeoTicker; label: string; layer: Layer; style: CSSProperties }) {
  const m = t.periods[YEARS];
  if (!m) return null;
  const tone = m.total >= 0 ? "text-up" : "text-down";
  // 뒤에 깔린 카드는 위쪽 띠만 보인다. 반쯤 가려진 숫자가 생기지 않게 윗줄에 다 적는다.
  if (layer !== "front") {
    return (
      <Link href={`/stocks/${t.slug}`} className={`hero-card hero-card-${layer}`} style={style}>
        <div className="flex items-start justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            <StockLogo symbol={t.ticker} name={t.nameKo} size={26} />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold leading-tight text-primary sm:text-[15px]">{label}</span>
              <span className="block text-[10px] leading-tight text-secondary sm:text-[11px]">
                {YEARS}년 · 낙폭 -{drop(m.mdd)}
              </span>
            </span>
          </span>
          <span className={`shrink-0 text-[16px] font-bold leading-tight tabular-nums sm:text-[22px] ${tone}`}>{pct(m.total, 0)}</span>
        </div>
      </Link>
    );
  }
  const g = sparkLine(t, 200, 56);
  return (
    <Link href={`/stocks/${t.slug}`} className={`hero-card hero-card-${layer}`} style={style}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <StockLogo symbol={t.ticker} name={t.nameKo} size={26} />
          <span className="truncate text-[13px] font-semibold text-primary sm:text-[15px]">{label}</span>
        </span>
        <span className="shrink-0 text-[10px] text-secondary sm:text-[11px]">{categoryLabel(t.category)}</span>
      </div>
      <div className="mt-auto flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] text-secondary sm:text-[12px]">
            {YEARS}년 전 {won(PRINCIPAL)}이 지금은
          </p>
          <p className="mt-0.5 whitespace-nowrap text-[20px] font-bold leading-tight tracking-[-0.03em] tabular-nums text-primary sm:text-[28px]">
            {won(PRINCIPAL * (1 + m.total))}
          </p>
          <p className={`mt-0.5 text-[12px] font-semibold tabular-nums sm:text-[14px] ${tone}`}>
            {pct(m.total, 0)} <span className="font-normal text-secondary">· 낙폭 -{drop(m.mdd)}</span>
          </p>
        </div>
        {g ? (
          <svg viewBox="0 0 200 56" className="h-10 w-[34%] shrink-0 sm:h-14" preserveAspectRatio="none" aria-hidden>
            <line x1="0" x2="200" y1={g.baseY} y2={g.baseY} stroke="var(--text-secondary)" strokeOpacity="0.5" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
            <polyline
              points={g.line}
              fill="none"
              stroke={m.total >= 0 ? "var(--up)" : "var(--down)"}
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : null}
      </div>
    </Link>
  );
}

export function Hero() {
  const total = allTickers().length;
  const stack = STACK.map((s) => ({ s, t: getTicker(s.ticker) })).filter(
    (x): x is { s: { ticker: string; label: string }; t: SeoTicker } => Boolean(x.t && x.t.periods[YEARS]),
  );

  return (
    <section className="relative mx-[calc(50%-50vw)] w-screen overflow-x-clip" aria-label="소개">
      <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
        {/* 색 번짐은 오른쪽 카드 묶음 뒤에만 둔다. 왼쪽 글자 뒤에는 두지 않는다 */}
        <div className="hero-blob hero-blob-peach right-[-30%] top-[50%] lg:right-[-6%] lg:top-[4%]" style={{ width: 560, height: 520 }} />
        <div className="hero-blob hero-blob-violet right-[30%] top-[58%] lg:right-[22%] lg:top-[38%]" style={{ width: 460, height: 440 }} />
        <div className="hero-blob hero-blob-sky right-[-40%] top-[68%] lg:right-[-10%] lg:top-[52%]" style={{ width: 420, height: 420 }} />

        <div className="relative grid items-center gap-12 pb-8 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8 lg:pb-12 lg:pt-16">
          <div className="min-w-0">
            <p className="rise glass-chip inline-flex items-center gap-2 px-3 py-1.5 text-[12px] font-medium uppercase tracking-[0.2em]" style={{ ["--delay" as string]: "0.05s" }}>
              <span className="glass-dot" aria-hidden />
              Backtest · {total} assets
            </p>
            <h1
              className="rise mt-6 text-[42px] font-bold leading-[1.1] tracking-[-0.045em] text-primary sm:text-[60px] lg:text-[68px]"
              style={{ ["--delay" as string]: "0.15s" }}
            >
              <span className="text-ember">과거</span>로 검증하고,
              <br />
              미래를 설계하세요
            </h1>
            <p className="rise mt-6 max-w-[440px] text-[15px] leading-relaxed text-secondary sm:text-[17px]" style={{ ["--delay" as string]: "0.3s" }}>
              실제 시장 데이터로 내 투자 계획을 돌려보세요.
              <br className="hidden sm:block" /> 무료이고, 가입 없이 바로 됩니다.
            </p>
            <div className="rise mt-8 flex flex-wrap items-center gap-3" style={{ ["--delay" as string]: "0.42s" }}>
              <Link
                href="/advanced/dates"
                className="btn-ink inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full bg-primary px-6 text-[15px] font-semibold text-page transition hover:-translate-y-px hover:opacity-90"
              >
                백테스트 시작하기
              </Link>
              <Link href="/stocks" className="glass-btn inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full px-6 text-[15px] font-semibold transition">
                10년 수익률 보기
              </Link>
            </div>
            <div className="rise mt-8 flex" style={{ ["--delay" as string]: "0.55s" }}>
              <MarketPulseLine />
            </div>
          </div>

          {stack.length > 0 ? (
            <div className="min-w-0">
              <div className="hero-stack">
                {stack[2] ? <StackCard t={stack[2].t} label={stack[2].s.label} layer="back" style={{ left: "18%", top: "0%", transform: "rotate(9deg)" }} /> : null}
                {stack[1] ? <StackCard t={stack[1].t} label={stack[1].s.label} layer="mid" style={{ left: "0%", top: "19%", transform: "rotate(-8deg)" }} /> : null}
                <StackCard t={stack[0].t} label={stack[0].s.label} layer="front" style={{ left: "16%", top: "43%", transform: "rotate(-1.5deg)" }} />
              </div>
              <p className="mx-auto mt-5 max-w-[460px] text-center text-[11px] leading-relaxed text-secondary sm:text-[12px]">
                {koDate(stack[0].t.dataEnd)} 종가 기준 · 각 종목의 거래 통화 기준(환율 변동 미반영) · 배당 재투자. 과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
