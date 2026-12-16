import type { HorizonStats } from "@/lib/lab/rolling";
import { pct, ym } from "@/components/lab/rolling/format";

/**
 * 시작 월을 가로축에 놓고, 그 달에 시작한 N년 구간의 연환산 수익률을 막대로 그린다.
 * 막대 하나 = 구간 하나. 0% 위는 빨강(이익), 아래는 파랑(손실) — 국내 관례.
 */
export function StartMonthChart({ stat }: { stat: HorizonStats }) {
  const w = stat.windows;
  if (w.length === 0 || !stat.annual) return null;
  const hi = Math.max(0, stat.annual.max);
  const lo = Math.min(0, stat.annual.min);
  const range = hi - lo || 0.01;
  const H = 100;
  const y = (v: number) => ((hi - v) / range) * H;
  const zero = y(0);

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <svg
          viewBox={`0 0 ${w.length} ${H}`}
          preserveAspectRatio="none"
          className="h-[160px] w-full"
          role="img"
          aria-label={`시작 월별 ${stat.years}년 보유 연환산 수익률. 가장 나빴던 시작 월은 ${ym(stat.worst?.startMonth)}, 가장 좋았던 시작 월은 ${ym(stat.best?.startMonth)}입니다.`}
        >
          {w.map((win, i) => {
            const top = Math.min(zero, y(win.annual));
            const h = Math.max(0.6, Math.abs(y(win.annual) - zero));
            return <rect key={win.startMonth} x={i} y={top} width={1.02} height={h} fill={win.annual >= 0 ? "var(--up)" : "var(--down)"} opacity="0.85" />;
          })}
          <line x1="0" x2={w.length} y1={zero} y2={zero} stroke="var(--text-secondary)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="relative h-[160px] w-11 text-[11px] tabular-nums text-secondary">
          <span className="absolute left-0 top-0">{pct(hi, 0)}</span>
          {zero > 14 && zero < 86 ? (
            <span className="absolute left-0 -translate-y-1/2" style={{ top: `${zero}%` }}>
              0%
            </span>
          ) : null}
          <span className="absolute bottom-0 left-0">{pct(lo, 0)}</span>
        </div>
      </div>
      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-[11px] tabular-nums text-secondary">
        <div className="flex justify-between">
          <span>{ym(w[0].startMonth)} 시작</span>
          <span>{ym(w[w.length - 1].startMonth)} 시작</span>
        </div>
        <span className="w-11" />
      </div>
    </div>
  );
}
