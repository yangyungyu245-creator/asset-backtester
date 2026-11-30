"use client";

import type { ReactNode } from "react";

/** 숫자 입력칸 — components/fire/FireCalculator.tsx의 모양을 따른다 */
export function Field({
  label,
  value,
  onChange,
  suffix,
  step = 1,
  min = 0,
  max,
  hint,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  suffix: string;
  step?: number;
  min?: number;
  max?: number;
  hint?: ReactNode;
}) {
  return (
    <label className="grid min-w-0 content-start gap-2">
      <span className="text-[13px] font-medium text-secondary">{label}</span>
      <span className="flex h-12 items-center rounded-xl border border-transparent bg-card-subtle px-4 transition focus-within:border-border-strong focus-within:bg-card">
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

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid min-w-0 content-start gap-2">
      {label ? <span className="text-[13px] font-medium text-secondary">{label}</span> : null}
      <div className="flex h-12 items-center gap-1 rounded-full bg-card-subtle p-1" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={`h-full min-w-0 flex-1 truncate rounded-full px-2 text-[13px] font-medium transition ${
              o.value === value ? "bg-primary text-page" : "text-secondary hover:text-primary"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">{children}</p>;
}

export function Row({ label, value, sub, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: "up" | "down" }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
      <dt className="min-w-0 text-secondary">
        {label}
        {sub ? <span className="block text-[11px] leading-4">{sub}</span> : null}
      </dt>
      <dd className={`shrink-0 font-medium tabular-nums ${tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-primary"}`}>{value}</dd>
    </div>
  );
}

export const pct = (v: number, digits = 2) => `${(v * 100).toFixed(digits)}%`;
export const signedPct = (v: number, digits = 2) => `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(digits)}%`;
export const num = (v: number, digits = 0) => v.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const yearsText = (y: number | null) => {
  if (y == null) return "만기 안에는 안 됨";
  if (y <= 0) return "바로";
  const months = Math.round(y * 12);
  const yy = Math.floor(months / 12);
  const mm = months % 12;
  return `${yy ? `${yy}년 ` : ""}${mm ? `${mm}개월` : ""}`.trim() || "1개월 미만";
};

/** 원 단위 금액을 "3억 2,500만원"처럼 읽기 쉽게 */
export function won(krw: number) {
  if (!Number.isFinite(krw)) return "—";
  const man = Math.round(krw / 10000);
  const sign = man < 0 ? "−" : "";
  const a = Math.abs(man);
  if (a >= 10000) {
    const eok = Math.floor(a / 10000);
    const rest = a % 10000;
    return `${sign}${eok.toLocaleString("ko-KR")}억${rest ? ` ${rest.toLocaleString("ko-KR")}만` : ""}원`;
  }
  return `${sign}${a.toLocaleString("ko-KR")}만원`;
}

/** 만원 단위 입력값 옆에 붙이는 읽기용 표기 */
export const manHint = (man: number) => won(man * 10000);

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: ReactNode }) {
  return (
    <label className="flex min-w-0 cursor-pointer items-start gap-3 rounded-xl bg-card-subtle px-4 py-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[var(--text-primary)]" />
      <span className="min-w-0">
        <span className="block text-[14px] font-medium text-primary">{label}</span>
        {hint ? <span className="mt-0.5 block text-[11px] leading-4 text-secondary">{hint}</span> : null}
      </span>
    </label>
  );
}
