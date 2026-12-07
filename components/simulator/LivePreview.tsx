"use client";

import type { SimpleSimulationResult } from "@/lib/simulation/simple";

/**
 * 간단 백테스트 입력 옆에 붙는 실시간 결과. 값이 바뀌면 바로 다시 그린다.
 * 차트는 원금(회색 면) 위에 평가금액(선)을 얹는다 — 둘 사이 간격이 복리 효과다.
 */
function won(a: number) {
  const r = Math.round(a);
  const sign = r < 0 ? "-" : "";
  const v = Math.abs(r);
  if (v >= 100_000_000) {
    const eok = Math.floor(v / 100_000_000);
    const man = Math.round((v % 100_000_000) / 10_000);
    return `${sign}${eok.toLocaleString("ko-KR")}억${man ? ` ${man.toLocaleString("ko-KR")}만` : ""}원`;
  }
  if (v >= 10_000) return `${sign}${Math.round(v / 10_000).toLocaleString("ko-KR")}만원`;
  return `${sign}${v.toLocaleString("ko-KR")}원`;
}

export function LivePreview({ result, years }: { result: SimpleSimulationResult; years: number }) {
  const rows = result.yearlyBreakdown;
  const gainRate = result.totalContributions > 0 ? result.totalReturn / result.totalContributions : 0;
  const up = result.totalReturn >= 0;
  const W = 320;
  const H = 120;
  const pts = [{ c: rows[0] ? rows[0].cumulativeContributions - rows[0].contributions : 0, v: rows[0]?.startValue ?? 0 }, ...rows.map((r) => ({ c: r.cumulativeContributions, v: r.endValue }))];
  const max = Math.max(1, ...pts.map((p) => Math.max(p.c, p.v)));
  const x = (i: number) => (i / Math.max(1, pts.length - 1)) * W;
  const y = (v: number) => H - (v / max) * H;
  const area = `M0,${H} ${pts.map((p, i) => `L${x(i).toFixed(1)},${y(p.c).toFixed(1)}`).join(" ")} L${W},${H} Z`;
  const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const multiple = result.totalContributions > 0 ? result.finalValue / result.totalContributions : 0;

  return (
    <aside className="lg:sticky lg:top-24" aria-live="polite">
      <div className="surface rounded-none border border-border-strong p-6 shadow-medium">
        <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">{years}년 뒤 예상 자산</p>
        <p className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary">{won(result.finalValue)}</p>
        <p className={`mt-2 text-[14px] font-medium tabular-nums ${up ? "text-up" : "text-down"}`}>
          {up ? "+" : ""}
          {won(result.totalReturn)} · {up ? "+" : ""}
          {(gainRate * 100).toFixed(1)}%
        </p>

        <svg viewBox={`0 0 ${W} ${H}`} className="mt-6 h-[120px] w-full" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="lp-line" x1="0" x2="1">
              <stop offset="0%" stopColor="#FF8A5B" />
              <stop offset="100%" stopColor="#FFD2B8" />
            </linearGradient>
          </defs>
          <path d={area} fill="var(--border-strong)" opacity="0.55" />
          <polyline points={line} fill="none" stroke="url(#lp-line)" strokeWidth="2.25" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <div className="mt-2 flex items-center gap-4 text-[11px] text-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-3 rounded-full bg-[#FF8A5B]" />
            평가금액
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-3 rounded-full bg-border" />
            넣은 원금
          </span>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
          {[
            ["넣은 원금", won(result.totalContributions)],
            ["불어난 돈", won(result.totalReturn)],
            ["원금 대비", multiple > 0 ? `${multiple.toFixed(2)}배` : "—"],
            ["연 환산 수익률", `${result.effectiveAnnualRate.toFixed(2)}%`],
          ].map(([k, v]) => (
            <div key={k} className="bg-card p-4">
              <dt className="text-secondary">{k}</dt>
              <dd className="mt-1 font-medium tabular-nums text-primary">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[11px] leading-relaxed text-secondary">세금·수수료·물가는 반영하지 않은 단순 복리 계산입니다.</p>
      </div>
    </aside>
  );
}
