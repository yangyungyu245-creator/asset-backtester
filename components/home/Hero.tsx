import Link from "next/link";
import type { CSSProperties } from "react";
import { StockLogo } from "@/components/asset/StockLogo";
import { HeroStage } from "@/components/home/HeroStage";
import { MarketPulseLine } from "@/components/market/MarketIndicesWidget";
import { allTickers, getTicker, pct, shortName, type SeoTicker } from "@/lib/seo/data";

/**
 * 첫 화면. 검은 무대 가운데 한 문장, 그 둘레를 실제 백테스트 결과 카드가 천천히 떠다닌다.
 * 카드 숫자는 빌드 때 계산된 실제 10년(없으면 5년) 수익률이다.
 */

type Placement = {
  ticker: string;
  /** 데스크톱 위치 (%) */
  x: number;
  y: number;
  /** 모바일 위치 (%) — 없으면 모바일에서 숨김 */
  mx?: number;
  my?: number;
  r: number;
  depth: number;
  dur: number;
  delay: number;
  kind: "card" | "bubble";
};

const PLACEMENTS: Placement[] = [
  { ticker: "NVDA", x: 9, y: 13, mx: 3, my: 1, r: -7, depth: 0.9, dur: 9, delay: 0, kind: "card" },
  { ticker: "QQQ", x: 69, y: 8, mx: 53, my: 3, r: 5, depth: 0.6, dur: 11, delay: 1.2, kind: "card" },
  { ticker: "005930.KS", x: 2, y: 50, r: 6, depth: 0.5, dur: 10, delay: 0.6, kind: "card" },
  { ticker: "SCHD", x: 77, y: 46, r: -5, depth: 0.8, dur: 12, delay: 2, kind: "card" },
  { ticker: "BTC-USD", x: 17, y: 76, mx: 3, my: 81, r: 4, depth: 0.7, dur: 10.5, delay: 0.3, kind: "card" },
  { ticker: "SPY", x: 63, y: 77, mx: 53, my: 83, r: -6, depth: 1, dur: 9.5, delay: 1.6, kind: "card" },
  { ticker: "AAPL", x: 31, y: 9, r: 0, depth: 0.4, dur: 8, delay: 0.9, kind: "bubble" },
  { ticker: "TSLA", x: 88, y: 64, r: 0, depth: 0.5, dur: 9, delay: 0.2, kind: "bubble" },
  { ticker: "000660.KS", x: 44, y: 88, r: 0, depth: 0.6, dur: 7.5, delay: 1.4, kind: "bubble" },
  { ticker: "MSFT", x: 90, y: 27, r: 0, depth: 0.3, dur: 10, delay: 0.5, kind: "bubble" },
  { ticker: "GLD", x: 9, y: 37, r: 0, depth: 0.45, dur: 8.5, delay: 1.8, kind: "bubble" },
];

function bestPeriod(t: SeoTicker) {
  for (const p of [10, 5] as const) if (t.periods[p]) return { p, m: t.periods[p]! };
  return null;
}

function sparkPoints(t: SeoTicker, w: number, h: number) {
  const vals = t.monthly.map(([, v]) => v);
  const step = Math.max(1, Math.floor(vals.length / 36));
  const s = vals.filter((_, i) => i % step === 0 || i === vals.length - 1);
  const lo = Math.min(...s);
  const hi = Math.max(...s);
  return s.map((v, i) => `${((i / (s.length - 1)) * w).toFixed(1)},${(h - ((v - lo) / (hi - lo || 1)) * h).toFixed(1)}`).join(" ");
}

function ResultCard({ t }: { t: SeoTicker }) {
  const b = bestPeriod(t);
  if (!b) return null;
  const up = b.m.total >= 0;
  return (
    <Link
      href={`/stocks/${t.slug}`}
      className="block w-[150px] rounded-[20px] border border-white/[0.07] bg-[#0f0f13]/90 p-3.5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] backdrop-blur-sm transition duration-300 hover:border-white/20 sm:w-[188px] sm:p-4 [html.light_&]:border-black/[0.06] [html.light_&]:bg-white/95 [html.light_&]:shadow-[0_24px_48px_-20px_rgba(15,23,42,0.25)]"
    >
      <div className="flex items-center gap-2">
        <StockLogo symbol={t.ticker} name={t.nameKo} size={22} />
        <span className="truncate text-[13px] font-medium text-primary">{shortName(t)}</span>
      </div>
      <p className={`mt-2.5 text-[22px] font-semibold tabular-nums leading-none sm:text-[26px] ${up ? "text-up" : "text-down"}`}>{pct(b.m.total, 0)}</p>
      <p className="mt-1 text-[11px] text-secondary">{b.p}년 전 샀다면</p>
      <svg viewBox="0 0 150 36" className="mt-2.5 h-8 w-full" preserveAspectRatio="none" aria-hidden>
        <polyline points={sparkPoints(t, 150, 36)} fill="none" stroke={up ? "#F04452" : "#3182F6"} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}

function Bubble({ t }: { t: SeoTicker }) {
  return (
    <Link
      href={`/stocks/${t.slug}`}
      aria-label={`${t.nameKo} 수익률`}
      className="grid h-12 w-12 place-items-center rounded-full border border-white/10 bg-[#141418] shadow-[0_16px_32px_-12px_rgba(0,0,0,0.9)] transition hover:scale-110 sm:h-14 sm:w-14 [html.light_&]:border-black/5 [html.light_&]:bg-white"
    >
      <StockLogo symbol={t.ticker} name={t.nameKo} size={34} />
    </Link>
  );
}

export function Hero() {
  const total = allTickers().length;
  const items = PLACEMENTS.map((p) => ({ p, t: getTicker(p.ticker) })).filter((x): x is { p: Placement; t: SeoTicker } => Boolean(x.t));

  return (
    <HeroStage className="relative -mt-6 mx-[calc(50%-50vw)] w-screen overflow-hidden">
      <div className="relative mx-auto flex min-h-[800px] w-full max-w-6xl items-center justify-center px-4 py-24 sm:min-h-[780px] md:min-h-[calc(100vh-64px)]">
        {/* 떠다니는 카드 */}
        <div aria-hidden={false} className="pointer-events-none absolute inset-0">
          {items.map(({ p, t }) => {
            const style = {
              "--x": `${p.x}%`,
              "--y": `${p.y}%`,
              "--mx": `${p.mx ?? p.x}%`,
              "--my": `${p.my ?? p.y}%`,
              "--r": `${p.r}deg`,
              "--dur": `${p.dur}s`,
              "--delay": `${-p.delay}s`,
              "--dy": p.kind === "bubble" ? "-8px" : "-14px",
              transform: `translate3d(calc(var(--px) * ${p.depth * -22}px), calc(var(--py) * ${p.depth * -16}px), 0)`,
            } as CSSProperties;
            const visibility = p.mx === undefined ? "hidden md:block" : "block";
            return (
              <div
                key={p.ticker}
                className={`pointer-events-auto absolute left-[var(--mx)] top-[var(--my)] md:left-[var(--x)] md:top-[var(--y)] ${visibility} ${p.kind === "card" && p.mx !== undefined ? "scale-[0.82] md:scale-100" : ""} origin-top-left`}
                style={style}
              >
                <div className="rise" style={{ ["--delay" as string]: `${0.25 + p.delay * 0.15}s` }}>
                  <div className="drift">{p.kind === "card" ? <ResultCard t={t} /> : <Bubble t={t} />}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 가운데 문장 */}
        <div className="relative z-10 mx-auto max-w-[680px] text-center">
          <p className="rise text-[12px] font-medium uppercase tracking-[0.28em] text-secondary" style={{ ["--delay" as string]: "0.05s" }}>
            Backtest · {total} assets
          </p>
          <h1
            className="rise mt-6 text-[40px] font-medium leading-[1.12] tracking-[-0.035em] text-primary sm:text-[56px] md:text-[68px]"
            style={{ ["--delay" as string]: "0.15s" }}
          >
            <span className="text-ember">과거</span>로 검증하고,
            <br />
            미래를 설계하세요
          </h1>
          <p className="rise mx-auto mt-6 max-w-[440px] text-[15px] leading-relaxed text-secondary sm:text-[17px]" style={{ ["--delay" as string]: "0.3s" }}>
            실제 시장 데이터로 내 투자 계획을 돌려보세요.
            <br className="hidden sm:block" /> 무료이고, 가입 없이 바로 됩니다.
          </p>
          <div className="rise mt-9 flex flex-wrap items-center justify-center gap-3" style={{ ["--delay" as string]: "0.42s" }}>
            <Link
              href="/advanced/dates"
              className="rounded-full bg-primary px-6 py-3 text-[15px] font-semibold text-page transition hover:opacity-85"
            >
              백테스트 시작하기
            </Link>
            <Link
              href="/stocks"
              className="rounded-full border border-border-strong px-6 py-3 text-[15px] font-medium text-primary transition hover:border-white/30 hover:bg-white/5 [html.light_&]:hover:border-black/30"
            >
              10년 수익률 보기
            </Link>
          </div>
          <div className="rise mt-8 flex justify-center" style={{ ["--delay" as string]: "0.55s" }}>
            <MarketPulseLine />
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-b md:h-32 from-transparent to-page" />
      </div>
    </HeroStage>
  );
}
