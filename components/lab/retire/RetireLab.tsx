"use client";

import { useEffect, useMemo, useState } from "react";
import { loadTickerData } from "@/lib/data/priceLoader";
import type { TickerData } from "@/lib/simulation/types";
import { toMonthly, monthlyReturns } from "@/lib/lab/rolling";
import {
  alignReturns,
  blendReturns,
  sampleAnnualFactors,
  sampleSummary,
  simulateRetirement,
  successByWithdrawalRate,
  DEFAULT_PATHS,
  DEFAULT_SEED,
  type RetireInput,
  type SequenceGroup,
} from "@/lib/lab/montecarlo";
import { TickerPicker, type Preset } from "@/components/lab/rolling/TickerPicker";
import { FanChart } from "@/components/lab/retire/FanChart";
import { pct, share, won, ym } from "@/components/lab/rolling/format";

const STOCK_PRESETS: Preset[] = [
  { ticker: "SPY", label: "S&P 500 (SPY)" },
  { ticker: "QQQ", label: "나스닥 100 (QQQ)" },
  { ticker: "VTI", label: "미국 전체 (VTI)" },
  { ticker: "069500.KS", label: "KODEX 200" },
];
const BOND_PRESETS: Preset[] = [
  { ticker: "BND", label: "미국 종합채권 (BND)" },
  { ticker: "TLT", label: "미국 장기국채 (TLT)" },
];
const RATES = [0.03, 0.035, 0.04, 0.045, 0.05];
/** 표본이 이보다 짧으면 12개월 블록을 뽑는 의미가 없다 */
const MIN_SAMPLE_MONTHS = 36;

type Inputs = {
  assets: number; // 만원
  withdrawal: number; // 첫해 인출액, 만원/년
  inflationPct: number;
  years: number;
  stockPct: number;
};

const DEFAULTS: Inputs = { assets: 100000, withdrawal: 4000, inflationPct: 2.5, years: 30, stockPct: 60 };

function Field({ label, value, onChange, suffix, step = 1, min = 0, max, hint }: { label: string; value: number; onChange: (v: number) => void; suffix: string; step?: number; min?: number; max?: number; hint?: string }) {
  return (
    <label className="grid min-w-0 gap-2">
      <span className="text-[13px] font-medium text-secondary">{label}</span>
      <span className="flex h-12 items-center rounded-xl border border-border-strong bg-card px-4 transition focus-within:border-shape-orange focus-within:bg-card">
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

function useTicker(ticker: string | null) {
  const [data, setData] = useState<TickerData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!ticker) return undefined;
    let alive = true;
    setFailed(false);
    loadTickerData(ticker)
      .then((d) => {
        if (alive) setData(d);
      })
      .catch(() => {
        if (alive) {
          setData(null);
          setFailed(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [ticker]);
  return { data: ticker && data && data.ticker === ticker ? data : null, failed };
}

const GROUP_NAME: Record<SequenceGroup["label"], string> = { bad: "나빴던 4분의 1", middle: "가운데 절반", good: "좋았던 4분의 1" };

function SequenceTable({ title, groups, span }: { title: string; groups: SequenceGroup[]; span: number }) {
  return (
    <div className="min-w-0">
      <h3 className="text-[14px] font-medium text-primary">{title}</h3>
      <table className="mt-2 w-full text-[13px]">
        <thead>
          <tr className="border-b border-border text-[12px] text-secondary">
            <th scope="col" className="py-2 text-left font-medium">그 {span}년의 수익률</th>
            <th scope="col" className="py-2 text-right font-medium">연환산(중앙값)</th>
            <th scope="col" className="py-2 text-right font-medium">성공 확률</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.label} className="border-b border-border last:border-0">
              <td className="py-2.5 text-primary">{GROUP_NAME[g.label]}</td>
              <td className="py-2.5 text-right tabular-nums text-secondary">{pct(g.medianAnnual)}</td>
              <td className="py-2.5 text-right font-semibold tabular-nums text-primary">{share(g.successRate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RetireLab() {
  const [i, setI] = useState<Inputs>(DEFAULTS);
  const [stock, setStock] = useState("SPY");
  const [bond, setBond] = useState("BND");
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const set = (k: keyof Inputs) => (v: number) => setI((prev) => ({ ...prev, [k]: v }));

  const needBond = i.stockPct < 100;
  const s = useTicker(stock);
  const b = useTicker(needBond ? bond : null);

  /** 과거 표본: 주식(과 채권)의 월 수익률. 채권을 섞으면 둘 다 있는 달만 남는다. */
  const sample = useMemo(() => {
    if (!s.data) return null;
    const sr = monthlyReturns(toMonthly(s.data.prices).points);
    if (!needBond) return { months: sr.months, stock: sr.returns, bond: null as number[] | null };
    if (!b.data) return null;
    const br = monthlyReturns(toMonthly(b.data.prices).points);
    const al = alignReturns(sr, br);
    return { months: al.months, stock: al.a, bond: al.b as number[] | null };
  }, [s.data, b.data, needBond]);

  const enough = sample !== null && sample.months.length >= MIN_SAMPLE_MONTHS;
  const years = Math.min(60, Math.max(5, Math.round(i.years) || 30));
  const weight = i.stockPct / 100;

  const base: RetireInput | null = useMemo(() => {
    if (!sample || !enough) return null;
    return {
      stockReturns: sample.stock,
      bondReturns: sample.bond,
      stockWeight: weight,
      years,
      initial: i.assets,
      annualWithdrawal: i.withdrawal,
      inflation: i.inflationPct / 100,
      paths: DEFAULT_PATHS,
      seed,
    };
  }, [sample, enough, weight, years, i.assets, i.withdrawal, i.inflationPct, seed]);

  // 가상 경로(연 성장 배수)는 인출액·물가와 무관하다 → 금액만 바꿀 때는 다시 뽑지 않는다.
  const factors = useMemo(
    () => (sample && enough ? sampleAnnualFactors({ stockReturns: sample.stock, bondReturns: sample.bond, stockWeight: weight, years, initial: 1, annualWithdrawal: 0, inflation: 0, paths: DEFAULT_PATHS, seed }) : null),
    [sample, enough, weight, years, seed],
  );
  const result = useMemo(() => (base && factors && i.assets > 0 ? simulateRetirement(base, factors) : null), [base, factors, i.assets]);
  const byRate = useMemo(() => (base && factors && i.assets > 0 ? successByWithdrawalRate(base, RATES, factors) : null), [base, factors, i.assets]);
  const summary = useMemo(() => (sample && enough ? sampleSummary(blendReturns(sample.stock, sample.bond, weight)) : null), [sample, enough, weight]);

  const rate = i.assets > 0 ? i.withdrawal / i.assets : 0;
  const failedLoad = s.failed || (needBond && b.failed);
  const loading = !failedLoad && sample === null;
  const mix = needBond ? `${stock} ${i.stockPct}% + ${bond} ${100 - i.stockPct}%` : `${stock} 100%`;

  const marks = result ? [5, 10, 15, 20, 30, 40, 50, 60].filter((y) => y < result.years).concat([result.years]) : [];
  const failTotal = result ? result.failCounts.reduce((a, c) => a + c, 0) : 0;
  const failMax = result ? Math.max(1, ...result.failCounts) : 1;
  const margin = result ? 1.96 * Math.sqrt((result.successRate * (1 - result.successRate)) / result.paths) : 0;
  const bad = result ? result.firstYears[0] : null;
  const good = result ? result.firstYears[2] : null;

  return (
    <div className="grid min-w-0 gap-6">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid min-w-0 gap-5 rounded-none border border-border-strong bg-card p-5 sm:grid-cols-2 sm:p-7">
          <Field label="은퇴할 때 가진 돈" value={i.assets} onChange={set("assets")} suffix="만원" step={1000} hint={won(i.assets)} />
          <Field
            label="첫해에 꺼내 쓸 돈 (연)"
            value={i.withdrawal}
            onChange={set("withdrawal")}
            suffix="만원"
            step={100}
            hint={`인출률 ${share(rate, 2)} · 한 달 ${won(i.withdrawal / 12)} · 이듬해부터 물가만큼 늘어납니다`}
          />
          <Field
            label="물가 상승률 (연)"
            value={i.inflationPct}
            onChange={set("inflationPct")}
            suffix="%"
            step={0.5}
            max={15}
            hint="직접 넣는 가정값입니다. 이 사이트에는 물가 데이터가 없어 매년 같은 비율로 오른다고 봅니다."
          />
          <Field label="은퇴 기간" value={i.years} onChange={set("years")} suffix="년" min={1} max={60} hint={`5~60년 범위에서 계산합니다(지금 ${years}년). 일찍 은퇴할수록 길게 잡아야 합니다.`} />
          <div className="sm:col-span-2">
            <label className="grid gap-2">
              <span className="flex items-baseline justify-between text-[13px] font-medium text-secondary">
                <span>자산 배분</span>
                <span className="tabular-nums text-primary">
                  주식 {i.stockPct}% · 채권 {100 - i.stockPct}%
                </span>
              </span>
              <input type="range" min={0} max={100} step={5} value={i.stockPct} onChange={(e) => set("stockPct")(Number(e.target.value))} className="range-premium w-full" aria-label="주식 비중" />
              <span className="text-[11px] leading-4 text-secondary">해마다 한 번, 생활비를 꺼낸 뒤 이 비중으로 다시 맞춥니다(리밸런싱).</span>
            </label>
          </div>
          <TickerPicker label="주식 종목" value={stock} onChange={setStock} presets={STOCK_PRESETS} />
          <TickerPicker
            label="채권 종목"
            value={bond}
            onChange={setBond}
            presets={BOND_PRESETS}
            hint={needBond ? "채권을 섞으면 두 종목이 모두 있던 기간만 표본으로 씁니다." : "주식 100%라 채권은 쓰이지 않습니다."}
          />
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24" aria-live="polite">
          <div className="surface rounded-none border border-border-strong p-6 shadow-medium">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">{years}년 동안 돈이 바닥나지 않을 확률</p>
            {failedLoad ? (
              <>
                <p className="mt-3 text-[22px] font-medium text-primary">가격을 불러오지 못했어요</p>
                <p className="mt-2 text-[13px] leading-6 text-secondary">잠시 뒤 다시 시도하거나 다른 종목을 골라 주세요.</p>
              </>
            ) : loading ? (
              <div className="mt-4 grid gap-3" aria-busy="true">
                <div className="h-14 w-40 animate-pulse rounded-xl bg-card-subtle" />
                <div className="h-24 animate-pulse rounded-2xl bg-card-subtle" />
              </div>
            ) : !enough ? (
              <>
                <p className="mt-3 text-[22px] font-medium text-primary">표본이 너무 짧아요</p>
                <p className="mt-2 text-[13px] leading-6 text-secondary">
                  두 종목이 함께 있던 기간이 {sample ? sample.months.length : 0}개월뿐입니다. 최소 {MIN_SAMPLE_MONTHS}개월이 필요합니다. 더 오래된 종목을 골라 주세요.
                </p>
              </>
            ) : result && sample && summary ? (
              <>
                <p className="mt-3 text-[56px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-primary">{share(result.successRate)}</p>
                <p className="mt-3 text-[13px] leading-6 text-secondary">
                  가상 경로 {result.paths.toLocaleString("ko-KR")}개 중 {Math.round(result.successRate * result.paths).toLocaleString("ko-KR")}개가 {years}년을 버텼습니다. 경로 수에서 오는
                  오차는 약 ±{(margin * 100).toFixed(1)}%p입니다.
                </p>
                <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
                  <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
                    <dt className="text-secondary">인출률</dt>
                    <dd className="font-medium tabular-nums text-primary">{share(rate, 2)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
                    <dt className="text-secondary">{years}년 뒤 자산 중앙값</dt>
                    <dd className="font-medium tabular-nums text-primary">{won(result.quantiles[years].p50)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
                    <dt className="text-secondary">실패한 경로가 바닥난 때</dt>
                    <dd className="font-medium tabular-nums text-primary">{result.medianFailYear == null ? "실패 없음" : `${Math.round(result.medianFailYear)}년 차 (중앙값)`}</dd>
                  </div>
                </dl>
                <div className="mt-5 rounded-2xl bg-card-subtle p-4 text-[12px] leading-5 text-secondary">
                  <p className="font-medium text-primary">재료로 쓴 과거</p>
                  <p className="mt-1 tabular-nums">
                    {mix} · {ym(sample.months[0])} ~ {ym(sample.months[sample.months.length - 1])} ({sample.months.length}개월)
                  </p>
                  <p className="tabular-nums">
                    이 기간 연환산 {pct(summary.annualReturn)} · 최악의 12개월 {pct(summary.worst12)}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-[11px] tabular-nums text-secondary">난수 시드 {seed} — 같은 입력이면 같은 결과</span>
                  <button type="button" onClick={() => setSeed((v) => v + 1)} className="shrink-0 rounded-full border border-border-strong px-3.5 py-1.5 text-[12px] font-medium text-primary transition hover:bg-card-subtle">
                    다시 뽑기
                  </button>
                </div>
                <p className="mt-4 text-[11px] leading-5 text-secondary">금액은 물가를 뺀 오늘 돈 가치입니다. 세금·수수료·환율·연금은 넣지 않았습니다.</p>
              </>
            ) : (
              <p className="mt-3 text-[15px] text-secondary">은퇴 자산을 0보다 크게 넣어 주세요.</p>
            )}
          </div>
        </aside>
      </div>

      {result && byRate && bad && good ? (
        <>
          <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Fan chart · {result.paths.toLocaleString("ko-KR")} paths</p>
            <h2 className="mt-3 text-[22px] font-medium tracking-[-0.03em] text-primary sm:text-[26px]">자산은 어디서 어디까지 퍼지나</h2>
            <p className="mt-2 text-[14px] leading-7 text-secondary">
              같은 돈, 같은 생활비로 시작해도 시장이 어떤 순서로 움직였느냐에 따라 결과가 이만큼 갈립니다. 분위(分位)는 경로를 자산 순으로 줄 세웠을 때의 위치 —
              하위 5%는 100개 중 다섯 번째로 나쁜 경로입니다.
            </p>
            <div className="mt-6">
              <FanChart quantiles={result.quantiles} initial={i.assets} />
            </div>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[560px] text-right text-[13px]">
                <caption className="sr-only">연차별 자산 분위수</caption>
                <thead>
                  <tr className="border-b border-border text-[12px] text-secondary">
                    <th scope="col" className="py-2 text-left font-medium">시점</th>
                    <th scope="col" className="px-2 py-2 font-medium">하위 5%</th>
                    <th scope="col" className="px-2 py-2 font-medium">하위 25%</th>
                    <th scope="col" className="px-2 py-2 font-medium">중앙값</th>
                    <th scope="col" className="px-2 py-2 font-medium">상위 25%</th>
                    <th scope="col" className="py-2 pl-2 font-medium">상위 5%</th>
                  </tr>
                </thead>
                <tbody>
                  {marks.map((y) => {
                    const q = result.quantiles[y];
                    return (
                      <tr key={y} className="border-b border-border last:border-0">
                        <th scope="row" className="py-2.5 text-left font-medium text-primary">{y}년 뒤</th>
                        <td className="px-2 tabular-nums text-primary">{won(q.p5)}</td>
                        <td className="px-2 tabular-nums text-primary">{won(q.p25)}</td>
                        <td className="px-2 font-semibold tabular-nums text-primary">{won(q.p50)}</td>
                        <td className="px-2 tabular-nums text-primary">{won(q.p75)}</td>
                        <td className="pl-2 tabular-nums text-primary">{won(q.p95)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid min-w-0 gap-6 lg:grid-cols-2">
            <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
              <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Withdrawal rate</p>
              <h2 className="mt-3 text-[20px] font-medium tracking-[-0.03em] text-primary sm:text-[22px]">덜 꺼내 쓰면 얼마나 달라지나</h2>
              <p className="mt-2 text-[13px] leading-6 text-secondary">인출률은 첫해에 자산의 몇 %를 꺼내느냐입니다. 같은 가상 경로 {result.paths.toLocaleString("ko-KR")}개에 인출률만 바꿔 넣었습니다.</p>
              <table className="mt-4 w-full text-[13px]">
                <thead>
                  <tr className="border-b border-border text-[12px] text-secondary">
                    <th scope="col" className="py-2 text-left font-medium">인출률</th>
                    <th scope="col" className="py-2 text-right font-medium">첫해 한 달 생활비</th>
                    <th scope="col" className="py-2 text-right font-medium">{years}년 성공 확률</th>
                  </tr>
                </thead>
                <tbody>
                  {byRate.map((r) => (
                    <tr key={r.rate} className="border-b border-border last:border-0">
                      <th scope="row" className="py-2.5 text-left font-medium tabular-nums text-primary">{share(r.rate, 1)}</th>
                      <td className="py-2.5 text-right tabular-nums text-secondary">{won((i.assets * r.rate) / 12)}</td>
                      <td className="py-2.5 text-right">
                        <span className="inline-flex items-center gap-2">
                          <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-border sm:block" aria-hidden>
                            <span className="block h-full rounded-full bg-primary" style={{ width: `${r.successRate * 100}%` }} />
                          </span>
                          <span className="font-semibold tabular-nums text-primary">{share(r.successRate)}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
              <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">When it ran out</p>
              <h2 className="mt-3 text-[20px] font-medium tracking-[-0.03em] text-primary sm:text-[22px]">실패한 경로는 몇 년 차에 바닥났나</h2>
              {failTotal === 0 ? (
                <p className="mt-4 text-[14px] leading-7 text-secondary">
                  이 조건에서는 {result.paths.toLocaleString("ko-KR")}개 경로 중 바닥난 경로가 없었습니다. 그렇다고 위험이 0이라는 뜻은 아닙니다 — 표본에 없던 일은 이 계산에 나올 수 없습니다.
                </p>
              ) : (
                <>
                  <p className="mt-2 text-[13px] leading-6 text-secondary">
                    바닥난 경로 {failTotal.toLocaleString("ko-KR")}개({share(failTotal / result.paths)})를, 그해 생활비를 다 꺼내지 못한 첫 연차별로 셌습니다.
                  </p>
                  <svg viewBox={`0 0 ${result.years} 100`} preserveAspectRatio="none" className="mt-4 h-[120px] w-full" role="img" aria-label="바닥난 연차별 경로 수">
                    {result.failCounts.map((c, k) =>
                      c > 0 ? <rect key={k} x={k + 0.12} y={100 - (c / failMax) * 100} width={0.76} height={(c / failMax) * 100} fill="var(--text-primary)" opacity="0.55" /> : null,
                    )}
                    <line x1="0" x2={result.years} y1="100" y2="100" stroke="var(--text-secondary)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  </svg>
                  <div className="mt-1 flex justify-between text-[11px] tabular-nums text-secondary">
                    <span>1년 차</span>
                    <span>가장 높은 막대 = {failMax}개 경로</span>
                    <span>{result.years}년 차</span>
                  </div>
                </>
              )}
            </section>
          </div>

          <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Sequence-of-returns risk</p>
            <h2 className="mt-3 text-[22px] font-medium tracking-[-0.03em] text-primary sm:text-[26px]">평균이 같아도, 나쁜 해가 먼저 오면 다르다</h2>
            <p className="mt-2 text-[14px] leading-7 text-secondary">
              수익률 순서 위험이란, 돈을 꺼내 쓰는 동안에는 수익률의 평균뿐 아니라 순서가 결과를 바꾼다는 뜻입니다. 은퇴 직후 하락장에서는 값이 떨어진 자산을
              팔아 생활비를 대야 하고, 그렇게 판 몫은 뒤에 오는 반등에 참여하지 못합니다.
            </p>
            <p className="mt-4 text-[15px] leading-7 text-primary">
              은퇴 첫 {result.sequenceSpan}년 수익률이 나빴던 4분의 1의 성공 확률은 <strong className="font-semibold tabular-nums">{share(bad.successRate)}</strong>, 좋았던 4분의 1은{" "}
              <strong className="font-semibold tabular-nums">{share(good.successRate)}</strong> — 차이 {((good.successRate - bad.successRate) * 100).toFixed(1)}%p.
            </p>
            <div className="mt-5 grid gap-8 md:grid-cols-2">
              <SequenceTable title={`은퇴 첫 ${result.sequenceSpan}년으로 나눴을 때`} groups={result.firstYears} span={result.sequenceSpan} />
              <SequenceTable title={`마지막 ${result.sequenceSpan}년으로 나눴을 때 (비교)`} groups={result.lastYears} span={result.sequenceSpan} />
            </div>
            <p className="mt-4 text-[12px] leading-5 text-secondary">
              같은 경로들을 마지막 {result.sequenceSpan}년 수익률로 나누면 나빴던 쪽과 좋았던 쪽의 성공 확률 차이는{" "}
              {((result.lastYears[2].successRate - result.lastYears[0].successRate) * 100).toFixed(1)}%p입니다. 첫 {result.sequenceSpan}년으로 나눴을 때의 차이와 견줘 보면, 같은 크기의
              하락이 언제 오느냐가 얼마나 중요한지 알 수 있습니다. 수익률은 물가를 빼지 않은 명목 값입니다.
            </p>
          </section>
        </>
      ) : null}
    </div>
  );
}
