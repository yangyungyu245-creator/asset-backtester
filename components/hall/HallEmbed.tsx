"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toQuery, type Holding } from "@/lib/hall/portfolio";

type Score = {
  cagr: number;
  total: number;
  mdd: number;
  vsSpy: number | null;
  path: number[];
  holdings: (Holding & { name: string; slug: string })[];
};

const pct = (v: number, d = 1) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(d)}%`;

/** 출품 글 안에 들어가는 성적 카드. 숫자는 매번 서버 규칙으로 다시 계산해 보여준다. */
export function HallEmbed({ holdings }: { holdings: Holding[] }) {
  const [score, setScore] = useState<Score | null>(null);
  const [failed, setFailed] = useState(false);

  const q = toQuery(holdings);
  useEffect(() => {
    fetch(`/api/hall/score?p=${encodeURIComponent(q)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setScore)
      .catch(() => setFailed(true));
  }, [q]);

  if (failed) return null;

  return (
    <div className="surface my-5 rounded-[20px] border border-border p-5 shadow-medium">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">🏆 명예의 전당 출품작</span>
        <Link href="/hall" className="text-[12px] font-medium text-brand hover:opacity-80">
          순위 보기 →
        </Link>
      </div>
      {score ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1.2fr] sm:items-end">
          <div>
            <p className={`text-[32px] font-semibold leading-none tabular-nums tracking-[-0.03em] ${score.cagr >= 0 ? "text-up" : "text-down"}`}>
              연 {pct(score.cagr)}
            </p>
            <p className="mt-2 text-[12px] tabular-nums text-secondary">
              10년 {pct(score.total, 0)} · 최대낙폭 {(score.mdd * 100).toFixed(0)}%
              {score.vsSpy != null ? ` · S&P500 대비 ${score.vsSpy >= 0 ? "+" : ""}${(score.vsSpy * 100).toFixed(1)}%p` : ""}
            </p>
          </div>
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-12 w-full" aria-hidden>
            <polyline
              points={score.path.map((v, i) => `${((i / (score.path.length - 1)) * 100).toFixed(1)},${(40 - (v / 100) * 40).toFixed(1)}`).join(" ")}
              fill="none"
              stroke={score.cagr >= 0 ? "#F04452" : "#3182F6"}
              strokeWidth="1.8"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="flex flex-wrap gap-1.5 sm:col-span-2">
            {[...score.holdings]
              .sort((a, b) => b.weight - a.weight)
              .map((h) => (
                <Link key={h.ticker} href={`/stocks/${h.slug}`} className="rounded-full border border-border px-2.5 py-1 text-[12px] text-secondary transition hover:text-primary">
                  {h.name} <span className="tabular-nums">{Math.round(h.weight)}%</span>
                </Link>
              ))}
          </div>
        </div>
      ) : (
        <div className="mt-4 h-20 animate-pulse rounded-xl bg-card-subtle" />
      )}
      <p className="mt-4 text-[11px] text-secondary">최근 10년 · 매수 후 보유 · 배당 재투자 · 모든 출품작 같은 규칙으로 자동 채점</p>
    </div>
  );
}
