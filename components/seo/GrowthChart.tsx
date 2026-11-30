/**
 * 서버에서 그리는 가벼운 SVG 누적 수익 차트. 자바스크립트 없이 크롤러와 사람이 같은 그림을 본다.
 * 시리즈는 [YYYY-MM, 가격]. 첫 공통 월을 100으로 맞춰 그린다.
 */
type Series = { label: string; color: string; points: [string, number][] };

const W = 720;
const H = 280;
const PAD = { l: 52, r: 16, t: 16, b: 28 };

function niceTicks(min: number, max: number, count = 4) {
  const span = max - min || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(v);
  return out;
}

export function GrowthChart({ series, log = false, title, note }: { series: Series[]; log?: boolean; title: string; note?: string }) {
  const months = series[0]?.points.map(([m]) => m) ?? [];
  if (months.length < 2) return null;
  const norm = series.map((s) => {
    const base = s.points[0][1];
    return { ...s, vals: s.points.map(([, p]) => (p / base) * 100) };
  });
  const all = norm.flatMap((s) => s.vals);
  const useLog = log || Math.max(...all) / Math.min(...all) > 12;
  const f = (v: number) => (useLog ? Math.log10(v) : v);
  const lo = f(Math.min(...all, 100));
  const hi = f(Math.max(...all, 100));
  const x = (i: number) => PAD.l + (i / (months.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (f(v) - lo) / (hi - lo || 1)) * (H - PAD.t - PAD.b);

  let ticks: number[];
  if (useLog) {
    ticks = [];
    for (let e = Math.floor(lo); e <= Math.ceil(hi); e += 1) {
      for (const m of [1, 2, 5]) {
        const v = m * 10 ** e;
        if (f(v) >= lo - 1e-9 && f(v) <= hi + 1e-9) ticks.push(v);
      }
    }
  } else {
    ticks = niceTicks(10 ** 0 * Math.min(...all, 100), Math.max(...all, 100));
  }

  const years = months
    .map((m, i) => ({ m, i }))
    .filter(({ m }, k, arr) => m.endsWith("-01") && (arr.length < 40 || Number(m.slice(0, 4)) % 2 === 0));

  const main = norm[0];
  const areaPath = `M${x(0)},${y(main.vals[0])} ${main.vals.map((v, i) => `L${x(i)},${y(v)}`).join(" ")} L${x(main.vals.length - 1)},${H - PAD.b} L${x(0)},${H - PAD.b} Z`;

  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
        <defs>
          <linearGradient id="gc-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={main.color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={main.color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--chart-grid)" strokeDasharray={v === 100 ? "0" : "3 4"} />
            <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--chart-axis)">
              {v === 100 ? "0%" : `${v > 100 ? "+" : ""}${Math.round(v - 100).toLocaleString("ko-KR")}%`}
            </text>
          </g>
        ))}
        {years.map(({ m, i }) => (
          <text key={m} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--chart-axis)">
            {`'${m.slice(2, 4)}`}
          </text>
        ))}
        {norm.length === 1 && <path d={areaPath} fill="url(#gc-area)" />}
        {norm.map((s) => (
          <polyline
            key={s.label}
            points={s.vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}
            fill="none"
            stroke={s.color}
            strokeWidth="2.25"
            strokeLinejoin="round"
          />
        ))}
        {norm.map((s) => {
          const last = s.vals[s.vals.length - 1];
          return <circle key={`${s.label}-end`} cx={x(s.vals.length - 1)} cy={y(last)} r="4" fill={s.color} />;
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secondary">
        {norm.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-4 rounded-full" style={{ background: s.color }} />
            {s.label} {`${s.vals[s.vals.length - 1] >= 100 ? "+" : ""}${Math.round(s.vals[s.vals.length - 1] - 100).toLocaleString("ko-KR")}%`}
          </span>
        ))}
        <span>{useLog ? "로그 눈금 · " : ""}{note ?? "시작일 가격=0%, 이후 월말 수정주가"}</span>
      </figcaption>
    </figure>
  );
}
