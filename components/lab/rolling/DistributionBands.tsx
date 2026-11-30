import type { HorizonStats } from "@/lib/lab/rolling";
import { pct } from "@/components/lab/rolling/format";

/**
 * 보유 기간별 연환산 수익률 분포를 가로 띠로 그린다.
 * 가는 선 = 최악~최고, 굵은 띠 = 하위 10%~상위 10%(가운데 80%), 주황 눈금 = 중앙값, 점선 = 0%.
 * 모든 줄이 같은 눈금을 쓰므로, 보유 기간이 길어질수록 띠가 좁아지는 것이 그대로 보인다.
 */
export function DistributionBands({ stats }: { stats: HorizonStats[] }) {
  const usable = stats.filter((s) => s.annual);
  if (usable.length === 0) return null;
  let lo = 0;
  let hi = 0;
  usable.forEach((s) => {
    lo = Math.min(lo, s.annual!.min);
    hi = Math.max(hi, s.annual!.max);
  });
  const pad = (hi - lo) * 0.04 || 0.01;
  lo -= pad;
  hi += pad;
  const x = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const zero = x(0);

  return (
    <div role="img" aria-label="보유 기간별 연환산 수익률 분포. 기간이 길수록 최악과 최고의 차이가 줄어듭니다.">
      <div className="grid">
        {stats.map((s) => (
          <div key={s.years} className="grid grid-cols-[40px_minmax(0,1fr)] items-center">
            <span className="text-[13px] tabular-nums text-secondary">{s.years}년</span>
            {s.annual ? (
              <svg viewBox="0 0 100 36" preserveAspectRatio="none" className="h-9 w-full" aria-hidden>
                <line x1={zero} x2={zero} y1="0" y2="36" stroke="var(--text-secondary)" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                <line x1={x(s.annual.min)} x2={x(s.annual.max)} y1="18" y2="18" stroke="var(--text-secondary)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                <rect x={x(s.annual.p10)} y="10" width={Math.max(0.4, x(s.annual.p90) - x(s.annual.p10))} height="16" rx="1" fill="var(--text-primary)" opacity="0.3" />
                <line x1={x(s.annual.median)} x2={x(s.annual.median)} y1="6" y2="30" stroke="#FF8A5B" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
              </svg>
            ) : (
              <span className="flex h-9 items-center text-[12px] text-secondary">데이터가 {s.years}년보다 짧아 계산할 수 없어요</span>
            )}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[40px_minmax(0,1fr)]">
        <span />
        <div className="relative h-5 text-[11px] tabular-nums text-secondary">
          <span className="absolute left-0">{pct(lo + pad, 0)}</span>
          {zero > 14 && zero < 86 ? (
            <span className="absolute -translate-x-1/2" style={{ left: `${zero}%` }}>
              0%
            </span>
          ) : null}
          <span className="absolute right-0">{pct(hi - pad, 0)}</span>
        </div>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-secondary">
        <span>가는 선: 최악~최고</span>
        <span>굵은 띠: 가운데 80% (하위 10%~상위 10%)</span>
        <span>
          <span className="text-[#FF8A5B]">┃</span> 중앙값
        </span>
        <span>점선: 0%</span>
      </p>
    </div>
  );
}
