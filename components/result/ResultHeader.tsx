import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import type {
  AdvancedOptions,
  ContributionPeriod,
  SelectedTicker,
} from "@/store/useSimulationStore";
import type { InvestmentFrequency } from "@/lib/simulation/types";
import { formatScenarioSummary, getOptionBadges } from "./format";

type ResultHeaderProps = {
  startDate: string;
  endDate: string;
  selectedTickers: SelectedTicker[];
  initialAmount: number;
  contributionSchedule: ContributionPeriod[];
  contributionFrequency: InvestmentFrequency;
  options: AdvancedOptions;
};

export function ResultHeader({
  startDate,
  endDate,
  selectedTickers,
  initialAmount,
  contributionSchedule,
  contributionFrequency,
  options,
}: ResultHeaderProps) {
  const summary = formatScenarioSummary({
    startDate,
    endDate,
    selectedTickers,
    initialAmount,
    contributionSchedule,
    contributionFrequency,
  });
  const badges = getOptionBadges(options);

  return (
    <header className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Backtest result</p>
        <h1 className="mt-3 text-[34px] font-medium tracking-[-0.035em] text-primary sm:text-[44px]">
          백테스트 결과
        </h1>
        <p className="mt-3 max-w-3xl text-[14px] leading-6 text-secondary">
          {summary}
        </p>
        <p className="mt-2 text-[12px] leading-5 text-secondary">
          데이터: Yahoo Finance 수정주가(배당·분할 반영) · 세금·수수료 제외 · 과거 성과이며 미래 수익을 보장하지 않습니다
        </p>
        {options.inflationAdjusted ? (
          <p className="mt-2 text-[12px] text-secondary">
            실질가치 표시 중: 시작 시점 기준, 연 2% 인플레이션을 가정해 환산했습니다.
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {badges.map((badge) => (
            <Badge key={badge} variant="neutral">{badge}</Badge>
          ))}
        </div>
      </div>
      <Button asChild href="/advanced/dates" variant="outline" className="w-full shrink-0 sm:w-auto">
        새 시나리오
      </Button>
    </header>
  );
}
