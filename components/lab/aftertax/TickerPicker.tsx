"use client";

import { useEffect, useMemo, useState } from "react";
import type { TickerMeta } from "@/lib/data/tickerIndex";
import { createSearcher } from "@/lib/data/tickerSearch";

const POPULAR = ["QQQ", "SPY", "SCHD", "AAPL", "NVDA", "005930.KS", "069500.KS", "360750.KS", "379810.KS", "BTC-USD"];

/** 종목 검색. 기존 검색기(lib/data/tickerSearch)를 그대로 쓴다. 하나만 고른다. */
export function TickerPicker({ tickers, selected, onSelect }: { tickers: TickerMeta[]; selected: string; onSelect: (ticker: string) => void }) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const searcher = useMemo(() => createSearcher(tickers), [tickers]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 180);
    return () => window.clearTimeout(id);
  }, [query]);

  const results = useMemo(() => {
    if (!debounced) return [];
    return searcher
      .search(debounced)
      .slice(0, 8)
      .map((r) => r.item);
  }, [debounced, searcher]);

  const popular = useMemo(() => {
    const byTicker: Record<string, TickerMeta> = {};
    tickers.forEach((t) => {
      byTicker[t.ticker] = t;
    });
    return POPULAR.map((p) => byTicker[p]).filter(Boolean);
  }, [tickers]);

  const current = tickers.find((t) => t.ticker === selected);

  return (
    <div className="grid min-w-0 gap-3">
      <label htmlFor="aftertaxTicker" className="text-[13px] font-medium text-secondary">
        종목
      </label>
      <input
        id="aftertaxTicker"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="종목명이나 티커 — 애플, QQQ, 삼성전자"
        autoComplete="off"
        className="h-12 w-full min-w-0 rounded-xl border border-border-strong bg-card px-4 text-[16px] text-primary outline-none transition placeholder:text-secondary focus:border-shape-orange focus:bg-card focus-visible:outline-none"
      />
      {debounced ? (
        <ul className="grid gap-0.5 rounded-xl border border-border-strong bg-card p-1">
          {results.length === 0 ? <li className="px-3 py-3 text-[13px] text-secondary">&quot;{debounced}&quot;에 맞는 종목을 찾지 못했어요.</li> : null}
          {results.map((t) => (
            <li key={t.ticker}>
              <button
                type="button"
                onClick={() => {
                  onSelect(t.ticker);
                  setQuery("");
                }}
                className="flex w-full min-w-0 items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-card-subtle"
              >
                <span className="min-w-0 truncate text-[14px] font-medium text-primary">{t.name_ko || t.name}</span>
                <span className="shrink-0 text-[12px] tabular-nums text-secondary">{t.ticker}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {popular.map((t) => (
            <button
              key={t.ticker}
              type="button"
              onClick={() => onSelect(t.ticker)}
              className={`max-w-full truncate rounded-full border px-3 py-1.5 text-[12px] transition ${
                t.ticker === selected ? "border-transparent bg-primary font-semibold text-page" : "border-border text-secondary hover:text-primary"
              }`}
            >
              {t.name_ko || t.ticker}
            </button>
          ))}
        </div>
      )}
      <p className="min-w-0 truncate text-[13px] text-secondary">
        선택한 종목 <span className="font-medium text-primary">{current ? current.name_ko || current.name : selected}</span>{" "}
        <span className="tabular-nums">· {selected}</span>
      </p>
    </div>
  );
}
