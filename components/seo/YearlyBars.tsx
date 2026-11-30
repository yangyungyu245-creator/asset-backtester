import { pct } from "@/lib/seo/data";

/** 연도별 수익률 막대. 오르면 빨강, 내리면 파랑(국내 관례). 최근 15개 연도. */
export function YearlyBars({ yearly, ytdYear }: { yearly: [number, number][]; ytdYear: number }) {
  const rows = yearly.slice(-15);
  if (rows.length === 0) return null;
  const maxAbs = Math.max(...rows.map(([, r]) => Math.abs(r)), 0.05);
  return (
    <div className="grid gap-1.5">
      {rows.map(([year, r]) => {
        const w = (Math.abs(r) / maxAbs) * 50;
        return (
          <div key={year} className="grid grid-cols-[3.5rem_1fr_4.5rem] items-center gap-2 text-sm">
            <span className="tabular-nums text-secondary">
              {year}
              {year === ytdYear ? <span className="ml-0.5 text-[10px]">YTD</span> : null}
            </span>
            <div className="relative h-5">
              <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
              <div
                className={`absolute inset-y-0.5 rounded-sm ${r >= 0 ? "bg-up/80" : "bg-down/80"}`}
                style={r >= 0 ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }}
              />
            </div>
            <span className={`text-right font-semibold tabular-nums ${r >= 0 ? "text-up" : "text-down"}`}>{pct(r)}</span>
          </div>
        );
      })}
    </div>
  );
}
