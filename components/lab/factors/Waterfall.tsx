import { signedPct, toneClass } from "@/components/lab/factors/factorInfo";

export type WaterfallItem = { label: string; sub?: string; value: number; dim?: boolean };

/**
 * 가로 폭포형 막대. 위에서부터 각 항목이 앞 항목이 끝난 자리에서 시작해 더해지거나 빠지고,
 * 마지막 "합계" 막대가 0에서 최종 값까지를 보여 준다. 모바일에서도 넘치지 않도록 행 단위로 그린다.
 */
export function Waterfall({ items, totalLabel, total, unit }: { items: WaterfallItem[]; totalLabel: string; total: number; unit: string }) {
  const steps: { start: number; end: number }[] = [];
  let run = 0;
  for (let i = 0; i < items.length; i += 1) {
    steps.push({ start: run, end: run + items[i].value });
    run += items[i].value;
  }
  let lo = Math.min(0, total);
  let hi = Math.max(0, total);
  for (let i = 0; i < steps.length; i += 1) {
    lo = Math.min(lo, steps[i].start, steps[i].end);
    hi = Math.max(hi, steps[i].start, steps[i].end);
  }
  const span = hi - lo || 1;
  const pos = (v: number) => ((v - lo) / span) * 100;
  const zero = pos(0);

  const Row = ({ label, sub, start, end, value, isTotal, dim }: { label: string; sub?: string; start: number; end: number; value: number; isTotal?: boolean; dim?: boolean }) => {
    const left = pos(Math.min(start, end));
    const width = Math.max(0.6, Math.abs(pos(end) - pos(start)));
    const bar = isTotal ? "bg-primary" : value >= 0 ? "bg-up" : "bg-down";
    return (
      <div className={`grid grid-cols-[72px_minmax(0,1fr)_84px] items-center gap-2 py-1.5 sm:grid-cols-[104px_minmax(0,1fr)_104px] sm:gap-3 ${dim ? "opacity-45" : ""}`}>
        <div className="min-w-0">
          <p className={`truncate text-[13px] ${isTotal ? "font-semibold text-primary" : "font-medium text-primary"}`}>{label}</p>
          {sub ? <p className="truncate text-[10px] uppercase tracking-[0.08em] text-secondary">{sub}</p> : null}
        </div>
        <div className="relative h-6 min-w-0">
          <span className="absolute inset-y-0 w-px bg-border-strong" style={{ left: `${zero}%` }} aria-hidden />
          <span className={`absolute top-1 h-4 rounded-[3px] ${bar}`} style={{ left: `${Math.min(left, 100 - width)}%`, width: `${width}%` }} />
        </div>
        <p className={`text-right text-[13px] tabular-nums ${isTotal ? "font-semibold text-primary" : `font-medium ${toneClass(value)}`}`}>{signedPct(value, 1, unit)}</p>
      </div>
    );
  };

  return (
    <div role="img" aria-label={`${totalLabel} ${signedPct(total, 1, unit)}의 요인별 분해`}>
      {items.map((it, i) => (
        <Row key={it.label} label={it.label} sub={it.sub} start={steps[i].start} end={steps[i].end} value={it.value} dim={it.dim} />
      ))}
      <div className="mt-1 border-t border-border pt-1">
        <Row label={totalLabel} start={0} end={total} value={total} isTotal />
      </div>
    </div>
  );
}
