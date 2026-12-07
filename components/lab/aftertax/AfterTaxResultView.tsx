"use client";

import type { AfterTaxResult, LineResult } from "@/lib/engine/aftertax";
import { KR_TAX_RULES, type AssetKind, type TaxParams } from "@/lib/tax/rules";
import { currencyName, dotDate, krwText, localText, pctText, toneClass } from "@/components/lab/aftertax/format";

// 범주 색: 상승·하락 색(빨강·파랑)과 겹치지 않게 고른다.
const COLOR = {
  invested: "var(--text-secondary)",
  local: "#8E8E96",
  krw: "var(--text-primary)",
  after: "#FF8A5B",
  price: "var(--text-primary)",
  fx: "#2DD4BF",
  cost: "#A78BFA",
  tax: "#FBBF24",
};

function LineRow({ tag, title, note, line, valueText, color, annualLabel }: { tag: string; title: string; note: string; line: LineResult; valueText: string; color: string; annualLabel: string }) {
  return (
    <div className="grid min-w-0 gap-4 bg-card p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.22em] text-secondary">
          <span aria-hidden className="inline-block h-2 w-2 shrink-0 rounded-[999px]" style={{ background: color }} />
          {tag}
        </p>
        <p className="mt-2 truncate text-[16px] font-medium text-primary">{title}</p>
        <p className="mt-1 text-[12px] leading-5 text-secondary">{note}</p>
      </div>
      <div className="min-w-0 sm:text-right">
        <p className={`text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${toneClass(line.totalReturn)}`}>{pctText(line.totalReturn)}</p>
        <dl className="mt-3 grid grid-cols-3 gap-3 text-[12px] sm:flex sm:justify-end sm:gap-5">
          <div className="min-w-0">
            <dt className="text-secondary">최종 금액</dt>
            <dd className="mt-0.5 truncate font-medium tabular-nums text-primary">{valueText}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-secondary">{annualLabel}</dt>
            <dd className={`mt-0.5 font-medium tabular-nums ${toneClass(line.annualized)}`}>{pctText(line.annualized)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-secondary">최대 낙폭</dt>
            <dd className={`mt-0.5 font-medium tabular-nums ${toneClass(line.mdd)}`}>{pctText(line.mdd)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

function BreakdownBars({ r }: { r: AfterTaxResult }) {
  const b = r.breakdown;
  const steps: { key: string; label: string; hint: string; from: number; to: number; color: string; signed: boolean }[] = [];
  let cursor = 0;
  const push = (key: string, label: string, hint: string, delta: number, color: string, signed = true) => {
    steps.push({ key, label, hint, from: cursor, to: cursor + delta, color, signed });
    cursor += delta;
  };
  push("invested", "넣은 돈", "원금", b.invested, COLOR.invested, false);
  push("price", "가격 상승", "환율이 그대로였다면 얻었을 손익", b.price, COLOR.price);
  if (r.hasFx) push("fx", "환율 효과", "환율 변화로 더해지거나 깎인 금액", b.fx, COLOR.fx);
  push("cost", "비용", "매매 수수료와 환전 스프레드", b.cost, COLOR.cost);
  push("tax", "세금", "배당세·양도세·거래세", b.tax, COLOR.tax);
  const max = Math.max(1, ...steps.map((s) => Math.max(s.from, s.to)), b.final);
  const pos = (v: number) => `${(Math.max(0, v) / max) * 100}%`;
  const width = (a: number, c: number) => `${Math.max(0.6, (Math.abs(c - a) / max) * 100)}%`;

  return (
    <div className="grid gap-3">
      {steps.map((s) => (
        <div key={s.key} className="grid min-w-0 grid-cols-[84px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[120px_minmax(0,1fr)_130px]">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-primary">{s.label}</p>
            <p className="hidden truncate text-[11px] text-secondary sm:block">{s.hint}</p>
          </div>
          <div className="min-w-0">
            <div className="relative h-3 rounded-full bg-card-subtle">
              <div className="absolute top-0 h-3 rounded-full" style={{ left: pos(Math.min(s.from, s.to)), width: width(s.from, s.to), background: s.color }} />
            </div>
            <p className={`mt-1 text-[12px] tabular-nums sm:hidden ${s.signed ? toneClass(s.to - s.from) : "text-primary"}`}>{krwText(s.to - s.from, s.signed)}</p>
          </div>
          <p className={`hidden text-right text-[13px] font-medium tabular-nums sm:block ${s.signed ? toneClass(s.to - s.from) : "text-primary"}`}>{krwText(s.to - s.from, s.signed)}</p>
        </div>
      ))}
      <div className="grid min-w-0 grid-cols-[84px_minmax(0,1fr)] items-center gap-3 border-t border-border pt-3 sm:grid-cols-[120px_minmax(0,1fr)_130px]">
        <p className="text-[13px] font-semibold text-primary">손에 쥐는 돈</p>
        <div className="min-w-0">
          <div className="relative h-3 rounded-full bg-card-subtle">
            <div className="absolute left-0 top-0 h-3 rounded-full" style={{ width: width(0, b.final), background: COLOR.after }} />
          </div>
          <p className="mt-1 text-[12px] font-semibold tabular-nums text-primary sm:hidden">{krwText(b.final)}</p>
        </div>
        <p className="hidden text-right text-[13px] font-semibold tabular-nums text-primary sm:block">{krwText(b.final)}</p>
      </div>
    </div>
  );
}

function EquityCurve({ r }: { r: AfterTaxResult }) {
  const c = r.curve;
  const n = c.dates.length;
  const W = 640;
  const H = 240;
  const step = Math.max(1, Math.floor(n / 320));
  const idx: number[] = [];
  for (let k = 0; k < n; k += step) idx.push(k);
  if (idx[idx.length - 1] !== n - 1) idx.push(n - 1);
  // (a)는 거래 통화 금액이라 단위가 다르다 → 시작일 환율로 환산해 같은 축에 올린다.
  const fx0 = c.localInvested[0] > 0 ? c.invested[0] / c.localInvested[0] : 1;
  const series = [
    { key: "invested", values: idx.map((k) => c.invested[k]), color: COLOR.invested, dash: "4 4", w: 1 },
    ...(r.hasFx ? [{ key: "local", values: idx.map((k) => c.local[k] * fx0), color: COLOR.local, dash: undefined, w: 1.25 }] : []),
    { key: "krw", values: idx.map((k) => c.krwPreTax[k]), color: COLOR.krw, dash: undefined, w: 1.5 },
    { key: "after", values: idx.map((k) => c.krwAfterTax[k]), color: COLOR.after, dash: undefined, w: 2.25 },
  ];
  let max = 1;
  series.forEach((s) => s.values.forEach((v) => (max = Math.max(max, v))));
  const x = (j: number) => (j / Math.max(1, idx.length - 1)) * W;
  const y = (v: number) => H - (v / max) * (H - 6) - 2;

  return (
    <div className="min-w-0">
      <div className="flex justify-between text-[11px] tabular-nums text-secondary">
        <span>{krwText(max)}</span>
        <span>세로축은 0원부터</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-[220px] w-full sm:h-[260px]" preserveAspectRatio="none" role="img" aria-label="세 가지 기준의 자산 곡선">
        <line x1="0" x2={W} y1={H - 1} y2={H - 1} stroke="var(--border-strong)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {series.map((s) => (
          <polyline
            key={s.key}
            points={s.values.map((v, j) => `${x(j).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}
            fill="none"
            stroke={s.color}
            strokeWidth={s.w}
            strokeDasharray={s.dash}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-secondary">
        <span>{dotDate(c.dates[0])}</span>
        <span>{dotDate(c.dates[n - 1])}</span>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-secondary">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-4" style={{ background: COLOR.after }} />
          원화 세후 (그날 다 팔았다면)
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-4" style={{ background: COLOR.krw }} />
          원화 세전
        </li>
        {r.hasFx ? (
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-4" style={{ background: COLOR.local }} />
            현지 통화 세전 (시작일 환율로 환산)
          </li>
        ) : null}
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-0 w-4 border-t border-dashed" style={{ borderColor: COLOR.invested }} />
          넣은 돈
        </li>
      </ul>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 bg-card px-4 py-3">
      <dt className="min-w-0 truncate text-secondary">{k}</dt>
      <dd className={`shrink-0 tabular-nums text-primary ${strong ? "font-semibold" : "font-medium"}`}>{v}</dd>
    </div>
  );
}

export function AfterTaxResultView({ r, name, currency, kind, tax }: { r: AfterTaxResult; name: string; currency: string; kind: AssetKind; tax: TaxParams }) {
  const annualLabel = r.annualizedMethod === "cagr" ? "연환산" : "연환산(IRR)";
  const cur = currencyName(currency);
  const threshold = KR_TAX_RULES.comprehensive.thresholdKrw;
  const notes: string[] = [];
  r.warnings.forEach((w) => notes.push(w.message));
  if (r.dividends.maxAnnualGross > threshold) {
    notes.push(
      `${r.dividends.maxAnnualGrossYear}년 한 해 배당만 약 ${krwText(r.dividends.maxAnnualGross)}으로 금융소득종합과세 기준(연 ${krwText(threshold)})을 넘습니다. 넘는 부분은 다른 소득과 합쳐 누진세율로 과세되므로 실제 세금은 이 계산보다 클 수 있습니다.`,
    );
  }
  if (kind === "kr_other_etf" && r.sale.gain > threshold) {
    notes.push(
      `매도 차익 ${krwText(r.sale.gain)}이 한 해의 배당소득으로 잡혀 금융소득종합과세 기준(연 ${krwText(threshold)})을 넘습니다. 실제 세금은 15.4%보다 클 수 있습니다.`,
    );
  }
  if (tax.capitalGainsDeductionKrw > 0) {
    notes.push("공제액이 정해진 금액이라, 세후 수익률은 투자 금액이 클수록 낮아집니다. 금액을 바꿔 보면 세후 줄만 달라집니다.");
  }
  if (r.krwAfterTax.mdd > r.krwPreTax.mdd + 0.001) {
    notes.push("세후 줄의 최대 낙폭이 더 얕게 나오는 것은 가격이 내리면 내야 할 세금도 함께 줄기 때문입니다.");
  }

  return (
    <div className="grid min-w-0 gap-6">
      <section className="surface min-w-0 rounded-none border border-border-strong p-6 shadow-medium sm:p-7" aria-live="polite">
        <p className="truncate text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">
          {name} · {dotDate(r.startDate)} ~ {dotDate(r.endDate)}
        </p>
        <p className="mt-4 text-[22px] font-medium leading-[1.35] tracking-[-0.02em] text-primary sm:text-[28px]">
          {r.hasFx ? (
            <>
              {cur}로는 <span className={`font-semibold tabular-nums ${toneClass(r.local.totalReturn)}`}>{pctText(r.local.totalReturn)}</span>, 원화로는{" "}
              <span className={`font-semibold tabular-nums ${toneClass(r.krwPreTax.totalReturn)}`}>{pctText(r.krwPreTax.totalReturn)}</span>,
              <br className="hidden sm:block" /> 세금과 비용을 빼면{" "}
              <span className={`font-semibold tabular-nums ${toneClass(r.krwAfterTax.totalReturn)}`}>{pctText(r.krwAfterTax.totalReturn)}</span>
            </>
          ) : (
            <>
              세전으로는 <span className={`font-semibold tabular-nums ${toneClass(r.krwPreTax.totalReturn)}`}>{pctText(r.krwPreTax.totalReturn)}</span>, 세금과 비용을 빼면{" "}
              <span className={`font-semibold tabular-nums ${toneClass(r.krwAfterTax.totalReturn)}`}>{pctText(r.krwAfterTax.totalReturn)}</span>
            </>
          )}
        </p>
        <p className="mt-3 text-[13px] leading-6 text-secondary">
          넣은 돈 {krwText(r.krwAfterTax.invested)} → 기간 말에 전부 팔아 손에 쥐는 돈 <span className="font-medium tabular-nums text-primary">{krwText(r.krwAfterTax.finalValue)}</span> ·{" "}
          {r.years.toFixed(1)}년
        </p>
      </section>

      <section className="grid min-w-0 gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong">
        {r.hasFx ? (
          <LineRow
            tag="A · Local, pre-tax"
            title={`현지 통화(${cur}) 세전`}
            note="사이트의 다른 화면에 나오는 숫자와 같은 기준입니다. 세금·비용·환율을 보지 않습니다."
            line={r.local}
            valueText={localText(r.local.finalValue, currency)}
            color={COLOR.local}
            annualLabel={annualLabel}
          />
        ) : null}
        <LineRow
          tag={r.hasFx ? "B · KRW, pre-tax" : "A · Pre-tax"}
          title="원화 세전"
          note={r.hasFx ? "살 때와 평가할 때 그날 환율을 적용했습니다. 세금·비용은 아직 빼지 않았습니다." : "원화 종목이라 환율 영향이 없습니다. 세금·비용은 아직 빼지 않았습니다."}
          line={r.krwPreTax}
          valueText={krwText(r.krwPreTax.finalValue)}
          color={COLOR.krw}
          annualLabel={annualLabel}
        />
        <LineRow
          tag={r.hasFx ? "C · KRW, after tax" : "B · After tax"}
          title="원화 세후"
          note="수수료·환전 비용·배당세를 빼고, 기간 말에 전부 팔아 세금까지 낸 뒤 남는 돈입니다."
          line={r.krwAfterTax}
          valueText={krwText(r.krwAfterTax.finalValue)}
          color={COLOR.after}
          annualLabel={annualLabel}
        />
      </section>

      <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">Breakdown</p>
        <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">수익이 어디서 생기고 어디로 빠졌나</h2>
        <p className="mt-2 text-[13px] leading-6 text-secondary">넣은 돈에서 출발해 가격, 환율, 비용, 세금 순으로 더하고 뺀 결과가 손에 쥐는 돈입니다. 순서를 바꾸면 각 칸의 크기는 조금 달라집니다.</p>
        <div className="mt-6">
          <BreakdownBars r={r} />
        </div>
        <dl className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px] sm:grid-cols-2">
          <Row k="매매 수수료" v={krwText(r.breakdown.costDetail.fee, true)} />
          {r.hasFx ? <Row k="환전 스프레드" v={krwText(r.breakdown.costDetail.fxSpread, true)} /> : null}
          <Row k={`배당세 영향 (${r.dividends.applied}회 배당)`} v={krwText(r.breakdown.taxDetail.dividendDrag, true)} />
          <Row k="매도 차익에 대한 세금" v={krwText(r.breakdown.taxDetail.capitalGains, true)} />
          {tax.transactionTaxRate > 0 ? <Row k="증권거래세" v={krwText(r.breakdown.taxDetail.transaction, true)} /> : null}
        </dl>
      </section>

      <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">Equity curve</p>
        <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">자산이 걸어온 길</h2>
        <div className="mt-5">
          <EquityCurve r={r} />
        </div>
      </section>

      {tax.capitalGainsRate > 0 ? (
        <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">Tax on sale</p>
          <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">기간 말 매도의 세금 계산</h2>
          <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
            <Row k="판 금액 (매도일 환율 환산)" v={krwText(r.sale.proceeds)} />
            <Row k="산 금액 (세후 배당 재투자 포함)" v={krwText(r.sale.costBasis)} />
            <Row k="필요경비 (매도 수수료·거래세)" v={krwText(r.sale.deductibleExpenses)} />
            <Row k="차익" v={krwText(r.sale.gain, true)} />
            <Row k="공제" v={krwText(tax.capitalGainsDeductionKrw)} />
            <Row k="세금을 매기는 금액" v={krwText(r.sale.taxableGain)} />
            <Row k={`세금 (${(tax.capitalGainsRate * 100).toFixed(1)}%)`} v={krwText(-r.breakdown.taxDetail.capitalGains)} strong />
          </dl>
        </section>
      ) : null}

      {notes.length > 0 ? (
        <ul className="grid gap-2 rounded-2xl border border-border-strong bg-card p-5 text-[13px] leading-6 text-secondary">
          {notes.map((t) => (
            <li key={t} className="flex gap-2">
              <span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-[999px] bg-brand" />
              <span className="min-w-0">{t}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
