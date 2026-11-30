import type { Quantiles } from "@/lib/lab/montecarlo";
import { won } from "@/components/lab/rolling/format";

/**
 * 부채꼴 그래프: 연차별 자산의 분위 띠.
 * 옅은 띠 = 5~95%(경로 10개 중 9개), 짙은 띠 = 25~75%(가운데 절반), 주황 선 = 중앙값.
 * 세로축은 75% 선이 다 보이는 높이까지만 그린다 — 상위 5%까지 다 넣으면 정작 중요한
 * 아래쪽(바닥나는 경로)이 눌려 보이지 않는다. 잘린 값은 아래 표에 숫자로 적는다.
 */
export function FanChart({ quantiles, initial }: { quantiles: Quantiles[]; initial: number }) {
  const n = quantiles.length - 1;
  if (n < 1) return null;
  const W = 600;
  const H = 240;
  let top = initial;
  quantiles.forEach((q) => {
    top = Math.max(top, q.p75);
  });
  const yMax = top * 1.2;
  const x = (k: number) => (k / n) * W;
  const y = (v: number) => H - (Math.min(v, yMax) / yMax) * H;
  const band = (lo: keyof Quantiles, hi: keyof Quantiles) => {
    const up = quantiles.map((q, k) => `${x(k).toFixed(1)},${y(q[hi]).toFixed(1)}`);
    const down = quantiles.map((q, k) => `${x(k).toFixed(1)},${y(q[lo]).toFixed(1)}`).reverse();
    return up.concat(down).join(" ");
  };
  const clipped = quantiles.some((q) => q.p95 > yMax);
  const mid = Math.round(n / 2);

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[240px] w-full" role="img" aria-label="연차별 자산 분포. 옅은 띠는 경로의 90%, 짙은 띠는 가운데 50%, 선은 중앙값입니다.">
          <polygon points={band("p5", "p95")} fill="var(--text-primary)" opacity="0.1" />
          <polygon points={band("p25", "p75")} fill="var(--text-primary)" opacity="0.2" />
          <line x1="0" x2={W} y1={y(initial)} y2={y(initial)} stroke="var(--text-secondary)" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <polyline
            points={quantiles.map((q, k) => `${x(k).toFixed(1)},${y(q.p50).toFixed(1)}`).join(" ")}
            fill="none"
            stroke="#FF8A5B"
            strokeWidth="2.25"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          <line x1="0" x2={W} y1={H} y2={H} stroke="var(--text-secondary)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="relative h-[240px] w-[76px] text-[11px] tabular-nums text-secondary">
          <span className="absolute left-0 top-0 whitespace-nowrap">{won(yMax)}</span>
          <span className="absolute left-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${(y(initial) / H) * 100}%` }}>
            시작 자산
          </span>
          <span className="absolute bottom-0 left-0">0원</span>
        </div>
      </div>
      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-[11px] tabular-nums text-secondary">
        <div className="flex justify-between">
          <span>은퇴 시점</span>
          <span>{mid}년 뒤</span>
          <span>{n}년 뒤</span>
        </div>
        <span className="w-[76px]" />
      </div>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-secondary">
        <span>옅은 띠: 경로 10개 중 9개 (5~95%)</span>
        <span>짙은 띠: 가운데 절반 (25~75%)</span>
        <span>
          <span className="text-[#FF8A5B]">━</span> 중앙값
        </span>
        <span>점선: 시작 자산</span>
        {clipped ? <span>위쪽 5% 선은 그래프 밖으로 잘렸습니다(아래 표 참고)</span> : null}
      </p>
    </div>
  );
}
