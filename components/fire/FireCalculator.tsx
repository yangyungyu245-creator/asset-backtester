"use client";

import { useEffect, useMemo, useState } from "react";

/**
 * FIRE 계산기: 얼마를 모으면 일을 그만둘 수 있고, 지금 속도로 몇 년 걸리는지.
 * 모든 금액은 "오늘 돈 가치"로 계산한다 — 수익률에서 물가상승률을 뺀 실질 수익률을 쓴다.
 * 입력값은 이 기기(localStorage)에만 저장되어 다음에 왔을 때 이어서 볼 수 있다.
 */
type Inputs = {
  age: number;
  assets: number; // 만원
  saving: number; // 월, 만원
  spending: number; // 은퇴 후 월 생활비, 만원
  returnPct: number;
  inflationPct: number;
  withdrawPct: number;
};

const DEFAULTS: Inputs = { age: 30, assets: 5000, saving: 150, spending: 250, returnPct: 7, inflationPct: 2.5, withdrawPct: 4 };
const KEY = "firezok.fire.v1";
const MAX_YEARS = 70;

function won(man: number) {
  const v = Math.round(man);
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  if (a >= 10000) {
    const eok = Math.floor(a / 10000);
    const rest = a % 10000;
    return `${sign}${eok.toLocaleString("ko-KR")}억${rest ? ` ${rest.toLocaleString("ko-KR")}만` : ""}원`;
  }
  return `${sign}${a.toLocaleString("ko-KR")}만원`;
}

/** 목표 자산에 닿기까지 걸리는 달 수와 자산 경로(연 단위). 못 닿으면 months = null */
function simulate(i: Inputs, saving = i.saving) {
  const target = (i.spending * 12) / (i.withdrawPct / 100);
  const real = (1 + i.returnPct / 100) / (1 + i.inflationPct / 100) - 1;
  const monthly = (1 + real) ** (1 / 12) - 1;
  let assets = i.assets;
  let months: number | null = assets >= target ? 0 : null;
  const path = [assets];
  for (let m = 1; m <= MAX_YEARS * 12; m += 1) {
    assets = assets * (1 + monthly) + saving;
    if (months === null && assets >= target) months = m;
    if (m % 12 === 0) path.push(assets);
    if (months !== null && m >= months + 60 && m % 12 === 0) break;
  }
  return { target, real, months, path };
}

function Field({ label, value, onChange, suffix, step = 1, min = 0, max, hint }: { label: string; value: number; onChange: (v: number) => void; suffix: string; step?: number; min?: number; max?: number; hint?: string }) {
  return (
    <label className="grid gap-2">
      <span className="text-[13px] font-medium text-secondary">{label}</span>
      <span className="flex h-12 items-center rounded-xl border border-border-strong bg-card px-4 transition focus-within:border-shape-orange focus-within:bg-card">
        <input
          type="number"
          inputMode="decimal"
          value={Number.isFinite(value) ? value : 0}
          step={step}
          min={min}
          max={max}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange(Number.isFinite(v) ? Math.min(max ?? Infinity, Math.max(min, v)) : 0);
          }}
          className="min-w-0 flex-1 bg-transparent text-[16px] font-medium tabular-nums text-primary outline-none focus-visible:outline-none"
        />
        <span className="ml-2 shrink-0 text-[14px] text-secondary">{suffix}</span>
      </span>
      {hint ? <span className="text-[11px] leading-4 text-secondary">{hint}</span> : null}
    </label>
  );
}

export function FireCalculator() {
  const [i, setI] = useState<Inputs>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY);
      if (saved) setI({ ...DEFAULTS, ...JSON.parse(saved) });
    } catch {
      /* 저장값이 깨졌으면 기본값 */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) window.localStorage.setItem(KEY, JSON.stringify(i));
  }, [i, loaded]);

  const set = (k: keyof Inputs) => (v: number) => setI((prev) => ({ ...prev, [k]: v }));
  const r = useMemo(() => simulate(i), [i]);
  const more = useMemo(() => simulate(i, i.saving + 50), [i]);
  const less = useMemo(() => simulate({ ...i, spending: Math.max(50, i.spending - 50) }), [i]);

  const years = r.months == null ? null : r.months / 12;
  const progress = Math.min(1, i.assets / r.target);
  const nowMonthly = (i.assets * (i.withdrawPct / 100)) / 12;

  const W = 320;
  const H = 130;
  const max = Math.max(r.target * 1.1, ...r.path);
  const x = (k: number) => (k / Math.max(1, r.path.length - 1)) * W;
  const y = (v: number) => H - (v / max) * H;

  const spanText = (m: number | null) => {
    if (m == null) return `${MAX_YEARS}년 안에는 어려워요`;
    if (m === 0) return "이미 도달";
    const yy = Math.floor(m / 12);
    const mm = m % 12;
    return `${yy ? `${yy}년 ` : ""}${mm ? `${mm}개월` : ""}`.trim();
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="grid gap-5 rounded-none border border-border-strong bg-card p-5 sm:grid-cols-2 sm:p-7">
        <Field label="지금 나이" value={i.age} onChange={set("age")} suffix="세" min={15} max={90} />
        <Field label="지금 모은 돈" value={i.assets} onChange={set("assets")} suffix="만원" step={100} hint="투자 가능한 금융자산 기준" />
        <Field label="매달 모으는 돈" value={i.saving} onChange={set("saving")} suffix="만원" step={10} />
        <Field label="은퇴 후 한 달 생활비" value={i.spending} onChange={set("spending")} suffix="만원" step={10} min={10} hint="오늘 물가 기준으로 적어 주세요" />
        <Field label="기대 수익률 (연)" value={i.returnPct} onChange={set("returnPct")} suffix="%" step={0.5} min={-5} max={20} hint="참고: S&P500 장기 평균은 연 10% 안팎" />
        <Field label="물가 상승률 (연)" value={i.inflationPct} onChange={set("inflationPct")} suffix="%" step={0.5} max={15} />
        <div className="sm:col-span-2">
          <Field
            label="은퇴 후 매년 꺼내 쓰는 비율 (인출률)"
            value={i.withdrawPct}
            onChange={set("withdrawPct")}
            suffix="%"
            step={0.25}
            min={1}
            max={10}
            hint="4%가 널리 쓰이는 기준(4% 룰)입니다. 낮출수록 더 안전하지만 필요한 돈이 늘어납니다."
          />
        </div>
      </div>

      <aside className="lg:sticky lg:top-24" aria-live="polite">
        <div className="surface rounded-none border border-border-strong p-6 shadow-medium">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">필요한 은퇴 자산</p>
          <p className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary">{won(r.target)}</p>
          <p className="mt-2 text-[13px] text-secondary">
            월 {won(i.spending)} × 12개월 ÷ {i.withdrawPct}% · 오늘 돈 가치
          </p>

          <div className="mt-5 h-2 overflow-hidden rounded-full bg-border">
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(2, progress * 100)}%` }} />
          </div>
          <p className="mt-2 text-[12px] tabular-nums text-secondary">지금 {(progress * 100).toFixed(0)}% 달성</p>

          <div className="mt-6 rounded-2xl bg-card-subtle p-4">
            <p className="text-[12px] text-secondary">지금 속도로 가면</p>
            <p className="mt-1 text-[26px] font-semibold tabular-nums tracking-[-0.02em] text-primary">{spanText(r.months)}</p>
            {years != null && years > 0 ? (
              <p className="mt-1 text-[13px] tabular-nums text-secondary">
                {Math.round(i.age + years)}세에 경제적 자유 · 실질 수익률 연 {(r.real * 100).toFixed(1)}%
              </p>
            ) : null}
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="mt-5 h-[130px] w-full" preserveAspectRatio="none" role="img" aria-label="자산이 목표에 닿기까지의 경로">
            <line x1="0" x2={W} y1={y(r.target)} y2={y(r.target)} stroke="var(--text-secondary)" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            <polyline
              points={r.path.map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}
              fill="none"
              stroke="#FF8A5B"
              strokeWidth="2.25"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
          </svg>
          <div className="mt-1 flex justify-between text-[11px] tabular-nums text-secondary">
            <span>{i.age}세</span>
            <span>점선 = 목표 자산</span>
            <span>{i.age + r.path.length - 1}세</span>
          </div>

          <dl className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
            <div className="flex items-center justify-between bg-card px-4 py-3">
              <dt className="text-secondary">매달 50만원 더 모으면</dt>
              <dd className="font-medium tabular-nums text-primary">{spanText(more.months)}</dd>
            </div>
            <div className="flex items-center justify-between bg-card px-4 py-3">
              <dt className="text-secondary">생활비를 50만원 줄이면</dt>
              <dd className="font-medium tabular-nums text-primary">{spanText(less.months)}</dd>
            </div>
            <div className="flex items-center justify-between bg-card px-4 py-3">
              <dt className="text-secondary">지금 그만두면 쓸 수 있는 돈</dt>
              <dd className="font-medium tabular-nums text-primary">월 {won(nowMonthly)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-[11px] leading-5 text-secondary">
            세금·건강보험료·연금은 반영하지 않은 단순 계산입니다. 수익률은 매년 일정하다고 가정하지만 실제 시장은 크게 흔들립니다. 입력값은 이 기기에만
            저장됩니다.
          </p>
        </div>
      </aside>
    </div>
  );
}
