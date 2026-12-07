"use client";

import { AssetChartComparisonPanel } from "@/components/result/AssetChartComparisonPanel";
import { DataWarnings } from "@/components/result/DataWarnings";
import { MetricGrid } from "@/components/result/MetricGrid";
import { PortfolioComparison } from "@/components/result/PortfolioComparison";
import { ResultActions } from "@/components/result/ResultActions";
import { ResultHeader } from "@/components/result/ResultHeader";
import { TickerPerformanceTable } from "@/components/result/TickerPerformanceTable";
import { YearlyTable } from "@/components/result/YearlyTable";
import { SaveSimulationButton } from "@/components/saved/SaveSimulationButton";
import { AdPlaceholder } from "@/components/simulator/AdPlaceholder";
import { Button } from "@/components/ui/Button";
import { formatCompactKRW, formatPercentValue } from "@/components/result/format";
import { useSimulationStore } from "@/store/useSimulationStore";

function formatMonths(months: number) {
  const years = Math.floor(months / 12);
  const rest = months % 12;

  if (years === 0) {
    return `${rest}개월`;
  }

  if (rest === 0) {
    return `${years}년`;
  }

  return `${years}년 ${rest}개월`;
}

export default function AdvancedResultPage() {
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
    simulationResult,
    simulationError,
  } = useSimulationStore();

  if (simulationError) {
    return (
      <section className="mx-auto grid max-w-xl gap-5 py-16 text-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-neutral-950 dark:text-neutral-50">
            시뮬레이션 중 문제가 발생했습니다
          </h1>
          <p className="mt-3 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
            {simulationError}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button asChild href="/advanced/loading">
            다시 시도
          </Button>
          <Button asChild href="/advanced/dates" variant="outline">
            처음으로
          </Button>
        </div>
      </section>
    );
  }

  if (!simulationResult) {
    return (
      <section className="mx-auto grid max-w-xl gap-5 py-16 text-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-neutral-950 dark:text-neutral-50">
            결과가 없습니다
          </h1>
          <p className="mt-3 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
            날짜와 종목을 선택한 뒤 고급 시뮬레이션을 실행해 주세요.
          </p>
        </div>
        <Button asChild href="/advanced/dates" className="mx-auto">
          고급 모드 시작
        </Button>
      </section>
    );
  }

  const futureProjection = simulationResult.futureProjection;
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
  const baseInput = {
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

  return (
    <section className="grid min-w-0 gap-6 overflow-hidden py-4 sm:py-6">
      <ResultHeader
        startDate={startDate}
        endDate={endDate}
        selectedTickers={selectedTickers}
        initialAmount={initialAmount}
        contributionSchedule={contributionSchedule}
        contributionFrequency={contributionFrequency}
        options={options}
      />
      {futureProjection ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
          <div className="text-sm">
            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
              미래 시점 예측 포함
            </p>
            <p className="mt-2 leading-6 text-neutral-700 dark:text-neutral-300">
              {formatMonths(futureProjection.futureMonths)} 미래 구간은 과거 5년 평균 수익률
              (포트폴리오 연 {formatPercentValue(futureProjection.portfolioCAGR * 100, 2)})
              기반 단순 복리로 계산했습니다. 실제 시장은 변동이 크며 결과가 크게 다를 수 있습니다.
            </p>
            <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              오늘 시점 평가금액: {formatCompactKRW(futureProjection.realFinalValue)}
            </p>
          </div>
        </div>
      ) : null}
      <MetricGrid
        result={simulationResult}
        startDate={startDate}
        endDate={endDate}
        initialAmount={initialAmount}
        inflationAdjusted={options.inflationAdjusted}
      />
      {customInitialAlloc && initialAmount > 0 ? (
        <div className="rounded-lg border border-border-strong bg-card p-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-primary">
                초기 투자금 종목별 배분
              </h2>
              <p className="mt-1 text-sm text-secondary">
                초기 {formatCompactKRW(initialAmount)}은 적립 비중과 별도로 투입했습니다.
              </p>
            </div>
            <p className="text-xs font-bold text-secondary">
              적립 원금{" "}
              {formatCompactKRW(
                Math.max(0, simulationResult.totalContributions - initialAmount),
              )}
            </p>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {selectedTickers.map((item) => {
              const amount = initialAllocations[item.ticker] ?? 0;
              const percent = initialAmount > 0 ? (amount / initialAmount) * 100 : 0;

              return (
                <div
                  key={item.ticker}
                  className="flex items-center justify-between gap-3 rounded-lg bg-card-subtle px-3 py-2 text-sm"
                >
                  <span className="font-bold text-primary">{item.ticker}</span>
                  <span className="text-right text-secondary">
                    {formatCompactKRW(amount)} ({percent.toFixed(1)}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="flex min-w-0 justify-end">
        <SaveSimulationButton
          className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-border-strong px-4 text-sm font-bold text-primary transition hover:bg-card-subtle focus:outline-none focus:ring-2 focus:ring-brand/35 disabled:opacity-60 sm:w-auto"
          label="전략 저장"
          mode="advanced"
          defaultName={`${startDate} ~ ${endDate} 고급 백테스트`}
          config={{
            startDate,
            endDate,
            selectedTickers,
            allocationMode,
            initialAmount,
            customInitialAlloc,
            initialAllocations,
            contributionFrequency,
            contributionSchedule: contributionSchedule.map(
              ({ startYearMonth, endYearMonth, monthlyAmount }) => ({
                startYearMonth,
                endYearMonth,
                monthlyAmount,
              }),
            ),
            options,
          }}
        />
      </div>
      <AssetChartComparisonPanel
        data={simulationResult.timeSeries}
        futureStartDate={futureProjection?.startDate}
        baseInput={baseInput}
      />
      <PortfolioComparison
        initialPortfolio={simulationResult.initialPortfolio ?? []}
        finalPortfolio={simulationResult.finalPortfolio ?? []}
        endDate={futureProjection?.startDate ?? endDate}
      />
      <TickerPerformanceTable rows={simulationResult.tickerPerformance ?? []} />
      <AdPlaceholder />
      <YearlyTable
        rows={simulationResult.yearlyBreakdown}
        timeSeries={simulationResult.timeSeries}
        initialAmount={initialAmount}
      />
      <DataWarnings
        warnings={simulationResult.warnings}
        dataIssues={simulationResult.dataIssues}
      />
      <ResultActions />
    </section>
  );
}
