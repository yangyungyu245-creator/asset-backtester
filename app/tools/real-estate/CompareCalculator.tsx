"use client";

import { useMemo, useState } from "react";
import { breakEvenGrowth, simulateBuy, simulateJeonse, simulateRent, type CompareInput } from "@/lib/realestate/compare";
import { REPAY_LABEL, type RepayType } from "@/lib/realestate/loan";
import { RE_RULES, type ReRules } from "@/lib/realestate/rules";
import { acquisitionTax, conversionCap, impliedConversionRate } from "@/lib/realestate/tax";
import { Eyebrow, Field, Row, Segmented, Toggle, manHint, pct, won } from "./ui";

const MAN = 10000;
// 범주 색: 빨강·파랑(상승·하락 전용)을 피한다
const COLOR = { buy: "#FF8A5B", jeonse: "#E8C547", rent: "#5FD3A8" };

type S = {
  cash: number;
  budget: number;
  years: number;
  investPct: number;
  growthPct: number;
  rentGrowthPct: number;
  buyPrice: number;
  loan: number;
  loanPct: number;
  loanYears: number;
  loanType: RepayType;
  over85: boolean;
  oneHouse: boolean;
  upkeepPct: number;
  jeonse: number;
  jeonseLoan: number;
  jeonseLoanPct: number;
  rentDeposit: number;
  rent: number;
  // 제도 값(바꿀 수 있음)
  highPrice: number;
  fairPct: number;
  publicPct: number;
  baseRatePct: number;
};

const DEFAULTS: S = {
  cash: 30000,
  budget: 250,
  years: 10,
  investPct: 5,
  growthPct: 3,
  rentGrowthPct: 2,
  buyPrice: 80000,
  loan: 50000,
  loanPct: 4.5,
  loanYears: 30,
  loanType: "equalPayment",
  over85: false,
  oneHouse: true,
  upkeepPct: 0.2,
  jeonse: 50000,
  jeonseLoan: 20000,
  jeonseLoanPct: 4.2,
  rentDeposit: 10000,
  rent: 150,
  highPrice: RE_RULES.capitalGains.highPriceThreshold / MAN,
  fairPct: RE_RULES.propertyTax.fairMarketRatio * 100,
  publicPct: 70,
  baseRatePct: RE_RULES.conversion.baseRate * 100,
};

function GroupTitle({ color, children }: { color?: string; children: string }) {
  return (
    <h3 className="flex items-center gap-2 text-[15px] font-medium text-primary sm:col-span-2">
      {color ? <span className="inline-block h-2.5 w-2.5 rounded-[999px]" style={{ background: color }} /> : null}
      {children}
    </h3>
  );
}

export function CompareCalculator() {
  const [s, setS] = useState<S>(DEFAULTS);
  const set =
    <K extends keyof S>(k: K) =>
    (v: S[K]) =>
      setS((prev) => ({ ...prev, [k]: v }));

  const r = useMemo(() => {
    const rules: ReRules = {
      ...RE_RULES,
      capitalGains: { ...RE_RULES.capitalGains, highPriceThreshold: s.highPrice * MAN },
      propertyTax: { ...RE_RULES.propertyTax, fairMarketRatio: s.fairPct / 100 },
      conversion: { ...RE_RULES.conversion, baseRate: s.baseRatePct / 100 },
    };
    const years = Math.max(1, Math.min(40, Math.round(s.years)));
    const input: CompareInput = {
      cash: s.cash * MAN,
      monthlyBudget: s.budget * MAN,
      years,
      investReturn: s.investPct / 100,
      priceGrowth: s.growthPct / 100,
      rentGrowth: s.rentGrowthPct / 100,
      buyPrice: s.buyPrice * MAN,
      loanAmount: Math.min(s.loan, s.buyPrice) * MAN,
      loanRate: s.loanPct / 100,
      loanYears: Math.max(1, s.loanYears),
      loanType: s.loanType,
      over85: s.over85,
      oneHouse: s.oneHouse,
      publicPriceRatio: s.publicPct / 100,
      upkeepRate: s.upkeepPct / 100,
      jeonseDeposit: s.jeonse * MAN,
      jeonseLoan: Math.min(s.jeonseLoan, s.jeonse) * MAN,
      jeonseLoanRate: s.jeonseLoanPct / 100,
      rentDeposit: s.rentDeposit * MAN,
      monthlyRent: s.rent * MAN,
    };
    const buy = simulateBuy(input, rules);
    const jeonse = simulateJeonse(input, rules);
    const rent = simulateRent(input, rules);
    const beJeonse = breakEvenGrowth(input, rules, jeonse.netWorth);
    const beRent = breakEvenGrowth(input, rules, rent.netWorth);
    const cap = conversionCap(rules.conversion);
    const implied = impliedConversionRate(input.jeonseDeposit, input.rentDeposit, input.monthlyRent);
    const acq = acquisitionTax(input.buyPrice, input.over85, rules.acquisition);
    return { input, years, buy, jeonse, rent, beJeonse, beRent, cap, implied, acq };
  }, [s]);

  const items = [
    { key: "buy" as const, name: "매매", res: r.buy },
    { key: "jeonse" as const, name: "전세", res: r.jeonse },
    { key: "rent" as const, name: "월세", res: r.rent },
  ];
  const best = items.reduce((a, b) => (b.res.netWorth > a.res.netWorth ? b : a));
  const maxAbs = Math.max(1, ...items.map((i) => Math.abs(i.res.netWorth)));
  const short = items.filter((i) => i.res.minInvest < 0);

  const W = 720;
  const H = 240;
  const PAD = { l: 8, r: 8, t: 12, b: 12 };
  const all = items.reduce<number[]>((acc, i) => acc.concat(i.res.path), []);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const x = (k: number) => PAD.l + (k / Math.max(1, r.years)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo || 1)) * (H - PAD.t - PAD.b);

  const beText = (g: number | null) => (g == null ? "범위 밖" : `연 ${(g * 100).toFixed(2)}%`);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="grid min-w-0 gap-6">
        <div className="grid gap-5 rounded-none border border-border-strong bg-card p-5 sm:grid-cols-2 sm:p-7">
          <GroupTitle>공통 조건</GroupTitle>
          <Field label="지금 가진 현금" value={s.cash} onChange={set("cash")} suffix="만원" step={1000} hint={`${manHint(s.cash)} · 세 경우 모두 이 돈으로 시작합니다`} />
          <Field label="매달 주거·저축에 쓰는 돈" value={s.budget} onChange={set("budget")} suffix="만원" step={10} hint="대출 상환·월세를 내고 남는 돈은 투자한다고 봅니다" />
          <Field label="비교 기간" value={s.years} onChange={set("years")} suffix="년" min={1} max={40} hint="이 기간 뒤 집을 팔거나 보증금을 돌려받는다고 가정" />
          <Field label="남는 돈의 투자 수익률 (연)" value={s.investPct} onChange={set("investPct")} suffix="%" step={0.5} min={-5} max={20} hint="집에 묶이지 않은 돈의 기회비용. 세금을 뗀 뒤 기준으로 넣어 주세요" />
          <Field label="집값 상승률 가정 (연)" value={s.growthPct} onChange={set("growthPct")} suffix="%" step={0.5} min={-20} max={30} />
          <Field label="전세금·월세 상승률 (연)" value={s.rentGrowthPct} onChange={set("rentGrowthPct")} suffix="%" step={0.5} min={-10} max={20} hint="2년마다 재계약할 때 한꺼번에 반영" />

          <div className="h-px bg-border sm:col-span-2" />
          <GroupTitle color={COLOR.buy}>매매</GroupTitle>
          <Field label="매매가" value={s.buyPrice} onChange={set("buyPrice")} suffix="만원" step={1000} min={1000} hint={manHint(s.buyPrice)} />
          <Field label="주택담보대출" value={s.loan} onChange={set("loan")} suffix="만원" step={1000} hint={`${manHint(Math.min(s.loan, s.buyPrice))} · 집값의 ${((Math.min(s.loan, s.buyPrice) / Math.max(1, s.buyPrice)) * 100).toFixed(0)}%`} />
          <Field label="대출 금리 (연)" value={s.loanPct} onChange={set("loanPct")} suffix="%" step={0.1} max={20} />
          <Field label="대출 기간" value={s.loanYears} onChange={set("loanYears")} suffix="년" min={1} max={50} />
          <div className="sm:col-span-2">
            <Segmented
              label="상환 방식"
              value={s.loanType}
              onChange={set("loanType")}
              options={(Object.keys(REPAY_LABEL) as RepayType[]).map((k) => ({ value: k, label: REPAY_LABEL[k] }))}
            />
          </div>
          <Toggle label="1세대 1주택으로 실거주" checked={s.oneHouse} onChange={set("oneHouse")} hint="2년 이상 보유·거주하면 양도세 비과세(고가주택 기준 이하). 끄면 일반 과세로 계산" />
          <Toggle label="전용면적 85㎡ 초과" checked={s.over85} onChange={set("over85")} hint="취득할 때 농어촌특별세 0.2%가 더 붙습니다" />
          <Field label="수선·유지비 (집값 대비 연)" value={s.upkeepPct} onChange={set("upkeepPct")} suffix="%" step={0.1} max={5} hint="집주인이 부담하는 수리비 등. 제도 값이 아닌 가정입니다" />
          <div className="hidden sm:block" />

          <div className="h-px bg-border sm:col-span-2" />
          <GroupTitle color={COLOR.jeonse}>전세</GroupTitle>
          <Field label="전세 보증금" value={s.jeonse} onChange={set("jeonse")} suffix="만원" step={1000} hint={manHint(s.jeonse)} />
          <Field label="전세자금대출" value={s.jeonseLoan} onChange={set("jeonseLoan")} suffix="만원" step={1000} hint="이자만 내다가 나갈 때 갚는 것으로 계산" />
          <Field label="전세대출 금리 (연)" value={s.jeonseLoanPct} onChange={set("jeonseLoanPct")} suffix="%" step={0.1} max={20} />
          <div className="hidden sm:block" />

          <div className="h-px bg-border sm:col-span-2" />
          <GroupTitle color={COLOR.rent}>월세</GroupTitle>
          <Field label="월세 보증금" value={s.rentDeposit} onChange={set("rentDeposit")} suffix="만원" step={500} hint={manHint(s.rentDeposit)} />
          <Field label="월세" value={s.rent} onChange={set("rent")} suffix="만원" step={5} />

          <details className="rounded-xl bg-card-subtle px-4 py-3 sm:col-span-2">
            <summary className="cursor-pointer text-[13px] font-medium text-primary">제도 값 바꾸기 ({RE_RULES.year}년 기준 기본값)</summary>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <Field label="양도세 고가주택 기준" value={s.highPrice} onChange={set("highPrice")} suffix="만원" step={1000} hint="1세대 1주택은 이 금액 초과분의 차익만 과세 (현행 12억원)" />
              <Field label="재산세 공정시장가액비율" value={s.fairPct} onChange={set("fairPct")} suffix="%" max={100} hint="공시가격에 곱해 과세표준을 구하는 비율 (주택 60%)" />
              <Field label="공시가격 ÷ 시세" value={s.publicPct} onChange={set("publicPct")} suffix="%" max={100} hint="집마다 다릅니다. 실제 공시가격을 알면 맞춰 넣으세요 (가정값)" />
              <Field label="한국은행 기준금리" value={s.baseRatePct} onChange={set("baseRatePct")} suffix="%" step={0.25} max={20} hint={`전월세 전환율 상한 계산용 · ${RE_RULES.conversion.baseRateDate} 결정 3.25%`} />
            </div>
            <p className="mt-3 text-[11px] leading-5 text-secondary">
              취득세율(6억 이하 1% · 6~9억 1~3% · 9억 초과 3%)과 중개보수 상한 요율표는 화면에서 바꿀 수 없고 lib/realestate/rules.ts의 표를 그대로 씁니다.
            </p>
          </details>
        </div>

        <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
          <Eyebrow>Net worth path</Eyebrow>
          <h2 className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-primary">해마다 순자산은 이렇게 달라집니다</h2>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-secondary">
            {items.map((i) => (
              <span key={i.key} className="flex items-center gap-2">
                <span className="inline-block h-[3px] w-5 rounded-full" style={{ background: COLOR[i.key] }} />
                {i.name}
              </span>
            ))}
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label="매매, 전세, 월세의 연도별 순자산">
            {items.map((i) => (
              <polyline
                key={i.key}
                points={i.res.path.map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}
                fill="none"
                stroke={COLOR[i.key]}
                strokeWidth="2.25"
                strokeLinejoin="round"
              />
            ))}
          </svg>
          <div className="mt-1 flex justify-between text-[11px] tabular-nums text-secondary">
            <span>지금 · {won(lo)}~</span>
            <span>{r.years}년 뒤 · ~{won(hi)}</span>
          </div>
          <p className="mt-3 text-[12px] leading-5 text-secondary">
            중간 연도의 값은 집을 팔지 않은 장부상 순자산(집값 − 남은 대출 + 투자 계좌)입니다. 맨 오른쪽 카드의 기간 말 순자산은 여기에서 파는 비용과 양도세를 뺀 값이라 선의
            끝점보다 조금 낮을 수 있습니다.
          </p>
        </section>

        <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
          <Eyebrow>Cost breakdown</Eyebrow>
          <h2 className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-primary">{r.years}년 동안 나가는 돈</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            <dl className="grid content-start gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
              <Row label="매매 — 취득세 등" sub={`세율 ${pct(r.acq.rate)} + 지방교육세${s.over85 ? " + 농특세" : ""}`} value={won(r.buy.acquisition)} />
              <Row label="중개보수 (살 때+팔 때)" sub="상한 요율 기준" value={won(r.buy.brokerBuy + r.buy.brokerSell)} />
              <Row label="대출 이자 합계" value={won(r.buy.interestTotal)} />
              <Row label="재산세 합계" value={won(r.buy.propertyTaxTotal)} />
              <Row label="양도세" sub={r.buy.cgt.exempt ? "1세대 1주택 비과세" : r.buy.cgt.gain <= 0 ? "차익 없음" : `과세 대상 차익 ${won(r.buy.cgt.taxableGain)}`} value={won(r.buy.cgt.total)} />
              <Row label="파는 값" sub={`남은 대출 ${won(r.buy.loanBalance)}`} value={won(r.buy.salePrice)} />
            </dl>
            <dl className="grid content-start gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
              <Row label="전세 — 중개보수" value={won(r.jeonse.broker)} />
              <Row label="전세대출 이자 합계" value={won(r.jeonse.interestTotal)} />
              <Row label="마지막 보증금" sub="재계약 때 오른 만큼 더 냄" value={won(r.jeonse.depositEnd)} />
            </dl>
            <dl className="grid content-start gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
              <Row label="월세 — 중개보수" value={won(r.rent.broker)} />
              <Row label="월세 합계" value={won(r.rent.rentTotal)} />
              <Row label="마지막 월세" value={won(r.rent.rentEnd)} />
            </dl>
          </div>
        </section>
      </div>

      <aside className="min-w-0 lg:sticky lg:top-24" aria-live="polite">
        <div className="surface rounded-none border border-border-strong p-6 shadow-medium">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">{r.years}년 뒤 순자산</p>
          <p className="mt-3 text-[15px] text-secondary">
            이 가정에서는 <span className="font-semibold text-primary">{best.name}</span>가 가장 많이 남습니다
          </p>
          <div className="mt-5 grid gap-4">
            {items.map((i) => (
              <div key={i.key} className="min-w-0">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex items-center gap-2 text-[13px] text-secondary">
                    <span className="inline-block h-2.5 w-2.5 rounded-[999px]" style={{ background: COLOR[i.key] }} />
                    {i.name}
                  </span>
                  <span className="text-[20px] font-semibold tabular-nums tracking-[-0.02em] text-primary">{won(i.res.netWorth)}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(2, (Math.max(0, i.res.netWorth) / maxAbs) * 100)}%`, background: COLOR[i.key] }} />
                </div>
                {i.key !== best.key ? (
                  <p className="mt-1 text-right text-[11px] tabular-nums text-secondary">
                    {best.name}보다 {won(best.res.netWorth - i.res.netWorth)} 적음
                  </p>
                ) : null}
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl bg-card-subtle p-4">
            <p className="text-[12px] text-secondary">손익분기 집값 상승률</p>
            <p className="mt-1 text-[26px] font-semibold tabular-nums tracking-[-0.02em] text-primary">{beText(r.beJeonse)}</p>
            <p className="mt-1 text-[13px] leading-5 text-secondary">집값이 해마다 이보다 많이 오르면 전세보다 매매가 유리합니다.</p>
          </div>
          <dl className="mt-3 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
            <Row label="월세와 비교한 손익분기" value={beText(r.beRent)} />
            <Row label="지금 넣은 집값 상승률 가정" value={`연 ${s.growthPct}%`} />
            <Row
              label="이 전세↔월세 조건의 전환율"
              sub={`법정 상한 ${pct(r.cap)} (기준금리 + 2%p, 갱신·계약 중 전환에 적용)`}
              value={r.implied == null ? "—" : `연 ${pct(r.implied)}`}
            />
          </dl>

          {short.length > 0 ? (
            <p className="mt-4 rounded-xl border border-border-strong px-4 py-3 text-[12px] leading-5 text-primary">
              {short.map((i) => i.name).join("·")}의 경우 가진 현금과 월 예산으로는 모자라는 구간이 있습니다(최대 {won(Math.min(...short.map((i) => i.res.minInvest)))}). 모자란 돈은 투자
              수익률과 같은 금리로 빌린 것으로 계산했습니다. 현금·대출·예산을 조정해 보세요.
            </p>
          ) : null}
          <p className="mt-4 text-[11px] leading-5 text-secondary">
            결과는 집값 상승률과 투자 수익률 가정에 크게 좌우됩니다. 두 값을 바꿔 가며 결론이 뒤집히는 지점을 확인해 보세요. 종합부동산세, 다주택 중과, 대출 중도상환 수수료,
            이사 비용, 청약·세액공제는 반영하지 않았습니다.
          </p>
        </div>
      </aside>
    </div>
  );
}
