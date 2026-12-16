"use client";

import Link from "next/link";
import { useState } from "react";
import { StockLogo } from "@/components/asset/StockLogo";
import { drop, koDate, pct, won } from "@/lib/seo/format";

/**
 * 칩을 누르면 페이지 이동 없이 결과가 바뀐다. 데이터는 서버 컴포넌트(QuickResult)가 빌드 때 넣어 준다.
 * 이 파일에서 lib/seo/data.ts를 import하지 않는다(지표 JSON 전체가 브라우저로 내려간다).
 */
export type QuickItem = {
  ticker: string;
  slug: string;
  /** 칩에 쓰는 짧은 이름 */
  label: string;
  name: string;
  /** 기간 시작일 (실제 첫 거래일) */
  start: string;
  dataEnd: string;
  total: number;
  cagr: number;
  /** 기간 중 최대 낙폭 (0 이하) */
  mdd: number;
  /** "달러 기준" · "원화 기준" */
  basis: string;
  foreign: boolean;
  /** 시작 = 1로 맞춘 가격 흐름 */
  points: number[];
};

type Props = { items: QuickItem[]; principal: number; years: number };

const UP = "var(--up)";
const DOWN = "var(--down)";

function Spark({ points, up }: { points: number[]; up: boolean }) {
  const w = 600;
  const h = 120;
  const pad = 4;
  const lo = Math.min.apply(null, points.concat([1]));
  const hi = Math.max.apply(null, points.concat([1]));
  const x = (i: number) => (i / (points.length - 1)) * w;
  const y = (v: number) => pad + (h - pad * 2) * (1 - (v - lo) / (hi - lo || 1));
  const line = points.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `M0,${h} L${points.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" L")} L${w},${h} Z`;
  const color = up ? UP : DOWN;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-32 w-full sm:h-44 lg:h-full lg:min-h-[180px]" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="quick-spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#quick-spark-fill)" />
      <line x1="0" x2={w} y1={y(1)} y2={y(1)} stroke="var(--chart-grid)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
      <polyline points={line} fill="none" stroke={up ? UP : DOWN} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function QuickResultPicker({ items, principal, years }: Props) {
  const [picked, setPicked] = useState(items[0].ticker);
  const it = items.filter((x) => x.ticker === picked)[0] ?? items[0];
  const up = it.total >= 0;
  const value = principal * (1 + it.total);

  return (
    <div className="glass-blur min-w-0 rounded-[32px] p-5 sm:p-8">
      <div className="flex flex-wrap gap-2" role="group" aria-label="종목 선택">
        {items.map((x) => {
          const on = x.ticker === it.ticker;
          return (
            <button
              key={x.ticker}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked(x.ticker)}
              className={`h-10 rounded-full px-4 text-[14px] transition ${
                on ? "btn-ink bg-primary font-semibold text-page" : "glass-chip font-medium !text-secondary hover:!text-primary"
              }`}
            >
              {x.label}
            </button>
          );
        })}
      </div>

      <div className="mt-7 grid min-w-0 items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8" aria-live="polite">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <StockLogo symbol={it.ticker} name={it.name} size={26} />
            <p className="min-w-0 text-[14px] leading-snug text-secondary">
              <span className="font-medium text-primary">{it.name}</span> · {koDate(it.start)}에 {won(principal)}
            </p>
          </div>
          <p className="mt-5 text-[12px] text-secondary">지금은</p>
          <p className={`mt-1 text-[36px] font-bold leading-[1.1] tracking-[-0.04em] tabular-nums sm:text-[56px] ${up ? "text-up" : "text-down"}`}>
            {won(value)}
          </p>
          <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
            <div className="glass-inner min-w-0 rounded-[18px] p-3 sm:p-4">
              <dt className="text-[11px] text-secondary sm:text-[12px]">{years}년 수익률</dt>
              <dd className={`mt-1 text-[16px] font-bold tabular-nums sm:text-[21px] ${up ? "text-up" : "text-down"}`}>{pct(it.total, 0)}</dd>
            </div>
            <div className="glass-inner min-w-0 rounded-[18px] p-3 sm:p-4">
              <dt className="text-[11px] text-secondary sm:text-[12px]">연평균</dt>
              <dd className={`mt-1 text-[16px] font-bold tabular-nums sm:text-[21px] ${it.cagr >= 0 ? "text-up" : "text-down"}`}>{pct(it.cagr)}</dd>
            </div>
            <div className="glass-inner min-w-0 rounded-[18px] p-3 sm:p-4">
              <dt className="text-[11px] text-secondary sm:text-[12px]">최대 낙폭</dt>
              <dd className="mt-1 text-[16px] font-bold tabular-nums text-down sm:text-[21px]">-{drop(it.mdd)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[12px] leading-relaxed text-secondary">
            최대 낙폭은 이 기간에 고점에서 가장 많이 빠졌던 폭입니다. 고점에서 {won(principal)}이던 평가액이 {won(principal * (1 + it.mdd))}까지 줄어드는 크기입니다.
          </p>
        </div>

        <div className="glass-inner flex min-w-0 flex-col justify-end rounded-[24px] p-4 sm:p-5">
          <Spark points={it.points} up={up} />
          <div className="mt-3 flex justify-between gap-2 text-[11px] tabular-nums text-secondary">
            <span>{it.start.slice(0, 7).replace("-", ".")}</span>
            <span>가격 흐름 · 점선은 산 가격</span>
            <span>{it.dataEnd.slice(0, 7).replace("-", ".")}</span>
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 text-[12px] leading-relaxed text-secondary">
          {koDate(it.dataEnd)} 종가 기준 · {it.basis}
          {it.foreign ? " 수익률을 원화 금액에 그대로 적용(환율 변동 미반영)" : ""} · 배당 재투자, 세금·수수료 제외. 과거 수익률이 미래를 보장하지 않으며 투자 권유가
          아닙니다.
        </p>
        <Link
          href={`/stocks/${it.slug}`}
          className="glass-btn inline-flex h-11 shrink-0 items-center justify-center rounded-full px-5 text-[14px] font-semibold transition"
        >
          {it.label} 자세히 보기 →
        </Link>
      </div>
    </div>
  );
}
