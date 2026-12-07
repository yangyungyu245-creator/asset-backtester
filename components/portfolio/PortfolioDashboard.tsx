"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { StockLogo } from "@/components/asset/StockLogo";
import { getHoldings, getPortfolios } from "@/lib/portfolio/actions";
import { calculatePortfolioStats } from "@/lib/portfolio/stats";
import type { PortfolioWithStats } from "@/lib/types/portfolio";
import { useDividendSchedules } from "@/hooks/useDividendSchedules";
import { useQuotes } from "@/hooks/useQuotes";
import { CurrencyToggle } from "@/components/ui/CurrencyToggle";

type DisplayCurrency = "KRW" | "USD";

const TOP_HOLDINGS = 5;

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function formatDisplayMoney(value: number, currency: DisplayCurrency) {
  if (currency === "KRW") return `₩${Math.round(value).toLocaleString("ko-KR")}`;

  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function MaskedValue({ children, masked }: { children: ReactNode; masked: boolean }) {
  return <span className={`inline-block transition-all ${masked ? "select-none blur-md hover:blur-none" : ""}`}>{children}</span>;
}

export function PortfolioDashboard() {
  const [portfolio, setPortfolio] = useState<PortfolioWithStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>("KRW");
  const [isMasked, setIsMasked] = useState(false);
  const [showDaily, setShowDaily] = useState(true);

  useEffect(() => {
    let alive = true;

    async function loadDashboard() {
      try {

        const portfolios = await getPortfolios();
        const displayPortfolio = portfolios.find((item) => item.is_primary) ?? portfolios[0];
        if (!displayPortfolio) return;

        const holdings = await getHoldings(displayPortfolio.id);
        if (holdings.length === 0) return;

        const stats = await calculatePortfolioStats(displayPortfolio, holdings);
        if (alive) {
          setPortfolio(stats);
        }
      } catch {
        if (alive) {
          setPortfolio(null);
        }
      } finally {
        if (alive) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setShowDaily((value) => !value);
    }, 3000);

    return () => window.clearInterval(timer);
  }, []);

  const holdingSymbols = useMemo(() => (portfolio ? portfolio.holdings.map((holding) => holding.symbol) : []), [portfolio]);
  const symbols = useMemo(() => (holdingSymbols.length ? [...holdingSymbols, "KRW=X"] : []), [holdingSymbols]);
  const { quotes } = useQuotes(symbols, 60_000);
  const { schedules, loaded: dividendsLoaded } = useDividendSchedules(holdingSymbols);

  const dashboardData = useMemo(() => {
    if (!portfolio) return null;
    const krwPerUsd = quotes.get("KRW=X")?.price || 1380;
    const monthlyDividendKrw = Array.from({ length: 12 }, () => 0);
    let dividendEstimated = false;
    let dividendHasSpecial = false;

    const holdings = portfolio.holdings
      .map((holding) => {
        const quote = quotes.get(holding.symbol);
        const price = quote?.price ?? holding.currentPrice;
        const previousClose = quote?.previousClose ?? price;
        const change = quote ? holding.shares * quote.change : 0;
        const multiplier = holding.currency === "KRW" || quote?.currency === "KRW" ? 1 : krwPerUsd;
        const costMultiplier = holding.currency === "KRW" ? 1 : krwPerUsd;

        // 월별 배당: 최근 12개월 실제 배당 기록 × 보유 주수. 기록을 못 가져온 종목만 연 배당을 12로 나눈다.
        const schedule = schedules.get(holding.symbol.toUpperCase());
        if (schedule) {
          if (schedule.outliers && schedule.outliers.length > 0) dividendHasSpecial = true;
          schedule.byMonth.forEach((perShare, month) => {
            monthlyDividendKrw[month] += perShare * holding.shares * multiplier;
          });
        } else if (dividendsLoaded && holding.annualDividend > 0) {
          dividendEstimated = true;
          for (let month = 0; month < 12; month += 1) monthlyDividendKrw[month] += (holding.annualDividend * multiplier) / 12;
        }

        return {
          ...holding,
          currentValueKrw: holding.shares * price * multiplier,
          costKrw: holding.shares * holding.avg_price * costMultiplier,
          previousValueKrw: holding.shares * previousClose * multiplier,
          todayChangeKrw: change * multiplier,
          changePercent: quote?.changePercent ?? 0,
        };
      })
      .filter((holding) => holding.currentValueKrw > 0)
      .sort((a, b) => b.currentValueKrw - a.currentValueKrw);

    const totalValueKrw = holdings.reduce((sum, holding) => sum + holding.currentValueKrw, 0);
    const totalCostKrw = holdings.reduce((sum, holding) => sum + holding.costKrw, 0);
    const totalReturnKrw = totalValueKrw - totalCostKrw;
    const totalPreviousValueKrw = holdings.reduce((sum, holding) => sum + holding.previousValueKrw, 0);
    const todayReturnKrw = holdings.reduce((sum, holding) => sum + holding.todayChangeKrw, 0);

    return {
      krwPerUsd,
      holdings,
      totalValueKrw,
      totalReturnKrw,
      totalReturnPercent: totalCostKrw > 0 ? (totalReturnKrw / totalCostKrw) * 100 : 0,
      todayReturnKrw,
      todayReturnPercent: totalPreviousValueKrw > 0 ? (todayReturnKrw / totalPreviousValueKrw) * 100 : 0,
      monthlyDividendKrw,
      annualDividendKrw: monthlyDividendKrw.reduce((a, b) => a + b, 0),
      dividendEstimated,
      dividendHasSpecial,
    };
  }, [dividendsLoaded, portfolio, quotes, schedules]);

  if (loading || !portfolio || !dashboardData) return null;

  const money = (krw: number) => formatDisplayMoney(displayCurrency === "KRW" ? krw : krw / dashboardData.krwPerUsd, displayCurrency);
  const thisMonth = new Date().getMonth();
  const thisMonthDividend = dashboardData.monthlyDividendKrw[thisMonth];
  // 이번 달 배당이 없으면 가장 가까운 다음 배당 달을 함께 알려준다
  let nextMonth: number | null = null;
  if (thisMonthDividend <= 0) {
    for (let step = 1; step <= 11; step += 1) {
      const month = (thisMonth + step) % 12;
      if (dashboardData.monthlyDividendKrw[month] > 0) {
        nextMonth = month;
        break;
      }
    }
  }
  const isDailyPositive = dashboardData.todayReturnKrw >= 0;
  const isTotalReturnPositive = dashboardData.totalReturnKrw >= 0;
  const shown = dashboardData.holdings.slice(0, TOP_HOLDINGS);
  const hiddenCount = dashboardData.holdings.length - shown.length;

  return (
    <section aria-label="내 포트폴리오">
      <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">My portfolio</p>
          <h2 className="mt-3 truncate text-[26px] font-medium leading-tight tracking-[-0.03em] text-primary sm:text-[32px]">{portfolio.name}</h2>
        </div>
        <Link href="/portfolio" className="shrink-0 text-sm text-secondary transition hover:text-primary">
          자세히 보기 →
        </Link>
      </div>

      <div className="surface overflow-hidden rounded-none border border-border-strong shadow-medium">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="flex min-w-0 flex-col justify-between gap-8 p-5 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">총 자산</p>
                <Link href="/portfolio" className="mt-3 block min-w-0">
                  <span className="block truncate text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary sm:text-[44px]">
                    <MaskedValue masked={isMasked}>{money(dashboardData.totalValueKrw)}</MaskedValue>
                  </span>
                </Link>
                <div className="relative mt-3 h-6 min-w-0 text-[14px] font-medium tabular-nums">
                  <div className={`absolute inset-0 truncate transition-opacity duration-700 ${showDaily ? "opacity-100" : "opacity-0"}`}>
                    <span className="mr-2 text-secondary">오늘</span>
                    <span className={isDailyPositive ? "text-up" : "text-down"}>
                      {isDailyPositive ? "+" : "-"}
                      <MaskedValue masked={isMasked}>{money(Math.abs(dashboardData.todayReturnKrw))}</MaskedValue> ({formatPercent(dashboardData.todayReturnPercent)})
                    </span>
                  </div>
                  <div className={`absolute inset-0 truncate transition-opacity duration-700 ${showDaily ? "opacity-0" : "opacity-100"}`}>
                    <span className="mr-2 text-secondary">누적</span>
                    <span className={isTotalReturnPositive ? "text-up" : "text-down"}>
                      {isTotalReturnPositive ? "+" : "-"}
                      <MaskedValue masked={isMasked}>{money(Math.abs(dashboardData.totalReturnKrw))}</MaskedValue> ({formatPercent(dashboardData.totalReturnPercent)})
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsMasked((value) => !value)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[999px] border border-border-strong text-secondary transition hover:bg-card-subtle hover:text-primary"
                  aria-label={isMasked ? "금액 보이기" : "금액 숨기기"}
                  aria-pressed={isMasked}
                >
                  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                    <path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z" />
                    <circle cx="10" cy="10" r="2.2" />
                    {isMasked ? <path d="M3.5 3.5l13 13" /> : null}
                  </svg>
                </button>
                <CurrencyToggle
                  value={displayCurrency === "KRW" ? "₩" : "$"}
                  ariaLabel="통화 전환"
                  className="!rounded-full !border-border-strong !font-medium"
                  onToggle={() => setDisplayCurrency((currency) => (currency === "KRW" ? "USD" : "KRW"))}
                />
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong">
              <div className="min-w-0 bg-card px-4 py-3.5">
                <dt className="truncate text-[12px] text-secondary">
                  {thisMonth + 1}월 예상 배당 <span className="text-[11px]">세전</span>
                </dt>
                <dd className="mt-1 truncate text-[16px] font-medium tabular-nums text-primary">
                  {dividendsLoaded ? <MaskedValue masked={isMasked}>{money(thisMonthDividend)}</MaskedValue> : "…"}
                </dd>
                {dividendsLoaded && nextMonth !== null ? (
                  <dd className="mt-0.5 truncate text-[11px] tabular-nums text-secondary">
                    다음은 {nextMonth + 1}월 · <MaskedValue masked={isMasked}>{money(dashboardData.monthlyDividendKrw[nextMonth])}</MaskedValue>
                  </dd>
                ) : null}
              </div>
              <div className="min-w-0 bg-card px-4 py-3.5">
                <dt className="truncate text-[12px] text-secondary">
                  연 예상 배당 <span className="text-[11px]">세전</span>
                </dt>
                <dd className="mt-1 truncate text-[16px] font-medium tabular-nums text-primary">
                  {dividendsLoaded ? <MaskedValue masked={isMasked}>{money(dashboardData.annualDividendKrw)}</MaskedValue> : "…"}
                </dd>
                <dd className="mt-0.5 truncate text-[11px] text-secondary">{dashboardData.dividendEstimated ? "일부 종목은 추정치" : dashboardData.dividendHasSpecial ? "특별배당 포함 · 내년엔 다를 수 있음" : "최근 12개월 지급 기준"}</dd>
              </div>
            </dl>
          </div>

          <div className="min-w-0 border-t border-border lg:border-l lg:border-t-0">
            <ul className="divide-y divide-border">
              {shown.map((holding) => (
                <li key={holding.symbol}>
                  <Link
                    href={`/asset/${encodeURIComponent(holding.symbol)}`}
                    className="flex min-w-0 items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-card-subtle sm:px-7"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <StockLogo symbol={holding.symbol} name={holding.name} />
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-medium text-primary">{holding.name}</span>
                        <span className="mt-0.5 block truncate text-[12px] tabular-nums text-secondary">
                          {holding.symbol} · {((holding.currentValueKrw / dashboardData.totalValueKrw) * 100).toFixed(1)}%
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[14px] font-medium tabular-nums text-primary">
                        <MaskedValue masked={isMasked}>{money(holding.currentValueKrw)}</MaskedValue>
                      </span>
                      <span className={`mt-0.5 block text-[12px] tabular-nums ${holding.changePercent > 0 ? "text-up" : holding.changePercent < 0 ? "text-down" : "text-secondary"}`}>
                        {formatPercent(holding.changePercent)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {hiddenCount > 0 ? (
              <Link href="/portfolio" className="block border-t border-border px-5 py-3 text-[13px] text-secondary transition hover:bg-card-subtle hover:text-primary sm:px-7">
                외 {hiddenCount}개 종목 더 보기 →
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

export default PortfolioDashboard;
