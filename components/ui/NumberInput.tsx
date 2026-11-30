"use client";

import { formatInputNumber, parseFormattedNumber } from "@/lib/utils/format";

type NumberInputProps = {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  error?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
};

function normalizeNumericText(value: string) {
  let raw = value.replace(/,/g, "").replace(/[^\d.-]/g, "");

  if (raw.startsWith(".")) {
    raw = `0${raw}`;
  }

  const sign = raw.includes("-") ? "-" : "";
  raw = sign + raw.replace(/-/g, "");

  const [integerPart, ...decimalParts] = raw.slice(sign.length).split(".");
  const normalizedInteger =
    integerPart.length > 1 ? integerPart.replace(/^0+(?=\d)/, "") : integerPart;
  const decimalPart = decimalParts.length > 0 ? `.${decimalParts.join("")}` : "";

  return `${sign}${normalizedInteger}${decimalPart}`;
}

export function NumberInput({
  id,
  label,
  value,
  onChange,
  error,
  placeholder,
  min,
  max,
  step,
  suffix = "원",
}: NumberInputProps) {
  const isInvalid =
    Boolean(error) ||
    (min !== undefined && value < min) ||
    (max !== undefined && value > max);

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="text-[13px] font-medium text-secondary"
      >
        {label}
      </label>
      <div
        className={`mt-2 flex h-12 items-center rounded-xl border bg-card-subtle px-4 transition focus-within:border-border-strong focus-within:bg-card ${
          isInvalid ? "border-up/60" : "border-transparent"
        }`}
      >
        <input
          id={id}
          type="text"
          inputMode={
            min !== undefined && min < 0
              ? "decimal"
              : step && step < 1
                ? "decimal"
                : "numeric"
          }
          value={formatInputNumber(value)}
          placeholder={placeholder}
          onChange={(event) => {
            const normalized = normalizeNumericText(event.target.value);
            const nextValue = parseFormattedNumber(normalized);
            onChange(nextValue);
          }}
          step={step}
          className="min-w-0 flex-1 bg-transparent text-[16px] font-medium tabular-nums text-primary outline-none focus-visible:outline-none"
        />
        <span className="ml-2 text-[14px] text-secondary">
          {suffix}
        </span>
      </div>
      {error ? <p className="mt-1 text-xs text-up">{error}</p> : null}
    </div>
  );
}
