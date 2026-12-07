"use client";

import { useMemo, useState } from "react";
import { REPAY_LABEL, dsr, schedule, summarize, type LoanSpec, type RepayType } from "@/lib/realestate/loan";
import { RE_RULES } from "@/lib/realestate/rules";
import { Eyebrow, Field, Row, Segmented, manHint, pct, won } from "./ui";

const MAN = 10000;
const STRESS = RE_RULES.dsr.stress;

type Region = "metro" | "local";
type RateKind = keyof typeof STRESS.typeRatio;

const KIND_LABEL: Record<RateKind, string> = { variable: "변동형", mixed: "혼합형", periodic: "주기형", fixed: "순수 고정" };

function addOnFor(region: Region, kind: RateKind) {
  const base = region === "metro" ? STRESS.metroMortgage : STRESS.localMortgage;
  return Math.round(base.rate * base.baseRatio * STRESS.typeRatio[kind] * 100000) / 1000; // %p
}

const wonExact = (v: number) => `${Math.round(v).toLocaleString("ko-KR")}원`;

export function LoanCalculator() {
  const [principal, setPrincipal] = useState(30000);
  const [ratePct, setRatePct] = useState(4);
  const [years, setYears] = useState(30);
  const [type, setType] = useState<RepayType>("equalPayment");
  const [income, setIncome] = useState(6000);
  const [other, setOther] = useState(0);
  const [region, setRegion] = useState<Region>("metro");
  const [kind, setKind] = useState<RateKind>("variable");
  const [addOnPct, setAddOnPct] = useState(addOnFor("metro", "variable"));
  const [limitPct, setLimitPct] = useState(RE_RULES.dsr.bankLimit * 100);
  const [monthly, setMonthly] = useState(false);

  const pickRegion = (v: Region) => {
    setRegion(v);
    setAddOnPct(addOnFor(v, kind));
  };
  const pickKind = (v: RateKind) => {
    setKind(v);
    setAddOnPct(addOnFor(region, v));
  };

  const r = useMemo(() => {
    const months = Math.max(1, Math.round(years * 12));
    const loan: LoanSpec = { principal: principal * MAN, rate: ratePct / 100, months, type };
    const rows = schedule(loan);
    const sum = summarize(loan);
    const plus = summarize({ ...loan, rate: loan.rate + 0.01 });
    const byType = (Object.keys(REPAY_LABEL) as RepayType[]).map((t) => {
      const a = summarize({ ...loan, type: t });
      const b = summarize({ ...loan, type: t, rate: loan.rate + 0.01 });
      return { t, a, b };
    });
    const d = dsr({ income: income * MAN, loan, otherAnnualDebtService: other * MAN, stressAddOn: addOnPct / 100, limit: limitPct / 100 });
    const yearly: { year: number; principal: number; interest: number; balance: number }[] = [];
    for (let i = 0; i < rows.length; i += 12) {
      let p = 0;
      let it = 0;
      const end = Math.min(rows.length, i + 12);
      for (let k = i; k < end; k += 1) {
        p += rows[k].principal;
        it += rows[k].interest;
      }
      yearly.push({ year: i / 12 + 1, principal: p, interest: it, balance: rows[end - 1].balance });
    }
    return { loan, rows, sum, plus, byType, d, yearly };
  }, [principal, ratePct, years, type, income, other, addOnPct, limitPct]);

  const over = !r.d.pass;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="grid min-w-0 gap-6">
        <div className="grid gap-5 rounded-none border border-border-strong bg-card p-5 sm:grid-cols-2 sm:p-7">
          <Field label="대출 금액" value={principal} onChange={setPrincipal} suffix="만원" step={1000} hint={manHint(principal)} />
          <Field label="금리 (연)" value={ratePct} onChange={setRatePct} suffix="%" step={0.1} max={30} />
          <Field label="대출 기간" value={years} onChange={setYears} suffix="년" min={1} max={50} />
          <Segmented label="상환 방식" value={type} onChange={setType} options={(Object.keys(REPAY_LABEL) as RepayType[]).map((k) => ({ value: k, label: REPAY_LABEL[k] }))} />

          <div className="h-px bg-border sm:col-span-2" />
          <h3 className="text-[15px] font-medium text-primary sm:col-span-2">DSR — 소득 대비 갚는 돈의 비율</h3>
          <Field label="연 소득 (세전)" value={income} onChange={setIncome} suffix="만원" step={100} hint={manHint(income)} />
          <Field label="기존 대출의 연간 원리금" value={other} onChange={setOther} suffix="만원" step={50} hint="신용대출·자동차 할부 등 이미 갚고 있는 돈의 1년 합계" />
          <Segmented
            label="담보 주택 위치"
            value={region}
            onChange={pickRegion}
            options={[
              { value: "metro", label: "수도권·규제지역" },
              { value: "local", label: "그 밖의 지방" },
            ]}
          />
          <Segmented label="금리 유형" value={kind} onChange={pickKind} options={(Object.keys(KIND_LABEL) as RateKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
          <Field
            label="스트레스 가산금리"
            value={addOnPct}
            onChange={setAddOnPct}
            suffix="%p"
            step={0.05}
            max={10}
            hint={`한도를 계산할 때만 금리에 얹는 값. 위 두 선택에 따라 자동으로 채워지고 직접 고칠 수 있습니다 (${STRESS.periodLabel} 기준)`}
          />
          <Field label="DSR 한도" value={limitPct} onChange={setLimitPct} suffix="%" min={1} max={100} hint="은행 40%, 저축은행·보험 등 2금융권 50%" />
        </div>

        <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
          <Eyebrow>Rate +1%p</Eyebrow>
          <h2 className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-primary">금리가 1%p 오르면, 상환 방식별로</h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-right text-[13px] tabular-nums">
              <thead>
                <tr className="border-b border-border text-[12px] text-secondary">
                  <th className="py-2 text-left font-medium">방식</th>
                  <th className="py-2 font-medium">첫 달 상환액</th>
                  <th className="py-2 font-medium">+1%p일 때</th>
                  <th className="py-2 font-medium">총이자</th>
                  <th className="py-2 font-medium">+1%p일 때</th>
                </tr>
              </thead>
              <tbody>
                {r.byType.map((x) => (
                  <tr key={x.t} className={`border-b border-border last:border-0 ${x.t === type ? "text-primary" : "text-secondary"}`}>
                    <td className="py-3 text-left">{REPAY_LABEL[x.t]}</td>
                    <td className="py-3">{wonExact(x.a.firstPayment)}</td>
                    <td className="py-3">
                      {wonExact(x.b.firstPayment)}
                      <span className="block text-[11px] text-secondary">+{wonExact(x.b.firstPayment - x.a.firstPayment)}</span>
                    </td>
                    <td className="py-3">{won(x.a.totalInterest)}</td>
                    <td className="py-3">
                      {won(x.b.totalInterest)}
                      <span className="block text-[11px] text-secondary">+{won(x.b.totalInterest - x.a.totalInterest)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12px] leading-5 text-secondary">
            원리금균등은 매달 같은 금액을, 원금균등은 원금을 똑같이 나눠 갚아 처음이 가장 많고 점점 줄어듭니다. 만기일시는 이자만 내다가 마지막에 원금을 한 번에 갚습니다. 총이자는
            원금균등 &lt; 원리금균등 &lt; 만기일시 순입니다.
          </p>
        </section>

        <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <Eyebrow>Amortization schedule</Eyebrow>
              <h2 className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-primary">상환표 — {REPAY_LABEL[type]}</h2>
            </div>
            <div className="flex items-center gap-1 rounded-full bg-card-subtle p-1 text-[13px]">
              {[
                { v: false, l: "연도별" },
                { v: true, l: "월별" },
              ].map((o) => (
                <button
                  key={o.l}
                  type="button"
                  aria-pressed={monthly === o.v}
                  onClick={() => setMonthly(o.v)}
                  className={`h-9 rounded-full px-4 font-medium transition ${monthly === o.v ? "bg-primary text-page" : "text-secondary hover:text-primary"}`}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-5 max-h-[420px] overflow-auto rounded-2xl border border-border-strong">
            <table className="w-full min-w-[480px] text-right text-[13px] tabular-nums">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b border-border text-[12px] text-secondary">
                  <th className="px-4 py-2 text-left font-medium">{monthly ? "회차" : "연차"}</th>
                  <th className="px-4 py-2 font-medium">갚는 원금</th>
                  <th className="px-4 py-2 font-medium">이자</th>
                  <th className="px-4 py-2 font-medium">합계</th>
                  <th className="px-4 py-2 font-medium">남은 원금</th>
                </tr>
              </thead>
              <tbody>
                {monthly
                  ? r.rows.map((x) => (
                      <tr key={x.month} className="border-b border-border last:border-0">
                        <td className="px-4 py-2 text-left text-secondary">{x.month}개월</td>
                        <td className="px-4 py-2 text-primary">{wonExact(x.principal)}</td>
                        <td className="px-4 py-2 text-secondary">{wonExact(x.interest)}</td>
                        <td className="px-4 py-2 text-primary">{wonExact(x.payment)}</td>
                        <td className="px-4 py-2 text-secondary">{wonExact(x.balance)}</td>
                      </tr>
                    ))
                  : r.yearly.map((x) => (
                      <tr key={x.year} className="border-b border-border last:border-0">
                        <td className="px-4 py-2 text-left text-secondary">{x.year}년차</td>
                        <td className="px-4 py-2 text-primary">{wonExact(x.principal)}</td>
                        <td className="px-4 py-2 text-secondary">{wonExact(x.interest)}</td>
                        <td className="px-4 py-2 text-primary">{wonExact(x.principal + x.interest)}</td>
                        <td className="px-4 py-2 text-secondary">{wonExact(x.balance)}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12px] leading-5 text-secondary">월 이율 = 연 금리 ÷ 12, 금리가 만기까지 변하지 않는다고 가정. 은행의 원 단위 절사, 거치 기간, 중도상환은 반영하지 않았습니다.</p>
        </section>
      </div>

      <aside className="min-w-0 lg:sticky lg:top-24" aria-live="polite">
        <div className="surface rounded-none border border-border-strong p-6 shadow-medium">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">{type === "equalPayment" ? "매달 갚는 돈" : "첫 달 갚는 돈"}</p>
          <p className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary">{wonExact(r.sum.firstPayment)}</p>
          <p className="mt-2 text-[13px] tabular-nums text-secondary">
            {type === "equalPayment" ? `${REPAY_LABEL[type]} · ${Math.round(years * 12)}개월 동안 같은 금액` : `마지막 달 ${wonExact(r.sum.lastPayment)}`}
          </p>
          <dl className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
            <Row label="총이자" value={won(r.sum.totalInterest)} sub={`원금의 ${((r.sum.totalInterest / Math.max(1, r.loan.principal)) * 100).toFixed(0)}%`} />
            <Row label="갚는 돈 전체" value={won(r.sum.totalPayment)} />
            <Row label="금리가 1%p 오르면 첫 달" value={`+${wonExact(r.plus.firstPayment - r.sum.firstPayment)}`} sub={`${wonExact(r.plus.firstPayment)} · 총이자 +${won(r.plus.totalInterest - r.sum.totalInterest)}`} />
          </dl>

          <div className="mt-6 rounded-2xl bg-card-subtle p-4">
            <p className="text-[12px] text-secondary">스트레스 DSR (규제 판단 기준)</p>
            <p className="mt-1 text-[26px] font-semibold tabular-nums tracking-[-0.02em] text-primary">{Number.isFinite(r.d.stressDsr) ? pct(r.d.stressDsr, 1) : "—"}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-border">
              <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, Math.max(2, (r.d.stressDsr / Math.max(0.01, limitPct / 100)) * 100))}%` }} />
            </div>
            <p className="mt-2 text-[13px] leading-5 text-secondary">
              한도 {limitPct}% {over ? "를 넘습니다. 이 조건으로는 대출이 줄어들 수 있습니다." : "안에 들어옵니다."}
            </p>
          </div>
          <dl className="mt-3 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
            <Row label="실제 금리로 본 DSR" sub={`금리 ${ratePct}%`} value={Number.isFinite(r.d.dsr) ? pct(r.d.dsr, 1) : "—"} />
            <Row label="한도 안 최대 대출" sub={`금리 ${ratePct}% + 가산 ${addOnPct}%p로 계산`} value={won(r.d.maxPrincipal)} />
            <Row label="가산금리가 없다면" sub="스트레스 DSR이 줄인 한도" value={`${won(r.d.maxPrincipalNoStress)}`} />
          </dl>
          <p className="mt-4 text-[11px] leading-5 text-secondary">
            DSR = 모든 대출의 1년 원리금 ÷ 연 소득. 스트레스 가산금리는 한도 계산에만 쓰이고 실제 이자에는 붙지 않습니다. 은행은 대출 종류별로 더 세분된 산정 기준(만기일시 대출의
            분할 환산, 전세대출 제외 등)을 쓰므로 실제 한도와 다를 수 있습니다. 혼합형·주기형의 가산 비율은 고정 기간에 따라 달라 대표값만 넣었습니다.
          </p>
        </div>
      </aside>
    </div>
  );
}
