"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { StockLogo } from "@/components/asset/StockLogo";
import { Button } from "@/components/ui/Button";
import { CurrencyToggle } from "@/components/ui/CurrencyToggle";
import { useDividendSchedules } from "@/hooks/useDividendSchedules";
import { useQuotes } from "@/hooks/useQuotes";
import { getSector } from "@/lib/data/sectors";
import { createSearcher } from "@/lib/data/tickerSearch";
import { loadTickerIndex, type TickerMeta } from "@/lib/data/tickerIndex";
import {
  createPortfolio,
  deleteHolding,
  deletePortfolio,
  getHoldings,
  getPortfolios,
  setPrimaryPortfolio,
  updatePortfolio,
  upsertHolding,
} from "@/lib/portfolio/actions";
import { calculatePortfolioStats } from "@/lib/portfolio/stats";
import { authUnavailableMessage, isAuthConfigured } from "@/lib/auth/status";
import { createClient } from "@/lib/supabase/client";
import type {
  HoldingWithStats,
  Portfolio,
  PortfolioWithStats,
} from "@/lib/types/portfolio";

type PortfolioFormState = {
  name: string;
  description: string;
};

type HoldingFormState = {
  id?: string;
  symbol: string;
  shares: string;
  avgPrice: string;
  currency: string;
};

type DisplayCurrency = "KRW" | "USD";

type HoldingDisplayValues = {
  currentPrice: number;
  currentValue: number;
  cost: number;
  returnAmount: number;
  returnPercent: number;
  annualDividend: number;
  monthlyDividend: number;
  annualDividendPerShare: number;
  /** 달(0=1월)별 예상 배당금, 표시 통화 */
  dividendByMonth: number[];
  /** 배당 기록을 못 가져와 연 배당을 12로 나눈 추정치인지 */
  dividendEstimated: boolean;
  /** 최근 12개월에 평소의 4배가 넘는 배당(특별배당 등)이 있었는지 */
  dividendHasSpecial: boolean;
};

type PortfolioDisplayValues = {
  totalValue: number;
  totalCost: number;
  totalReturn: number;
  totalReturnPercent: number;
  annualDividend: number;
  monthlyDividend: number;
};

const emptyPortfolioForm: PortfolioFormState = {
  name: "",
  description: "",
};

const emptyHoldingForm: HoldingFormState = {
  symbol: "",
  shares: "",
  avgPrice: "",
  currency: "USD",
};

// 빨강·파랑은 상승·하락 전용이라 분야 색에는 쓰지 않는다
const SECTOR_COLORS: Record<string, string> = {
  IT: "#FF8A5B",
  첨단기술: "#F2C39B",
  ETF: "#9AA7B8",
  채권: "#5F6B7C",
  금융: "#7FB8A4",
  자동차: "#B3A4E8",
  기타: "#3F4753",
};

const monthLabels = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];
const DIVIDEND_CHART_HEIGHT = 160;
const DIVIDEND_BAR_MIN_HEIGHT = 4;

function formatDisplayCurrency(value: number, currency: DisplayCurrency) {
  return new Intl.NumberFormat("ko-KR", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "KRW" ? 0 : 2,
  }).format(Number.isFinite(value) ? value : 0);
}

function formatDividendAmount(value: number, currency: DisplayCurrency) {
  if (value === 0) return "0";

  if (currency === "KRW") {
    if (value >= 10000) return `₩${(value / 10000).toFixed(1)}만`;
    if (value >= 1000) return `₩${(Math.round(value / 100) * 100).toLocaleString("ko-KR")}`;
    return `₩${Math.round(value).toLocaleString("ko-KR")}`;
  }

  if (value >= 1000) return `$${(value / 1000).toFixed(1)}K`;
  if (value >= 100) return `$${Math.round(value).toLocaleString("en-US")}`;
  return `$${value.toFixed(value >= 10 ? 1 : 2)}`;
}

function formatNativePrice(value: number, currency: string) {
  if (currency === "KRW" || currency === "USD") {
    return formatDisplayCurrency(value, currency);
  }

  return `${new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0)} ${currency}`;
}

function convertNativeAmount(
  value: number,
  nativeCurrency: string,
  displayCurrency: DisplayCurrency,
  exchangeRate: number,
) {
  if (displayCurrency === "KRW") {
    return nativeCurrency === "KRW" ? value : value * exchangeRate;
  }

  return nativeCurrency === "KRW" ? value / exchangeRate : value;
}

function formatPercent(value: number) {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

function getReturnClass(value: number) {
  if (value > 0) return "text-up";
  if (value < 0) return "text-down";
  return "text-secondary";
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/60 px-4 py-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="surface w-full max-w-lg rounded-none border border-border-strong p-6 shadow-medium sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[20px] font-medium tracking-[-0.02em] text-primary">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-[999px] text-secondary transition hover:bg-card-subtle hover:text-primary"
            aria-label="닫기"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function PortfolioManager() {
  const authConfigured = isAuthConfigured();
  const supabase = useMemo(
    () => (authConfigured ? createClient() : null),
    [authConfigured],
  );
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [portfolios, setPortfolios] = useState<PortfolioWithStats[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tickers, setTickers] = useState<TickerMeta[]>([]);
  const [portfolioForm, setPortfolioForm] =
    useState<PortfolioFormState>(emptyPortfolioForm);
  const [holdingForm, setHoldingForm] =
    useState<HoldingFormState>(emptyHoldingForm);
  const [showPortfolioModal, setShowPortfolioModal] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState<Portfolio | null>(null);
  const [showHoldingModal, setShowHoldingModal] = useState(false);
  const [tickerQuery, setTickerQuery] = useState("");
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>("KRW");

  const selectedPortfolio =
    portfolios.find((portfolio) => portfolio.id === selectedId) ?? portfolios[0] ?? null;
  const searcher = useMemo(() => createSearcher(tickers), [tickers]);
  const tickerResults = useMemo(() => {
    const query = tickerQuery.trim();
    if (!query) return tickers.filter((ticker) => ticker.category.includes("etf")).slice(0, 20);
    return searcher.search(query).slice(0, 20).map((result) => result.item);
  }, [searcher, tickerQuery, tickers]);
  const quoteSymbols = useMemo(() => {
    const symbols = [
      ...(selectedPortfolio?.holdings.map((holding) => holding.symbol) ?? []),
      ...tickerResults.map((ticker) => ticker.ticker),
      holdingForm.symbol,
      "KRW=X",
    ];

    return Array.from(new Set(symbols.map((symbol) => symbol.trim().toUpperCase()).filter(Boolean))).slice(0, 100);
  }, [holdingForm.symbol, selectedPortfolio, tickerResults]);
  const { quotes } = useQuotes(quoteSymbols, 60_000);
  const allHoldingSymbols = useMemo(
    () => portfolios.flatMap((portfolio) => portfolio.holdings.map((holding) => holding.symbol)),
    [portfolios],
  );
  const { schedules, loaded: dividendsLoaded } = useDividendSchedules(allHoldingSymbols);
  const exchangeRate = quotes.get("KRW=X")?.price || 1380;
  const selectedHoldingQuote = holdingForm.symbol
    ? quotes.get(holdingForm.symbol.trim().toUpperCase())
    : undefined;

  function getHoldingDisplayValues(holding: HoldingWithStats): HoldingDisplayValues {
    const quote = quotes.get(holding.symbol);
    const nativeCurrency = quote?.currency ?? holding.currency;
    const currentPrice = quote?.price ?? holding.currentPrice;
    const currentValue = holding.shares * currentPrice;
    const cost = holding.shares * holding.avg_price;
    const returnAmount = currentValue - cost;
    // 배당은 최근 12개월 실제 지급 기록 × 보유 주수. 기록을 못 가져온 종목만 시세의 연 배당률로 추정한다.
    const schedule = schedules.get(holding.symbol.toUpperCase());
    const dividendEstimated = !schedule && dividendsLoaded && holding.annualDividend > 0;
    const annualDividendPerShareNative = schedule ? schedule.annual : holding.annualDividendPerShare;
    const annualDividend = annualDividendPerShareNative * holding.shares;
    const byMonthNative = schedule
      ? schedule.byMonth.map((perShare) => perShare * holding.shares)
      : Array.from({ length: 12 }, () => annualDividend / 12);

    return {
      currentPrice: convertNativeAmount(currentPrice, nativeCurrency, displayCurrency, exchangeRate),
      currentValue: convertNativeAmount(currentValue, nativeCurrency, displayCurrency, exchangeRate),
      cost: convertNativeAmount(cost, holding.currency, displayCurrency, exchangeRate),
      returnAmount: convertNativeAmount(returnAmount, nativeCurrency, displayCurrency, exchangeRate),
      returnPercent: cost > 0 ? (returnAmount / cost) * 100 : 0,
      annualDividend: convertNativeAmount(annualDividend, nativeCurrency, displayCurrency, exchangeRate),
      monthlyDividend: convertNativeAmount(annualDividend / 12, nativeCurrency, displayCurrency, exchangeRate),
      annualDividendPerShare: convertNativeAmount(annualDividendPerShareNative, nativeCurrency, displayCurrency, exchangeRate),
      dividendByMonth: byMonthNative.map((amount) => convertNativeAmount(amount, nativeCurrency, displayCurrency, exchangeRate)),
      dividendEstimated,
      dividendHasSpecial: Boolean(schedule?.outliers?.length),
    };
  }

  function getPortfolioDisplayValues(portfolio: PortfolioWithStats): PortfolioDisplayValues {
    const totals = portfolio.holdings.reduce(
      (acc, holding) => {
        const values = getHoldingDisplayValues(holding);
        return {
          totalValue: acc.totalValue + values.currentValue,
          totalCost: acc.totalCost + values.cost,
          annualDividend: acc.annualDividend + values.annualDividend,
        };
      },
      { totalValue: 0, totalCost: 0, annualDividend: 0 },
    );
    const totalReturn = totals.totalValue - totals.totalCost;

    return {
      ...totals,
      totalReturn,
      totalReturnPercent: totals.totalCost > 0 ? (totalReturn / totals.totalCost) * 100 : 0,
      monthlyDividend: totals.annualDividend / 12,
    };
  }

  async function refreshPortfolios(nextSelectedId?: string) {
    setLoading(true);
    setError(null);

    try {
      const rows = await getPortfolios();
      const stats = await Promise.all(
        rows.map(async (portfolio) => {
          const holdings = await getHoldings(portfolio.id);
          return calculatePortfolioStats(portfolio, holdings);
        }),
      );
      setPortfolios(stats);
      setSelectedId(nextSelectedId ?? selectedId ?? stats[0]?.id ?? null);
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "포트폴리오를 불러오지 못했습니다.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!authConfigured || !supabase) {
      setError(authUnavailableMessage);
      setLoading(false);
      setAuthChecked(true);
      return;
    }

    let cancelled = false;
    supabase.auth.getUser().then(({ data }) => {
      if (cancelled) return;
      setUser(data.user);
      setAuthChecked(true);
      if (!data.user) {
        window.location.href = `/login?next=${encodeURIComponent("/portfolio")}`;
      }
    });

    return () => {
      cancelled = true;
    };
  }, [authConfigured, supabase]);

  useEffect(() => {
    if (!user) return;
    refreshPortfolios();
    loadTickerIndex().then(setTickers).catch(() => setTickers([]));
  }, [user]);

  function openCreatePortfolio() {
    setEditingPortfolio(null);
    setPortfolioForm(emptyPortfolioForm);
    setShowPortfolioModal(true);
  }

  function openEditPortfolio(portfolio: PortfolioWithStats) {
    setEditingPortfolio(portfolio);
    setPortfolioForm({
      name: portfolio.name,
      description: portfolio.description ?? "",
    });
    setShowPortfolioModal(true);
  }

  function openCreateHolding() {
    setHoldingForm(emptyHoldingForm);
    setTickerQuery("");
    setShowHoldingModal(true);
  }

  function openEditHolding(holding: HoldingWithStats) {
    setHoldingForm({
      id: holding.id,
      symbol: holding.symbol,
      shares: String(holding.shares),
      avgPrice: String(holding.avg_price),
      currency: holding.currency,
    });
    setTickerQuery(holding.symbol);
    setShowHoldingModal(true);
  }

  async function submitPortfolio(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = portfolioForm.name.trim();
    if (!name) return;

    setSaving(true);
    setError(null);
    try {
      if (editingPortfolio) {
        await updatePortfolio(
          editingPortfolio.id,
          name,
          portfolioForm.description.trim(),
        );
        await refreshPortfolios(editingPortfolio.id);
      } else {
        const created = await createPortfolio(name, portfolioForm.description.trim());
        await refreshPortfolios(created.id);
      }
      setShowPortfolioModal(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "포트폴리오를 저장하지 못했습니다.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function submitHolding(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPortfolio) return;

    const symbol = holdingForm.symbol.trim().toUpperCase();
    const shares = Number(holdingForm.shares);
    const avgPrice = Number(holdingForm.avgPrice);
    if (!symbol || !Number.isFinite(shares) || shares <= 0 || !Number.isFinite(avgPrice)) {
      setError("종목, 보유 주수, 평균 매수가를 확인해주세요.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await upsertHolding(
        selectedPortfolio.id,
        symbol,
        shares,
        Math.max(avgPrice, 0),
        holdingForm.currency,
      );
      await refreshPortfolios(selectedPortfolio.id);
      setShowHoldingModal(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "보유 종목을 저장하지 못했습니다.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function removePortfolio(portfolio: PortfolioWithStats) {
    if (!window.confirm(`${portfolio.name} 포트폴리오를 삭제할까요?`)) return;
    setSaving(true);
    try {
      await deletePortfolio(portfolio.id);
      await refreshPortfolios(portfolios.find((item) => item.id !== portfolio.id)?.id);
    } finally {
      setSaving(false);
    }
  }

  async function removeHolding(holding: HoldingWithStats) {
    if (!window.confirm(`${holding.symbol} 보유 종목을 삭제할까요?`)) return;
    setSaving(true);
    try {
      await deleteHolding(holding.id);
      await refreshPortfolios(selectedPortfolio?.id);
    } finally {
      setSaving(false);
    }
  }

  async function makePrimaryPortfolio(portfolio: PortfolioWithStats) {
    setSaving(true);
    setError(null);
    try {
      await setPrimaryPortfolio(portfolio.id);
      await refreshPortfolios(portfolio.id);
    } catch (primaryError) {
      setError(
        primaryError instanceof Error
          ? primaryError.message
          : "메인 포트폴리오를 설정하지 못했습니다.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!authChecked || loading) {
    return (
      <div className="grid grid-cols-1 gap-8 py-2 sm:py-6" aria-busy="true">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Portfolio</p>
          <div className="mt-5 h-10 w-56 animate-pulse rounded-xl bg-card-subtle" />
        </div>
        <div className="grid gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="h-40 animate-pulse rounded-none bg-card-subtle" />
          <div className="h-96 animate-pulse rounded-none bg-card-subtle" />
        </div>
        <p className="sr-only">포트폴리오를 불러오는 중입니다.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 py-2 sm:gap-10 sm:py-6">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Portfolio</p>
          <h1 className="mt-4 text-[30px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[44px]">
            내 <span className="text-ember">포트폴리오</span>
          </h1>
          <p className="mt-3 text-[15px] leading-7 text-secondary">보유 종목의 평가금액, 수익, 예상 배당금을 한 곳에서 봅니다.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <CurrencyToggle
            value={displayCurrency === "KRW" ? "₩" : "$"}
            ariaLabel="통화 전환"
            className="!h-11 !rounded-full !border-border-strong !px-4 !font-medium"
            onToggle={() => setDisplayCurrency((currency) => (currency === "KRW" ? "USD" : "KRW"))}
          />
          <Button type="button" onClick={openCreatePortfolio}>
            새 포트폴리오
          </Button>
        </div>
      </header>

      {error ? (
        <p role="alert" className="rounded-xl border border-up/30 bg-up-bg px-4 py-3 text-[13px] leading-6 text-up">
          {error}
        </p>
      ) : null}

      {portfolios.length === 0 ? (
        <div className="rounded-none border border-dashed border-border-strong px-6 py-14 text-center">
          <p className="text-[17px] font-medium text-primary">아직 포트폴리오가 없습니다</p>
          <p className="mt-2 text-[14px] leading-6 text-secondary">첫 포트폴리오를 만들고 보유 종목을 추가해 보세요.</p>
          <Button type="button" className="mt-6" onClick={openCreatePortfolio}>
            포트폴리오 만들기
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="grid min-w-0 gap-3 lg:sticky lg:top-24">
            {portfolios.map((portfolio) => {
              const values = getPortfolioDisplayValues(portfolio);
              const selected = selectedPortfolio?.id === portfolio.id;

              return (
                <div
                  key={portfolio.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  onClick={() => setSelectedId(portfolio.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedId(portfolio.id);
                    }
                  }}
                  className={`min-w-0 cursor-pointer rounded-none border p-5 text-left transition duration-300 ${
                    selected ? "surface border-border-strong shadow-medium" : "border-border hover:bg-card"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2">
                        <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-[999px] ${selected ? "bg-brand" : "bg-border"}`} />
                        <span className="truncate text-[16px] font-medium text-primary">{portfolio.name}</span>
                      </p>
                      <p className="mt-1 pl-3.5 text-[12px] tabular-nums text-secondary">{portfolio.holdings.length}개 종목</p>
                    </div>
                    {portfolio.is_primary ? (
                      <span className="shrink-0 rounded-full border border-border-strong px-2.5 py-0.5 text-[11px] font-medium text-primary">메인</span>
                    ) : (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={(event) => {
                          event.stopPropagation();
                          makePrimaryPortfolio(portfolio);
                        }}
                        className="shrink-0 text-[12px] text-secondary transition hover:text-primary disabled:opacity-50"
                      >
                        메인으로
                      </button>
                    )}
                  </div>
                  <p className="mt-5 truncate text-[24px] font-semibold tabular-nums tracking-[-0.02em] text-primary">
                    {formatDisplayCurrency(values.totalValue, displayCurrency)}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] tabular-nums">
                    <span className={getReturnClass(values.totalReturn)}>
                      {formatDisplayCurrency(values.totalReturn, displayCurrency)} ({formatPercent(values.totalReturnPercent)})
                    </span>
                    <span className="text-secondary">연 배당 {formatDisplayCurrency(values.annualDividend, displayCurrency)}</span>
                  </p>
                </div>
              );
            })}
          </div>

          {selectedPortfolio ? (
            <div className="grid min-w-0 gap-5">
              {(() => {
                const selectedValues = getPortfolioDisplayValues(selectedPortfolio);

                return (
                  <>
                    <div className="surface min-w-0 rounded-none border border-border-strong p-5 shadow-medium sm:p-7">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">총 자산</p>
                          <p className="mt-3 truncate text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary sm:text-[44px]">
                            {formatDisplayCurrency(selectedValues.totalValue, displayCurrency)}
                          </p>
                          <p className={`mt-3 text-[15px] font-medium tabular-nums ${getReturnClass(selectedValues.totalReturn)}`}>
                            {formatDisplayCurrency(selectedValues.totalReturn, displayCurrency)} ({formatPercent(selectedValues.totalReturnPercent)})
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button type="button" variant="ghost" size="sm" className="px-3 text-secondary" onClick={() => openEditPortfolio(selectedPortfolio)}>
                            이름 편집
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="px-3 text-secondary hover:text-up"
                            disabled={saving}
                            onClick={() => removePortfolio(selectedPortfolio)}
                          >
                            삭제
                          </Button>
                        </div>
                      </div>
                      <p className="mt-4 truncate text-[14px] text-secondary">
                        {selectedPortfolio.name}
                        {selectedPortfolio.description ? ` · ${selectedPortfolio.description}` : ""}
                      </p>

                      <dl className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong sm:grid-cols-3">
                        <Metric label="투자 원금" value={formatDisplayCurrency(selectedValues.totalCost, displayCurrency)} />
                        <Metric label="예상 연 배당" value={formatDisplayCurrency(selectedValues.annualDividend, displayCurrency)} />
                        <Metric label="월평균 배당" value={formatDisplayCurrency(selectedValues.monthlyDividend, displayCurrency)} />
                      </dl>
                    </div>

                    {selectedPortfolio.holdings.length > 0 ? (
                      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
                        <MonthlyDividendChart
                          holdings={selectedPortfolio.holdings}
                          displayCurrency={displayCurrency}
                          getHoldingDisplayValues={getHoldingDisplayValues}
                        />
                        <SectorBreakdown
                          holdings={selectedPortfolio.holdings}
                          totalValue={selectedValues.totalValue}
                          displayCurrency={displayCurrency}
                          getHoldingDisplayValues={getHoldingDisplayValues}
                        />
                      </div>
                    ) : null}
                  </>
                );
              })()}

              <section className="min-w-0 rounded-none border border-border-strong p-5 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[18px] font-medium text-primary">
                    보유 종목 <span className="ml-1 text-[14px] tabular-nums text-secondary">{selectedPortfolio.holdings.length}</span>
                  </h2>
                  <Button type="button" variant="outline" size="sm" className="px-4" onClick={openCreateHolding}>
                    + 종목 추가
                  </Button>
                </div>

                {selectedPortfolio.holdings.length === 0 ? (
                  <div className="mt-5 rounded-2xl border border-dashed border-border-strong px-6 py-10 text-center">
                    <p className="text-[14px] text-secondary">보유 종목을 추가하면 평가금액과 배당금이 계산됩니다.</p>
                  </div>
                ) : (
                  <div className="mt-2 divide-y divide-border">
                    {selectedPortfolio.holdings.map((holding) => (
                      <HoldingRow
                        key={holding.id}
                        holding={holding}
                        values={getHoldingDisplayValues(holding)}
                        displayCurrency={displayCurrency}
                        onEdit={() => openEditHolding(holding)}
                        onDelete={() => removeHolding(holding)}
                      />
                    ))}
                  </div>
                )}
              </section>

              <div className="flex flex-col items-start justify-between gap-3 rounded-none border border-border-strong p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-primary">이 구성을 10년 전에 샀다면?</p>
                  <p className="mt-1 text-[13px] text-secondary">지금 보유 비중 그대로 과거 수익률과 하락 폭을 계산합니다.</p>
                </div>
                <Link
                  href={`/advanced/dates?portfolio=${encodeURIComponent(selectedPortfolio.id)}`}
                  className="shrink-0 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-page transition hover:opacity-85"
                >
                  백테스트 하기 →
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {showPortfolioModal ? (
        <Modal title={editingPortfolio ? "포트폴리오 편집" : "새 포트폴리오"} onClose={() => setShowPortfolioModal(false)}>
          <form className="grid gap-4" onSubmit={submitPortfolio}>
            <label className={labelClass}>
              이름
              <input
                value={portfolioForm.name}
                onChange={(event) => setPortfolioForm((form) => ({ ...form, name: event.target.value }))}
                className={inputClass}
                placeholder="미국 성장주"
              />
            </label>
            <label className={labelClass}>
              설명 (선택)
              <textarea
                value={portfolioForm.description}
                onChange={(event) =>
                  setPortfolioForm((form) => ({
                    ...form,
                    description: event.target.value,
                  }))
                }
                className={`${inputClass} !h-auto min-h-24 py-3`}
                placeholder="장기 성장을 위한 핵심 종목"
              />
            </label>
            <div className="mt-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowPortfolioModal(false)}>
                취소
              </Button>
              <Button type="submit" disabled={saving || !portfolioForm.name.trim()}>
                저장
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {showHoldingModal ? (
        <Modal title={holdingForm.id ? "종목 수정" : "종목 추가"} onClose={() => setShowHoldingModal(false)}>
          <form className="grid gap-4" onSubmit={submitHolding}>
            <label className={labelClass}>
              종목 검색
              <input
                value={tickerQuery}
                onChange={(event) => {
                  setTickerQuery(event.target.value);
                  setHoldingForm((form) => ({
                    ...form,
                    symbol: event.target.value.toUpperCase(),
                  }));
                }}
                className={inputClass}
                placeholder="NVDA, SCHD, BND"
              />
            </label>
            {tickerResults.length > 0 ? (
              <div className="grid max-h-52 gap-1 overflow-y-auto rounded-2xl border border-border-strong p-1.5">
                {tickerResults.map((ticker) => {
                  const quote = quotes.get(ticker.ticker.toUpperCase());
                  const isUp = (quote?.changePercent ?? 0) >= 0;
                  const picked = holdingForm.symbol.trim().toUpperCase() === ticker.ticker.toUpperCase();

                  return (
                    <button
                      key={ticker.ticker}
                      type="button"
                      onClick={() => {
                        setHoldingForm((form) => ({
                          ...form,
                          symbol: ticker.ticker,
                          currency: ticker.currency,
                        }));
                        setTickerQuery(ticker.ticker);
                      }}
                      className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-card-subtle ${picked ? "bg-card-subtle" : ""}`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <StockLogo symbol={ticker.ticker} name={ticker.name_ko || ticker.name} />
                        <span className="min-w-0">
                          <span className="block text-[14px] font-medium text-primary">{ticker.ticker}</span>
                          <span className="block truncate text-[12px] text-secondary">{ticker.name_ko || ticker.name}</span>
                        </span>
                      </span>
                      {quote ? (
                        <span className="shrink-0 text-right">
                          <span className="block text-[13px] font-medium tabular-nums text-primary">{formatNativePrice(quote.price, quote.currency)}</span>
                          <span className={`block text-[12px] tabular-nums ${isUp ? "text-up" : "text-down"}`}>
                            {isUp ? "+" : ""}
                            {quote.changePercent.toFixed(2)}%
                          </span>
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                보유 주수
                <input
                  type="number"
                  min="0"
                  step="0.000001"
                  value={holdingForm.shares}
                  onChange={(event) => setHoldingForm((form) => ({ ...form, shares: event.target.value }))}
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                통화
                <select
                  value={holdingForm.currency}
                  onChange={(event) => setHoldingForm((form) => ({ ...form, currency: event.target.value }))}
                  className={inputClass}
                >
                  <option value="USD">USD</option>
                  <option value="KRW">KRW</option>
                </select>
              </label>
            </div>
            <label className={labelClass}>
              평균 매수가
              <span className="flex min-w-0 gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={holdingForm.avgPrice}
                  onChange={(event) => setHoldingForm((form) => ({ ...form, avgPrice: event.target.value }))}
                  className={`${inputClass} min-w-0 flex-1`}
                />
                <button
                  type="button"
                  disabled={!selectedHoldingQuote?.price}
                  onClick={() =>
                    setHoldingForm((form) => ({
                      ...form,
                      avgPrice: selectedHoldingQuote ? String(selectedHoldingQuote.price) : form.avgPrice,
                    }))
                  }
                  className="h-12 shrink-0 whitespace-nowrap rounded-xl border border-border-strong px-4 text-[13px] font-medium text-primary transition hover:bg-card-subtle disabled:cursor-not-allowed disabled:opacity-40"
                >
                  현재가 입력
                </button>
              </span>
              {selectedHoldingQuote ? (
                <span className="text-[12px] font-normal tabular-nums text-secondary">
                  현재가 {formatNativePrice(selectedHoldingQuote.price, selectedHoldingQuote.currency)}
                </span>
              ) : null}
            </label>
            <div className="mt-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowHoldingModal(false)}>
                취소
              </Button>
              <Button type="submit" disabled={saving || !holdingForm.symbol.trim()}>
                저장
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}

const labelClass = "grid gap-2 text-[13px] font-medium text-secondary";
const inputClass =
  "h-12 w-full rounded-xl border border-border-strong bg-card px-4 text-[15px] font-medium text-primary outline-none transition focus:border-shape-orange focus:bg-card focus-visible:outline-none";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 bg-card px-4 py-4">
      <dt className="text-[12px] text-secondary">{label}</dt>
      <dd className="mt-1.5 truncate text-[17px] font-medium tabular-nums text-primary">{value}</dd>
    </div>
  );
}

function MonthlyDividendChart({
  holdings,
  displayCurrency,
  getHoldingDisplayValues,
}: {
  holdings: HoldingWithStats[];
  displayCurrency: DisplayCurrency;
  getHoldingDisplayValues: (holding: HoldingWithStats) => HoldingDisplayValues;
}) {
  const { monthly, estimated, specials } = useMemo(() => {
    const values = Array.from({ length: 12 }, () => 0);
    let estimated = false;
    const specials: string[] = [];

    holdings.forEach((holding) => {
      const display = getHoldingDisplayValues(holding);
      if (display.dividendEstimated) estimated = true;
      if (display.dividendHasSpecial) specials.push(holding.name);
      display.dividendByMonth.forEach((amount, month) => {
        values[month] += amount;
      });
    });

    return { monthly: values, estimated, specials };
  }, [getHoldingDisplayValues, holdings]);
  const max = Math.max(...monthly, 1);
  const currentMonth = new Date().getMonth();

  return (
    <section className="min-w-0 rounded-none border border-border-strong p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-medium text-primary">월별 예상 배당금</h3>
        <span className="text-[11px] text-secondary">세전 · {displayCurrency}</span>
      </div>
      <div className="mt-5 flex items-end gap-1 sm:gap-1.5" style={{ height: DIVIDEND_CHART_HEIGHT + 30 }}>
        {monthly.map((amount, index) => {
          const hasValue = amount > 0;
          const isCurrentMonth = currentMonth === index;
          const barHeight = hasValue ? Math.max(DIVIDEND_BAR_MIN_HEIGHT, Math.round((amount / max) * DIVIDEND_CHART_HEIGHT)) : 2;

          return (
            <div key={monthLabels[index]} className="flex min-w-0 flex-1 flex-col items-center justify-end" style={{ height: DIVIDEND_CHART_HEIGHT + 30 }}>
              {/* 좁은 화면에서는 금액 라벨이 서로 겹치므로 이번 달만 보여준다 */}
              <span
                className={`whitespace-nowrap text-[10px] tabular-nums ${isCurrentMonth ? "font-medium text-primary" : "hidden text-secondary sm:block"}`}
              >
                {hasValue ? formatDividendAmount(amount, displayCurrency) : ""}
              </span>
              <div
                className={`mt-1 w-full rounded-none transition-all duration-300 ${
                  hasValue ? (isCurrentMonth ? "bg-brand" : "bg-secondary opacity-50") : "bg-border"
                }`}
                style={{ height: barHeight }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1 text-[10px] tabular-nums text-secondary sm:gap-1.5">
        {monthLabels.map((month, index) => (
          <span key={month} className={`flex-1 text-center ${currentMonth === index ? "font-medium text-primary" : ""}`}>
            {month.replace("월", "")}
          </span>
        ))}
      </div>
      <p className="mt-4 text-[11px] leading-5 text-secondary">
        최근 12개월 실제 배당 기록이 그대로 반복된다고 보고 계산합니다. 달은 배당락일 기준이며 실제 입금은 보통 1~4주 뒤입니다.
        {estimated ? " 일부 종목은 배당 기록을 불러오지 못해 연 배당을 12로 나눈 추정치입니다." : ""}
        {specials.length > 0
          ? ` ${specials.join(", ")}은(는) 최근 12개월에 평소보다 훨씬 큰 배당(특별배당 등)이 있었습니다. 내년에 같은 금액이 나온다는 보장이 없어 예상 금액이 실제보다 클 수 있습니다.`
          : ""}
      </p>
    </section>
  );
}

function SectorBreakdown({
  holdings,
  totalValue,
  displayCurrency,
  getHoldingDisplayValues,
}: {
  holdings: HoldingWithStats[];
  totalValue: number;
  displayCurrency: DisplayCurrency;
  getHoldingDisplayValues: (holding: HoldingWithStats) => HoldingDisplayValues;
}) {
  const sectorValues = useMemo(() => {
    const values = new Map<string, number>();

    holdings.forEach((holding) => {
      const sector = getSector(holding.symbol);
      values.set(sector, (values.get(sector) ?? 0) + getHoldingDisplayValues(holding).currentValue);
    });

    return Array.from(values.entries())
      .map(([sector, value]) => ({
        sector,
        value,
        percent: totalValue > 0 ? (value / totalValue) * 100 : 0,
      }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [getHoldingDisplayValues, holdings, totalValue]);

  if (sectorValues.length === 0) return null;

  return (
    <section className="min-w-0 rounded-none border border-border-strong p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-medium text-primary">분야별 비중</h3>
        <span className="text-[11px] text-secondary">{displayCurrency} 기준</span>
      </div>
      <div className="mt-5 flex h-2 gap-0.5 overflow-hidden rounded-full">
        {sectorValues.map((item) => (
          <div
            key={item.sector}
            style={{
              width: `${item.percent}%`,
              backgroundColor: SECTOR_COLORS[item.sector] ?? SECTOR_COLORS["기타"],
            }}
            title={`${item.sector} ${item.percent.toFixed(1)}%`}
          />
        ))}
      </div>
      <ul className="mt-5 grid gap-2.5">
        {sectorValues.map((item) => (
          <li key={item.sector} className="flex items-center justify-between gap-3 text-[13px]">
            <span className="flex min-w-0 items-center gap-2">
              <span aria-hidden className="h-2 w-2 shrink-0 rounded-[999px]" style={{ backgroundColor: SECTOR_COLORS[item.sector] ?? SECTOR_COLORS["기타"] }} />
              <span className="truncate text-primary">{item.sector}</span>
            </span>
            <span className="shrink-0 tabular-nums text-secondary">
              {formatDisplayCurrency(item.value, displayCurrency)} · <span className="text-primary">{item.percent.toFixed(1)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HoldingRow({
  holding,
  values,
  displayCurrency,
  onEdit,
  onDelete,
}: {
  holding: HoldingWithStats;
  values: HoldingDisplayValues;
  displayCurrency: DisplayCurrency;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <StockLogo symbol={holding.symbol} name={holding.name} />
        <div className="min-w-0">
          <Link href={`/asset/${encodeURIComponent(holding.symbol)}`} className="block truncate text-[15px] font-medium text-primary underline-offset-4 hover:underline">
            {holding.name}
          </Link>
          <p className="mt-0.5 truncate text-[12px] tabular-nums text-secondary">
            {holding.symbol} · {holding.shares.toLocaleString("ko-KR")}주 · 평균 {formatDisplayCurrency(values.cost / Math.max(holding.shares, 1), displayCurrency)}
          </p>
        </div>
      </div>
      <div className="min-w-0 text-right">
        <p className="truncate text-[15px] font-medium tabular-nums text-primary">{formatDisplayCurrency(values.currentValue, displayCurrency)}</p>
        <p className={`mt-0.5 truncate text-[12px] tabular-nums ${getReturnClass(values.returnAmount)}`}>
          {formatDisplayCurrency(values.returnAmount, displayCurrency)} ({formatPercent(values.returnPercent)})
        </p>
      </div>
      <p className="min-w-0 truncate text-[12px] tabular-nums text-secondary">
        현재가 {formatDisplayCurrency(values.currentPrice, displayCurrency)} · 연 배당 {formatDisplayCurrency(values.annualDividendPerShare, displayCurrency)}/주 (
        {holding.dividendYield.toFixed(1)}%)
      </p>
      <div className="flex shrink-0 justify-end gap-3 text-[12px]">
        <button type="button" onClick={onEdit} className="text-secondary transition hover:text-primary">
          수정
        </button>
        <button type="button" onClick={onDelete} className="text-secondary transition hover:text-up">
          삭제
        </button>
      </div>
    </div>
  );
}
