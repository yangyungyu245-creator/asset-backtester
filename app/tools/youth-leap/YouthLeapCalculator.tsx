"use client";

import { useEffect, useMemo, useState } from "react";
import { Field, Row, RuleBox, Segmented, SelectField } from "@/app/tools/_kr/ui";
import { loadFxData } from "@/lib/data/fxLoader";
import { loadTickerData } from "@/lib/data/priceLoader";
import { afterOverseasGainTax, dcaWindows, summarizeDca, type DcaWindow, type PricePoint } from "@/lib/kr/dca";
import { pct, signedWon, won, ym } from "@/lib/kr/format";
import { INTEREST_TAX_PCT, TAXABLE, YOUTH_FUTURE, YOUTH_LEAP, type YouthLeapTier } from "@/lib/kr/rules";
import { annuityIrrPct, computeSavings, twoPhaseRate, youthLeapMonthlyContribution } from "@/lib/kr/savings";

type Product = "future" | "leap";
type FutureType = "general" | "preferred" | "taxOnly";

type FutureState = {
  monthlyMan: number;
  type: FutureType;
  ratePct: number;
  // 아래는 제도 값(바꿀 수 있음)
  months: number;
  capMan: number;
  baseRatePct: number;
  contribPct: Record<FutureType, number>;
};

type LeapState = {
  monthlyMan: number;
  tierKey: string;
  rate1Pct: number;
  rate2Pct: number;
  months: number;
  capMan: number;
  fixedMonths: number;
  base1Pct: number;
  base2Pct: number;
  tiers: YouthLeapTier[];
};

const FUTURE_DEFAULT: FutureState = {
  monthlyMan: YOUTH_FUTURE.monthlyCap / 10000,
  type: "general",
  ratePct: YOUTH_FUTURE.baseRatePct,
  months: YOUTH_FUTURE.termMonths,
  capMan: YOUTH_FUTURE.monthlyCap / 10000,
  baseRatePct: YOUTH_FUTURE.baseRatePct,
  contribPct: { general: 6, preferred: 12, taxOnly: 0 },
};

const LEAP_DEFAULT: LeapState = {
  monthlyMan: YOUTH_LEAP.monthlyCap / 10000,
  tierKey: YOUTH_LEAP.tiers[0].key,
  rate1Pct: YOUTH_LEAP.baseRatePct,
  rate2Pct: YOUTH_LEAP.baseRateAfterFixedPct,
  months: YOUTH_LEAP.termMonths,
  capMan: YOUTH_LEAP.monthlyCap / 10000,
  fixedMonths: YOUTH_LEAP.fixedRateMonths,
  base1Pct: YOUTH_LEAP.baseRatePct,
  base2Pct: YOUTH_LEAP.baseRateAfterFixedPct,
  tiers: YOUTH_LEAP.tiers.map((t) => ({ ...t })),
};

const BINS = 28;

export function YouthLeapCalculator() {
  const [product, setProduct] = useState<Product>("future");
  const [fut, setFut] = useState<FutureState>(FUTURE_DEFAULT);
  const [leap, setLeap] = useState<LeapState>(LEAP_DEFAULT);
  const [taxPct, setTaxPct] = useState(INTEREST_TAX_PCT);
  const [currency, setCurrency] = useState<"usd" | "krw">("usd");
  const [applyTax, setApplyTax] = useState<"on" | "off">("on");
  const [prices, setPrices] = useState<PricePoint[] | null>(null);
  const [fx, setFx] = useState<PricePoint[] | null>(null);
  const [dataEnd, setDataEnd] = useState("");
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([loadTickerData("SPY"), loadFxData("USD")])
      .then(([spy, usd]) => {
        if (!alive) return;
        setPrices(spy.prices as PricePoint[]);
        setFx(usd.rates as PricePoint[]);
        setDataEnd(spy.data_end);
      })
      .catch(() => {
        if (alive) setLoadError(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const tier = leap.tiers.filter((t) => t.key === leap.tierKey)[0] ?? leap.tiers[0];
  const months = product === "future" ? fut.months : leap.months;

  const result = useMemo(() => {
    if (product === "future") {
      const monthly = Math.min(fut.monthlyMan, fut.capMan) * 10000;
      return computeSavings({
        monthly,
        months: fut.months,
        rateAt: () => fut.ratePct,
        contributionRateAt: () => fut.baseRatePct,
        monthlyContribution: monthly * (fut.contribPct[fut.type] / 100),
        interestTaxPct: taxPct,
      });
    }
    const monthly = Math.min(leap.monthlyMan, leap.capMan) * 10000;
    return computeSavings({
      monthly,
      months: leap.months,
      rateAt: twoPhaseRate(leap.rate1Pct, leap.rate2Pct, leap.fixedMonths),
      contributionRateAt: twoPhaseRate(leap.base1Pct, leap.base2Pct, leap.fixedMonths),
      monthlyContribution: youthLeapMonthlyContribution(monthly, tier, leap.capMan * 10000),
      interestTaxPct: taxPct,
    });
  }, [product, fut, leap, tier, taxPct]);

  const monthlyWon = result.principal / Math.max(1, months);
  const monthlyContribution = result.contribution / Math.max(1, months);

  const summary = useMemo(() => {
    if (!prices) return null;
    if (currency === "krw" && !fx) return null;
    return summarizeDca(dcaWindows(prices, months, currency === "krw" ? fx ?? undefined : undefined));
  }, [prices, fx, months, currency]);

  const spy = useMemo(() => {
    if (!summary || result.principal <= 0) return null;
    const principal = result.principal;
    const finalOf = (w: DcaWindow) => {
      const gross = principal * w.multiple;
      return applyTax === "on" ? afterOverseasGainTax(gross, principal, TAXABLE.overseasGainDeduction, TAXABLE.overseasGainTaxPct) : gross;
    };
    const finals = summary.sorted.map(finalOf); // 세금은 차익에만 붙으므로 순서가 유지된다
    let belowSavings = 0;
    let belowPrincipal = 0;
    for (let k = 0; k < finals.length; k += 1) {
      if (finals[k] < result.total) belowSavings += 1;
      if (finals[k] < principal) belowPrincipal += 1;
    }
    const lo = Math.min(finals[0], principal);
    const hi = Math.max(finals[finals.length - 1], result.total);
    const bins: number[] = [];
    for (let k = 0; k < BINS; k += 1) bins.push(0);
    for (let k = 0; k < finals.length; k += 1) {
      const b = Math.min(BINS - 1, Math.floor(((finals[k] - lo) / (hi - lo || 1)) * BINS));
      bins[b] += 1;
    }
    const rows = [
      { label: "가장 나빴던 구간", w: summary.worst },
      { label: "하위 10%", w: summary.p10 },
      { label: "한가운데(중앙값)", w: summary.median },
      { label: "상위 10%", w: summary.p90 },
      { label: "가장 좋았던 구간", w: summary.best },
    ].map((r) => {
      const f = finalOf(r.w);
      return { ...r, final: f, diff: f - result.total, irr: annuityIrrPct(monthlyWon, months, f) };
    });
    return { rows, bins, lo, hi, belowSavings: belowSavings / finals.length, belowPrincipal: belowPrincipal / finals.length };
  }, [summary, result, applyTax, monthlyWon, months]);

  const setF = <K extends keyof FutureState>(k: K) => (v: FutureState[K]) => setFut((p) => ({ ...p, [k]: v }));
  const setL = <K extends keyof LeapState>(k: K) => (v: LeapState[K]) => setLeap((p) => ({ ...p, [k]: v }));
  const setTier = (k: "matchLimit" | "matchPct" | "extendedPct") => (v: number) =>
    setLeap((p) => ({ ...p, tiers: p.tiers.map((t) => (t.key === p.tierKey ? { ...t, [k]: k === "matchLimit" ? v * 10000 : v } : t)) }));

  const W = 320;
  const H = 96;
  const maxBin = spy ? Math.max.apply(null, spy.bins) : 1;
  const xOf = (v: number) => (spy ? ((v - spy.lo) / (spy.hi - spy.lo || 1)) * W : 0);
  const name = product === "future" ? YOUTH_FUTURE.name : YOUTH_LEAP.name;

  return (
    <div className="grid min-w-0 gap-6">
      <Segmented
        value={product}
        onChange={setProduct}
        options={[
          { value: "future", label: "청년미래적금 (3년 · 2026년 출시)" },
          { value: "leap", label: "청년도약계좌 (5년 · 기존 가입자)" },
        ]}
      />

      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid min-w-0 gap-5">
          {product === "future" ? (
            <div className="grid min-w-0 gap-5 rounded-none border border-border-strong bg-card p-5 sm:grid-cols-2 sm:p-7">
              <Field
                label="매달 넣는 돈"
                value={fut.monthlyMan}
                onChange={setF("monthlyMan")}
                suffix="만원"
                step={5}
                max={fut.capMan}
                hint={`월 최대 ${fut.capMan}만원. 자유 납입이지만 여기서는 매달 같은 금액을 넣는다고 계산합니다.`}
              />
              <SelectField
                label="가입 유형 (기여금 비율)"
                value={fut.type}
                onChange={setF("type")}
                options={YOUTH_FUTURE.types.map((t) => ({ value: t.key, label: t.label }))}
                hint={YOUTH_FUTURE.types.filter((t) => t.key === fut.type)[0].who}
              />
              <div className="min-w-0 sm:col-span-2">
                <Field
                  label="적용 금리 (연, 3년 고정)"
                  value={fut.ratePct}
                  onChange={setF("ratePct")}
                  suffix="%"
                  step={0.1}
                  max={20}
                  hint={`기본금리 ${YOUTH_FUTURE.baseRatePct}%가 기본값입니다. 총급여 3,600만원 이하 +${YOUTH_FUTURE.incomeBonusPct}%p, 재무상담 이수 +${YOUTH_FUTURE.counselingBonusPct}%p, 급여 이체·카드 실적 같은 은행별 우대를 모두 받으면 최고 7~8%입니다. 내가 실제로 받는 금리를 넣어 보세요.`}
                />
              </div>
            </div>
          ) : (
            <div className="grid min-w-0 gap-5 rounded-none border border-border-strong bg-card p-5 sm:grid-cols-2 sm:p-7">
              <Field
                label="매달 넣는 돈"
                value={leap.monthlyMan}
                onChange={setL("monthlyMan")}
                suffix="만원"
                step={5}
                max={leap.capMan}
                hint={`월 최대 ${leap.capMan}만원. 5년 내내 같은 금액을 넣는다고 계산합니다.`}
              />
              <SelectField
                label="소득 구간 (가입·갱신 심사 때의 총급여)"
                value={leap.tierKey}
                onChange={setL("tierKey")}
                options={leap.tiers.map((t) => ({ value: t.key, label: t.label }))}
                hint={`이 구간의 월 기여금: ${won(youthLeapMonthlyContribution(Math.min(leap.monthlyMan, leap.capMan) * 10000, tier, leap.capMan * 10000))}`}
              />
              <Field
                label="처음 3년 금리 (연, 고정)"
                value={leap.rate1Pct}
                onChange={setL("rate1Pct")}
                suffix="%"
                step={0.1}
                max={20}
                hint={`기본 ${YOUTH_LEAP.baseRatePct}% + 우대 최대 ${YOUTH_LEAP.maxPreferentialPct}%p = 최고 6.0%`}
              />
              <Field
                label="4~5년차 금리 (연, 변동)"
                value={leap.rate2Pct}
                onChange={setL("rate2Pct")}
                suffix="%"
                step={0.1}
                max={20}
                hint="3년이 지나면 해마다 바뀝니다. 2026년 6월 보도에 따르면 주요 은행 기본금리가 3.0%로 내려갔습니다. 가입한 은행 앱에서 확인해 넣으세요."
              />
            </div>
          )}

          {product === "future" ? (
            <RuleBox title="제도 값 바꾸기" note="2026년 12월 1일에 확인한 값이 기본으로 들어 있습니다. 제도가 바뀌었거나 다른 가정을 보고 싶으면 고쳐서 계산하세요." onReset={() => { setFut((p) => ({ ...FUTURE_DEFAULT, monthlyMan: p.monthlyMan, type: p.type, ratePct: p.ratePct })); setTaxPct(INTEREST_TAX_PCT); }}>
              <Field label="만기" value={fut.months} onChange={setF("months")} suffix="개월" min={1} max={120} />
              <Field label="월 납입 한도" value={fut.capMan} onChange={setF("capMan")} suffix="만원" step={5} />
              <Field
                label="기여금 비율 (선택한 유형)"
                value={fut.contribPct[fut.type]}
                onChange={(v) => setFut((p) => ({ ...p, contribPct: { ...p.contribPct, [p.type]: v } }))}
                suffix="%"
                step={0.5}
                max={100}
                hint={`우대형을 ${YOUTH_FUTURE.pendingPreferredContributionPct}%로 올리는 2027년 예산안이 국회 심의 중입니다(미확정).`}
              />
              <Field label="기여금에 붙는 금리" value={fut.baseRatePct} onChange={setF("baseRatePct")} suffix="%" step={0.1} max={20} hint="기본금리가 적용된다고 봤습니다." />
              <Field label="이자소득세율" value={taxPct} onChange={setTaxPct} suffix="%" step={0.1} max={50} hint="일반 적금과 견줄 때 쓰는 세율" />
            </RuleBox>
          ) : (
            <RuleBox title="제도 값 바꾸기" note="2026년 12월 1일에 확인한 값이 기본으로 들어 있습니다. 기여금 값은 위에서 고른 소득 구간에 대한 것입니다." onReset={() => { setLeap((p) => ({ ...LEAP_DEFAULT, monthlyMan: p.monthlyMan, tierKey: p.tierKey, rate1Pct: p.rate1Pct, rate2Pct: p.rate2Pct })); setTaxPct(INTEREST_TAX_PCT); }}>
              <Field label="만기" value={leap.months} onChange={setL("months")} suffix="개월" min={1} max={120} />
              <Field label="월 납입 한도" value={leap.capMan} onChange={setL("capMan")} suffix="만원" step={5} />
              <Field label="금리 고정 기간" value={leap.fixedMonths} onChange={setL("fixedMonths")} suffix="개월" max={120} />
              <Field label="기여금 매칭 한도 (월)" value={tier.matchLimit / 10000} onChange={setTier("matchLimit")} suffix="만원" step={5} hint="이 금액까지 아래 매칭 비율 적용" />
              <Field label="매칭 비율" value={tier.matchPct} onChange={setTier("matchPct")} suffix="%" step={0.1} max={100} />
              <Field label="한도 초과분 비율" value={tier.extendedPct} onChange={setTier("extendedPct")} suffix="%" step={0.1} max={100} hint="2025년 1월 납입분부터" />
              <Field label="기여금 금리 (처음 3년)" value={leap.base1Pct} onChange={setL("base1Pct")} suffix="%" step={0.1} max={20} />
              <Field label="기여금 금리 (4~5년차)" value={leap.base2Pct} onChange={setL("base2Pct")} suffix="%" step={0.1} max={20} />
              <Field label="이자소득세율" value={taxPct} onChange={setTaxPct} suffix="%" step={0.1} max={50} />
            </RuleBox>
          )}
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24" aria-live="polite">
          <div className="surface rounded-none border border-border-strong p-6 shadow-medium">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">만기에 받는 돈 · {name}</p>
            <p className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary">{won(result.total)}</p>
            <p className="mt-2 text-[13px] tabular-nums text-secondary">
              월 {won(monthlyWon)} × {months}개월 · 약속된 금액(확정)
            </p>

            <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong">
              <Row label="내가 넣은 원금" value={won(result.principal)} />
              <Row label="이자" sub="비과세라 세금 없이 그대로" value={won(result.interest)} />
              <Row label="정부 기여금" sub={`월 ${won(monthlyContribution)}`} value={won(result.contribution)} />
              <Row label="기여금에 붙은 이자" value={won(result.contributionInterest)} />
              <Row label="비과세로 아낀 세금" sub="위 이자에 이미 들어 있는 금액" value={won(result.taxSaved)} />
            </dl>

            <div className="mt-5 rounded-2xl bg-card-subtle p-4">
              <p className="text-[12px] text-secondary">같은 금리의 일반 적금(이자에 세금)보다</p>
              <p className="mt-1 text-[26px] font-semibold tabular-nums tracking-[-0.02em] text-primary">{signedWon(result.extraOverPlain)}</p>
              <p className="mt-1 text-[12px] tabular-nums text-secondary">일반 적금이었다면 {won(result.plainTotal)}</p>
            </div>

            <dl className="mt-4 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong">
              <Row label="일반 적금으로 치면" sub="세금 내는 단리 적금 금리로 환산 (정부 발표와 같은 방식)" value={`연 ${pct(result.equivalentTaxableRatePct, 2)}`} strong />
              <Row label="연 환산 수익률" sub="돈이 들어간 시점을 반영한 복리 수익률. 아래 S&P500과 같은 잣대" value={`연 ${pct(result.irrPct, 2)}`} />
            </dl>
            <p className="mt-4 text-[11px] leading-5 text-secondary">
              만기까지 유지하고 매달 같은 금액을 넣는 경우입니다. 중간에 해지하면 기여금과 비과세를 받지 못할 수 있습니다. 은행의 실제 이자 계산(일 단위)과 몇천 원 차이가 날 수 있습니다.
            </p>
          </div>
        </aside>
      </div>

      <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Fixed vs Variable</p>
        <h2 className="mt-3 text-[24px] font-medium tracking-[-0.03em] text-primary sm:text-[28px]">같은 돈을 S&amp;P500에 매달 넣었다면</h2>
        <p className="mt-3 max-w-3xl text-[14px] leading-7 text-secondary">
          월 {won(monthlyWon)}을 {months}개월 동안 S&amp;P500 ETF(SPY, 배당 재투자)에 넣은 과거의 모든 구간을 계산했습니다. 적금은 결과가 하나로 정해져 있지만(확정 수익), 주식은 언제 시작했느냐에 따라
          결과가 크게 달랐습니다(변동 수익). 아래는 예측이 아니라 지나간 기록의 분포입니다.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Segmented
            label="기준 통화"
            value={currency}
            onChange={setCurrency}
            options={[
              { value: "usd", label: "달러 기준 (1993년~)" },
              { value: "krw", label: "원화 환산 (2003년 12월~)" },
            ]}
          />
          <Segmented
            label="해외 주식 양도세 (250만원 공제 후 22%)"
            value={applyTax}
            onChange={setApplyTax}
            options={[
              { value: "on", label: "뺀 금액으로" },
              { value: "off", label: "세전으로" },
            ]}
          />
        </div>

        {loadError ? (
          <p className="mt-6 rounded-2xl bg-card-subtle px-4 py-5 text-[14px] text-secondary">가격 데이터를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요. 위쪽 적금 계산은 그대로 쓸 수 있습니다.</p>
        ) : !spy || !summary ? (
          <div className="mt-6 h-48 animate-pulse rounded-2xl bg-card-subtle" aria-label="과거 구간을 계산하는 중" />
        ) : (
          <div className="mt-6 grid min-w-0 gap-6">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-card-subtle p-4">
                <p className="text-[12px] text-secondary">계산한 구간</p>
                <p className="mt-1 text-[22px] font-semibold tabular-nums text-primary">{summary.count.toLocaleString("ko-KR")}개</p>
                <p className="mt-1 text-[11px] tabular-nums text-secondary">
                  시작일 {ym(summary.firstStart)} ~ {ym(summary.lastStart)}, 모든 거래일
                </p>
              </div>
              <div className="rounded-2xl bg-card-subtle p-4">
                <p className="text-[12px] text-secondary">이 적금보다 적게 남은 구간</p>
                <p className="mt-1 text-[22px] font-semibold tabular-nums text-primary">{pct(spy.belowSavings * 100)}</p>
                <p className="mt-1 text-[11px] text-secondary">나머지 {pct((1 - spy.belowSavings) * 100)}는 적금보다 많이 남았습니다</p>
              </div>
              <div className="rounded-2xl bg-card-subtle p-4">
                <p className="text-[12px] text-secondary">원금보다 줄어든 구간</p>
                <p className="mt-1 text-[22px] font-semibold tabular-nums text-primary">{pct(spy.belowPrincipal * 100)}</p>
                <p className="mt-1 text-[11px] text-secondary">적금은 이 비율이 0%입니다</p>
              </div>
            </div>

            <div className="min-w-0">
              <svg viewBox={`0 0 ${W} ${H}`} className="h-[120px] w-full" preserveAspectRatio="none" role="img" aria-label="과거 구간별 최종 금액 분포. 세로선은 적금 만기 수령액과 원금">
                {spy.bins.map((c, k) => {
                  const bw = W / BINS;
                  const h = (c / maxBin) * (H - 6);
                  return <rect key={k} x={k * bw + 0.6} y={H - h} width={bw - 1.2} height={h} fill="var(--border-strong)" />;
                })}
                <line x1={xOf(result.principal)} x2={xOf(result.principal)} y1="0" y2={H} stroke="var(--text-secondary)" strokeDasharray="3 3" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <line x1={xOf(result.total)} x2={xOf(result.total)} y1="0" y2={H} stroke="#FF8A5B" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </svg>
              <div className="mt-1 flex justify-between gap-2 text-[11px] tabular-nums text-secondary">
                <span>{won(spy.lo)}</span>
                <span className="truncate">막대 = 구간 수 · 주황 선 = 적금 {won(result.total)} · 점선 = 원금</span>
                <span>{won(spy.hi)}</span>
              </div>
            </div>

            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-border text-left text-[12px] text-secondary">
                    <th className="py-2 pr-3 font-medium">S&amp;P500 적립 결과</th>
                    <th className="py-2 pr-3 text-right font-medium">최종 금액</th>
                    <th className="py-2 pr-3 text-right font-medium">적금과의 차이</th>
                    <th className="py-2 pr-3 text-right font-medium">연 환산</th>
                    <th className="py-2 text-right font-medium">구간</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {spy.rows.map((r) => (
                    <tr key={r.label} className="border-b border-border">
                      <td className="py-2.5 pr-3 text-primary">{r.label}</td>
                      <td className="py-2.5 pr-3 text-right font-medium text-primary">{won(r.final)}</td>
                      <td className={`py-2.5 pr-3 text-right font-medium ${r.diff >= 0 ? "text-up" : "text-down"}`}>{signedWon(r.diff)}</td>
                      <td className={`py-2.5 pr-3 text-right ${r.irr >= 0 ? "text-up" : "text-down"}`}>{pct(r.irr)}</td>
                      <td className="py-2.5 text-right text-secondary">
                        {ym(r.w.start)} ~ {ym(r.w.end)}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td className="py-2.5 pr-3 text-primary">{name} (확정)</td>
                    <td className="py-2.5 pr-3 text-right font-semibold text-primary">{won(result.total)}</td>
                    <td className="py-2.5 pr-3 text-right text-secondary">기준</td>
                    <td className="py-2.5 pr-3 text-right text-primary">{pct(result.irrPct)}</td>
                    <td className="py-2.5 text-right text-secondary">언제 시작해도 같음</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <ul className="grid gap-2 text-[12px] leading-6 text-secondary">
              <li>· 적금의 숫자는 약속된 값이고, S&amp;P500의 숫자는 지나간 기록입니다. 앞으로의 {months}개월이 이 분포 안에 들어온다는 보장은 없습니다.</li>
              <li>· 구간들은 하루씩 밀어 가며 만든 것이라 서로 많이 겹칩니다. &ldquo;{pct(spy.belowSavings * 100)}&rdquo;는 독립된 시행의 확률이 아니라 과거에 그런 시작일이 차지한 비율입니다.</li>
              <li>
                · {currency === "usd" ? "달러 기준은 환율 변화를 뺀 값입니다. 원화로 투자하면 환율에 따라 결과가 더 좋아지거나 나빠집니다." : "원화 환산은 환율 자료가 있는 2003년 12월 이후 구간만 포함합니다(2000년대 초 하락장 시작 구간이 빠집니다)."}{" "}
                {applyTax === "on" ? "양도세는 만기에 한 번에 팔고 그해 다른 해외 주식 손익이 없다고 보고 계산했습니다." : "세전 금액입니다."} 배당에 붙는 세금, 매매 수수료, 환전 비용은 넣지 않았습니다.
              </li>
              <li>· 가격 자료: SPY 수정주가(배당 재투자 반영), {dataEnd ? `${dataEnd}까지` : "최근 거래일까지"}. 매달 납입일은 시작일로부터 한 달 간격의 첫 거래일 종가입니다.</li>
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
