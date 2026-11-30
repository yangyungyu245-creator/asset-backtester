"use client";

type RangeWithNumberProps = {
  id: string;
  label?: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  error?: string;
};

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.min(max, Math.max(min, value));
}

export function RangeWithNumber({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  error,
}: RangeWithNumberProps) {
  const update = (nextValue: number) => onChange(clamp(nextValue, min, max));

  return (
    <div className="min-w-0">
      {label ? (
        <label
          htmlFor={`${id}-range`}
          className="text-[13px] font-medium text-secondary"
        >
          {label}
        </label>
      ) : null}
      <div className="mt-2 grid min-w-0 grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_6.5rem]">
        <input
          id={`${id}-range`}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => update(Number(event.target.value))}
          className="range-premium min-w-0"
        />
        <label className="flex h-12 min-w-0 items-center rounded-xl border border-transparent bg-card-subtle px-4 transition focus-within:border-border-strong focus-within:bg-card">
          <input
            id={id}
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(event) => update(Number(event.target.value))}
            className="min-w-0 flex-1 bg-transparent text-right text-[16px] font-medium tabular-nums text-primary outline-none focus-visible:outline-none"
          />
          {unit ? (
            <span className="ml-2 shrink-0 text-sm text-secondary">
              {unit}
            </span>
          ) : null}
        </label>
      </div>
      {error ? <p className="mt-1 text-xs text-up">{error}</p> : null}
    </div>
  );
}
