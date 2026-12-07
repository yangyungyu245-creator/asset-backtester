"use client";

import { z } from "zod";
import { NumberInput } from "@/components/ui/NumberInput";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { RangeWithNumber } from "@/components/ui/RangeWithNumber";
import {
  type CompoundFrequency,
  type SimpleSimulationInput,
} from "@/lib/simulation/simple";
import type { InvestmentFrequency } from "@/lib/simulation/types";

const periodSchema = z.object({
  id: z.string(),
  durationYears: z
    .number()
    .min(1, "최소 1년 이상 입력하세요.")
    .max(50, "구간별 최대 50년까지 입력할 수 있습니다."),
  monthlyAmount: z
    .number()
    .min(0, "0원 이상 입력하세요.")
    .max(100_000_000, "최대 1억까지 입력할 수 있습니다."),
});

const inputSchema = z
  .object({
    initialAmount: z
      .number()
      .min(0, "0원 이상 입력하세요.")
      .max(1_000_000_000, "최대 10억까지 입력할 수 있습니다."),
    annualRatePercent: z
      .number()
      .min(-50, "최소 -50%까지 입력할 수 있습니다.")
      .max(100, "최대 100%까지 입력할 수 있습니다."),
    compoundFrequency: z.enum(["monthly", "quarterly", "annually"]),
    contributionFrequency: z.enum(["daily", "weekly", "monthly"]).default("monthly"),
    contributionSchedule: z.array(periodSchema).min(1),
  })
  .refine(
    (value) =>
      value.contributionSchedule.reduce(
        (total, period) => total + period.durationYears,
        0,
      ) <= 50,
    {
      path: ["contributionSchedule"],
      message: "전체 기간은 최대 50년까지 입력할 수 있습니다.",
    },
  );

type SimpleInputFormProps = {
  input: SimpleSimulationInput;
  onChange: (input: SimpleSimulationInput) => void;
  onSubmit: () => void;
};

const frequencyOptions: { value: CompoundFrequency; label: string }[] = [
  { value: "monthly", label: "월" },
  { value: "quarterly", label: "분기" },
  { value: "annually", label: "연" },
];

const contributionFrequencyOptions: Array<{
  value: InvestmentFrequency;
  label: string;
}> = [
  { value: "daily", label: "매일" },
  { value: "weekly", label: "매주" },
  { value: "monthly", label: "매월" },
];

const contributionAmountLabel: Record<InvestmentFrequency, string> = {
  daily: "일 적립액",
  weekly: "주 적립액",
  monthly: "월 적립액",
};

function createPeriod() {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    durationYears: 1,
    monthlyAmount: 0,
  };
}

export function SimpleInputForm({ input, onChange, onSubmit }: SimpleInputFormProps) {
  const validation = inputSchema.safeParse(input);
  const errors = validation.success
    ? {}
    : validation.error.flatten().fieldErrors;
  const totalYears = input.contributionSchedule.reduce(
    (total, period) => total + period.durationYears,
    0,
  );

  const update = <Key extends keyof SimpleSimulationInput>(
    key: Key,
    value: SimpleSimulationInput[Key],
  ) => {
    onChange({ ...input, [key]: value });
  };

  const updatePeriod = (
    id: string,
    patch: Partial<SimpleSimulationInput["contributionSchedule"][number]>,
  ) => {
    update(
      "contributionSchedule",
      input.contributionSchedule.map((period) =>
        period.id === id ? { ...period, ...patch } : period,
      ),
    );
  };

  const addPeriod = () => {
    update("contributionSchedule", [...input.contributionSchedule, createPeriod()]);
  };

  const removePeriod = (id: string) => {
    if (input.contributionSchedule.length < 2) {
      return;
    }

    update(
      "contributionSchedule",
      input.contributionSchedule.filter((period) => period.id !== id),
    );
  };

  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (validation.success) {
          onSubmit();
        }
      }}
    >
      <Card rounded="2xl" padding="lg" className="grid gap-7">

        <NumberInput
          id="initialAmount"
          label="초기 투자금"
          value={input.initialAmount}
          onChange={(value) => update("initialAmount", value)}
          error={errors.initialAmount?.[0]}
          min={0}
          placeholder="예: 10,000,000"
          suffix="원"
        />

        <div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[17px] font-medium text-primary">
                적립 일정 <span className="ml-1 text-[13px] text-secondary tabular-nums">총 {totalYears}년</span>
              </h2>
              <p className="mt-1 text-[13px] text-secondary">
                구간을 나누면 시기별로 다른 금액을 넣을 수 있어요. 예: 3년 50만 → 7년 100만
              </p>
            </div>
            <button
              type="button"
              onClick={addPeriod}
              className="inline-flex h-9 items-center justify-center rounded-full border border-border-strong px-4 text-[13px] font-medium text-primary transition hover:bg-card-subtle"
            >
              + 구간 추가
            </button>
          </div>

          <fieldset className="mt-4">
            <legend className="text-[13px] font-medium text-secondary">
              적립 주기
            </legend>
            <div className="mt-2 grid grid-cols-3 gap-1 rounded-full bg-card-subtle p-1">
              {contributionFrequencyOptions.map((option) => (
                <label
                  key={option.value}
                  className={`flex h-9 cursor-pointer items-center justify-center rounded-full border text-[13px] font-medium transition ${
                    input.contributionFrequency === option.value
                      ? "border-transparent bg-primary text-page"
                      : "border-transparent text-secondary hover:text-primary"
                  }`}
                >
                  <input
                    type="radio"
                    name="contributionFrequency"
                    value={option.value}
                    checked={input.contributionFrequency === option.value}
                    onChange={() => update("contributionFrequency", option.value)}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-3 grid gap-3">
            {input.contributionSchedule.map((period, index) => (
              <div
                key={period.id}
                className="grid gap-4 rounded-2xl border border-border-strong p-4 lg:grid-cols-[minmax(0,1fr)_minmax(13rem,0.8fr)_auto] lg:items-end"
              >
                <RangeWithNumber
                  id={`durationYears-${period.id}`}
                  label={`구간 ${index + 1}: 기간`}
                  value={period.durationYears}
                  onChange={(durationYears) =>
                    updatePeriod(period.id, { durationYears })
                  }
                  min={1}
                  max={50}
                  step={1}
                  unit="년"
                />
                <NumberInput
                  id={`monthlyAmount-${period.id}`}
                  label={contributionAmountLabel[input.contributionFrequency ?? "monthly"]}
                  value={period.monthlyAmount}
                  onChange={(monthlyAmount) =>
                    updatePeriod(period.id, { monthlyAmount })
                  }
                  min={0}
                  max={100_000_000}
                  placeholder="예: 300,000"
                  suffix="원"
                />
                <button
                  type="button"
                  onClick={() => removePeriod(period.id)}
                  disabled={input.contributionSchedule.length < 2}
                  className="inline-flex h-12 items-center justify-center rounded-full px-4 text-[13px] font-medium text-secondary transition hover:bg-card-subtle hover:text-primary disabled:cursor-not-allowed disabled:opacity-30"
                >
                  삭제
                </button>
              </div>
            ))}
          </div>
          {errors.contributionSchedule?.[0] ? (
            <p className="mt-2 text-xs text-up">
              {errors.contributionSchedule[0]}
            </p>
          ) : null}
        </div>

        <NumberInput
          id="annualRatePercent"
          label="연 수익률"
          value={input.annualRatePercent}
          onChange={(value) => update("annualRatePercent", value)}
          error={errors.annualRatePercent?.[0]}
          min={-50}
          max={100}
          step={0.01}
          placeholder="예: 5"
          suffix="%"
        />

        <fieldset>
          <legend className="text-[13px] font-medium text-secondary">
            복리 주기
          </legend>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-full bg-card-subtle p-1">
            {frequencyOptions.map((option) => (
              <label
                key={option.value}
                className={`flex h-9 cursor-pointer items-center justify-center rounded-full border text-[13px] font-medium transition ${
                  input.compoundFrequency === option.value
                    ? "border-transparent bg-primary text-page"
                    : "border-transparent text-secondary hover:text-primary"
                }`}
              >
                <input
                  type="radio"
                  name="compoundFrequency"
                  value={option.value}
                  checked={input.compoundFrequency === option.value}
                  onChange={() => update("compoundFrequency", option.value)}
                  className="sr-only"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        <Button type="submit" size="lg" disabled={!validation.success} className="w-full">
          연도별 상세 결과 보기
        </Button>
      </Card>
    </form>
  );
}
