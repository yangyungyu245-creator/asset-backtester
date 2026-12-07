"use client";

import { useMemo, useState } from "react";
import { Field, Row, RuleBox, Segmented, SelectField } from "@/app/tools/_kr/ui";
import { pct, signedWon, won } from "@/lib/kr/format";
import { ISA, PENSION, TAXABLE } from "@/lib/kr/rules";
import { compareAccounts, computeCredit, contributionForRefund, creditPct, type AccountKey, type AccountResult, type AssetType, type TaxInputs, type TaxRules } from "@/lib/kr/taxAccounts";

const DEFAULT_RULES: TaxRules = {
  isa: { ...ISA },
  pension: { ...PENSION, payoutTaxByAge: PENSION.payoutTaxByAge.map((x) => ({ ...x })) },
  taxable: { ...TAXABLE },
};

const ASSETS: { value: AssetType; label: string }[] = [
  { value: "overseas_listed", label: "해외 상장 ETF (예: 미국의 SPY)" },
  { value: "kr_listed_overseas", label: "국내 상장 해외 ETF (예: 미국 S&P500 추종)" },
  { value: "kr_stock", label: "국내 주식 · 국내 주식형 ETF" },
];

const ACCOUNT_NAME: Record<AccountKey, string> = {
  taxable: "일반 계좌",
  isa: "ISA",
  pensionSavings: "연금저축",
  pensionIrp: "연금저축 + IRP",
};

const ACCOUNT_SUB: Record<AccountKey, string> = {
  taxable: "증권사 일반 위탁 계좌",
  isa: "개인종합자산관리계좌",
  pensionSavings: "연금저축펀드 계좌만 쓸 때",
  pensionIrp: "IRP(개인형 퇴직연금)까지 쓸 때",
};

export function TaxAccountsCalculator() {
  const [annualMan, setAnnualMan] = useState(600);
  const [years, setYears] = useState(20);
  const [returnPct, setReturnPct] = useState(7);
  const [dividendPct, setDividendPct] = useState(1.5);
  const [salaryMan, setSalaryMan] = useState(5000);
  const [age, setAge] = useState(30);
  const [asset, setAsset] = useState<AssetType>("kr_listed_overseas");
  const [isaType, setIsaType] = useState<"general" | "low">("general");
  const [isaCycle, setIsaCycle] = useState<"0" | "3" | "5">("0");
  const [payoutYears, setPayoutYears] = useState(20);
  const [payoutAgeInput, setPayoutAgeInput] = useState(PENSION.minPayoutAge); // 가장 이른 나이보다 작으면 가장 이른 나이를 쓴다
  const [payoutReturnPct, setPayoutReturnPct] = useState(0);
  const [rules, setRules] = useState<TaxRules>(DEFAULT_RULES);

  // 세액공제 역산기
  const [psMan, setPsMan] = useState(300);
  const [irpMan, setIrpMan] = useState(0);
  const [isaMoveMan, setIsaMoveMan] = useState(0);
  const [targetMan, setTargetMan] = useState(100);

  const earliestPayoutAge = Math.max(PENSION.minPayoutAge, age + Math.max(years, PENSION.minHoldingYears));
  const payoutStartAge = Math.max(earliestPayoutAge, payoutAgeInput);
  const waitYears = Math.max(0, PENSION.minPayoutAge - (age + years));

  const inputs: TaxInputs = useMemo(
    () => ({
      annual: annualMan * 10000,
      years: Math.max(1, Math.floor(years)),
      returnPct,
      dividendPct,
      salary: salaryMan * 10000,
      asset,
      isaLowIncome: isaType === "low",
      isaCycleYears: Number(isaCycle),
      payoutYears: Math.max(1, Math.floor(payoutYears)),
      payoutStartAge,
      payoutReturnPct,
    }),
    [annualMan, years, returnPct, dividendPct, salaryMan, asset, isaType, isaCycle, payoutYears, payoutStartAge, payoutReturnPct],
  );

  const results = useMemo(() => compareAccounts(inputs, rules), [inputs, rules]);
  const base = results[0];
  const ratePct = creditPct(inputs.salary, rules.pension);

  const credit = useMemo(
    () => computeCredit({ salary: salaryMan * 10000, pensionSavings: psMan * 10000, irp: irpMan * 10000, isaTransfer: isaMoveMan * 10000 }, rules.pension, rules.isa),
    [salaryMan, psMan, irpMan, isaMoveMan, rules],
  );
  const target = useMemo(() => contributionForRefund(targetMan * 10000, salaryMan * 10000, rules.pension), [targetMan, salaryMan, rules]);

  const setIsa = (k: keyof TaxRules["isa"], scale = 1) => (v: number) => setRules((p) => ({ ...p, isa: { ...p.isa, [k]: v * scale } }));
  const setPen = (k: Exclude<keyof TaxRules["pension"], "payoutTaxByAge">, scale = 1) => (v: number) => setRules((p) => ({ ...p, pension: { ...p.pension, [k]: v * scale } }));
  const setTax = (k: keyof TaxRules["taxable"], scale = 1) => (v: number) => setRules((p) => ({ ...p, taxable: { ...p.taxable, [k]: v * scale } }));
  const setAgeTax = (idx: number) => (v: number) =>
    setRules((p) => ({ ...p, pension: { ...p.pension, payoutTaxByAge: p.pension.payoutTaxByAge.map((x, k) => (k === idx ? { ...x, pct: v } : x)) } }));

  const lockOf = (key: AccountKey): { lock: string; penalty: string } => {
    if (key === "taxable") return { lock: "없음", penalty: "언제든 팔 수 있습니다. 팔 때 내는 세금은 위 계산과 같습니다." };
    if (key === "isa")
      return {
        lock: `최소 ${rules.isa.mandatoryYears}년 (의무 가입 기간)`,
        penalty: `넣은 원금까지는 중간에 꺼낼 수 있습니다. ${rules.isa.mandatoryYears}년 전에 해지하면 비과세·분리과세 없이 ${rules.isa.earlyExitTaxPct}%를 냅니다.`,
      };
    const until = age < PENSION.minPayoutAge ? `만 ${PENSION.minPayoutAge}세까지 — 지금 ${age}세라면 ${PENSION.minPayoutAge - age}년` : `가입 후 ${PENSION.minHoldingYears}년`;
    if (key === "pensionSavings")
      return {
        lock: until,
        penalty: `그 전에 꺼내면 세액공제받은 원금과 수익에 ${rules.pension.nonPensionWithdrawalPct}%. 받았던 환급(${pct(ratePct)})보다 클 수 있습니다. 일부만 꺼내는 것은 가능합니다.`,
      };
    return {
      lock: until,
      penalty: `IRP는 법에서 정한 사유(무주택자 주택 구입, 장기 요양 등)가 아니면 일부 인출이 안 되고 전부 해지해야 하며, 그때 ${rules.pension.nonPensionWithdrawalPct}%를 냅니다. 주식형 자산은 70%까지만 담을 수 있습니다.`,
    };
  };

  const card = (r: AccountResult) => {
    const isPension = r.key === "pensionSavings" || r.key === "pensionIrp";
    const headline = isPension ? r.totalWithReinvest : r.afterTax;
    const diff = headline - base.afterTax;
    const lock = lockOf(r.key);
    return (
      <div key={r.key} className="surface flex min-w-0 flex-col rounded-none border border-border-strong p-5 shadow-medium">
        <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">{ACCOUNT_SUB[r.key]}</p>
        <h3 className="mt-2 text-[18px] font-medium text-primary">{ACCOUNT_NAME[r.key]}</h3>
        <p className="mt-4 text-[12px] text-secondary">{isPension ? `세후 수령액 (${inputs.payoutYears}년 분할 + 환급금 재투자)` : "세후 금액"}</p>
        <p className="mt-1 truncate text-[28px] font-semibold leading-tight tracking-[-0.03em] tabular-nums text-primary">{won(headline)}</p>
        <p className={`mt-1 text-[13px] font-medium tabular-nums ${r.key === "taxable" ? "text-secondary" : diff >= 0 ? "text-up" : "text-down"}`}>
          {r.key === "taxable" ? "비교 기준" : `일반 계좌보다 ${signedWon(diff)}`}
        </p>

        <dl className="mt-4 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong">
          <div className="bg-card px-4 py-3">
            <dt className="text-[11px] font-medium uppercase tracking-[0.18em] text-secondary">돈이 묶이는 기간</dt>
            <dd className="mt-1 text-[14px] font-medium text-primary">{lock.lock}</dd>
            <dd className="mt-1 text-[12px] leading-5 text-secondary">{lock.penalty}</dd>
          </div>
          <Row label="이 계좌에 넣은 돈" sub={r.overflow > 0 ? `한도를 넘은 ${won(r.overflow)}은 일반 계좌로` : undefined} value={won(r.contributedInWrapper)} />
          <Row label="정리 직전 평가액" value={won(r.preTaxValue)} />
          <Row label="낸 세금" sub={isPension ? "연금소득세 등, 수령 기간 전체" : "보유 중 배당세 + 정리할 때"} value={won(r.taxPaid)} />
          {isPension ? (
            <>
              <Row label="환급금 빼고 세후 수령액" sub="환급금을 다 써 버렸을 때" value={won(r.afterTax)} />
              <Row label="받은 환급금 합계" sub={`해마다 공제 대상액 × ${pct(ratePct)}`} value={won(r.refundTotal)} />
              <Row label="환급금을 재투자했다면" sub="다음 해 초 일반 계좌에 넣어 불린 세후 금액" value={won(r.refundReinvested)} />
              <Row label="연금 대신 한 번에 해지하면" sub={`기타소득세 ${rules.pension.nonPensionWithdrawalPct}% · 환급금 제외`} value={won(r.lumpSumAfterTax ?? 0)} />
            </>
          ) : null}
        </dl>
        {isPension ? (
          <p className="mt-3 text-[12px] leading-5 tabular-nums text-secondary">
            환급금을 쓰지 않고 그대로 더하면 {won(r.afterTax + r.refundTotal)} (일반 계좌보다 {signedWon(r.afterTax + r.refundTotal - base.afterTax)}), 환급금을 아예 빼면 일반 계좌보다 {signedWon(r.afterTax - base.afterTax)}.
          </p>
        ) : null}
        {r.warnings.length > 0 ? (
          <ul className="mt-3 grid gap-1.5 text-[12px] leading-5 text-secondary">
            {r.warnings.map((w) => (
              <li key={w}>※ {w}</li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  };

  const best = results.slice().sort((a, b) => (b.key === "taxable" ? b.afterTax : b.totalWithReinvest) - (a.key === "taxable" ? a.afterTax : a.totalWithReinvest))[0];

  return (
    <div className="grid min-w-0 gap-6">
      <div className="grid min-w-0 gap-5 rounded-none border border-border-strong bg-card p-5 sm:grid-cols-2 sm:p-7 lg:grid-cols-3">
        <Field label="한 해에 넣는 돈" value={annualMan} onChange={setAnnualMan} suffix="만원" step={50} hint="매년 초에 넣는다고 계산합니다. 세액공제 한도는 연금저축 600만원, IRP 포함 900만원" />
        <Field label="투자 기간" value={years} onChange={setYears} suffix="년" min={1} max={50} />
        <Field label="기대 수익률 (연, 배당 포함)" value={returnPct} onChange={setReturnPct} suffix="%" step={0.5} min={-10} max={20} hint="해마다 같다고 가정합니다. 실제 시장은 크게 흔들립니다." />
        <Field label="그중 배당·분배금" value={dividendPct} onChange={setDividendPct} suffix="%" step={0.1} max={10} hint="일반 계좌에서는 해마다 배당에 세금이 붙습니다." />
        <Field label="총급여 (세전 연봉)" value={salaryMan} onChange={setSalaryMan} suffix="만원" step={100} hint={`지금 공제율 ${pct(ratePct)} · ${rules.pension.creditSalaryThreshold / 10000}만원 이하면 ${rules.pension.creditPctLow}%, 넘으면 ${rules.pension.creditPctHigh}%`} />
        <Field label="지금 나이" value={age} onChange={setAge} suffix="세" max={80} hint="연금계좌는 만 55세부터 연금으로 받을 수 있습니다." />
        <div className="min-w-0 sm:col-span-2 lg:col-span-3">
          <SelectField
            label="무엇에 투자하나요"
            value={asset}
            onChange={setAsset}
            options={ASSETS}
            hint={
              asset === "overseas_listed"
                ? "일반 계좌는 해외 상장 ETF로, ISA·연금계좌는 같은 지수를 따르는 국내 상장 ETF로 계산합니다(ISA·연금계좌에서는 해외 상장 ETF를 살 수 없습니다)."
                : asset === "kr_stock"
                  ? "국내 주식의 매매차익은 일반 계좌에서도 세금이 없습니다(대주주 제외). 차이는 배당에서만 생깁니다."
                  : "매매차익과 분배금 모두 배당소득으로 15.4% 과세됩니다."
            }
          />
        </div>
        <Segmented
          label="ISA 유형"
          value={isaType}
          onChange={setIsaType}
          options={[
            { value: "general", label: `일반형 (${rules.isa.exemptGeneral / 10000}만원 비과세)` },
            { value: "low", label: `서민형 (${rules.isa.exemptLowIncome / 10000}만원)` },
          ]}
        />
        <Segmented
          label="ISA 만기 관리"
          value={isaCycle}
          onChange={setIsaCycle}
          options={[
            { value: "0", label: "한 계좌 유지" },
            { value: "3", label: "3년마다 새로" },
            { value: "5", label: "5년마다 새로" },
          ]}
        />
        <p className="min-w-0 self-end text-[11px] leading-5 text-secondary">
          서민형은 총급여 {ISA.lowIncomeMaxSalary / 10000}만원 이하(또는 종합소득 3,800만원 이하)일 때 가입할 수 있습니다. &ldquo;새로&rdquo;를 고르면 해지해 받은 돈은 일반 계좌로 옮겨 계속 투자하고, 새 ISA로 비과세 한도와 납입
          한도를 다시 쓴다고 계산합니다.
        </p>
        <Field label="연금을 나눠 받는 기간" value={payoutYears} onChange={setPayoutYears} suffix="년" min={1} max={40} hint="10년보다 짧으면 연금수령한도를 넘어 세금이 커집니다." />
        <Field label="연금 받기 시작하는 나이" value={payoutAgeInput} onChange={setPayoutAgeInput} suffix="세" max={100} hint={`계산에는 ${payoutStartAge}세를 씁니다(가장 이른 나이 ${earliestPayoutAge}세보다 앞설 수 없음). 70세·80세부터 세율이 내려갑니다.`} />
        <Field label="받는 동안 남은 돈의 수익률" value={payoutReturnPct} onChange={setPayoutReturnPct} suffix="%" step={0.5} min={-10} max={20} hint="0%면 받는 동안 더 불어나지 않는다고 봅니다(다른 계좌와 같은 시점의 가치로 견주기 위한 기본값)." />
      </div>

      <RuleBox title="제도 값 바꾸기 (세율·한도)" note="2026년 12월 1일에 확인한 값이 기본으로 들어 있습니다. 제도가 바뀌었거나 본인 상황이 다르면 고쳐서 계산하세요." onReset={() => setRules(DEFAULT_RULES)}>
        <Field label="세액공제율 (기준 이하)" value={rules.pension.creditPctLow} onChange={setPen("creditPctLow")} suffix="%" step={0.1} max={100} />
        <Field label="세액공제율 (기준 초과)" value={rules.pension.creditPctHigh} onChange={setPen("creditPctHigh")} suffix="%" step={0.1} max={100} />
        <Field label="공제율이 갈리는 총급여" value={rules.pension.creditSalaryThreshold / 10000} onChange={setPen("creditSalaryThreshold", 10000)} suffix="만원" step={100} />
        <Field label="연금저축 공제 한도" value={rules.pension.deductLimitPensionSavings / 10000} onChange={setPen("deductLimitPensionSavings", 10000)} suffix="만원" step={50} />
        <Field label="IRP 포함 공제 한도" value={rules.pension.deductLimitWithIrp / 10000} onChange={setPen("deductLimitWithIrp", 10000)} suffix="만원" step={50} />
        <Field label="연금계좌 연 납입 한도" value={rules.pension.annualContributionCap / 10000} onChange={setPen("annualContributionCap", 10000)} suffix="만원" step={100} />
        <Field label="연금소득세 (70세 미만)" value={rules.pension.payoutTaxByAge[0].pct} onChange={setAgeTax(0)} suffix="%" step={0.1} max={100} />
        <Field label="연금소득세 (70~79세)" value={rules.pension.payoutTaxByAge[1].pct} onChange={setAgeTax(1)} suffix="%" step={0.1} max={100} />
        <Field label="연금소득세 (80세 이상)" value={rules.pension.payoutTaxByAge[2].pct} onChange={setAgeTax(2)} suffix="%" step={0.1} max={100} />
        <Field label="저율 과세 기준 (연 수령액)" value={rules.pension.separateThreshold / 10000} onChange={setPen("separateThreshold", 10000)} suffix="만원" step={100} />
        <Field label="기준 초과 시 분리과세율" value={rules.pension.overThresholdPct} onChange={setPen("overThresholdPct")} suffix="%" step={0.1} max={100} />
        <Field label="연금 외 수령(해지) 세율" value={rules.pension.nonPensionWithdrawalPct} onChange={setPen("nonPensionWithdrawalPct")} suffix="%" step={0.1} max={100} />
        <Field label="ISA 연 납입 한도" value={rules.isa.annualCap / 10000} onChange={setIsa("annualCap", 10000)} suffix="만원" step={100} />
        <Field label="ISA 총 납입 한도" value={rules.isa.totalCap / 10000} onChange={setIsa("totalCap", 10000)} suffix="만원" step={1000} />
        <Field label="ISA 비과세 한도 (일반형)" value={rules.isa.exemptGeneral / 10000} onChange={setIsa("exemptGeneral", 10000)} suffix="만원" step={50} />
        <Field label="ISA 비과세 한도 (서민형)" value={rules.isa.exemptLowIncome / 10000} onChange={setIsa("exemptLowIncome", 10000)} suffix="만원" step={50} />
        <Field label="ISA 초과분 세율" value={rules.isa.separateTaxPct} onChange={setIsa("separateTaxPct")} suffix="%" step={0.1} max={100} />
        <Field label="ISA 의무 가입 기간" value={rules.isa.mandatoryYears} onChange={setIsa("mandatoryYears")} suffix="년" max={10} />
        <Field label="해외 주식 양도세율" value={rules.taxable.overseasGainTaxPct} onChange={setTax("overseasGainTaxPct")} suffix="%" step={0.1} max={100} />
        <Field label="해외 주식 양도 기본공제" value={rules.taxable.overseasGainDeduction / 10000} onChange={setTax("overseasGainDeduction", 10000)} suffix="만원" step={50} />
        <Field label="해외 상장 ETF 배당세율" value={rules.taxable.overseasDividendTaxPct} onChange={setTax("overseasDividendTaxPct")} suffix="%" step={0.1} max={100} hint="미국은 현지에서 15%" />
        <Field label="국내 배당·분배금 세율" value={rules.taxable.domesticDividendTaxPct} onChange={setTax("domesticDividendTaxPct")} suffix="%" step={0.1} max={100} />
        <Field label="국내 상장 해외 ETF 차익 세율" value={rules.taxable.krListedOverseasGainTaxPct} onChange={setTax("krListedOverseasGainTaxPct")} suffix="%" step={0.1} max={100} />
      </RuleBox>

      <section className="grid min-w-0 gap-4" aria-live="polite">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">After tax · same money, four accounts</p>
          <h2 className="mt-3 text-[24px] font-medium tracking-[-0.03em] text-primary sm:text-[28px]">
            연 {won(inputs.annual)}씩 {inputs.years}년, 연 {pct(returnPct)}라면
          </h2>
          <p className="mt-2 max-w-3xl text-[14px] leading-7 text-secondary">
            이 가정에서는 세후 금액이 가장 큰 쪽이 <span className="text-primary">{ACCOUNT_NAME[best.key]}</span>입니다. 다만 금액이 큰 계좌일수록 돈이 오래 묶이는 경우가 많습니다. 각 카드의 &ldquo;돈이 묶이는
            기간&rdquo;을 함께 보세요. 수익률·기간·소득이 바뀌면 순서도 바뀝니다.
          </p>
        </div>
        <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-4">{results.map(card)}</div>
        {waitYears > 0 ? (
          <p className="rounded-2xl border border-border-strong bg-card px-5 py-4 text-[13px] leading-6 text-secondary">
            투자 기간이 끝나는 {age + inputs.years}세에는 아직 만 {PENSION.minPayoutAge}세가 되지 않아 연금으로 받을 수 없습니다. 연금계좌의 돈은 {waitYears}년 더 묶이며, 이 계산은 그 기간의 수익을 넣지 않고{" "}
            {payoutStartAge}세부터 받는 것으로 세율만 맞췄습니다. 그 전에 꺼내면 &ldquo;한 번에 해지하면&rdquo; 줄의 금액에 가깝습니다.
          </p>
        ) : null}
      </section>

      <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Year-end tax credit</p>
        <h2 className="mt-3 text-[24px] font-medium tracking-[-0.03em] text-primary sm:text-[28px]">올해 얼마 넣으면 얼마 돌려받나</h2>
        <p className="mt-3 max-w-3xl text-[14px] leading-7 text-secondary">
          연말정산 세액공제(낸 세금에서 직접 빼 주는 금액)를 거꾸로 계산합니다. 12월 31일까지 입금한 금액이 그해 공제 대상입니다. 총급여는 위에서 넣은 {won(salaryMan * 10000)}을 씁니다.
        </p>
        <div className="mt-5 grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="grid min-w-0 gap-5 sm:grid-cols-2">
            <Field label="올해 연금저축에 넣은(넣을) 돈" value={psMan} onChange={setPsMan} suffix="만원" step={10} />
            <Field label="올해 IRP에 넣은(넣을) 돈" value={irpMan} onChange={setIrpMan} suffix="만원" step={10} hint="회사가 넣어 주는 퇴직금은 빼고, 내가 따로 넣은 돈만" />
            <Field label="ISA 만기 자금을 연금계좌로 옮긴 돈" value={isaMoveMan} onChange={setIsaMoveMan} suffix="만원" step={100} hint={`옮긴 금액의 ${rules.isa.pensionTransferExtraPct}%, 최대 ${rules.isa.pensionTransferExtraCap / 10000}만원까지 공제 대상이 늘어납니다(만기 후 60일 안에).`} />
            <Field label="돌려받고 싶은 금액" value={targetMan} onChange={setTargetMan} suffix="만원" step={10} hint="거꾸로 계산: 이만큼 받으려면 얼마를 넣어야 하는지" />
          </div>
          <div className="surface min-w-0 rounded-none border border-border-strong p-6 shadow-medium">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">예상 환급액</p>
            <p className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary">{won(credit.credit)}</p>
            <p className="mt-2 text-[13px] tabular-nums text-secondary">
              공제 대상 {won(credit.eligible)} × {pct(credit.ratePct)}
            </p>
            <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong">
              <Row label="연금저축 인정액" sub={`한도 ${rules.pension.deductLimitPensionSavings / 10000}만원`} value={won(credit.eligiblePensionSavings)} />
              <Row label="IRP 인정액" sub={`연금저축과 합쳐 ${rules.pension.deductLimitWithIrp / 10000}만원`} value={won(credit.eligibleIrp)} />
              {credit.eligibleIsaExtra > 0 ? <Row label="ISA 전환 추가 인정액" value={won(credit.eligibleIsaExtra)} /> : null}
              {credit.notEligible > 0 ? <Row label="넣었지만 공제되지 않는 돈" sub="환급은 없지만 꺼낼 때 원금에 세금이 붙지 않음" value={won(credit.notEligible)} /> : null}
              <Row
                label="한도까지 더 넣을 수 있는 돈"
                sub={credit.roomTotal > 0 ? `연금저축으로 ${won(credit.roomPensionSavings)}까지, 나머지 ${won(credit.roomTotal - credit.roomPensionSavings)}은 IRP로만` : "기본 한도를 모두 채웠습니다"}
                value={won(credit.roomTotal)}
              />
              <Row label="그만큼 더 넣으면 추가 환급" value={signedWon(credit.extraCreditIfFilled)} strong />
              <Row
                label={`${won(targetMan * 10000)}을 돌려받으려면`}
                sub={target.reachable ? "연금저축·IRP 공제 대상 납입액 기준" : `이 소득 구간의 최대 환급액은 ${won(target.maxRefund)}입니다(ISA 전환 제외)`}
                value={target.reachable ? `${won(target.needed)} 납입` : "한도 초과"}
                strong
              />
            </dl>
            <p className="mt-4 text-[11px] leading-5 text-secondary">
              세액공제는 내가 낼 세금(결정세액)이 있어야 돌려받습니다. 소득이 적거나 다른 공제가 많아 결정세액이 환급액보다 작으면 그만큼만 받습니다. 종합소득자는 종합소득금액 4,500만원이 기준입니다. 정확한
              금액은 국세청 홈택스의 연말정산 미리보기로 확인하세요.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
