"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ANALYZING_MS, AnalyzingScreen } from "@/components/simulator/AnalyzingScreen";
import { simulateAdvancedWithBenchmark } from "@/lib/simulation/advanced";
import { useSimulationStore } from "@/store/useSimulationStore";
import { useStoreHydrated } from "@/hooks/useStoreHydrated";

function delay(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export default function AdvancedLoadingPage() {
  const router = useRouter();
  const {
    startDate,
    endDate,
    selectedTickers,
    allocationMode,
    initialAmount,
    customInitialAlloc,
    initialAllocations,
    contributionSchedule,
    contributionFrequency,
    options,
    setSimulationResult,
    setSimulationError,
  } = useSimulationStore();
  const [isSlow, setIsSlow] = useState(false);
  const hydrated = useStoreHydrated();

  const input = useMemo(() => {
    const amountTotal = selectedTickers.reduce(
      (sum, item) => sum + (item.amount ?? 0),
      0,
    );
    const portfolio =
      allocationMode === "amount"
        ? selectedTickers.map(({ ticker, amount = 0 }) => ({
            ticker,
            weight: amountTotal > 0 ? (amount / amountTotal) * 100 : 0,
          }))
        : selectedTickers.map(({ ticker, weight }) => ({ ticker, weight }));

    return {
      startDate,
      endDate,
      initialAmount,
      initialAllocations:
        customInitialAlloc && initialAmount > 0
          ? selectedTickers.map(({ ticker }) => ({
              ticker,
              amount: initialAllocations[ticker] ?? 0,
            }))
          : undefined,
      contributionFrequency,
      contributionSchedule: contributionSchedule.map(
        ({ startYearMonth, endYearMonth, monthlyAmount }) => ({
          startYearMonth,
          endYearMonth,
          monthlyAmount,
        }),
      ),
      portfolio,
      options,
    };
  },
    [
      allocationMode,
      customInitialAlloc,
      contributionSchedule,
      contributionFrequency,
      endDate,
      initialAmount,
      initialAllocations,
      options,
      selectedTickers,
      startDate,
    ],
  );

  useEffect(() => {
    if (!hydrated) return undefined;
    if (!startDate || !endDate || selectedTickers.length === 0) {
      router.replace("/advanced/setup");
      return;
    }

    let cancelled = false;
    // 정해진 대기 시간이 지나도 계산이 안 끝나면 안내 문구를 바꾼다.
    const timer = window.setTimeout(() => setIsSlow(true), ANALYZING_MS + 400);

    async function runSimulation() {
      try {
        const [result] = await Promise.all([
          simulateAdvancedWithBenchmark(input),
          delay(ANALYZING_MS),
        ]);
        if (cancelled) {
          return;
        }

        setSimulationResult(result);
        router.push("/advanced/result");
      } catch (error) {
        if (cancelled) {
          return;
        }

        console.error(error);
        setSimulationError(
          error instanceof Error ? error.message : "시뮬레이션에 실패했습니다.",
        );
        router.replace("/advanced/result");
      }
    }

    runSimulation();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    endDate,
    hydrated,
    input,
    router,
    selectedTickers.length,
    setSimulationError,
    setSimulationResult,
    startDate,
  ]);

  return <AnalyzingScreen slow={isSlow} />;
}
