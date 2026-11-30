"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StockLogo } from "@/components/asset/StockLogo";
import type { AssetLogoType } from "@/components/common/AssetLogo";
import { useQuotes, type Quote } from "@/hooks/useQuotes";
import { loadTickerIndex, type TickerMeta } from "@/lib/data/tickerIndex";
import { createSearcher } from "@/lib/data/tickerSearch";
import { createClient } from "@/lib/supabase/client";

const popularTickers = [
  { symbol: "NVDA", name: "NVIDIA" },
  { symbol: "AAPL", name: "Apple" },
  { symbol: "TSLA", name: "Tesla" },
  { symbol: "GOOGL", name: "Alphabet" },
  { symbol: "AMZN", name: "Amazon" },
  { symbol: "MSFT", name: "Microsoft" },
  { symbol: "META", name: "Meta" },
  { symbol: "SPY", name: "S&P 500 ETF" },
  { symbol: "QQQ", name: "NASDAQ ETF" },
  { symbol: "005930.KS", name: "삼성전자" },
  { symbol: "005380.KS", name: "현대자동차" },
  { symbol: "035420.KS", name: "NAVER" },
];

const SEARCH_QUOTE_LIMIT = 100;

function getTickerAssetType(category: TickerMeta["category"]): AssetLogoType {
  if (category.includes("etf")) return "etf";
  if (category === "crypto") return "crypto";
  if (category.includes("stock")) return "stock";
  return "other";
}

function formatQuotePrice(quote: Quote) {
  if (quote.currency === "KRW") {
    return `${Math.round(quote.price).toLocaleString("ko-KR")}원`;
  }

  return `$${quote.price.toLocaleString("en-US", {
    minimumFractionDigits: quote.price >= 100 ? 0 : 2,
    maximumFractionDigits: quote.price >= 100 ? 2 : 2,
  })}`;
}

function QuoteValue({ quote, loading }: { quote?: Quote; loading: boolean }) {
  if (!quote && loading) {
    return <div className="h-9 w-20 animate-pulse rounded-md bg-card" />;
  }

  if (!quote) return null;

  const isUp = quote.changePercent >= 0;

  return (
    <div className="shrink-0 text-right">
      <p className="text-sm font-bold tabular-nums text-primary">{formatQuotePrice(quote)}</p>
      <p className={`mt-0.5 text-xs font-bold tabular-nums ${isUp ? "text-[#F04452]" : "text-[#3182F6]"}`}>
        {isUp ? "+" : ""}
        {quote.changePercent.toFixed(2)}%
      </p>
    </div>
  );
}

export default function SearchPage() {
  const [tickers, setTickers] = useState<TickerMeta[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [watchedSymbols, setWatchedSymbols] = useState<Set<string>>(new Set());
  const [watchlistPending, setWatchlistPending] = useState<string | null>(null);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    loadTickerIndex()
      .then((data) => setTickers(data))
      .catch(() => setError("종목 목록을 불러오지 못했습니다."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query.trim()), 180);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    let cancelled = false;

    supabase.auth.getUser().then(async ({ data }) => {
      if (cancelled) return;

      setUserId(data.user?.id ?? null);
      if (!data.user) return;

      const { data: watchlist } = await supabase
        .from("watchlist")
        .select("symbol")
        .eq("user_id", data.user.id);

      if (!cancelled) {
        setWatchedSymbols(new Set((watchlist ?? []).map((item) => String(item.symbol).toUpperCase())));
      }
    });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null);
      if (!session?.user) {
        setWatchedSymbols(new Set());
      }
    });

    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [supabase]);

  const searcher = useMemo(() => createSearcher(tickers), [tickers]);
  const trimmedQuery = query.trim();
  const showPopular = trimmedQuery.length === 0;
  const results = useMemo(() => {
    if (!debouncedQuery) {
      const popular = new Set(popularTickers.map((ticker) => ticker.symbol));
      return tickers.filter((ticker) => popular.has(ticker.ticker)).slice(0, 12);
    }

    return searcher
      .search(debouncedQuery)
      .slice(0, 100)
      .map((result) => result.item);
  }, [debouncedQuery, searcher, tickers]);
  const quoteSymbols = useMemo(() => {
    const symbols = showPopular ? popularTickers.map((ticker) => ticker.symbol) : [];

    if (debouncedQuery && results.length <= SEARCH_QUOTE_LIMIT) {
      symbols.push(...results.slice(0, SEARCH_QUOTE_LIMIT).map((ticker) => ticker.ticker));
    }

    return Array.from(new Set(symbols)).slice(0, 100);
  }, [debouncedQuery, results, showPopular]);
  const { quotes, loading: quotesLoading } = useQuotes(quoteSymbols, 60_000);

  async function toggleWatchlist(symbol: string) {
    if (!userId) return;

    const normalized = symbol.toUpperCase();
    const isWatched = watchedSymbols.has(normalized);
    setWatchlistPending(normalized);

    if (isWatched) {
      const { error: deleteError } = await supabase
        .from("watchlist")
        .delete()
        .eq("user_id", userId)
        .eq("symbol", normalized);

      if (!deleteError) {
        setWatchedSymbols((current) => {
          const next = new Set(current);
          next.delete(normalized);
          return next;
        });
      }
    } else {
      const { error: insertError } = await supabase
        .from("watchlist")
        .insert({ user_id: userId, symbol: normalized });

      if (!insertError) {
        setWatchedSymbols((current) => new Set(current).add(normalized));
      }
    }

    setWatchlistPending(null);
  }

  function WatchHeart({ symbol }: { symbol: string }) {
    if (!userId) return null;

    const normalized = symbol.toUpperCase();
    const watched = watchedSymbols.has(normalized);

    return (
      <button
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          toggleWatchlist(normalized);
        }}
        disabled={watchlistPending === normalized}
        aria-label={watched ? "관심종목 해제" : "관심종목 추가"}
        className="mr-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base transition hover:bg-card disabled:opacity-60"
      >
        <span aria-hidden="true">{watched ? "❤️" : "🤍"}</span>
      </button>
    );
  }

  return (
    <div className="grid gap-6 py-4 sm:py-8">
      <section className="grid gap-3">
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-primary sm:text-[40px]">
          종목 검색
        </h1>
        <p className="text-base text-secondary">
          종목 정보를 확인하고 상세 페이지에서 시뮬레이션으로 이어가세요.
        </p>
      </section>

      <Card rounded="2xl" padding="lg">
        <label htmlFor="assetSearch" className="text-sm font-semibold text-primary">
          종목명 또는 티커
        </label>
        <input
          id="assetSearch"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="예: AAPL, 애플, 삼성전자"
          className="mt-2 h-12 w-full rounded-md border border-border bg-card px-4 text-base text-primary outline-none transition placeholder:text-secondary focus:ring-2 focus:ring-brand/30"
        />

        {showPopular ? (
          <section className="mt-5">
            <h2 className="mb-3 text-base font-semibold text-primary">인기 종목</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {popularTickers.map((ticker) => (
                <div
                  key={ticker.symbol}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-lg bg-card-subtle px-3 py-3 transition hover:bg-brand-bg focus:outline-none focus:ring-2 focus:ring-brand/35"
                >
                  <Link
                    href={`/asset/${encodeURIComponent(ticker.symbol)}`}
                    className="flex min-w-0 flex-1 items-center gap-2 focus:outline-none"
                  >
                    <StockLogo symbol={ticker.symbol} name={ticker.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-primary">{ticker.name}</p>
                      <p className="mt-0.5 truncate text-xs text-secondary">{ticker.symbol}</p>
                    </div>
                  </Link>
                  <WatchHeart symbol={ticker.symbol} />
                  <QuoteValue quote={quotes.get(ticker.symbol)} loading={quotesLoading} />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {!showPopular ? (
          <>
            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-secondary">검색 결과</p>
              <Link
                href={`/request${trimmedQuery ? `?ticker=${encodeURIComponent(trimmedQuery)}` : ""}`}
                className="text-sm font-bold text-brand transition hover:text-brand-dark"
              >
                종목 추가 요청 →
              </Link>
            </div>

            {!debouncedQuery || loading ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 6 }, (_, index) => (
                  <div
                    key={index}
                    className="h-[104px] animate-pulse rounded-xl bg-card-subtle"
                  />
                ))}
              </div>
            ) : error ? (
              <div className="mt-4 rounded-xl bg-card-subtle p-5 text-sm text-secondary">
                {error}
              </div>
            ) : results.length === 0 ? (
              <div className="mt-4 rounded-xl bg-card-subtle p-6 text-center">
                <p className="text-sm text-secondary">
                  &quot;{debouncedQuery}&quot;에 대한 검색 결과가 없습니다.
                </p>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {results.map((ticker) => (
                  <div
                    key={ticker.ticker}
                    className="rounded-xl bg-card-subtle p-4 transition hover:bg-brand-bg focus:outline-none focus:ring-2 focus:ring-brand/35"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/asset/${encodeURIComponent(ticker.ticker)}`}
                        className="flex min-w-0 flex-1 items-start gap-3 focus:outline-none"
                      >
                        <StockLogo
                          symbol={ticker.ticker}
                          name={ticker.name_ko || ticker.name}
                          assetType={getTickerAssetType(ticker.category)}
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-primary">{ticker.name_ko || ticker.name}</p>
                          <p className="mt-1 truncate text-sm text-secondary">
                            {ticker.ticker}
                          </p>
                          <p className="mt-1 truncate text-xs text-secondary">
                            {ticker.name}
                          </p>
                        </div>
                      </Link>
                      <div className="flex shrink-0 items-start gap-1">
                        <WatchHeart symbol={ticker.ticker} />
                        {results.length <= SEARCH_QUOTE_LIMIT ? (
                          <QuoteValue quote={quotes.get(ticker.ticker)} loading={quotesLoading} />
                        ) : (
                          <Badge variant="neutral">{ticker.exchange}</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {results.length > SEARCH_QUOTE_LIMIT ? (
                  <div className="rounded-xl bg-card-subtle p-4 text-sm font-semibold text-secondary sm:col-span-2">
                    검색 결과가 많아 가격 표시는 생략했습니다. 종목명이나 티커를 더 구체적으로 입력해 주세요.
                  </div>
                ) : null}
              </div>
            )}
          </>
        ) : null}
      </Card>

      <Card rounded="2xl" className="bg-card-subtle">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-base font-bold text-primary">찾는 종목이 없나요?</p>
            <p className="mt-1 text-sm text-secondary">
              티커를 알려주시면 데이터 추가 가능 여부를 확인합니다.
            </p>
          </div>
          <Button href="/request" variant="ghost">
            종목 추가 요청 →
          </Button>
        </div>
      </Card>
    </div>
  );
}
