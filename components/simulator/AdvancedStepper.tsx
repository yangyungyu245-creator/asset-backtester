"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const steps = [
  { number: 1, label: "기간", href: "/advanced/dates" },
  { number: 2, label: "종목", href: "/advanced/tickers" },
  { number: 3, label: "금액·비중", href: "/advanced/setup" },
];

type AdvancedStepperProps = {
  currentStep: 1 | 2 | 3;
};

/**
 * 단계 페이지마다 이 컴포넌트가 새로 그려지므로, 직전 단계는 모듈 변수에 적어 둔다.
 * 새로고침하면 null로 돌아가 서버 렌더와 같은 결과가 된다(하이드레이션 불일치 없음).
 */
let lastStep: number | null = null;

export function AdvancedStepper({ currentStep }: AdvancedStepperProps) {
  const [previousStep] = useState<number | null>(() => lastStep);

  useEffect(() => {
    lastStep = currentStep;
  }, [currentStep]);

  const goingBack = previousStep !== null && previousStep > currentStep;

  return (
    <nav aria-label="고급 모드 단계" className="mb-8">
      <ol className="grid grid-cols-3 gap-3">
        {steps.map((step) => {
          const isCurrent = step.number === currentStep;
          const isPast = step.number < currentStep;
          // 뒤로 돌아왔을 때: 방금까지 채워져 있던 뒤쪽 막대가 오른쪽에서 왼쪽으로 빠진다
          const isLeaving = goingBack && step.number > currentStep && step.number <= (previousStep ?? 0);

          let fill: string | null = null;
          if (isLeaving) fill = `step-unfill ${step.number === previousStep ? "bg-primary" : "bg-secondary"}`;
          else if (isCurrent) fill = goingBack ? "bg-primary" : "step-fill bg-primary";
          else if (isPast) fill = "bg-secondary";

          return (
            <li key={step.href}>
              <Link href={step.href} className="group block" aria-current={isCurrent ? "step" : undefined}>
                {/* 트랙 위에 채움 막대. 앞으로 가면 왼쪽에서 차오르고, 뒤로 가면 오른쪽부터 빠진다 */}
                <span className="relative block h-[3px] overflow-hidden rounded-full bg-border-strong">
                  {fill ? (
                    <span
                      className={`absolute inset-0 origin-left rounded-full ${fill}`}
                      style={isLeaving ? { animationDelay: `${((previousStep ?? step.number) - step.number) * 0.35}s` } : undefined}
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
