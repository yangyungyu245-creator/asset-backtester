"use client";

import { useMemo, useState } from "react";

/**
 * "매달 X원씩 N년" 계산기. 월말 종가로 계산하므로 페이지의 일별 계산과 몇 % 차이 날 수 있다.
 * 금액·기간별 페이지를 따로 만들지 않고 여기서 바꾼다(얇은 페이지 방지).
 */
type Props = { name: string; monthly: [string, number][]; currencyNote?: string };

const AMOUNTS = [100_000, 300_000, 500_000, 1_000_000, 2_000_000];
const YEARS = [1, 3, 5, 10];

function won(a: number) {
  const r = Math.round(a);
  if (r >= 100_000_000) {
    const eok = Math.floor(r / 100_000_000);
    const man = Math.round((r % 100_000_000) / 10_000);
    return `${eok.toLocaleString("ko-KR")}억${man ? ` ${man.toLocaleString("ko-KR")}만` : ""}원`;
  }
  return `${Math.round(r / 10_000).toLocaleString("ko-KR")}만원`;
}

export function DcaCalculator({ name, monthly, currencyNote }: Props) {
  const maxYears = Math.floor((monthly.length - 1) / 12);
  const years = YEARS.filter((y) => y <= maxYears);
  const [amount, setAmount] = useState(500_000);
  const [custom, setCustom] = useState("");
  const [span, setSpan] = useState(years[years.length - 1] ?? 1);

  const result = useMemo(() => {
    const n = span * 12;
    const slice = monthly.slice(-(n + 1));
    const end = slice[slice.length - 1][1];
    let units = 0;
    let peak = 0;
    let worst = 0;
    const path: number[] = [];
    // 매달 말 매수(마지막 달 제외) → 마지막 달 평가
    for (let i = 0; i < slice.length - 1; i += 1) {
      units += amount / slice[i][1];
      const invested = amount * (i + 1);
      const value = units * slice[i + 1][1];
      path.push(value / invested);
      peak = Math.max(peak, value);
      worst = Math.min(worst, value / invested - 1);
    }
    const invested = amount * n;
    const value = units * end;
    return { invested, value, gain: value - invested, ret: value / invested - 1, worst, path };
  }, [amount, span, monthly]);

  if (years.length === 0) return null;
  const up = result.ret >= 0;

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-semibold text-secondary">매달 넣는 금액</p>
          <div className="flex flex-wrap gap-1.5">
            {AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => {
                  setAmount(a);
                  setCustom("");
                }}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  amount === a && !custom ? "bg-primary text-page" : "bg-card-subtle text-secondary hover:text-primary"
                }`}
              >
                {won(a)}
              </button>
            ))}
            <input
              inputMode="numeric"
              placeholder="직접 입력(만원)"
              value={custom}
              onChange={(e) => {
                const v = e.target.value.replace(/[^0-9]/g, "").slice(0, 6);
                setCustom(v);
                if (Number(v) > 0) setAmount(Number(v) * 10_000);
              }}
              className="w-32 rounded-lg border border-border bg-card px-3 py-1.5 text-sm text-primary placeholder:text-secondary focus:border-brand focus:outline-none"
            />
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold text-secondary">기간</p>
          <div className="flex flex-wrap gap-1.5">
            {years.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setSpan(y)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  span === y ? "bg-primary text-page" : "bg-card-subtle text-secondary hover:text-primary"
                }`}
              >
                {y}년
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-card-subtle p-5">
        <p className="text-sm text-secondary">
          {name}에 매달 {won(amount)}씩 {span}년 넣었다면
        </p>
        <p className={`mt-1 text-3xl font-extrabold tabular-nums sm:text-4xl ${up ? "text-up" : "text-down"}`}>{won(result.value)}</p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <div>
            <p className="text-xs text-secondary">넣은 돈</p>
            <p className="font-bold tabular-nums text-primary">{won(result.invested)}</p>
          </div>
          <div>
            <p className="text-xs text-secondary">손익</p>
            <p className={`font-bold tabular-nums ${up ? "text-up" : "text-down"}`}>
              {up ? "+" : "-"}
              {won(Math.abs(result.gain))} ({up ? "+" : ""}
              {(result.ret * 100).toFixed(1)}%)
            </p>
          </div>
          <div>
            <p className="text-xs text-secondary">중간 최악 시점</p>
            <p className="font-bold tabular-nums text-down">{(result.worst * 100).toFixed(1)}%</p>
          </div>
        </div>
        <Sparkline path={result.path} />
        <p className="mt-2 text-[11px] text-secondary">
          월말 종가에 매수했다고 가정 · 배당 재투자 · 세금·수수료 제외{currencyNote ? ` · ${currencyNote}` : ""}
        </p>
      </div>
    </div>
  );
}

function Sparkline({ path }: { path: number[] }) {
  if (path.length < 2) return null;
  const w = 600;
  const h = 64;
  const lo = Math.min(...path, 1);
  const hi = Math.max(...path, 1);
  const x = (i: number) => (i / (path.length - 1)) * w;
  const y = (v: number) => h - ((v - lo) / (hi - lo || 1)) * h;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 h-16 w-full" preserveAspectRatio="none" aria-hidden>
      <line x1="0" x2={w} y1={y(1)} y2={y(1)} stroke="var(--chart-grid)" strokeDasharray="4 4" />
      <polyline points={path.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="#FF6B35" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
