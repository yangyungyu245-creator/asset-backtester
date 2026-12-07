"use client";

import Link from "next/link";
import { useState } from "react";
import { ShapeDrop, ShapeFall, ShapeRise, ShapeYears } from "@/components/geo/Shapes";
import { drop, koDate, pct, won } from "@/lib/seo/format";

/**
 * 칩을 누르면 페이지 이동 없이 결과가 바뀐다. 데이터는 서버 컴포넌트(QuickResult)가 빌드 때 넣어 준다.
 * 이 파일에서 lib/seo/data.ts를 import하지 않는다(지표 JSON 전체가 브라우저로 내려간다).
 * 지오메트릭 판: 먹색 선으로 나눈 상자, 지표마다 뜻이 있는 도형.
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

function Spark({ points, up }: { points: number[]; up: boolean }) {
  const w = 600;
  const h = 160;
  const pad = 10;
  const lo = Math.min.apply(null, points.concat([1]));
  const hi = Math.max.apply(null, points.concat([1]));
  const x = (i: number) => (i / (points.length - 1)) * w;
  const y = (v: number) => pad + (h - pad * 2) * (1 - (v - lo) / (hi - lo || 1));
  const line = points.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const lastY = y(points[points.length - 1]);
  return (
    <div className="relative h-36 w-full sm:h-48 lg:h-full lg:min-h-[220px]">
      <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
        <line x1="0" x2={w} y1={y(1)} y2={y(1)} stroke="var(--text-primary)" strokeOpacity="0.55" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />
        <polyline points={line} fill="none" stroke="var(--text-primary)" strokeWidth="2.4" strokeLinejoin="miter" vectorEffect="non-scaling-stroke" />
      </svg>
      {/* 끝점: 지금 값. 오르면 빨강, 내리면 파랑 */}
      <span
        aria-hidden
        className="absolute right-0 h-3.5 w-3.5 -translate-y-1/2 rounded-[999px]"
        style={{ top: `${((lastY / h) * 100).toFixed(2)}%`, background: up ? "var(--s-up)" : "var(--s-down)" }}
      />
    </div>
  );
}

export function QuickResultPicker({ items, principal, years }: Props) {
  const [picked, setPicked] = useState(items[0].ticker);
  const it = items.filter((x) => x.ticker === picked)[0] ?? items[0];
  const up = it.total >= 0;
  const value = principal * (1 + it.total);
  const tone = (v: number) => (v >= 0 ? "text-up" : "text-down");

  return (
    <div className="min-w-0 border border-border-strong bg-card">
      <div className="flex flex-wrap gap-2 p-4 sm:p-6" role="group" aria-label="종목 선택">
        {items.map((x) => {
          const on = x.ticker === it.ticker;
          return (
            <button
              key={x.ticker}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked(x.ticker)}
              className={`h-10 border border-border-strong px-4 text-[14px] font-semibold transition-colors ${on ? "bg-primary text-page" : "text-primary hover:bg-card-subtle"}`}
            >
              {x.label}
            </button>
          );
        })}
      </div>

      <div className="grid min-w-0 border-t border-border-strong lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-live="polite">
        <div className="min-w-0 p-4 sm:p-6 lg:border-r lg:border-border-strong">
          <p className="text-[14px] leading-snug text-primary">
            <span className="font-bold">{it.name}</span>{" "}
            <span className="text-secondary">
              · {koDate(it.start)}에 <span className="whitespace-nowrap">{won(principal)}</span>
            </span>
          </p>
          <p className="mt-7 text-[12px] font-bold uppercase tracking-[0.2em] text-secondary">지금은</p>
          <p className={`mt-1 text-[40px] font-extrabold leading-[1.05] tracking-[-0.05em] tabular-nums sm:text-[64px] ${tone(it.total)}`}>{won(value)}</p>
          <p className="mt-5 max-w-[460px] text-[13px] leading-relaxed text-secondary">
            최대 낙폭은 이 기간에 고점에서 가장 많이 빠졌던 폭입니다. 고점에서 {won(principal)}이던 평가액이 {won(principal * (1 + it.mdd))}까지 줄어드는 크기입니다.
          </p>
        </div>
        <div className="flex min-w-0 flex-col border-t border-border-strong p-4 sm:p-6 lg:border-t-0">
          <div className="min-h-0 flex-1">
            <Spark points={it.points} up={up} />
          </div>
          <div className="mt-3 flex justify-between gap-2 text-[11px] tabular-nums text-secondary">
            <span>{it.start.slice(0, 7).replace("-", ".")}</span>
            <span>가격 흐름 · 점선은 산 가격</span>
            <span>{it.dataEnd.slice(0, 7).replace("-", ".")}</span>
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-3 border-t border-border-strong">
        <div className="min-w-0 p-4 sm:p-6">
          {up ? <ShapeRise className="h-6 w-auto sm:h-8" color="var(--s-up)" /> : <ShapeFall className="h-6 w-auto sm:h-8" />}
          <dt className="mt-3 text-[12px] text-secondary">{years}년 수익률</dt>
          <dd className={`mt-1 text-[19px] font-extrabold tracking-[-0.03em] tabular-nums sm:text-[30px] ${tone(it.total)}`}>{pct(it.total, 0)}</dd>
        </div>
        <div className="min-w-0 border-l border-border-strong p-4 sm:p-6">
          <ShapeYears className="h-6 w-auto sm:h-8" />
          <dt className="mt-3 text-[12px] text-secondary">연평균</dt>
          <dd className={`mt-1 text-[19px] font-extrabold tracking-[-0.03em] tabular-nums sm:text-[30px] ${tone(it.cagr)}`}>{pct(it.cagr)}</dd>
        </div>
        <div className="min-w-0 border-l border-border-strong p-4 sm:p-6">
          <ShapeDrop className="h-6 w-auto sm:h-8" />
          <dt className="mt-3 text-[12px] text-secondary">최대 낙폭</dt>
          <dd className="mt-1 text-[19px] font-extrabold tracking-[-0.03em] tabular-nums text-down sm:text-[30px]">-{drop(it.mdd)}</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-4 border-t border-border-strong p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="min-w-0 text-[12px] leading-relaxed text-secondary">
          {koDate(it.dataEnd)} 종가 기준 · {it.basis}
          {it.foreign ? " 수익률을 원화 금액에 그대로 적용(환율 변동 미반영)" : ""} · 배당 재투자, 세금·수수료 제외. 과거 수익률이 미래를 보장하지 않으며 투자 권유가
          아닙니다.
        </p>
        <Link
          href={`/stocks/${it.slug}`}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 border border-border-strong px-5 text-[14px] font-bold text-primary transition hover:bg-primary hover:text-page"
        >
          {it.label} 자세히 보기 <span aria-hidden>→</span>
        </Link>
      </div>
    </div>
  );
}
