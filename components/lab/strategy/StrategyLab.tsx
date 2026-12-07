"use client";

import { useEffect, useMemo, useState } from "react";
import { EquityChart } from "@/components/lab/strategy/EquityChart";
import { LuckCard, MetricsTable, SensitivityTable, SplitTable, WarningBox, YearlyTable, pct, signedPct } from "@/components/lab/strategy/LabTables";
import { loadMultipleTickers } from "@/lib/data/priceLoader";
import { loadTickerIndex } from "@/lib/data/tickerIndex";
import type { TickerMeta } from "@/lib/data/tickerIndex";
import { DEFAULT_MONTHS_LIST, analyzeRobustness, buildWarnings } from "@/lib/lab/robustness";
import type { RobustnessReport, Warning } from "@/lib/lab/robustness";
import { alignSeries, benchmarkSpec, hasLookback, runSpec, summarize } from "@/lib/lab/strategy";
import type { BacktestResult, PricePoint, RebalanceMode, StrategySpec, Summary } from "@/lib/lab/strategy";

type Kind = StrategySpec["kind"];

type Form = {
  kind: Kind;
  /** 위험자산(또는 고정 비중의 구성 종목) 최대 3개. 빈칸은 쓰지 않음 */
  tickers: [string, string, string];
  /** 고정 비중·매수 후 보유의 비중(%) */
  weights: [number, number, number];
  /** 안전자산. 빈칸이면 현금(수익률 0) */
  safe: string;
  months: number;
  targetVolPct: number;
  rebalance: RebalanceMode;
  bandPct: number;
  costPct: number;
};

const KINDS: { kind: Kind; label: string; rule: string }[] = [
  { kind: "trend", label: "이동평균 추세 추종", rule: "월말 가격이 최근 N개월 평균보다 높으면 보유하고, 낮으면 안전자산(또는 현금)으로 옮깁니다." },
  { kind: "dual", label: "듀얼 모멘텀", rule: "위험자산 가운데 최근 N개월 수익률이 가장 높은 하나를 보유합니다. 그 수익률이 안전자산(없으면 0%)보다 낮으면 안전자산으로 옮깁니다." },
  { kind: "fixed", label: "고정 비중 리밸런싱", rule: "정해 둔 비중으로 나눠 담고, 주기마다 또는 비중이 정한 폭 넘게 벗어났을 때만 처음 비중으로 되돌립니다." },
  { kind: "voltarget", label: "변동성 목표", rule: "최근 N개월 변동성이 클수록 위험자산 비중을 줄입니다(목표 변동성 ÷ 실제 변동성). 비중은 100%를 넘지 않습니다." },
  { kind: "buyhold", label: "매수 후 보유", rule: "처음에 사서 그대로 둡니다. 다른 전략을 비교하는 기준선입니다." },
];

const PRESETS: { label: string; form: Form }[] = [
  {
    label: "SPY 10개월 추세 추종",
    form: { kind: "trend", tickers: ["SPY", "", ""], weights: [100, 0, 0], safe: "", months: 10, targetVolPct: 12, rebalance: "yearly", bandPct: 5, costPct: 0.1 },
  },
  {
    label: "SPY 추세 추종 · 안전자산 BND",
    form: { kind: "trend", tickers: ["SPY", "", ""], weights: [100, 0, 0], safe: "BND", months: 10, targetVolPct: 12, rebalance: "yearly", bandPct: 5, costPct: 0.1 },
  },
  {
    label: "QQQ·SPY·TLT 듀얼 모멘텀",
    form: { kind: "dual", tickers: ["QQQ", "SPY", "TLT"], weights: [34, 33, 33], safe: "", months: 12, targetVolPct: 12, rebalance: "yearly", bandPct: 5, costPct: 0.1 },
  },
  {
    label: "SPY 60 · BND 40 리밸런싱",
    form: { kind: "fixed", tickers: ["SPY", "BND", ""], weights: [60, 40, 0], safe: "", months: 10, targetVolPct: 12, rebalance: "yearly", bandPct: 5, costPct: 0.1 },
  },
  {
    label: "SPY 변동성 목표 12%",
    form: { kind: "voltarget", tickers: ["SPY", "", ""], weights: [100, 0, 0], safe: "", months: 6, targetVolPct: 12, rebalance: "yearly", bandPct: 5, costPct: 0.1 },
  },
];

const REBALANCE_LABEL: { [k in RebalanceMode]: string } = {
  monthly: "매월",
  quarterly: "분기마다",
  yearly: "해마다",
  band: "벗어났을 때만",
};

const INPUT_WRAP = "flex h-12 items-center rounded-xl border border-border-strong bg-card px-4 transition focus-within:border-shape-orange focus-within:bg-card";
const INPUT = "min-w-0 flex-1 bg-transparent text-[16px] font-medium tabular-nums text-primary outline-none focus-visible:outline-none";
const LABEL = "text-[13px] font-medium text-secondary";

function clean(t: string): string {
  return t.trim().toUpperCase();
}

/** 이 전략이 실제로 쓰는 종목 자리 수 */
function slotsFor(kind: Kind): number {
  if (kind === "trend" || kind === "voltarget") return 1;
  return 3;
}

function usesSafe(kind: Kind): boolean {
  return kind === "trend" || kind === "dual" || kind === "voltarget";
}

function NumberField({ label, value, onChange, suffix, step = 1, min = 0, max, hint }: { label: string; value: number; onChange: (v: number) => void; suffix: string; step?: number; min?: number; max?: number; hint?: string }) {
  return (
    <label className="grid min-w-0 content-start gap-2">
      <span className={LABEL}>{label}</span>
      <span className={INPUT_WRAP}>
        <input
          type="number"
          inputMode="decimal"
          value={Number.isFinite(value) ? value : 0}
          step={step}
          min={min}
          max={max}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange(Number.isFinite(v) ? Math.min(max ?? Infinity, Math.max(min, v)) : min);
          }}
          className={INPUT}
        />
        <span className="ml-2 shrink-0 text-[14px] text-secondary">{suffix}</span>
      </span>
      {hint ? <span className="text-[11px] leading-4 text-secondary">{hint}</span> : null}
    </label>
  );
}

function TickerField({ label, value, onChange, index, optional, emptyHint }: { label: string; value: string; onChange: (v: string) => void; index: { [t: string]: TickerMeta } | null; optional?: boolean; emptyHint?: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const t = clean(draft);
  const meta = index && t ? index[t] : undefined;
  const unknown = index !== null && t !== "" && !meta;
  return (
    <label className="grid min-w-0 content-start gap-2">
      <span className={LABEL}>{label}</span>
      <span className={INPUT_WRAP}>
        <input
          type="text"
          list="lab-strategy-tickers"
          value={draft}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder={optional ? "비워 두기" : "예: SPY"}
          onChange={(e) => {
            setDraft(e.target.value);
            const next = clean(e.target.value);
            if (next === "" || (index && index[next])) onChange(next);
          }}
          onBlur={() => {
            if (unknown) setDraft(value);
          }}
          className={`${INPUT} uppercase placeholder:normal-case placeholder:font-normal placeholder:text-secondary`}
        />
      </span>
      <span className="truncate text-[11px] leading-4 text-secondary">
        {unknown ? "목록에 없는 종목입니다" : meta ? `${meta.name_ko || meta.name} · ${meta.ipo_date.slice(0, 4)}년부터` : (emptyHint ?? " ")}
      </span>
    </label>
  );
}

type Computed = {
  result: BacktestResult;
  strategy: Summary;
  noCost: Summary;
  benchResult: BacktestResult;
  benchmark: Summary;
  report: RobustnessReport | null;
  warnings: Warning[];
  usedTickers: string[];
  currencies: string[];
};

function buildSpec(form: Form, order: string[]): StrategySpec {
  const at = (t: string) => order.indexOf(t);
  const risky = form.tickers.slice(0, slotsFor(form.kind)).map(clean).filter((t) => t !== "");
  const safe = usesSafe(form.kind) && clean(form.safe) !== "" ? at(clean(form.safe)) : null;
  if (form.kind === "trend") return { kind: "trend", risk: at(risky[0]), safe, months: form.months };
  if (form.kind === "dual") return { kind: "dual", risks: risky.map(at), safe, months: form.months };
  if (form.kind === "voltarget") return { kind: "voltarget", risk: at(risky[0]), safe, months: form.months, targetVol: form.targetVolPct / 100 };
  const weights: number[] = order.map(() => 0);
  let sum = 0;
  for (let i = 0; i < 3; i += 1) {
    const t = clean(form.tickers[i]);
    if (t === "") continue;
    weights[at(t)] += Math.max(0, form.weights[i]) / 100;
    sum += Math.max(0, form.weights[i]) / 100;
  }
  if (sum > 1) for (let i = 0; i < weights.length; i += 1) weights[i] /= sum;
  if (form.kind === "fixed") return { kind: "fixed", weights, rebalance: form.rebalance, bandPct: form.bandPct };
  return { kind: "buyhold", weights };
}

export function StrategyLab() {
  const [form, setForm] = useState<Form>(PRESETS[0].form);
  const [index, setIndex] = useState<{ [t: string]: TickerMeta } | null>(null);
  const [tickerList, setTickerList] = useState<TickerMeta[]>([]);
  const [prices, setPrices] = useState<{ [t: string]: PricePoint[] }>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadTickerIndex()
      .then((list) => {
        if (!alive) return;
        const map: { [t: string]: TickerMeta } = {};
        for (let i = 0; i < list.length; i += 1) map[list[i].ticker] = list[i];
        setIndex(map);
        setTickerList(list);
      })
      .catch(() => alive && setLoadError("종목 목록을 불러오지 못했습니다. 잠시 뒤 새로 고쳐 주세요."));
    return () => {
      alive = false;
    };
  }, []);

  // 이 설정이 쓰는 종목 (순서 고정: 위험자산 → 안전자산, 중복 제거)
  const needed = useMemo(() => {
    const out: string[] = [];
    const push = (t: string) => {
      const c = clean(t);
      if (c !== "" && out.indexOf(c) < 0) out.push(c);
    };
    for (let i = 0; i < slotsFor(form.kind); i += 1) push(form.tickers[i]);
    if (usesSafe(form.kind)) push(form.safe);
    return out;
  }, [form.kind, form.tickers, form.safe]);
  const neededKey = needed.join(",");

  useEffect(() => {
    const list = neededKey === "" ? [] : neededKey.split(",");
    const missing = list.filter((t) => !prices[t]);
    if (missing.length === 0) {
      setLoadError(null);
      return;
    }
    let alive = true;
    loadMultipleTickers(missing)
      .then((map) => {
        if (!alive) return;
        setLoadError(null);
        setPrices((prev) => {
          const next = { ...prev };
          for (let i = 0; i < missing.length; i += 1) {
            const d = map.get(missing[i]);
            if (d) next[missing[i]] = d.prices as PricePoint[];
          }
          return next;
        });
      })
      .catch(() => alive && setLoadError("가격 자료를 불러오지 못했습니다. 종목 코드를 확인해 주세요."));
    return () => {
      alive = false;
    };
  }, [neededKey, prices]);

  const problem = useMemo(() => {
    const risky = form.tickers.slice(0, slotsFor(form.kind)).map(clean).filter((t) => t !== "");
    if (risky.length === 0) return "종목을 하나 이상 넣어 주세요.";
    if (form.kind === "dual" && Array.from(new Set(risky)).length < 2) return "듀얼 모멘텀은 서로 다른 위험자산이 2개 이상 필요합니다.";
    if (usesSafe(form.kind) && clean(form.safe) !== "" && risky.indexOf(clean(form.safe)) >= 0 && form.kind !== "dual") return "안전자산이 위험자산과 같습니다.";
    if (form.kind === "fixed" || form.kind === "buyhold") {
      let sum = 0;
      for (let i = 0; i < 3; i += 1) if (clean(form.tickers[i]) !== "") sum += Math.max(0, form.weights[i]);
      if (sum <= 0) return "비중의 합이 0입니다.";
    }
    return null;
  }, [form]);

  const ready = problem === null && needed.length > 0 && needed.every((t) => !!prices[t]);

  const computed = useMemo((): { data: Computed | null; error: string | null } => {
    if (!ready) return { data: null, error: null };
    try {
      const aligned = alignSeries(needed.map((t) => ({ ticker: t, prices: prices[t] })));
      const spec = buildSpec(form, needed);
      const costRate = Math.max(0, form.costPct) / 100;
      const lookback = hasLookback(spec);
      const monthsList = DEFAULT_MONTHS_LIST.indexOf(form.months) >= 0 || !lookback ? DEFAULT_MONTHS_LIST : DEFAULT_MONTHS_LIST.concat([form.months]).sort((a, b) => a - b);
      // 모든 실행이 같은 날 시작하도록 준비 기간을 가장 긴 N에 맞춘다
      const warmupMonths = lookback ? Math.max(12, form.months) : 12;
      const result = runSpec(aligned, spec, { costRate, warmupMonths });
      const noCostResult = runSpec(aligned, spec, { costRate: 0, warmupMonths });
      const benchResult = runSpec(aligned, benchmarkSpec(spec, needed.length), { costRate, warmupMonths });
      const strategy = summarize(result);
      const noCost = summarize(noCostResult);
      const benchmark = summarize(benchResult);
      const report = analyzeRobustness(aligned, spec, { costRate, monthsList, warmupMonths });
      const warnings = buildWarnings({ strategy, strategyNoCost: noCost, benchmark, report, userMonths: lookback ? form.months : null });
      const currencies = Array.from(new Set(needed.map((t) => (index && index[t] ? index[t].currency : "?"))));
      return { data: { result, strategy, noCost, benchResult, benchmark, report, warnings, usedTickers: needed, currencies }, error: null };
    } catch (e) {
      return { data: null, error: e instanceof Error ? e.message : "계산 중 문제가 생겼습니다." };
    }
  }, [ready, needed, prices, form, index]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((prev) => ({ ...prev, [k]: v }));
  const setTicker = (i: number, v: string) =>
    setForm((prev) => {
      const next: [string, string, string] = [prev.tickers[0], prev.tickers[1], prev.tickers[2]];
      next[i] = v;
      return { ...prev, tickers: next };
    });
  const setWeight = (i: number, v: number) =>
    setForm((prev) => {
      const next: [number, number, number] = [prev.weights[0], prev.weights[1], prev.weights[2]];
      next[i] = v;
      return { ...prev, weights: next };
    });

  const kindInfo = KINDS.filter((k) => k.kind === form.kind)[0];
  const slots = slotsFor(form.kind);
  const weighted = form.kind === "fixed" || form.kind === "buyhold";
  const weightSum = weighted ? form.weights.reduce((a, w, i) => a + (clean(form.tickers[i]) !== "" ? Math.max(0, w) : 0), 0) : 0;
  const c = computed.data;
  const benchNote =
    form.kind === "dual"
      ? "위험자산을 같은 비중으로 사서 그대로 둔 경우"
      : form.kind === "fixed"
        ? "같은 비중으로 사서 한 번도 되돌리지 않은 경우"
        : form.kind === "buyhold"
          ? "지금 설정과 같습니다"
          : "위험자산만 사서 그대로 둔 경우";
  const costGap = c ? c.noCost.cagr - c.strategy.cagr : 0;
  const endGap = c ? 1 - (1 + c.strategy.totalReturn) / (1 + c.noCost.totalReturn) : 0;

  return (
    <div className="grid min-w-0 gap-8">
      <datalist id="lab-strategy-tickers">
        {tickerList.map((t) => (
          <option key={t.ticker} value={t.ticker}>
            {t.name_ko || t.name}
          </option>
        ))}
      </datalist>

      {/* 01 전략 */}
      <section className="grid min-w-0 gap-5 rounded-none border border-border-strong bg-card p-5 sm:p-7">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Step 1 · Rule</p>
          <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">어떤 규칙을 시험할까요?</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button
              key={k.kind}
              type="button"
              aria-pressed={form.kind === k.kind}
              onClick={() => set("kind", k.kind)}
              className={`rounded-full px-4 py-2 text-[13px] font-medium transition ${form.kind === k.kind ? "bg-primary text-page" : "border border-border-strong text-secondary hover:bg-card-subtle hover:text-primary"}`}
            >
              {k.label}
            </button>
          ))}
        </div>
        <p className="text-[14px] leading-7 text-secondary">{kindInfo.rule}</p>
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <span className="text-[12px] text-secondary">예시 불러오기</span>
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => setForm(p.form)} className="rounded-full border border-border-strong px-3 py-1.5 text-[12px] text-secondary transition hover:border-border-strong hover:text-primary">
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {/* 02 입력 */}
      <section className="grid min-w-0 gap-5 rounded-none border border-border-strong bg-card p-5 sm:p-7">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Step 2 · Assets &amp; parameters</p>
          <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">종목과 매개변수</h2>
        </div>
        <div className="grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: slots }).map((_, i) => (
            <div key={i} className={`grid min-w-0 gap-3 ${weighted ? "grid-cols-[minmax(0,1fr)_104px]" : "grid-cols-1"}`}>
              <TickerField
                label={slots === 1 ? "위험자산" : weighted ? `종목 ${i + 1}` : `위험자산 ${i + 1}`}
                value={form.tickers[i]}
                onChange={(v) => setTicker(i, v)}
                index={index}
                optional={i > 0 && !(form.kind === "dual" && i === 1)}
              />
              {weighted ? <NumberField label="비중" value={form.weights[i]} onChange={(v) => setWeight(i, v)} suffix="%" step={5} max={100} /> : null}
            </div>
          ))}
          {usesSafe(form.kind) ? (
            <TickerField label="안전자산 (비우면 현금)" value={form.safe} onChange={(v) => set("safe", v)} index={index} optional emptyHint="현금 · 이자 0%로 계산" />
          ) : null}
          {usesSafe(form.kind) ? (
            <NumberField
              label="N — 되돌아보는 기간"
              value={form.months}
              onChange={(v) => set("months", Math.round(v))}
              suffix="개월"
              min={1}
              max={24}
              hint="아래 민감도 표에서 3~12개월 전부의 결과를 함께 보여 줍니다"
            />
          ) : null}
          {form.kind === "voltarget" ? (
            <NumberField label="목표 변동성 (연)" value={form.targetVolPct} onChange={(v) => set("targetVolPct", v)} suffix="%" min={1} max={60} hint="참고: S&P500의 장기 변동성은 연 15~20% 안팎" />
          ) : null}
          {form.kind === "fixed" ? (
            <label className="grid min-w-0 content-start gap-2">
              <span className={LABEL}>리밸런싱(비중 되돌리기) 주기</span>
              <span className={INPUT_WRAP}>
                <select value={form.rebalance} onChange={(e) => set("rebalance", e.target.value as RebalanceMode)} className={`${INPUT} appearance-none`}>
                  {(Object.keys(REBALANCE_LABEL) as RebalanceMode[]).map((m) => (
                    <option key={m} value={m} className="bg-card text-primary">
                      {REBALANCE_LABEL[m]}
                    </option>
                  ))}
                </select>
              </span>
            </label>
          ) : null}
          {form.kind === "fixed" && form.rebalance === "band" ? (
            <NumberField label="허용 폭" value={form.bandPct} onChange={(v) => set("bandPct", v)} suffix="%p" min={0.5} max={50} step={0.5} hint="어느 종목이든 목표 비중에서 이만큼 넘게 벗어나면 되돌립니다" />
          ) : null}
          <NumberField label="거래 비용 (편도)" value={form.costPct} onChange={(v) => set("costPct", v)} suffix="%" min={0} max={5} step={0.05} hint="사거나 팔 때마다 거래 금액에서 떼는 비율. 수수료와 호가 차이를 합쳐 어림한 값" />
        </div>
        {weighted && weightSum !== 100 ? (
          <p className="text-[12px] text-secondary">
            비중의 합이 {weightSum}%입니다. {weightSum < 100 ? `남는 ${100 - weightSum}%는 현금으로 둡니다.` : "100%를 넘어 같은 비율로 줄여서 계산합니다(빌려서 사지 않습니다)."}
          </p>
        ) : null}
        {problem ? <p className="text-[13px] text-primary">{problem}</p> : null}
      </section>

      {/* 03 결과 */}
      {loadError || computed.error ? (
        <div className="rounded-none border border-border-strong bg-card p-8 text-center">
          <p className="text-[18px] font-medium text-primary">이 설정으로는 계산하지 못했어요</p>
          <p className="mt-2 text-[14px] text-secondary">{loadError || computed.error}</p>
          <button type="button" onClick={() => setForm(PRESETS[0].form)} className="mt-5 h-11 rounded-full bg-primary px-6 text-[14px] font-semibold text-page transition hover:opacity-85">
            기본 예시로 돌아가기
          </button>
        </div>
      ) : !c ? (
        problem ? null : (
          <div className="grid gap-4" aria-busy="true">
            <div className="h-28 animate-pulse rounded-none bg-card-subtle" />
            <div className="h-80 animate-pulse rounded-none bg-card-subtle" />
          </div>
        )
      ) : (
        <div className="grid min-w-0 gap-8">
          <WarningBox warnings={c.warnings} />

          <section className="surface grid min-w-0 gap-6 rounded-none border border-border-strong p-5 shadow-medium sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Result · {c.usedTickers.join(" · ")}</p>
                <h2 className="mt-2 text-[22px] font-medium tracking-[-0.02em] text-primary sm:text-[26px]">전략과 매수 후 보유</h2>
              </div>
              <p className="text-[12px] tabular-nums text-secondary">
                {c.strategy.startDate} ~ {c.strategy.endDate} · {c.strategy.years.toFixed(1)}년 · 매수 후 보유 = {benchNote}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong lg:grid-cols-4">
              {[
                { label: "연환산 수익률", a: signedPct(c.strategy.cagr), b: signedPct(c.benchmark.cagr), cls: c.strategy.cagr >= 0 ? "text-up" : "text-down" },
                { label: "최대 낙폭", a: pct(c.strategy.maxDrawdown), b: pct(c.benchmark.maxDrawdown), cls: "text-down" },
                { label: "샤프 (무위험 0)", a: c.strategy.sharpe.toFixed(2), b: c.benchmark.sharpe.toFixed(2), cls: "text-primary" },
                { label: "거래 횟수", a: `${c.strategy.tradeCount}번`, b: "0번", cls: "text-primary" },
              ].map((x) => (
                <div key={x.label} className="min-w-0 bg-card px-4 py-4">
                  <p className="truncate text-[12px] text-secondary">{x.label}</p>
                  <p className={`mt-1.5 text-[24px] font-semibold tabular-nums tracking-[-0.02em] ${x.cls}`}>{x.a}</p>
                  <p className="mt-1 truncate text-[12px] tabular-nums text-secondary">매수 후 보유 {x.b}</p>
                </div>
              ))}
            </div>
            <EquityChart
              dates={c.result.dates}
              strategy={c.result.equity}
              benchmark={c.benchResult.equity}
              splitIndex={c.report ? c.report.splitIndex : null}
              strategyLabel={`전략 (비용 ${form.costPct}%)`}
              benchmarkLabel="매수 후 보유"
            />
          </section>

          <section className="grid min-w-0 gap-4 rounded-none border border-border-strong bg-card p-5 sm:p-7">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Metrics</p>
              <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">지표와 거래 비용의 영향</h2>
            </div>
            <MetricsTable strategy={c.strategy} noCost={c.noCost} benchmark={c.benchmark} costPct={form.costPct} />
            <p className="text-[13px] leading-6 text-secondary">
              {c.strategy.tradeCount === 0
                ? "이 설정은 처음 산 뒤 한 번도 거래하지 않아 비용 차이가 없습니다."
                : `거래 비용 ${form.costPct}%를 넣으면 비용 0일 때보다 연환산 수익률이 ${(costGap * 100).toFixed(2)}%p 낮아지고, 마지막 자산은 ${(endGap * 100).toFixed(1)}% 적습니다.`}{" "}
              처음 한 번 사는 비용은 전략과 매수 후 보유가 똑같이 내므로 양쪽 모두 계산에서 뺐습니다.
            </p>
          </section>

          {c.report ? (
            <>
              <section className="grid min-w-0 gap-4 rounded-none border border-border-strong bg-card p-5 sm:p-7">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">In sample · Out of sample</p>
                  <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">앞에서 고른 값이 뒤에서도 통했나</h2>
                  <p className="mt-2 text-[13px] leading-6 text-secondary">
                    전체 기간의 앞 60%(표본 내)만 보고 샤프가 가장 높은 N을 고른 다음, 고를 때 보지 않은 뒤 40%(표본 외)에서의 성과를 따로 봅니다. 앞 구간에서는
                    N={c.report.oos.chosenMonths}개월이 1등이었고, 뒤 구간에서 그 값은 {c.report.rows.length}개 중 {c.report.oos.outRank}등이었습니다.
                  </p>
                </div>
                <SplitTable report={c.report} />
              </section>

              <section className="grid min-w-0 gap-4 rounded-none border border-border-strong bg-card p-5 sm:p-7">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Sensitivity</p>
                  <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">N을 바꾸면 결과가 얼마나 달라지나</h2>
                  <p className="mt-2 text-[13px] leading-6 text-secondary">
                    같은 규칙에서 N만 바꾼 전부의 결과입니다. 값들이 고르게 비슷하면 규칙이 숫자 하나에 기대고 있지 않다는 뜻이고, 한 값만 튀면 그 숫자가 과거에
                    우연히 맞았을 가능성이 큽니다. 전체 샤프의 범위는 {c.report.peak.worstSharpe.toFixed(2)} ~ {c.report.peak.bestSharpe.toFixed(2)}, 중앙값은{" "}
                    {c.report.peak.medianSharpe.toFixed(2)}입니다.
                  </p>
                </div>
                <SensitivityTable report={c.report} userMonths={form.months} />
              </section>

              <section className="grid min-w-0 gap-4 rounded-none border border-border-strong bg-card p-5 sm:p-7">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Multiple testing</p>
                  <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">여러 번 해 보면 운으로도 이만큼은 나옵니다</h2>
                </div>
                <LuckCard report={c.report} />
              </section>
            </>
          ) : (
            <p className="rounded-none border border-border-strong bg-card p-5 text-[13px] leading-6 text-secondary sm:p-6">
              이 전략에는 되돌아보는 기간(N)이 없어 표본 내/외 분리와 민감도 표를 만들지 않습니다. 대신 리밸런싱 주기나 비중을 바꿔 가며 결과가 얼마나 달라지는지
              직접 확인해 보세요. 설정을 여러 번 바꿔 가장 좋은 것을 고르면, 그것 역시 과거에 맞춘 결과라는 점은 같습니다.
            </p>
          )}

          <section className="grid min-w-0 gap-4 rounded-none border border-border-strong bg-card p-5 sm:p-7">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">By year</p>
              <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">연도별 수익률</h2>
            </div>
            <YearlyTable strategy={c.strategy} benchmark={c.benchmark} />
          </section>

          {c.currencies.length > 1 ? (
            <p className="rounded-xl bg-card-subtle px-4 py-3 text-[12px] leading-relaxed text-secondary">
              거래 통화가 다른 종목이 섞여 있습니다({c.currencies.join(", ")}). 각 종목의 현지 통화 수익률을 그대로 썼고 환율 변동은 반영하지 않았습니다. 휴장일이 다른
              시장은 함께 열린 날만 사용합니다.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
