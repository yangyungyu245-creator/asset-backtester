"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { hierarchy, treemap, treemapSquarify, type HierarchyRectangularNode } from "d3-hierarchy";
import { getSector } from "@/lib/data/sectors";
import { getHoldings, getPortfolios } from "@/lib/portfolio/actions";
import { calculatePortfolioStats } from "@/lib/portfolio/stats";
import type { PortfolioWithStats } from "@/lib/types/portfolio";
import { useQuotes } from "@/hooks/useQuotes";
import { CurrencyToggle } from "@/components/ui/CurrencyToggle";

type TreemapItem = {
  symbol: string;
  name: string;
  value: number;
  changePercent: number;
  sector: string;
  displayValue: string;
};

type TreemapGroup = {
  name: string;
  children: TreemapItem[];
};

type DisplayCurrency = "KRW" | "USD";

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function formatMoney(value: number) {
  return `₩${Math.round(value).toLocaleString("ko-KR")}`;
}

function formatDisplayMoney(value: number, currency: DisplayCurrency) {
  if (currency === "KRW") return formatMoney(value);

  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getHeatColor(changePercent: number) {
  if (Math.abs(changePercent) < 0.01) return "rgba(120, 130, 145, 0.32)";

  const alpha = Math.min(0.88, 0.34 + Math.abs(changePercent) * 0.07);
  const rgb = changePercent >= 0 ? "226, 76, 76" : "66, 133, 244";
  return `rgba(${rgb}, ${alpha})`;
}

function getTreemapFontSize(width: number, height: number) {
  const area = width * height;

  if (area > 30000) {
    return { symbol: 24, percent: 16, value: 14 };
  }
  if (area > 15000) {
    return { symbol: 20, percent: 14, value: 12 };
  }
  if (area > 6000) {
    return { symbol: 16, percent: 12, value: 10 };
  }

  return { symbol: 14, percent: 10, value: 9 };
}

function useElementSize() {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!element) return;

    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width);
    });
    observer.observe(element);

    return () => observer.disconnect();
  }, [element]);

  return { ref: setElement, width };
}

function calculateTreemapLayout(items: TreemapItem[], width: number, height: number) {
  const grouped = items.reduce<Record<string, TreemapItem[]>>((acc, item) => {
    acc[item.sector] = acc[item.sector] ?? [];
    acc[item.sector].push(item);
    return acc;
  }, {});

  const root = hierarchy<{ children: TreemapGroup[] } | TreemapGroup | TreemapItem>({
    children: Object.entries(grouped).map(([sector, children]) => ({
      name: sector,
      children,
    })),
  })
    .sum((node) => ("value" in node ? node.value : 0))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

  const layout = treemap<typeof root.data>()
    .size([width, height])
    .tile(treemapSquarify.ratio(1.2))
    .paddingOuter(2)
    .paddingInner(2)
    .paddingTop(18);

  return layout(root);
}

function PortfolioTreemap({ items, masked }: { items: TreemapItem[]; masked: boolean }) {
  const { ref, width } = useElementSize();
  const height = width > 0 ? Math.max(240, Math.min(420, width * 0.52)) : 280;
  const root = useMemo(
    () => (width > 0 ? calculateTreemapLayout(items, width, height) : null),
    [height, items, width],
  );

  if (items.length === 0) {
    return (
      <div className="flex min-h-[180px] items-center justify-center rounded-2xl bg-card-subtle px-4 text-sm text-secondary">
        가격 정보를 불러오는 중입니다.
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className="relative w-full overflow-hidden rounded-2xl bg-card-subtle"
      style={{ height }}
    >
      {root?.children?.map((sector) => (
        <div
          key={(sector.data as TreemapGroup).name}
          className="absolute overflow-hidden rounded-[6px] bg-black/10"
          style={{
            left: sector.x0,
            top: sector.y0,
            width: sector.x1 - sector.x0,
            height: sector.y1 - sector.y0,
          }}
        >
          <div className="h-[18px] truncate px-1.5 py-0.5 text-[10px] font-medium tracking-[0.04em] text-white/55">
            {(sector.data as TreemapGroup).name}
          </div>

          {sector.children?.map((leaf) => {
            const data = leaf.data as TreemapItem;
            const cellWidth = leaf.x1 - leaf.x0;
            const cellHeight = leaf.y1 - leaf.y0;
            const area = cellWidth * cellHeight;
            const showPercent = area >= 6000;
            const showValue = area >= 15000;

            return (
              <TreemapCell
                key={data.symbol}
                leaf={leaf}
                sector={sector}
                fontSize={getTreemapFontSize(cellWidth, cellHeight)}
                masked={masked}
                showPercent={showPercent}
                showValue={showValue}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

function MaskedValue({
  children,
  masked,
  className = "",
}: {
  children: ReactNode;
  masked: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-block transition-all ${masked ? "select-none blur-md hover:blur-none" : ""} ${className}`}>
      {children}
    </span>
  );
}

function TreemapCell({
  leaf,
  sector,
  fontSize,
  masked,
  showPercent,
  showValue,
}: {
  leaf: HierarchyRectangularNode<{ children: TreemapGroup[] } | TreemapGroup | TreemapItem>;
  sector: HierarchyRectangularNode<{ children: TreemapGroup[] } | TreemapGroup | TreemapItem>;
  fontSize: { symbol: number; percent: number; value: number };
  masked: boolean;
  showPercent: boolean;
  showValue: boolean;
}) {
  const data = leaf.data as TreemapItem;

  return (
    <Link
      href={`/asset/${encodeURIComponent(data.symbol)}`}
      className="absolute flex min-w-0 flex-col justify-end overflow-hidden rounded-[6px] p-2 text-white transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-white/45"
      style={{
        left: leaf.x0 - sector.x0,
        top: leaf.y0 - sector.y0,
        width: leaf.x1 - leaf.x0,
        height: leaf.y1 - leaf.y0,
        backgroundColor: getHeatColor(data.changePercent),
      }}
    >
      <span
        className="truncate font-semibold leading-tight tracking-[-0.01em]"
        style={{ fontSize: fontSize.symbol }}
      >
        {data.symbol}
      </span>
      {showPercent && (
        <span
          className="mt-0.5 truncate font-medium tabular-nums leading-tight text-white/90"
          style={{ fontSize: fontSize.percent }}
        >
          {formatPercent(data.changePercent)}
        </span>
      )}
      {showValue && (
        <span
          className="mt-0.5 truncate font-medium tabular-nums leading-tight text-white/70"
          style={{ fontSize: fontSize.value }}
        >
          <MaskedValue masked={masked}>{data.displayValue}</MaskedValue>
        </span>
      )}
    </Link>
  );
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
        const displayPortfolio =
          portfolios.find((item) => item.is_primary) ?? portfolios[0];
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

  const symbols = useMemo(
    () => (portfolio ? [...portfolio.holdings.map((holding) => holding.symbol), "KRW=X"] : []),
    [portfolio],
  );
  const { quotes } = useQuotes(symbols, 60_000);

  const dashboardData = useMemo(() => {
    if (!portfolio) return null;
    const krwPerUsd = quotes.get("KRW=X")?.price || 1380;

    const holdings = portfolio.holdings
      .map((holding) => {
        const quote = quotes.get(holding.symbol);
        const price = quote?.price ?? holding.currentPrice;
        const previousClose = quote?.previousClose ?? price;
        const currentValue = holding.shares * price;
        const previousValue = holding.shares * previousClose;
        const change = quote ? holding.shares * quote.change : 0;
        const multiplier = holding.currency === "KRW" || quote?.currency === "KRW" ? 1 : krwPerUsd;
        const costMultiplier = holding.currency === "KRW" ? 1 : krwPerUsd;
        const currentValueKrw = currentValue * multiplier;
        const previousValueKrw = previousValue * multiplier;
        const costKrw = holding.shares * holding.avg_price * costMultiplier;
        const todayChangeKrw = change * multiplier;
        const annualDividendKrw = holding.annualDividend * multiplier;

        return {
          ...holding,
          currentValue,
          currentValueKrw,
          currentValueUsd: currentValueKrw / krwPerUsd,
          costKrw,
          costUsd: costKrw / krwPerUsd,
          previousValueKrw,
          previousValueUsd: previousValueKrw / krwPerUsd,
          todayChangeKrw,
          todayChangeUsd: todayChangeKrw / krwPerUsd,
          annualDividendKrw,
          annualDividendUsd: annualDividendKrw / krwPerUsd,
          changePercent: quote?.changePercent ?? 0,
        };
      })
      .filter((holding) => holding.currentValueKrw > 0);

    const totalValueKrw = holdings.reduce((sum, holding) => sum + holding.currentValueKrw, 0);
    const totalValueUsd = totalValueKrw / krwPerUsd;
    const totalCostKrw = holdings.reduce((sum, holding) => sum + holding.costKrw, 0);
    const totalCostUsd = totalCostKrw / krwPerUsd;
    const totalReturnKrw = totalValueKrw - totalCostKrw;
    const totalReturnUsd = totalReturnKrw / krwPerUsd;
    const totalReturnPercent = totalCostKrw > 0 ? (totalReturnKrw / totalCostKrw) * 100 : 0;
    const totalPreviousValueKrw = holdings.reduce((sum, holding) => sum + holding.previousValueKrw, 0);
    const todayReturnKrw = holdings.reduce((sum, holding) => sum + holding.todayChangeKrw, 0);
    const todayReturnUsd = todayReturnKrw / krwPerUsd;
    const monthlyDividendKrw =
      holdings.reduce((sum, holding) => sum + holding.annualDividendKrw, 0) / 12;
    const monthlyDividendUsd = monthlyDividendKrw / krwPerUsd;
    const todayReturnPercent =
      totalPreviousValueKrw > 0 ? (todayReturnKrw / totalPreviousValueKrw) * 100 : 0;
    const treemapItems: TreemapItem[] = holdings.map((holding) => ({
      symbol: holding.symbol,
      name: holding.name,
      value: holding.currentValueKrw,
      changePercent: holding.changePercent,
      sector: getSector(holding.symbol),
      displayValue: formatDisplayMoney(
        displayCurrency === "KRW" ? holding.currentValueKrw : holding.currentValueUsd,
        displayCurrency,
      ),
    }));

    return {
      totalValueKrw,
      totalValueUsd,
      totalCostKrw,
      totalCostUsd,
      totalReturnKrw,
      totalReturnUsd,
      totalReturnPercent,
      todayReturnKrw,
      todayReturnUsd,
      todayReturnPercent,
      monthlyDividendKrw,
      monthlyDividendUsd,
      treemapItems,
    };
  }, [displayCurrency, portfolio, quotes]);

  if (loading || !portfolio || !dashboardData) return null;

  const month = new Date().getMonth() + 1;
  const displayedTotalValue =
    displayCurrency === "KRW" ? dashboardData.totalValueKrw : dashboardData.totalValueUsd;
  const displayedDailyReturn =
    displayCurrency === "KRW" ? dashboardData.todayReturnKrw : dashboardData.todayReturnUsd;
  const displayedTotalReturn =
    displayCurrency === "KRW" ? dashboardData.totalReturnKrw : dashboardData.totalReturnUsd;
  const isDailyPositive = dashboardData.todayReturnKrw >= 0;
  const isTotalReturnPositive = dashboardData.totalReturnKrw >= 0;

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

      <div className="surface overflow-hidden rounded-[24px] border border-border shadow-medium">
        <div className="grid gap-6 p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">총 자산</p>
              <Link href="/portfolio" className="mt-3 block min-w-0">
                <span className="block truncate text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary sm:text-[44px]">
                  <MaskedValue masked={isMasked}>{formatDisplayMoney(displayedTotalValue, displayCurrency)}</MaskedValue>
                </span>
              </Link>
              <div className="relative mt-3 h-6 min-w-0 text-[14px] font-medium tabular-nums">
                <div className={`absolute inset-0 truncate transition-opacity duration-700 ${showDaily ? "opacity-100" : "opacity-0"}`}>
                  <span className="mr-2 text-secondary">오늘</span>
                  <span className={isDailyPositive ? "text-up" : "text-down"}>
                    {displayedDailyReturn >= 0 ? "+" : "-"}
                    <MaskedValue masked={isMasked}>{formatDisplayMoney(Math.abs(displayedDailyReturn), displayCurrency)}</MaskedValue> (
                    {formatPercent(dashboardData.todayReturnPercent)})
                  </span>
                </div>
                <div className={`absolute inset-0 truncate transition-opacity duration-700 ${showDaily ? "opacity-0" : "opacity-100"}`}>
                  <span className="mr-2 text-secondary">누적</span>
                  <span className={isTotalReturnPositive ? "text-up" : "text-down"}>
                    {displayedTotalReturn >= 0 ? "+" : "-"}
                    <MaskedValue masked={isMasked}>{formatDisplayMoney(Math.abs(displayedTotalReturn), displayCurrency)}</MaskedValue> (
                    {formatPercent(dashboardData.totalReturnPercent)})
                  </span>
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMasked((value) => !value)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-strong text-secondary transition hover:bg-card-subtle hover:text-primary"
                aria-label={isMasked ? "금액 보이기" : "금액 숨기기"}
                aria-pressed={isMasked}
              >
                {isMasked ? (
                  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                    <path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z" />
                    <circle cx="10" cy="10" r="2.2" />
                    <path d="M3.5 3.5l13 13" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z" />
                    <circle cx="10" cy="10" r="2.2" />
                  </svg>
                )}
              </button>
              <CurrencyToggle
                value={displayCurrency === "KRW" ? "₩" : "$"}
                ariaLabel="통화 전환"
                className="!rounded-full !border-border-strong !font-medium"
                onToggle={() => setDisplayCurrency((currency) => (currency === "KRW" ? "USD" : "KRW"))}
              />
            </div>
          </div>

          <PortfolioTreemap items={dashboardData.treemapItems} masked={isMasked} />
        </div>

        <Link
          href="/portfolio"
          className="group flex items-center justify-between gap-4 border-t border-border px-5 py-4 transition hover:bg-card-subtle sm:px-7"
        >
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-[14px] text-primary">{month}월 예상 배당금</span>
            <span className="shrink-0 text-[11px] text-secondary">세전</span>
          </span>
          <span className="flex shrink-0 items-center gap-2 text-[15px] font-medium tabular-nums text-primary">
            <MaskedValue masked={isMasked}>
              {formatDisplayMoney(displayCurrency === "KRW" ? dashboardData.monthlyDividendKrw : dashboardData.monthlyDividendUsd, displayCurrency)}
            </MaskedValue>
            <span aria-hidden className="text-secondary transition group-hover:translate-x-0.5 group-hover:text-primary">
              →
            </span>
          </span>
        </Link>
      </div>
    </section>
  );
}

export default PortfolioDashboard;
