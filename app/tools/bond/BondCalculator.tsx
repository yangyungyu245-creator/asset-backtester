"use client";

import { useMemo, useState } from "react";
import { afterTax, breakEven, horizonValue, periods, priceFromYield, risk, shock, yieldFromPrice, type BondSpec } from "@/lib/bond/bond";
import { BOND_RULES } from "@/lib/bond/rules";
import { Eyebrow, Field, Row, Segmented, num, pct, signedPct, yearsText } from "./ui";

type Mode = "price" | "yield";

/**
 * 채권 계산기: 가격 ↔ 만기수익률, 듀레이션·볼록성, 금리 충격, 보유 기간 손익분기, 세후 수익률.
 * 계산은 전부 lib/bond/bond.ts의 순수 함수(검증: scripts/check_bond.mjs).
 */
export function BondCalculator() {
  const [face, setFace] = useState(10000);
  const [couponPct, setCouponPct] = useState(2);
  const [freq, setFreq] = useState<number>(2);
  const [years, setYears] = useState(10);
  const [mode, setMode] = useState<Mode>("price");
  const [priceIn, setPriceIn] = useState(8500);
  const [yieldIn, setYieldIn] = useState(4);
  const [dyPct, setDyPct] = useState(1);
  const [taxPct, setTaxPct] = useState(BOND_RULES.interestTaxRate * 100);

  const r = useMemo(() => {
    const b: BondSpec = { face, coupon: couponPct / 100, freq, years };
    if (!(face > 0) || !(years > 0)) return null;
    const y = mode === "price" ? yieldFromPrice(b, priceIn) : yieldIn / 100;
    if (y == null || !(1 + y / freq > 0)) return null;
    const price = mode === "price" ? priceIn : priceFromYield(b, y);
    const dy = dyPct / 100;
    const rk = risk(b, y);
    const up = shock(b, y, dy);
    const down = shock(b, y, -dy);
    const be = breakEven(b, y, dy);
    const maturity = periods(b) / freq;
    const horizons = [1, 2, 3, 5, 7, 10, 15, 20, 30].filter((h) => h < maturity);
    horizons.push(maturity);
    const table = horizons.map((h) => ({
      h,
      flat: horizonValue(b, y, 0, h) / price - 1,
      up: horizonValue(b, y, dy, h) / price - 1,
      down: horizonValue(b, y, -dy, h) / price - 1,
    }));
    const tax = afterTax(b, price, taxPct / 100);
    return { b, y, price, rk, up, down, be, maturity, table, tax };
  }, [face, couponPct, freq, years, mode, priceIn, yieldIn, dyPct, taxPct]);

  const n = Math.max(1, Math.round(years * freq));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="grid min-w-0 gap-6">
        <div className="grid gap-5 rounded-none border border-border-strong bg-card p-5 sm:grid-cols-2 sm:p-7">
          <Field label="액면가" value={face} onChange={setFace} suffix="원" step={1000} min={1} hint="만기에 돌려받는 원금. 국내 채권은 보통 액면 10,000원당 가격으로 거래합니다." />
          <Field label="표면금리 (연)" value={couponPct} onChange={setCouponPct} suffix="%" step={0.125} max={50} hint="액면가에 대해 해마다 주는 이자율. 0이면 이자가 없는 무이표채(할인채)입니다." />
          <Segmented
            label="이자 지급 주기"
            value={freq}
            onChange={setFreq}
            options={[
              { value: 1, label: "연 1회" },
              { value: 2, label: "연 2회" },
              { value: 4, label: "연 4회" },
            ]}
          />
          <Field label="잔존 만기" value={years} onChange={setYears} suffix="년" step={0.5} min={0.25} max={50} hint={`만기까지 남은 기간. 이자를 ${n}번 더 받는 것으로 계산합니다.`} />
          <div className="sm:col-span-2">
            <Segmented
              label="무엇을 알고 있나요"
              value={mode}
              onChange={setMode}
              options={[
                { value: "price", label: "매수 가격 → 수익률" },
                { value: "yield", label: "수익률 → 적정 가격" },
              ]}
            />
          </div>
          {mode === "price" ? (
            <Field label="매수 가격" value={priceIn} onChange={setPriceIn} suffix="원" step={10} min={0} hint="액면가와 같은 단위로 넣어 주세요. 경과이자를 뺀 가격 기준입니다." />
          ) : (
            <Field label="만기수익률 (YTM, 연)" value={yieldIn} onChange={setYieldIn} suffix="%" step={0.05} min={-5} max={100} hint="만기까지 들고 있을 때의 연 수익률. 시장 금리라고 생각하면 됩니다." />
          )}
          <Field label="금리 변화 폭" value={dyPct} onChange={setDyPct} suffix="%p" step={0.25} min={0.01} max={10} hint="매수 직후 시장 금리가 이만큼 오르거나 내렸다고 가정합니다." />
          <div className="sm:col-span-2">
            <Field
              label="이자소득세율"
              value={taxPct}
              onChange={setTaxPct}
              suffix="%"
              step={0.1}
              max={60}
              hint={`기본값 15.4% = 소득세 14% + 지방소득세 1.4% (${BOND_RULES.year}년 기준). 금융소득이 연 2,000만원을 넘어 종합과세되는 분은 자신의 세율로 바꿔 보세요.`}
            />
          </div>
        </div>

        {r ? (
          <>
            <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
              <Eyebrow>Rate shock</Eyebrow>
              <h2 className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-primary">금리가 {dyPct}%p 움직이면 가격은</h2>
              <p className="mt-2 text-[13px] leading-6 text-secondary">
                듀레이션 근사는 &ldquo;가격 변화율 ≈ −수정 듀레이션 × 금리 변화&rdquo;라는 직선 어림입니다. 실제 가격은 곡선이라 금리 변화가 클수록 어긋나고, 볼록성 항을
                더하면 그 차이가 줄어듭니다.
              </p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[420px] text-right text-[13px] tabular-nums">
                  <thead>
                    <tr className="border-b border-border text-[12px] text-secondary">
                      <th className="py-2 text-left font-medium">금리 변화</th>
                      <th className="py-2 font-medium">듀레이션 근사</th>
                      <th className="py-2 font-medium">볼록성 포함</th>
                      <th className="py-2 font-medium">정확 재계산</th>
                      <th className="py-2 font-medium">새 가격</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[r.up, r.down].map((s) => (
                      <tr key={s.dy} className="border-b border-border last:border-0">
                        <td className="py-3 text-left text-primary">
                          {s.dy > 0 ? "+" : "−"}
                          {dyPct}%p → {pct(r.y + s.dy)}
                        </td>
                        <td className="py-3 text-secondary">{signedPct(s.durationPct)}</td>
                        <td className="py-3 text-secondary">{signedPct(s.convexityPct)}</td>
                        <td className={`py-3 font-semibold ${s.exactPct >= 0 ? "text-up" : "text-down"}`}>{signedPct(s.exactPct)}</td>
                        <td className="py-3 text-primary">{num(s.exactPrice, 2)}원</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-[12px] leading-5 text-secondary">
                같은 폭이어도 내릴 때 더 많이 오르고 오를 때 덜 떨어집니다({signedPct(r.down.exactPct)} 대 {signedPct(r.up.exactPct)}). 이 비대칭이 볼록성입니다.
              </p>
            </section>

            <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
              <Eyebrow>Holding period</Eyebrow>
              <h2 className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-primary">금리가 오른 뒤, 얼마나 들고 있으면 회복되나</h2>
              <p className="mt-2 text-[13px] leading-6 text-secondary">
                금리가 오르면 가격은 바로 떨어지지만, 그 뒤 받는 이자를 더 높은 금리로 굴릴 수 있습니다. 시간이 지나면 두 효과가 상쇄됩니다. 아래는 매수 직후 금리가 한 번
                움직이고 그대로 유지된다고 가정한 누적 수익률입니다(이자는 그때의 금리로 재투자).
              </p>
              <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
                <Row label={`금리 +${dyPct}%p 뒤 낸 돈을 되찾는 시점`} sub="가격 하락분을 이자로 메워 매수 금액으로 돌아오는 때" value={yearsText(r.be.recoverPrincipalYears)} />
                <Row
                  label="금리가 안 올랐을 때를 따라잡는 시점"
                  sub={`이 시점부터는 금리가 오른 쪽이 오히려 유리 · 맥컬리 듀레이션 ${r.rk.macaulay.toFixed(2)}년과 거의 같습니다`}
                  value={yearsText(r.be.catchUpYears)}
                />
              </dl>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[380px] text-right text-[13px] tabular-nums">
                  <thead>
                    <tr className="border-b border-border text-[12px] text-secondary">
                      <th className="py-2 text-left font-medium">보유 기간</th>
                      <th className="py-2 font-medium">금리 −{dyPct}%p</th>
                      <th className="py-2 font-medium">금리 그대로</th>
                      <th className="py-2 font-medium">금리 +{dyPct}%p</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.table.map((t) => (
                      <tr key={t.h} className="border-b border-border last:border-0">
                        <td className="py-2.5 text-left text-primary">{t.h === r.maturity ? `만기(${Number(t.h.toFixed(2))}년)` : `${t.h}년`}</td>
                        <td className={`py-2.5 ${t.down >= 0 ? "text-up" : "text-down"}`}>{signedPct(t.down, 1)}</td>
                        <td className={`py-2.5 ${t.flat >= 0 ? "text-up" : "text-down"}`}>{signedPct(t.flat, 1)}</td>
                        <td className={`py-2.5 ${t.up >= 0 ? "text-up" : "text-down"}`}>{signedPct(t.up, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-[12px] leading-5 text-secondary">
                매수 가격 대비 누적 수익률(세전). 만기까지 들고 가면 원금과 이자는 처음 약속대로 받으므로, 금리 변화에 따른 차이는 이자를 다시 굴리는 금리에서만 생깁니다.
              </p>
            </section>
          </>
        ) : null}
      </div>

      <aside className="min-w-0 lg:sticky lg:top-24" aria-live="polite">
        <div className="surface rounded-none border border-border-strong p-6 shadow-medium">
          {r ? (
            <>
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">{mode === "price" ? "만기수익률 (YTM)" : "적정 가격"}</p>
              <p className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary">
                {mode === "price" ? `연 ${pct(r.y, 3)}` : `${num(r.price, 2)}원`}
              </p>
              <p className="mt-2 text-[13px] tabular-nums text-secondary">
                {mode === "price" ? `가격 ${num(r.price, 2)}원` : `수익률 연 ${pct(r.y, 3)}`} · 액면가의 {((r.price / face) * 100).toFixed(2)}%
                {Math.abs(r.price - face) < face * 1e-6 ? " (액면가)" : r.price < face ? " (할인)" : " (할증)"}
              </p>

              <dl className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
                <Row label="맥컬리 듀레이션" sub="돈을 돌려받는 평균 시점" value={`${r.rk.macaulay.toFixed(2)}년`} />
                <Row label="수정 듀레이션" sub="금리 1%p당 가격 변화율(어림)" value={`${r.rk.modified.toFixed(2)}`} />
                <Row label="볼록성" sub="금리 변화가 클 때의 보정값" value={r.rk.convexity.toFixed(1)} />
              </dl>

              <div className="mt-6 rounded-2xl bg-card-subtle p-4">
                <p className="text-[12px] text-secondary">세후 만기수익률 (세율 {Number(taxPct.toFixed(2))}%)</p>
                {r.tax ? (
                  <>
                    <p className="mt-1 text-[26px] font-semibold tabular-nums tracking-[-0.02em] text-primary">연 {pct(r.tax.afterTax, 3)}</p>
                    <p className="mt-1 text-[13px] tabular-nums text-secondary">
                      세전 {pct(r.tax.preTax, 3)} − 세금 {pct(r.tax.taxDrag, 3)}p
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-[13px] text-secondary">이 조건에서는 계산할 수 없습니다.</p>
                )}
              </div>
              {r.tax ? (
                <dl className="mt-3 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
                  <Row label="예금 환산 금리" sub="같은 세후 수익을 내려면 필요한 예금 금리(세전)" value={`연 ${pct(r.tax.depositEquivalent, 3)}`} />
                  <Row
                    label="세전 수익률 대비"
                    sub={r.tax.depositEquivalent > r.tax.preTax + 1e-9 ? "매매차익 비과세 덕에 예금보다 유리한 폭" : "매매차익이 없거나 손실이라 유리한 점이 없음"}
                    value={`${r.tax.depositEquivalent - r.tax.preTax >= 0 ? "+" : "−"}${Math.abs((r.tax.depositEquivalent - r.tax.preTax) * 100).toFixed(3)}%p`}
                  />
                </dl>
              ) : null}
              <p className="mt-4 text-[11px] leading-5 text-secondary">
                이자에만 세금이 붙고, 싸게 사서 액면가로 돌려받는 차익(매매차익)에는 세금이 없다는 {BOND_RULES.year}년 현행 규칙을 적용했습니다. 채권형 ETF·펀드에는 이
                규칙이 적용되지 않습니다. 금융소득종합과세, 거래 수수료, 부도 위험은 반영하지 않았습니다.
              </p>
            </>
          ) : (
            <>
              <p className="text-[20px] font-medium leading-snug text-primary">이 조건으로는 수익률을 풀 수 없어요</p>
              <p className="mt-2 text-[13px] leading-6 text-secondary">가격과 액면가는 0보다 커야 하고, 잔존 만기는 3개월 이상이어야 합니다. 값을 다시 확인해 주세요.</p>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
