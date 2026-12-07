"use client";

import { useMemo, useState } from "react";

/**
 * 자산 곡선: 전략 vs 매수 후 보유. 세로축은 로그(같은 비율의 등락이 같은 높이로 보인다).
 * 표본 외 구간(매개변수를 고를 때 보지 않은 기간)은 배경을 다르게 칠한다.
 */
type Props = {
  dates: string[];
  strategy: number[];
  benchmark: number[];
  /** 표본 외가 시작되는 위치. 없으면 칠하지 않는다 */
  splitIndex: number | null;
  strategyLabel: string;
  benchmarkLabel: string;
};

const W = 1000;
const H = 360;
const STRATEGY_COLOR = "#FF8A5B";

function niceTicks(min: number, max: number): number[] {
  // 로그 축 눈금: 1, 2, 5, 10, 20, 50 … 중 범위 안에 드는 값
  const out: number[] = [];
  const bases = [1, 2, 5];
  for (let e = -3; e <= 6; e += 1) {
    for (let k = 0; k < bases.length; k += 1) {
      const v = bases[k] * Math.pow(10, e);
      if (v >= min && v <= max) out.push(v);
    }
  }
  if (out.length > 7) return out.filter((_, i) => i % 2 === 0);
  return out;
}

function mult(v: number): string {
  return v >= 10 ? `${v.toFixed(0)}배` : `${v.toFixed(v < 1 ? 2 : 1)}배`;
}

export function EquityChart({ dates, strategy, benchmark, splitIndex, strategyLabel, benchmarkLabel }: Props) {
  const [hover, setHover] = useState<number | null>(null);

  const view = useMemo(() => {
    const n = dates.length;
    const stride = Math.max(1, Math.ceil(n / 600));
    const idx: number[] = [];
    for (let i = 0; i < n; i += stride) idx.push(i);
    if (idx[idx.length - 1] !== n - 1) idx.push(n - 1);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < n; i += 1) {
      lo = Math.min(lo, strategy[i], benchmark[i]);
      hi = Math.max(hi, strategy[i], benchmark[i]);
    }
    const logLo = Math.log(lo * 0.95);
    const logHi = Math.log(hi * 1.05);
    const x = (i: number) => (i / Math.max(1, n - 1)) * W;
    const y = (v: number) => H - ((Math.log(v) - logLo) / (logHi - logLo)) * H;
    const path = (arr: number[]) => idx.map((i) => `${x(i).toFixed(1)},${y(arr[i]).toFixed(1)}`).join(" ");
    const years: { label: string; left: number }[] = [];
    const span = Number(dates[n - 1].slice(0, 4)) - Number(dates[0].slice(0, 4));
    const step = span > 24 ? 5 : span > 12 ? 3 : span > 6 ? 2 : 1;
    for (let i = 1; i < n; i += 1) {
      const yr = Number(dates[i].slice(0, 4));
      if (yr !== Number(dates[i - 1].slice(0, 4)) && yr % step === 0) years.push({ label: String(yr), left: (i / (n - 1)) * 100 });
    }
    return {
      x,
      y,
      strategyPath: path(strategy),
      benchmarkPath: path(benchmark),
      ticks: niceTicks(lo * 0.95, hi * 1.05).map((v) => ({ v, top: (y(v) / H) * 100 })),
      years,
    };
  }, [dates, strategy, benchmark]);

  const n = dates.length;
  const splitLeft = splitIndex === null ? null : (splitIndex / Math.max(1, n - 1)) * 100;
  const h = hover === null ? null : Math.max(0, Math.min(n - 1, hover));

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-secondary">
        <span className="flex items-center gap-2">
          <span className="inline-block h-[3px] w-5 rounded-full" style={{ background: STRATEGY_COLOR }} />
          {strategyLabel}
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-[2px] w-5 rounded-full bg-secondary" />
          {benchmarkLabel}
        </span>
        {splitLeft !== null ? (
          <span className="flex items-center gap-2">
            <span className="inline-block h-3 w-5 rounded-sm border border-border-strong bg-card-subtle" />
            표본 외 구간
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 gap-2">
        <div className="relative h-[260px] w-10 shrink-0 text-right text-[10px] tabular-nums text-secondary sm:h-[340px] sm:w-12 sm:text-[11px]">
          {view.ticks.map((t) => (
            <span key={t.v} className="absolute right-0 -translate-y-1/2" style={{ top: `${t.top}%` }}>
              {mult(t.v)}
            </span>
          ))}
        </div>
        <div
          className="relative h-[260px] min-w-0 flex-1 touch-pan-y overflow-hidden rounded-xl border border-border-strong sm:h-[340px]"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (rect.width > 0) setHover(Math.round(((e.clientX - rect.left) / rect.width) * (n - 1)));
          }}
          onPointerLeave={() => setHover(null)}
        >
          {splitLeft !== null ? (
            <div className="absolute inset-y-0 right-0 border-l border-dashed border-border-strong bg-card-subtle" style={{ left: `${splitLeft}%` }} />
          ) : null}
          <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" preserveAspectRatio="none" role="img" aria-label="전략과 매수 후 보유의 자산 곡선">
            {view.ticks.map((t) => (
              <line key={t.v} x1="0" x2={W} y1={(t.top / 100) * H} y2={(t.top / 100) * H} stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            <polyline points={view.benchmarkPath} fill="none" stroke="var(--text-secondary)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            <polyline points={view.strategyPath} fill="none" stroke={STRATEGY_COLOR} strokeWidth="2.25" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            {h !== null ? <line x1={view.x(h)} x2={view.x(h)} y1="0" y2={H} stroke="var(--border-strong)" strokeWidth="1" vectorEffect="non-scaling-stroke" /> : null}
          </svg>
          {splitLeft !== null ? (
            <span className="pointer-events-none absolute top-2 text-[10px] font-medium uppercase tracking-[0.18em] text-secondary" style={{ left: `calc(${splitLeft}% + 8px)` }}>
              Out of sample
            </span>
          ) : null}
          {h !== null ? (
            <div
              className="pointer-events-none absolute bottom-2 rounded-lg border border-border-strong bg-card px-3 py-2 text-[11px] tabular-nums shadow-medium"
              style={h / (n - 1) > 0.5 ? { right: `${(1 - h / (n - 1)) * 100 + 1}%` } : { left: `${(h / (n - 1)) * 100 + 1}%` }}
            >
              <p className="text-secondary">{dates[h]}</p>
              <p className="mt-0.5 text-primary">
                <span style={{ color: STRATEGY_COLOR }}>전략</span> {strategy[h].toFixed(2)}배
              </p>
              <p className="text-primary">
                <span className="text-secondary">보유</span> {benchmark[h].toFixed(2)}배
              </p>
            </div>
          ) : null}
        </div>
      </div>
      <div className="relative ml-12 mt-1 h-4 text-[10px] tabular-nums text-secondary sm:ml-14 sm:text-[11px]">
        {view.years.map((yv) => (
          <span key={yv.label} className="absolute -translate-x-1/2" style={{ left: `${yv.left}%` }}>
            {yv.label}
          </span>
        ))}
      </div>
      <p className="mt-2 text-[11px] leading-5 text-secondary">
        세로축은 시작 시점 대비 몇 배가 되었는지(로그 눈금)입니다. 로그 눈금에서는 −50%와 +100%가 같은 길이로 보입니다.
      </p>
    </div>
  );
}
