"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { TickerMeta } from "@/lib/data/tickerIndex";
import { createSearcher } from "@/lib/data/tickerSearch";
import { isTickerAvailable } from "@/lib/utils/validation";
import type { SelectedTicker } from "@/store/useSimulationStore";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StockLogo } from "@/components/asset/StockLogo";
import type { AssetLogoType } from "@/components/common/AssetLogo";

const popularTickers = [
  "AAPL",
  "MSFT",
  "NVDA",
  "GOOGL",
  "AMZN",
  "005930.KS",
  "000660.KS",
  "005380.KS",
  "035420.KS",
  "035720.KS",
  "SPY",
  "QQQ",
  "VOO",
  "SCHD",
  "069500.KS",
];

function getTickerAssetType(category: TickerMeta["category"]): AssetLogoType {
  if (category.includes("etf")) return "etf";
  if (category === "crypto") return "crypto";
  if (category.includes("stock")) return "stock";
  return "other";
}

type TickerSearchProps = {
  tickers: TickerMeta[];
  startDate: string;
  selectedTickers: SelectedTicker[];
  onAdd: (ticker: string) => void;
  onRemove: (ticker: string) => void;
};

export function TickerSearch({
  tickers,
  startDate,
  selectedTickers,
  onAdd,
  onRemove,
}: TickerSearchProps) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const searcher = useMemo(() => createSearcher(tickers), [tickers]);
  const selectedSet = useMemo(
    () => new Set(selectedTickers.map((item) => item.ticker)),
    [selectedTickers],
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query.trim()), 200);
    return () => window.clearTimeout(timeout);
  }, [query]);

  const results = useMemo(() => {
    if (!debouncedQuery) {
      const popular = new Set(popularTickers);
      return tickers.filter((ticker) => popular.has(ticker.ticker)).slice(0, 15);
    }

    return searcher
      .search(debouncedQuery)
      .slice(0, 30)
      .map((result) => result.item);
  }, [debouncedQuery, searcher, tickers]);

  const canAddMore = selectedTickers.length < 10;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Card rounded="2xl" padding="lg">
        <label htmlFor="tickerSearch" className="sr-only">
          종목 검색
        </label>
        <input
          id="tickerSearch"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="종목명이나 티커로 검색 — 애플, NVDA, 삼성전자"
          className="h-14 w-full rounded-2xl border border-transparent bg-card-subtle px-5 text-[16px] text-primary outline-none transition placeholder:text-secondary focus:border-border-strong focus:bg-card focus-visible:outline-none"
        />

        <div className="mt-4 grid grid-cols-1 gap-0.5">
          {!debouncedQuery ? (
            <p className="px-1 pt-2 text-[11px] font-medium uppercase tracking-[0.22em] text-secondary">
              Popular
            </p>
          ) : null}
          {results.length === 0 ? (
            <div className="rounded-xl bg-card-subtle p-6 text-center">
              <p className="text-sm text-secondary">
                &quot;{debouncedQuery}&quot;에 대한 검색 결과가 없습니다.
              </p>
              <p className="mt-2 text-sm text-secondary">
                찾으시는 종목이 사이트에 없으신가요?
              </p>
              <Button
                href={`/request?ticker=${encodeURIComponent(debouncedQuery)}`}
                className="mt-5"
              >
                종목 추가 요청하기 →
              </Button>
            </div>
          ) : null}
          {results.map((ticker) => {
            const available = isTickerAvailable(ticker, startDate);
            const selected = selectedSet.has(ticker.ticker);
            const disabled = !available || selected || !canAddMore;
            const detailHref = `/asset/${encodeURIComponent(ticker.ticker)}`;

            const label = ticker.name_ko || ticker.name;
            return (
              <div
                key={ticker.ticker}
                className={`group flex items-center gap-3 rounded-2xl px-3 py-3 transition sm:px-4 ${
                  available ? "hover:bg-card-subtle" : "opacity-45"
                } ${selected ? "bg-card-subtle" : ""}`}
              >
                <StockLogo
                  symbol={ticker.ticker}
                  name={label}
                  assetType={getTickerAssetType(ticker.category)}
                  size={40}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-primary">{label}</p>
                  <p className="mt-0.5 truncate text-[12px] text-secondary">
                    <span className="tabular-nums">{ticker.ticker}</span>
                    <span className="mx-1.5 opacity-50">·</span>
                    {ticker.exchange}
                    <span className="mx-1.5 opacity-50">·</span>
                    {available ? `${ticker.ipo_date.slice(0, 4)}년 상장` : `${ticker.ipo_date} 상장 · 시작일 이후`}
                  </p>
                </div>
                <Link
                  href={detailHref}
                  className="hidden h-9 items-center rounded-full px-3 text-[13px] font-medium text-secondary transition hover:text-primary sm:inline-flex"
                >
                  상세
                </Link>
                {available ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onAdd(ticker.ticker)}
                    className={`inline-flex h-9 min-w-[72px] items-center justify-center rounded-full px-4 text-[13px] font-semibold transition disabled:cursor-not-allowed ${
                      selected
                        ? "border border-border-strong text-secondary"
                        : "bg-primary text-page hover:opacity-85 disabled:opacity-40"
                    }`}
                  >
                    {selected ? "✓ 추가됨" : canAddMore ? "+ 추가" : "최대 10개"}
                  </button>
                ) : (
                  <span className="inline-flex h-9 items-center rounded-full px-3 text-[12px] text-secondary">선택 불가</span>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <aside className="surface rounded-[24px] border border-border p-6 shadow-medium lg:sticky lg:top-24 lg:self-start">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">
            My portfolio
          </h2>
          <span className="text-[12px] tabular-nums text-secondary">
            {selectedTickers.length} / 10
          </span>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-2">
          {selectedTickers.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border-strong px-4 py-8 text-center text-[13px] leading-relaxed text-secondary">
              왼쪽에서 종목을 추가하세요.
              <br />
              최대 10개까지 담을 수 있어요.
            </p>
          ) : (
            selectedTickers.map((item) => (
              <span
                key={item.ticker}
                className="flex items-center gap-3 rounded-2xl bg-card-subtle px-3 py-2.5 text-[14px] font-medium text-primary"
              >
                <StockLogo symbol={item.ticker} size={28} />
                <span className="flex-1 truncate tabular-nums">{item.ticker}</span>
                <button
                  type="button"
                  onClick={() => onRemove(item.ticker)}
                  className="grid h-7 w-7 place-items-center rounded-full text-secondary transition hover:bg-border hover:text-primary"
                  aria-label={`${item.ticker} 제거`}
                >
                  ×
                </button>
              </span>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
