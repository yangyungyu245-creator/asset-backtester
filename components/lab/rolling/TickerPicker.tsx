"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { loadTickerIndex, type TickerMeta } from "@/lib/data/tickerIndex";
import { createSearcher } from "@/lib/data/tickerSearch";

export type Preset = { ticker: string; label: string };

/**
 * 종목 하나를 고르는 입력. 빠른 선택 칩 + 이름/티커 검색.
 * 목록은 처음 검색칸을 눌렀을 때 /data/index.json에서 한 번만 받는다.
 */
export function TickerPicker({ label, value, onChange, presets, hint }: { label: string; value: string; onChange: (ticker: string) => void; presets: Preset[]; hint?: string }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState<TickerMeta[] | null>(null);
  const [error, setError] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const ensureIndex = () => {
    if (index || error) return;
    loadTickerIndex()
      .then(setIndex)
      .catch(() => setError(true));
  };

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const searcher = useMemo(() => (index ? createSearcher(index) : null), [index]);
  const results = useMemo(() => {
    const q = query.trim();
    if (!searcher || !q) return [];
    return searcher.search(q, { limit: 8 }).map((r) => r.item);
  }, [searcher, query]);

  const pick = (ticker: string) => {
    onChange(ticker);
    setQuery("");
    setOpen(false);
  };

  return (
    <div ref={box} className="grid min-w-0 gap-2">
      <span className="text-[13px] font-medium text-secondary">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button
            key={p.ticker}
            type="button"
            onClick={() => pick(p.ticker)}
            aria-pressed={value === p.ticker}
            className={`rounded-full px-3 py-1.5 text-[13px] transition ${
              value === p.ticker ? "bg-primary font-semibold text-page" : "border border-border-strong text-secondary hover:text-primary"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="relative">
        <input
          type="search"
          value={query}
          onFocus={() => {
            ensureIndex();
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="다른 종목 검색 (이름 또는 티커)"
          aria-label={`${label} 검색`}
          className="h-12 w-full min-w-0 rounded-xl border border-border-strong bg-card px-4 text-[16px] text-primary outline-none transition placeholder:text-secondary focus:border-shape-orange focus:bg-card"
        />
        {open && query.trim() ? (
          <ul className="absolute left-0 right-0 top-[52px] z-20 max-h-72 overflow-y-auto rounded-xl border border-border-strong bg-card p-1 shadow-medium">
            {error ? <li className="px-3 py-2 text-[13px] text-secondary">종목 목록을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.</li> : null}
            {!error && !index ? <li className="px-3 py-2 text-[13px] text-secondary">목록을 불러오는 중…</li> : null}
            {index && results.length === 0 ? <li className="px-3 py-2 text-[13px] text-secondary">찾는 종목이 목록에 없어요.</li> : null}
            {results.map((t) => (
              <li key={t.ticker}>
                <button type="button" onClick={() => pick(t.ticker)} className="flex w-full min-w-0 items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-card-subtle">
                  <span className="min-w-0 truncate text-[14px] text-primary">{t.name_ko || t.name}</span>
                  <span className="shrink-0 text-[12px] tabular-nums text-secondary">{t.ticker}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {hint ? <span className="text-[11px] leading-4 text-secondary">{hint}</span> : null}
    </div>
  );
}
