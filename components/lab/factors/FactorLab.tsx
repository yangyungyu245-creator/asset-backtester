"use client";

import { useEffect, useMemo, useState } from "react";
import { loadTickerData } from "@/lib/data/priceLoader";
import { loadTickerIndex, type TickerMeta } from "@/lib/data/tickerIndex";
import { createSearcher } from "@/lib/data/tickerSearch";
import {
  MIN_OBSERVATIONS,
  MODEL_FACTORS,
  monthIndex,
  monthlyReturnsFromPrices,
  portfolioMonthlyReturns,
  runFactorRegression,
  type FactorFile,
  type FactorModel,
  type MonthlyReturn,
} from "@/lib/lab/factor";
import { BetaTable } from "@/components/lab/factors/BetaTable";
import { Waterfall, type WaterfallItem } from "@/components/lab/factors/Waterfall";
import { FACTOR_INFO, MODEL_LABEL, monthLabel, signedPct, toneClass } from "@/components/lab/factors/factorInfo";

/**
 * 수익의 출처 분해 화면. 계산은 전부 lib/lab/factor.ts 의 순수 함수가 하고, 여기서는 고르고 보여 주기만 한다.
 * 요인이 미국 시장·달러 기준이므로 미국 상장 종목(us_stock, us_etf)만 고를 수 있다.
 */
type Mode = "single" | "portfolio";
type Preset = "3y" | "5y" | "10y" | "max" | "custom";
type Holding = { ticker: string; weight: number };
type View = "cumulative" | "average";

const SUPPORTED: TickerMeta["category"][] = ["us_stock", "us_etf"];
const MAX_HOLDINGS = 5;
const QUICK = ["SPY", "QQQ", "SCHD", "VTI", "NVDA", "AAPL", "BRK-B", "KO"];
const PRESETS: { key: Preset; label: string; months: number | null }[] = [
  { key: "3y", label: "3년", months: 36 },
  { key: "5y", label: "5년", months: 60 },
  { key: "10y", label: "10년", months: 120 },
  { key: "max", label: "전체", months: null },
  { key: "custom", label: "직접", months: null },
];

const isSupported = (t: TickerMeta) => SUPPORTED.indexOf(t.category) >= 0;

function blockReason(t: TickerMeta): string {
  if (t.category === "crypto") return "코인 미지원";
  if (t.category === "kr_stock" || t.category === "kr_etf") return "한국 종목 미지원";
  return "미국 상장만 지원";
}

function shiftMonth(month: string, delta: number): string {
  const idx = monthIndex(month) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

function Segment<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { key: T; label: string }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap rounded-none bg-card-subtle p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={`h-9 rounded-full px-4 text-[13px] font-medium transition ${value === o.key ? "bg-primary text-page" : "text-secondary hover:text-primary"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function FactorLab() {
  const [index, setIndex] = useState<TickerMeta[]>([]);
  const [factors, setFactors] = useState<FactorFile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [series, setSeries] = useState<Record<string, MonthlyReturn[]>>({});

  const [mode, setMode] = useState<Mode>("single");
  const [holdings, setHoldings] = useState<Holding[]>([{ ticker: "QQQ", weight: 100 }]);
  const [model, setModel] = useState<FactorModel>("ff5mom");
  const [preset, setPreset] = useState<Preset>("10y");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [view, setView] = useState<View>("cumulative");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let alive = true;
    loadTickerIndex()
      .then((t) => alive && setIndex(t))
      .catch(() => alive && setLoadError("종목 목록을 불러오지 못했습니다. 잠시 후 새로고침해 주세요."));
    fetch("/data/_factors.json")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((j: FactorFile) => alive && setFactors(j))
      .catch(() => alive && setLoadError("요인 자료를 불러오지 못했습니다. 잠시 후 새로고침해 주세요."));
    return () => {
      alive = false;
    };
  }, []);

  const active = mode === "single" ? holdings.slice(0, 1) : holdings;
  const activeKey = active.map((h) => h.ticker).join(",");

  useEffect(() => {
    let alive = true;
    activeKey
      .split(",")
      .filter((t) => t && !series[t])
      .forEach((t) => {
        loadTickerData(t)
          .then((d) => {
            if (alive) setSeries((prev) => ({ ...prev, [t]: monthlyReturnsFromPrices(d.prices as [string, number][]) }));
          })
          .catch(() => alive && setLoadError(`${t} 가격 자료를 불러오지 못했습니다.`));
      });
    return () => {
      alive = false;
    };
    // series 는 일부러 의존성에서 뺐다: 받아 온 뒤 다시 돌 필요가 없다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey]);

  const metaOf = useMemo(() => {
    const m: Record<string, TickerMeta> = {};
    for (let i = 0; i < index.length; i += 1) m[index[i].ticker] = index[i];
    return m;
  }, [index]);
  const searcher = useMemo(() => createSearcher(index), [index]);
  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return searcher
      .search(q)
      .slice(0, 8)
      .map((r) => r.item);
  }, [query, searcher]);

  const ready = active.length > 0 && active.every((h) => series[h.ticker]);
  const weightSum = active.reduce((a, h) => a + (h.weight > 0 ? h.weight : 0), 0);

  /** 자산(포트폴리오) 월수익률 중 요인 자료와 겹치는 구간 */
  const returns = useMemo(() => {
    if (!ready || !factors) return [];
    const raw =
      active.length === 1
        ? series[active[0].ticker]
        : portfolioMonthlyReturns(
            active.map((h) => series[h.ticker]),
            active.map((h) => Math.max(0, h.weight)),
          );
    return raw.filter((r) => r.month >= factors.start_month && r.month <= factors.end_month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, factors, activeKey, series, holdings]);

  const availStart = returns.length ? returns[0].month : "";
  const availEnd = returns.length ? returns[returns.length - 1].month : "";

  const range = useMemo(() => {
    if (!availEnd) return { start: "", end: "" };
    if (preset === "custom") {
      const s = customStart && customStart > availStart ? customStart : availStart;
      const e = customEnd && customEnd < availEnd ? customEnd : availEnd;
      return { start: s, end: e };
    }
    const p = PRESETS.filter((x) => x.key === preset)[0];
    if (!p.months) return { start: availStart, end: availEnd };
    const s = shiftMonth(availEnd, -(p.months - 1));
    return { start: s > availStart ? s : availStart, end: availEnd };
  }, [preset, customStart, customEnd, availStart, availEnd]);

  const result = useMemo(() => {
    if (!factors || returns.length === 0 || !range.end) return null;
    if (mode === "portfolio" && (active.length < 2 || !(weightSum > 0))) return null;
    return runFactorRegression({ returns, factorRows: factors.rows, model, startMonth: range.start, endMonth: range.end });
  }, [factors, returns, range, model, mode, active.length, weightSum]);

  const addTicker = (t: TickerMeta) => {
    if (!isSupported(t)) return;
    setQuery("");
    if (mode === "single") {
      setHoldings((prev) => [{ ticker: t.ticker, weight: 100 }, ...prev.slice(1).filter((h) => h.ticker !== t.ticker)]);
      return;
    }
    setHoldings((prev) => {
      if (prev.some((h) => h.ticker === t.ticker) || prev.length >= MAX_HOLDINGS) return prev;
      const next = [...prev, { ticker: t.ticker, weight: 0 }];
      const even = Math.round(1000 / next.length) / 10;
      return next.map((h) => ({ ...h, weight: even }));
    });
  };
  const switchMode = (m: Mode) => {
    setMode(m);
    if (m === "portfolio" && holdings.length < 2) {
      const second = holdings[0].ticker === "SCHD" ? "QQQ" : "SCHD";
      setHoldings([
        { ticker: holdings[0].ticker, weight: 50 },
        { ticker: second, weight: 50 },
      ]);
    }
  };

  const title = active.map((h) => (mode === "portfolio" ? `${h.ticker} ${weightSum > 0 ? Math.round((Math.max(0, h.weight) / weightSum) * 100) : 0}%` : metaOf[h.ticker]?.name_ko || h.ticker)).join(" · ");

  const waterfall = useMemo(() => {
    if (!result || !result.ok) return null;
    const src = view === "cumulative" ? result.decomposition : result.average;
    const items: WaterfallItem[] = [{ label: "무위험", sub: "RF", value: src.riskFree }];
    src.factors.forEach((f, i) => {
      items.push({ label: FACTOR_INFO[f.key].name, sub: FACTOR_INFO[f.key].en, value: f.value, dim: !result.factors[i].significant });
    });
    items.push({ label: "알파", sub: "Alpha", value: src.alpha, dim: !result.alpha.significant });
    if (view === "cumulative") items.push({ label: "복리 차이", sub: "잔차", value: result.decomposition.residual });
    return { items, total: src.total };
  }, [result, view]);

  const inputCls =
    "h-12 w-full min-w-0 rounded-xl border border-border-strong bg-card px-4 text-[16px] text-primary outline-none transition placeholder:text-secondary focus:border-shape-orange focus:bg-card";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      {/* ---------- 입력 ---------- */}
      <div className="grid min-w-0 gap-6 rounded-none border border-border-strong bg-card p-5 sm:p-7">
        <div className="grid gap-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">01 대상</p>
          <Segment
            label="분석 대상"
            value={mode}
            onChange={switchMode}
            options={[
              { key: "single", label: "종목 하나" },
              { key: "portfolio", label: "포트폴리오" },
            ]}
          />
          <div className="relative min-w-0">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === "single" ? "종목 바꾸기 — 이름이나 티커" : "종목 추가 — 이름이나 티커"}
              aria-label="종목 검색"
              className={inputCls}
            />
            {results.length > 0 ? (
              <ul className="absolute inset-x-0 top-[52px] z-20 max-h-80 overflow-auto rounded-xl border border-border-strong bg-card p-1 shadow-medium">
                {results.map((t) => {
                  const ok = isSupported(t);
                  const full = mode === "portfolio" && holdings.length >= MAX_HOLDINGS;
                  return (
                    <li key={t.ticker}>
                      <button
                        type="button"
                        disabled={!ok || full}
                        onClick={() => addTicker(t)}
                        className={`flex w-full min-w-0 items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left ${ok && !full ? "hover:bg-card-subtle" : "cursor-not-allowed opacity-45"}`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] font-medium text-primary">{t.name_ko || t.name}</span>
                          <span className="block truncate text-[12px] text-secondary">{t.ticker}</span>
                        </span>
                        {!ok ? <span className="shrink-0 rounded-full border border-border-strong px-2 py-0.5 text-[11px] text-secondary">{blockReason(t)}</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK.filter((t) => metaOf[t] && isSupported(metaOf[t])).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => addTicker(metaOf[t])}
                className="rounded-full border border-border-strong px-3 py-1 text-[12px] text-secondary transition hover:border-border-strong hover:text-primary"
              >
                {t}
              </button>
            ))}
          </div>

          <ul className="grid gap-2">
            {active.map((h) => (
              <li key={h.ticker} className="flex min-w-0 items-center gap-3 rounded-xl bg-card-subtle px-4 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-primary">{metaOf[h.ticker]?.name_ko || h.ticker}</span>
                  <span className="block truncate text-[12px] text-secondary">{h.ticker}</span>
                </span>
                {mode === "portfolio" ? (
                  <>
                    <label className="flex shrink-0 items-center gap-1">
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={100}
                        step={5}
                        value={Number.isFinite(h.weight) ? h.weight : 0}
                        aria-label={`${h.ticker} 비중`}
                        onChange={(e) => {
                          const v = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                          setHoldings((prev) => prev.map((x) => (x.ticker === h.ticker ? { ...x, weight: v } : x)));
                        }}
                        className="h-9 w-16 rounded-lg bg-card px-2 text-right text-[14px] tabular-nums text-primary outline-none"
                      />
                      <span className="text-[13px] text-secondary">%</span>
                    </label>
                    <button
                      type="button"
                      aria-label={`${h.ticker} 빼기`}
                      disabled={holdings.length <= 2}
                      onClick={() => setHoldings((prev) => prev.filter((x) => x.ticker !== h.ticker))}
                      className="shrink-0 rounded-full px-2 text-[16px] leading-none text-secondary hover:text-primary disabled:opacity-30"
                    >
                      ×
                    </button>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
          {mode === "portfolio" ? (
            <p className="text-[11px] leading-5 text-secondary">
              종목 2~{MAX_HOLDINGS}개. 매달 말 정해 둔 비중으로 되돌린다(리밸런싱)고 가정합니다. 비중 합계 {weightSum.toLocaleString("ko-KR")}%
              {Math.abs(weightSum - 100) > 0.05 ? " — 100%가 아니어서 같은 비율로 환산해 계산했습니다." : ""}
            </p>
          ) : null}
          <p className="text-[11px] leading-5 text-secondary">
            요인이 미국 시장·달러 기준이라 미국 상장 주식과 ETF만 고를 수 있습니다. 한국 종목과 코인은 같은 잣대로 잴 수 없어 막아 두었습니다.
          </p>
        </div>

        <div className="grid gap-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">02 기간</p>
          <Segment label="기간" value={preset} onChange={setPreset} options={PRESETS.map((p) => ({ key: p.key, label: p.label }))} />
          {preset === "custom" ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="grid min-w-0 gap-1.5">
                <span className="text-[13px] font-medium text-secondary">시작 월</span>
                <input type="month" value={customStart || range.start} min={availStart} max={availEnd} onChange={(e) => setCustomStart(e.target.value)} className={inputCls} />
              </label>
              <label className="grid min-w-0 gap-1.5">
                <span className="text-[13px] font-medium text-secondary">끝 월</span>
                <input type="month" value={customEnd || range.end} min={availStart} max={availEnd} onChange={(e) => setCustomEnd(e.target.value)} className={inputCls} />
              </label>
            </div>
          ) : null}
          <p className="text-[11px] leading-5 tabular-nums text-secondary">
            {availEnd
              ? `쓸 수 있는 자료 ${monthLabel(availStart)} ~ ${monthLabel(availEnd)}. 최소 ${MIN_OBSERVATIONS}개월이 필요합니다.`
              : "자료를 불러오는 중입니다."}
          </p>
        </div>

        <div className="grid gap-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">03 모형</p>
          <Segment label="요인 모형" value={model} onChange={setModel} options={(Object.keys(MODEL_LABEL) as FactorModel[]).map((k) => ({ key: k, label: MODEL_LABEL[k].label }))} />
          <p className="text-[11px] leading-5 text-secondary">
            {MODEL_FACTORS[model].map((k) => FACTOR_INFO[k].name).join(" · ")} — 요인을 늘릴수록 더 많이 설명하지만, 짧은 기간에서는 숫자가 불안정해집니다.
          </p>
        </div>
      </div>

      {/* ---------- 결과 ---------- */}
      <div className="grid min-w-0 gap-6" aria-live="polite">
        {loadError ? (
          <div className="rounded-none border border-border-strong bg-card p-6">
            <p className="text-[17px] font-medium text-primary">자료를 불러오지 못했어요</p>
            <p className="mt-2 text-[14px] text-secondary">{loadError}</p>
          </div>
        ) : !result ? (
          <div className="grid gap-3 rounded-none border border-border-strong bg-card p-6">
            {mode === "portfolio" && ready && (active.length < 2 || !(weightSum > 0)) ? (
              <p className="text-[14px] text-secondary">포트폴리오는 종목 2개 이상과 0보다 큰 비중이 필요합니다.</p>
            ) : (
              <>
                <div className="h-6 w-40 animate-pulse rounded-lg bg-card-subtle" />
                <div className="h-40 animate-pulse rounded-2xl bg-card-subtle" />
              </>
            )}
          </div>
        ) : !result.ok ? (
          <div className="rounded-none border border-border-strong bg-card p-6">
            <p className="text-[17px] font-medium text-primary">이 기간으로는 계산하지 않았어요</p>
            <p className="mt-2 text-[14px] leading-7 text-secondary">{result.reason} 기간을 늘리거나 더 오래 상장된 종목을 골라 주세요.</p>
          </div>
        ) : (
          <>
            <div className="surface min-w-0 rounded-none border border-border-strong p-5 shadow-medium sm:p-7">
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">Return attribution</p>
              <p className="mt-2 truncate text-[15px] font-medium text-primary">{title}</p>
              <p className="mt-1 text-[12px] tabular-nums text-secondary">
                {monthLabel(result.startMonth)} ~ {monthLabel(result.endMonth)} · {result.n}개월 · {MODEL_LABEL[result.model].label} · 달러 기준
                {result.skippedMonths > 0 ? ` · 자료 없는 ${result.skippedMonths}개월 제외` : ""}
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong sm:grid-cols-4">
                <div className="min-w-0 bg-card px-4 py-3.5">
                  <dt className="text-[12px] text-secondary">누적 수익률</dt>
                  <dd className={`mt-1 truncate text-[20px] font-semibold tabular-nums ${toneClass(result.decomposition.total)}`}>{signedPct(result.decomposition.total)}</dd>
                </div>
                <div className="min-w-0 bg-card px-4 py-3.5">
                  <dt className="text-[12px] text-secondary">연환산</dt>
                  <dd className={`mt-1 truncate text-[20px] font-semibold tabular-nums ${toneClass(result.decomposition.cagr)}`}>{signedPct(result.decomposition.cagr)}</dd>
                </div>
                <div className="min-w-0 bg-card px-4 py-3.5">
                  <dt className="text-[12px] text-secondary">설명력 R²</dt>
                  <dd className="mt-1 truncate text-[20px] font-semibold tabular-nums text-primary">{result.r2.toFixed(3)}</dd>
                </div>
                <div className={`min-w-0 bg-card px-4 py-3.5 ${result.alpha.significant ? "" : "[&>dd]:opacity-45"}`}>
                  <dt className="text-[12px] text-secondary">알파 (연)</dt>
                  <dd className={`mt-1 truncate text-[20px] font-semibold tabular-nums ${toneClass(result.alpha.annual, 2)}`}>{signedPct(result.alpha.annual, 2)}</dd>
                </div>
              </dl>
              <p className="mt-3 text-[12px] leading-6 text-secondary">
                R²는 이 모형이 매달의 오르내림을 얼마나 설명하는지입니다 — 여기서는 {(result.r2 * 100).toFixed(0)}%. 알파는 월 {signedPct(result.alpha.monthly, 3)}에 12를 곱한 값이고 t값은{" "}
                {result.alpha.t.toFixed(1)}
                {result.alpha.significant ? "입니다." : "로, 0과 통계적으로 구분되지 않습니다."}
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[17px] font-medium text-primary">수익 분해</h2>
                <Segment
                  label="분해 방식"
                  value={view}
                  onChange={setView}
                  options={[
                    { key: "cumulative", label: "기간 누적" },
                    { key: "average", label: "연평균" },
                  ]}
                />
              </div>
              {waterfall ? (
                <div className="mt-4">
                  <Waterfall items={waterfall.items} total={waterfall.total} totalLabel={view === "cumulative" ? "누적 수익" : "연평균 수익"} unit={view === "cumulative" ? "%p" : "%"} />
                </div>
              ) : null}
              <p className="mt-4 text-[11px] leading-5 text-secondary">
                {view === "cumulative"
                  ? "매달 수익을 「무위험 금리 + 베타×요인 수익 + 알파 + 설명 안 된 오차」로 쪼갠 뒤 복리로 이어 붙였습니다(로그 연결). 막대를 모두 더하면 누적 수익률과 정확히 같습니다. 「복리 차이」는 설명 안 된 출렁임이 복리에서 깎아 먹은 몫으로, 변동이 큰 종목일수록 크게 음수가 됩니다."
                  : "월평균 수익에 12를 곱한 단순 평균 기준입니다(복리 아님). 이 방식에서는 설명 안 된 오차의 평균이 0이라 막대의 합이 연평균 수익과 딱 맞습니다. 연환산(복리) 수익률보다 높게 나오는 것이 정상입니다."}{" "}
                흐린 막대는 베타나 알파가 통계적으로 구분되지 않는 항목입니다.
              </p>
            </div>

            <div className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
              <h2 className="mb-4 text-[17px] font-medium text-primary">요인별 민감도 (베타)</h2>
              <BetaTable result={result} />
            </div>
          </>
        )}

        <div className="rounded-2xl border border-border-strong bg-card p-5 text-[13px] leading-6 text-secondary">
          <p className="mb-2 text-[14px] font-medium text-primary">이 계산의 한계</p>
          <ul className="grid list-disc gap-1.5 pl-5">
            <li>요인은 미국 시장 기준이고 모든 수익률은 달러입니다. 원화로 투자한 결과(환율 효과)는 들어 있지 않습니다.</li>
            <li>알파가 양수라고 실력이 있다는 뜻이 아닙니다. 고른 기간에 따라 달라지고, 이미 많이 오른 종목을 결과를 알고 고르면 알파가 크게 나옵니다.</li>
            <li>베타는 기간 내내 같았다고 가정한 평균값입니다. 실제 성향은 시간이 지나며 바뀝니다.</li>
            <li>가격은 배당·분할을 반영한 수정주가의 월말 값입니다. 세금과 매매 수수료는 반영하지 않았습니다(ETF 운용보수는 가격에 이미 들어 있습니다).</li>
            <li>개별 종목은 R²가 낮은 것이 보통입니다. 그만큼 요인으로 설명되지 않는 회사 고유의 움직임이 크다는 뜻입니다.</li>
          </ul>
          <p className="mt-3 text-[12px] leading-5">
            요인 자료:{" "}
            <a href="https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-primary">
              Kenneth R. French Data Library
            </a>{" "}
            (Copyright Eugene F. Fama and Kenneth R. French){factors ? ` · ${monthLabel(factors.end_month)}까지 · ${factors.fetched_at} 받음` : ""}. 가격: Yahoo Finance 수정주가.
          </p>
        </div>
      </div>
    </div>
  );
}
