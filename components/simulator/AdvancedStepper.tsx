"use client";

import Link from "next/link";

const steps = [
  { number: 1, label: "기간", href: "/advanced/dates" },
  { number: 2, label: "종목", href: "/advanced/tickers" },
  { number: 3, label: "금액·비중", href: "/advanced/setup" },
];

type AdvancedStepperProps = {
  currentStep: 1 | 2 | 3;
};

export function AdvancedStepper({ currentStep }: AdvancedStepperProps) {
  return (
    <nav aria-label="고급 모드 단계" className="mb-8">
      <ol className="grid grid-cols-3 gap-3">
        {steps.map((step) => {
          const isCurrent = step.number === currentStep;
          const isPast = step.number < currentStep;

          return (
            <li key={step.href}>
              <Link href={step.href} className="group block" aria-current={isCurrent ? "step" : undefined}>
                {/* 트랙 위에 채움 막대. 지금 단계에 들어오면 왼쪽에서 오른쪽으로 차오른다 */}
                <span className="relative block h-[3px] overflow-hidden rounded-full bg-border-strong">
                  {isCurrent || isPast ? (
                    <span
                      className={`absolute inset-0 origin-left rounded-full ${
                        isCurrent ? "step-fill bg-primary" : "bg-secondary"
                      }`}
                    />
                  ) : null}
                </span>
                <span className="mt-3 flex items-baseline gap-2">
                  <span className="text-[11px] font-medium tabular-nums tracking-[0.2em] text-secondary">0{step.number}</span>
                  <span
                    className={`text-[14px] font-medium transition ${
                      isCurrent ? "text-primary" : "text-secondary group-hover:text-primary"
                    }`}
                  >
                    {step.label}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
