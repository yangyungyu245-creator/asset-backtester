"use client";

import type { ReactNode } from "react";
import type { SourceNote } from "@/lib/kr/rules";

/** 숫자 입력칸. value와 onChange는 화면 단위(만원, %, 년 등) 그대로다. */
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

export function Segmented<T extends string>({ label, value, onChange, options }: { label?: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="grid min-w-0 content-start gap-2">
      {label ? <span className="text-[13px] font-medium text-secondary">{label}</span> : null}
      <div role="radiogroup" aria-label={label} className="flex min-w-0 flex-wrap gap-1 rounded-2xl bg-card-subtle p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`min-h-9 min-w-0 flex-1 rounded-full px-3 py-1.5 text-[13px] font-medium transition ${
              value === o.value ? "bg-primary text-page" : "text-secondary hover:text-primary"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SelectField<T extends string>({ label, value, onChange, options, hint }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; hint?: ReactNode }) {
  return (
    <label className="grid min-w-0 content-start gap-2">
      <span className="text-[13px] font-medium text-secondary">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-12 min-w-0 rounded-xl border border-border-strong bg-card px-3 text-[15px] font-medium text-primary outline-none transition focus:border-shape-orange focus:bg-card"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint ? <span className="text-[11px] leading-4 text-secondary">{hint}</span> : null}
    </label>
  );
}

/** 접었다 펴는 "제도 값 바꾸기" 묶음 */
export function RuleBox({ title, note, children, onReset }: { title: string; note?: string; children: ReactNode; onReset?: () => void }) {
  return (
    <details className="min-w-0 rounded-2xl border border-border-strong bg-card">
      <summary className="cursor-pointer list-none px-5 py-4 text-[14px] font-medium text-primary">
        {title} <span className="ml-1 text-[12px] font-normal text-secondary">눌러서 펼치기</span>
      </summary>
      <div className="grid gap-4 border-t border-border px-5 py-5">
        {note ? <p className="text-[12px] leading-5 text-secondary">{note}</p> : null}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
        {onReset ? (
          <div>
            <button type="button" onClick={onReset} className="rounded-full border border-border-strong px-4 py-2 text-[13px] font-medium text-primary transition hover:bg-card-subtle">
              확인한 기본값으로 되돌리기
            </button>
          </div>
        ) : null}
      </div>
    </details>
  );
}

export function Row({ label, value, sub, strong }: { label: ReactNode; value: ReactNode; sub?: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 bg-card px-4 py-3">
      <dt className="min-w-0 text-[13px] text-secondary">
        {label}
        {sub ? <span className="mt-0.5 block text-[11px] leading-4">{sub}</span> : null}
      </dt>
      <dd className={`shrink-0 text-right tabular-nums text-primary ${strong ? "text-[15px] font-semibold" : "text-[13px] font-medium"}`}>{value}</dd>
    </div>
  );
}

const CONFIRM_LABEL: Record<SourceNote["confirmed"], string> = {
  official: "공식 자료 확인",
  secondary: "언론·금융사 자료로 확인",
  pending: "미확정 (계산에 넣지 않음)",
};

export function SourceTable({ rows, checkedOn }: { rows: SourceNote[]; checkedOn: string }) {
  return (
    <section className="min-w-0 rounded-2xl border border-border-strong bg-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-primary">계산에 쓴 제도 값과 출처</h2>
        <span className="text-[12px] tabular-nums text-secondary">확인한 날 {checkedOn}</span>
      </div>
      <ul className="grid gap-px overflow-hidden rounded-xl border border-border-strong bg-border-strong">
        {rows.map((r) => (
          <li key={r.item} className="grid min-w-0 gap-1 bg-card px-4 py-3 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)] sm:gap-4">
            <p className="text-[13px] font-medium text-primary">{r.item}</p>
            <div className="min-w-0">
              <p className="text-[13px] leading-6 text-primary">{r.value}</p>
              <p className="text-[11px] leading-5 text-secondary">
                적용 {r.applies} · {CONFIRM_LABEL[r.confirmed]} ·{" "}
                <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2 hover:text-primary">
                  {r.source}
                </a>
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12px] leading-5 text-secondary">
        제도는 해마다 바뀝니다. 위 값은 계산기의 기본값일 뿐이며, 위쪽 &ldquo;제도 값 바꾸기&rdquo;에서 직접 고쳐 계산할 수 있습니다. 가입·신고 전에는 반드시 해당 기관의 최신 안내를 확인하세요.
      </p>
    </section>
  );
}
