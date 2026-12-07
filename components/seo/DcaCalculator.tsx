"use client";

import { useMemo, useState } from "react";
import { monthlyDca } from "@/lib/seo/dca";
import { pct, won } from "@/lib/seo/format";

/**
 * "매달 X원씩 N년" 계산기.
 * 위쪽 타일·기간별 표의 적립식과 같은 규칙(lib/seo/dca.ts — 월말 종가 매수, N×12번)으로 계산하므로
 * 같은 기간이면 같은 수익률이 나온다. scripts/check_seo_data.mjs가 매 빌드마다 전 종목에서 확인한다.
 * 금액·기간별 페이지를 따로 만들지 않고 여기서 바꾼다(얇은 페이지 방지).
 */
type Props = {
  name: string;
  monthly: [string, number][];
  /** 고를 수 있는 기간(년). 위 표에 지표가 있는 기간만 넘긴다. */
  periods: number[];
  /** 처음 선택돼 있을 기간. 위 타일과 같은 기간을 넘긴다. */
  defaultYears: number;
  /** 수익률의 통화 기준: "달러 기준" · "엔화 기준" · "원화 기준" */
  basis: string;
  /** 해외 종목만: 기간별 원화 환산 적립식 수익률(매달 그날 환율로 환전) */
  krwReturns?: Record<string, number | null>;
};

const AMOUNTS = [100_000, 300_000, 500_000, 1_000_000, 2_000_000];

export function DcaCalculator({ name, monthly, periods, defaultYears, basis, krwReturns }: Props) {
  const closes = useMemo(() => monthly.map(([, p]) => p), [monthly]);
  const [amount, setAmount] = useState(500_000);
  const [custom, setCustom] = useState("");
  const [span, setSpan] = useState(periods.indexOf(defaultYears) >= 0 ? defaultYears : periods[periods.length - 1] ?? 1);

  const result = useMemo(() => {
    const r = monthlyDca(closes, span);
    if (!r) return null;
    const invested = amount * r.months;
    const value = invested * (1 + r.ret);
    // 타일은 소수 넷째 자리로 반올림해 둔 값을 쓴다. 같은 자리로 맞춰 표시해 끝자리까지 같게 한다.
    return { ...r, invested, value, gain: value - invested, shown: Number(r.ret.toFixed(4)) };
  }, [amount, span, closes]);

  if (periods.length === 0 || !result) return null;
  const up = result.ret >= 0;
  const krw = krwReturns ? krwReturns[String(span)] : null;
  const foreign = krwReturns !== undefined;

  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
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
              aria-label="매달 넣는 금액 직접 입력(만원)"
              value={custom}
              onChange={(e) => {
                const v = e.target.value.replace(/[^0-9]/g, "").slice(0, 6);
                setCustom(v);
                if (Number(v) > 0) setAmount(Number(v) * 10_000);
              }}
              className="w-32 rounded-lg border border-border-strong bg-card px-3 py-1.5 text-sm text-primary placeholder:text-secondary focus:border-brand focus:outline-none"
            />
          </div>
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-xs font-semibold text-secondary">기간</p>
          <div className="flex flex-wrap gap-1.5">
            {periods.map((y) => (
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

      <div className="min-w-0 rounded-2xl bg-card-subtle p-5">
        <p className="text-sm text-secondary">
          {name}에 매달 {won(amount)}씩 {span}년({result.months}번) 넣었다면
        </p>
        <p className={`mt-1 text-3xl font-semibold tabular-nums sm:text-4xl ${up ? "text-up" : "text-down"}`}>{won(result.value)}</p>
        <p className="mt-1 text-sm tabular-nums text-secondary">
          원금 대비 <span className={`font-semibold ${up ? "text-up" : "text-down"}`}>{pct(result.shown)}</span> · {basis}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
          <div className="min-w-0">
            <p className="text-xs text-secondary">넣은 돈</p>
            <p className="font-semibold tabular-nums text-primary">{won(result.invested)}</p>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-secondary">손익</p>
            <p className={`font-semibold tabular-nums ${up ? "text-up" : "text-down"}`}>
              {up ? "+" : "-"}
              {won(Math.abs(result.gain))}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-secondary">중간 최악 시점</p>
            <p className="font-semibold tabular-nums text-down">{pct(result.worst)}</p>
          </div>
        </div>
        <Sparkline path={result.path} />
        {foreign && krw != null ? (
          <p className="mt-3 rounded-xl bg-card px-3.5 py-2.5 text-[13px] leading-relaxed text-secondary">
            원화 환산 기준으로는 약 <span className="font-semibold tabular-nums text-primary">{won(result.invested * (1 + krw))}</span>
            <span className="tabular-nums"> ({pct(krw)})</span>입니다. 매달 같은 원화 금액을 그날 환율로 바꿔 사고, 기준일 환율로 평가한 값입니다.
          </p>
        ) : null}
        <p className="mt-3 text-[11px] leading-relaxed text-secondary">
          매달 마지막 거래일 종가에 사고 기준일 종가로 평가 · 위 &lsquo;적립식&rsquo; 수익률과 같은 계산 · 배당 재투자 · 세금·수수료 제외
          {foreign ? ` · 큰 금액은 ${basis} 수익률을 원화 금액에 그대로 적용한 값(환율 변동 미반영)` : ""}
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
