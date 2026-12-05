"use client";

import { useEffect, useMemo, useState } from "react";
import { loadFxData, type FxData } from "@/lib/data/fxLoader";
import { loadTickerData } from "@/lib/data/priceLoader";
import { loadTickerIndex, type TickerMeta } from "@/lib/data/tickerIndex";
import { cleanPrices, resolveStartDate, simulateAfterTax, type AfterTaxResult } from "@/lib/engine/aftertax";
import type { TickerData } from "@/lib/simulation/types";
import {
  ASSET_KIND_LABEL,
  ASSET_KIND_NOTE,
  RULES_CHECKED_ON,
  RULES_TAX_YEAR,
  defaultTaxParams,
  guessAssetKind,
  type AssetKind,
  type TaxParams,
} from "@/lib/tax/rules";
import { AfterTaxResultView } from "@/components/lab/aftertax/AfterTaxResultView";
import { TickerPicker } from "@/components/lab/aftertax/TickerPicker";
import { dotDate } from "@/components/lab/aftertax/format";

const PERIODS: { label: string; years: number | null }[] = [
  { label: "1년", years: 1 },
  { label: "3년", years: 3 },
  { label: "5년", years: 5 },
  { label: "10년", years: 10 },
  { label: "전체", years: null },
];
const KINDS: AssetKind[] = ["foreign", "kr_stock", "kr_equity_etf", "kr_other_etf", "untaxed"];
const FX_CURRENCIES = ["USD", "JPY", "EUR"];

/**
 * 수수료·스프레드 기본값은 "우대 없는 흔한 수준"의 예시이고 제도 값이 아니다. 증권사·이벤트마다 크게 다르므로 입력란으로 둔다.
 * 해외: 매매 0.25%, 환전 스프레드 1%. 국내: 매매 0.015%.
 */
function defaultCosts(kind: AssetKind, hasFx: boolean) {
  if (hasFx) return { feePct: 0.25, spreadPct: 1 };
  if (kind === "untaxed") return { feePct: 0.05, spreadPct: 0 };
  return { feePct: 0.015, spreadPct: 0 };
}

function Field({ label, value, onChange, suffix, step = 1, min = 0, max, hint }: { label: string; value: number; onChange: (v: number) => void; suffix: string; step?: number; min?: number; max?: number; hint?: string }) {
  return (
    <label className="grid min-w-0 gap-2">
      <span className="text-[13px] font-medium text-secondary">{label}</span>
      <span className="flex h-12 min-w-0 items-center rounded-xl border border-transparent bg-card-subtle px-4 transition focus-within:border-border-strong focus-within:bg-card">
        <input
          type="number"
          inputMode="decimal"
          value={Number.isFinite(value) ? value : 0}
          step={step}
          min={min}
          max={max}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange(Number.isFinite(v) ? Math.min(max ?? Infinity, Math.max(min, v)) : 0);
          }}
          className="min-w-0 flex-1 bg-transparent text-[16px] font-medium tabular-nums text-primary outline-none focus-visible:outline-none"
        />
        <span className="ml-2 shrink-0 text-[14px] text-secondary">{suffix}</span>
      </span>
      {hint ? <span className="text-[11px] leading-4 text-secondary">{hint}</span> : null}
    </label>
  );
}

export function AfterTaxLab() {
  const [tickers, setTickers] = useState<TickerMeta[]>([]);
  const [ticker, setTicker] = useState("QQQ");
  const [data, setData] = useState<TickerData | null>(null);
  const [fx, setFx] = useState<FxData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [years, setYears] = useState<number | null>(10);
  const [initialMan, setInitialMan] = useState(1000);
  const [monthlyMan, setMonthlyMan] = useState(0);
  const [feePct, setFeePct] = useState(0.25);
  const [spreadPct, setSpreadPct] = useState(1);
  const [kind, setKind] = useState<AssetKind>("foreign");
  const [tax, setTax] = useState<TaxParams>(defaultTaxParams("foreign"));
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    // 주소의 ?t=티커 로 바로 열 수 있게 한다.
    const fromUrl = new URLSearchParams(window.location.search).get("t");
    if (fromUrl) setTicker(fromUrl.trim().toUpperCase());
    loadTickerIndex()
      .then(setTickers)
      .catch(() => setTickers([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setData(null);
    (async () => {
      try {
        const d = await loadTickerData(ticker);
        const needFx = FX_CURRENCIES.indexOf(d.currency) >= 0;
        if (!needFx && d.currency !== "KRW") throw new Error(`${d.currency} 환율 데이터가 없어 원화로 바꿀 수 없습니다.`);
        const f = needFx ? await loadFxData(d.currency as "USD" | "JPY" | "EUR") : null;
        if (cancelled) return;
        const guessed = guessAssetKind({ ticker: d.ticker, category: d.category, currency: d.currency, name_ko: d.name_ko, name: d.name });
        const costs = defaultCosts(guessed, needFx);
        setData(d);
        setFx(f);
        setKind(guessed);
        setTax(defaultTaxParams(guessed, d.currency));
        setFeePct(costs.feePct);
        setSpreadPct(costs.spreadPct);
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : "데이터를 불러오지 못했습니다.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ticker]);

  const fxStart = fx ? fx.rates[0][0] : null;
  // 야후 원본에 0 이하 가격이 섞인 종목이 있어 먼저 걸러 낸다.
  const prices = useMemo(() => (data ? cleanPrices(data.prices) : []), [data]);
  const available = useMemo(() => PERIODS.map((p) => (prices.length > 1 ? resolveStartDate(prices, p.years, fxStart) : null)), [prices, fxStart]);

  // 고른 기간을 이 종목이 못 채우면 "전체"로 내린다.
  useEffect(() => {
    if (!data) return;
    const i = PERIODS.findIndex((p) => p.years === years);
    if (i >= 0 && available[i] == null) setYears(null);
  }, [data, available, years]);

  const computed = useMemo<{ result: AfterTaxResult | null; error: string | null }>(() => {
    if (!data || prices.length < 2) return { result: null, error: null };
    const startDate = resolveStartDate(prices, years, fxStart);
    if (!startDate) return { result: null, error: null };
    try {
      const result = simulateAfterTax({
        prices: data.prices,
        dividends: data.dividends ?? [],
        fx: fx ? fx.rates : null,
        startDate,
        endDate: prices[prices.length - 1][0],
        initialKrw: initialMan * 10_000,
        monthlyKrw: monthlyMan * 10_000,
        feeRate: feePct / 100,
        fxSpreadRate: spreadPct / 100,
        tax,
      });
      return { result, error: null };
    } catch (e) {
      return { result: null, error: e instanceof Error ? e.message : "계산하지 못했습니다." };
    }
  }, [data, prices, fx, fxStart, years, initialMan, monthlyMan, feePct, spreadPct, tax]);

  const changeKind = (k: AssetKind) => {
    setKind(k);
    setTax(defaultTaxParams(k, data ? data.currency : undefined));
  };
  const setTaxField = (key: keyof TaxParams, scale: number) => (v: number) => setTax((prev) => ({ ...prev, [key]: v / scale }));
  const name = data ? data.name_ko || data.name : ticker;
  const round = (v: number, d: number) => Number(v.toFixed(d));

  return (
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <div className="grid min-w-0 gap-6 rounded-[24px] border border-border bg-card p-5 sm:p-7">
        <TickerPicker tickers={tickers} selected={ticker} onSelect={setTicker} />

        <div className="grid min-w-0 gap-2">
          <span className="text-[13px] font-medium text-secondary">기간</span>
          <div className="flex min-w-0 rounded-full bg-card-subtle p-1">
            {PERIODS.map((p, i) => {
              const ok = !data || available[i] != null;
              const on = p.years === years;
              return (
                <button
                  key={p.label}
                  type="button"
                  disabled={!ok}
                  onClick={() => setYears(p.years)}
                  className={`h-9 min-w-0 flex-1 rounded-full text-[13px] transition ${on ? "bg-primary font-semibold text-page" : "text-secondary hover:text-primary"} disabled:opacity-30`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          {data ? (
            <p className="text-[11px] leading-4 text-secondary">
              가격 데이터 {prices.length ? dotDate(prices[0][0]) : "—"}부터{fxStart ? `, 환율 데이터 ${dotDate(fxStart)}부터` : ""}. 기간이 모자란 단추는 꺼져 있습니다.
            </p>
          ) : null}
        </div>

        <div className="grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <Field label="처음에 넣는 돈" value={initialMan} onChange={setInitialMan} suffix="만원" step={100} hint="거치식(한 번에 넣기)" />
          <Field label="매달 넣는 돈" value={monthlyMan} onChange={setMonthlyMan} suffix="만원" step={10} hint="적립식. 매달 첫 거래일에 삽니다" />
          <Field label="매매 수수료" value={feePct} onChange={setFeePct} suffix="%" step={0.01} max={5} hint="살 때·팔 때 각각. 증권사마다 다릅니다" />
          {fx ? <Field label="환전 스프레드" value={spreadPct} onChange={setSpreadPct} suffix="%" step={0.05} max={5} hint="기준환율보다 비싸게 사고 싸게 파는 폭" /> : null}
        </div>

        <div className="grid min-w-0 gap-2">
          <label htmlFor="aftertaxKind" className="text-[13px] font-medium text-secondary">
            세금 유형
          </label>
          <select
            id="aftertaxKind"
            value={kind}
            onChange={(e) => changeKind(e.target.value as AssetKind)}
            className="h-12 w-full min-w-0 rounded-xl border border-transparent bg-card-subtle px-3 text-[15px] text-primary outline-none focus:border-border-strong focus-visible:outline-none"
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {ASSET_KIND_LABEL[k]}
              </option>
            ))}
          </select>
          <p className="text-[12px] leading-5 text-secondary">{ASSET_KIND_NOTE[kind]} 종목 이름으로 짐작한 값이니 다르면 바꿔 주세요.</p>
          {data && data.currency === "JPY" ? (
            <p className="text-[12px] leading-5 text-secondary">
              일본 상장 주식의 배당은 일본에서 15.315%를 뗍니다(일본 국세청, 2026년 4월 1일 기준 법령). 한·일 조세조약의 한도는 15%이지만 신고서를 낸 경우에만
              적용됩니다. 국내 증권사 계좌에서 실제로 어느 쪽이 적용되는지는 확인하지 못해 15.315%를 넣어 두었습니다. 아래에서 직접 바꿀 수 있습니다.
            </p>
          ) : null}
          <button type="button" onClick={() => setShowRules((v) => !v)} className="justify-self-start text-[13px] font-medium text-primary underline decoration-border-strong underline-offset-4">
            {showRules ? "세금 규칙 접기" : "세금 규칙 직접 바꾸기"}
          </button>
          {showRules ? (
            <div className="grid min-w-0 gap-4 rounded-2xl bg-card-subtle p-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Field label="매도 차익 세율" value={round(tax.capitalGainsRate * 100, 2)} onChange={setTaxField("capitalGainsRate", 100)} suffix="%" step={0.1} max={60} />
              <Field label="매도 차익 공제" value={round(tax.capitalGainsDeductionKrw / 10_000, 0)} onChange={setTaxField("capitalGainsDeductionKrw", 1 / 10_000)} suffix="만원" step={10} />
              <Field label="배당 세율" value={round(tax.dividendTaxRate * 100, 3)} onChange={setTaxField("dividendTaxRate", 100)} suffix="%" step={0.1} max={60} />
              <Field label="증권거래세" value={round(tax.transactionTaxRate * 100, 3)} onChange={setTaxField("transactionTaxRate", 100)} suffix="%" step={0.01} max={5} />
              <p className="text-[11px] leading-5 text-secondary sm:col-span-2 lg:col-span-1 xl:col-span-2">
                기본값은 {RULES_TAX_YEAR}년 귀속 기준이며 {dotDate(RULES_CHECKED_ON)}에 확인했습니다. 제도가 바뀌었으면 여기서 고쳐 쓰세요.
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="min-w-0">
        {loadError ? (
          <div className="rounded-[24px] border border-border bg-card p-8 text-center">
            <p className="text-[18px] font-medium text-primary">이 종목은 지금 계산할 수 없어요</p>
            <p className="mt-2 text-[13px] text-secondary">{loadError}</p>
            <button type="button" onClick={() => setTicker("QQQ")} className="mt-5 h-11 rounded-full bg-primary px-6 text-[14px] font-semibold text-page transition hover:opacity-85">
              QQQ로 돌아가기
            </button>
          </div>
        ) : computed.error ? (
          <div className="rounded-[24px] border border-border bg-card p-8 text-center">
            <p className="text-[18px] font-medium text-primary">입력값을 다시 확인해 주세요</p>
            <p className="mt-2 text-[13px] text-secondary">{computed.error}</p>
          </div>
        ) : computed.result && data ? (
          <AfterTaxResultView r={computed.result} name={name} currency={data.currency} kind={kind} tax={tax} />
        ) : (
          <div className="grid gap-4" aria-busy="true">
            <div className="h-40 animate-pulse rounded-[24px] bg-card-subtle" />
            <div className="h-64 animate-pulse rounded-[24px] bg-card-subtle" />
          </div>
        )}
      </div>
    </div>
  );
}
