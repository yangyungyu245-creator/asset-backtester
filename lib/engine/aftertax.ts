/**
 * 세후·원화 기준 수익률 엔진 — 순수 함수. 화면·네트워크·별칭(@/) 의존 없음.
 * (검증: scripts/check_aftertax.mjs 가 이 파일을 node로 직접 불러 손계산 값과 비교한다.)
 *
 * 같은 가격 시계열에서 세 줄을 만든다.
 *   (a) 현지 통화 세전  — 사이트의 기존 숫자와 같은 기준. 비용·세금 0.
 *   (b) 원화 세전       — 살 때와 평가할 때 그날 환율을 적용. 비용·세금 0.
 *   (c) 원화 세후       — 매매 수수료, 환전 스프레드, 배당세, 그리고 "그날 전량 매도했다면" 내는 양도세·거래세까지 뺀 금액.
 *
 * 핵심 가정
 * - 가격은 배당이 세전으로 재투자된 수정종가다. 수정종가 P로 A를 사면 단위 수 A/P, 이후 가치는 단위 수 × P (실제 통화 금액).
 * - 배당세: 수정종가는 배당락 전날 종가에 (1 − 배당/전날 종가)를 곱해 만들어진다. 배당 내역으로 이 비율(배당수익률 y)을 되짚어 구하고,
 *   배당락일마다 보유 단위를 (1 − 세율 × y)배로 줄인다. 세금만큼 재투자가 줄어든 것과 같다. 근사인 이유는 dividendYields() 주석 참고.
 * - 양도세: 취득가액(원화)은 "매수에 쓴 현지 통화 금액 × 그날 환율" + 세후 배당 재투자분. 양도가액은 매도일 환율로 환산.
 *   매매 수수료와 증권거래세는 필요경비로 뺀다. 환전 스프레드는 필요경비가 아니다(세법상 환산은 기준환율로 하므로).
 * - 세금은 기간 말 한 번의 매도에 대해 한 번 계산한다(공제도 한 번). 납부 시점(다음 해 5월)의 시간 가치는 무시한다.
 * - 적립: 시작일에 초기금 + 첫 달 적립금, 이후 매달 첫 거래일에 적립금. 마지막 거래일에는 사지 않는다.
 */
import type { TaxParams } from "../tax/rules";

export type Series = [string, number][];

export type AfterTaxInput = {
  /** 일별 수정종가(거래 통화). 날짜 오름차순. 전체 기간을 넘긴다(배당수익률 복원에 기간 밖 배당도 필요). */
  prices: Series;
  /** 배당락일과 주당 배당(거래 통화, 분할 조정 후). 없으면 배당세 0. */
  dividends?: Series;
  /** 거래 통화 1단위당 원화. 원화 종목이면 null. */
  fx?: Series | null;
  startDate: string;
  endDate: string;
  /** 시작일에 넣는 돈(원) */
  initialKrw: number;
  /** 매달 넣는 돈(원) */
  monthlyKrw: number;
  /** 매매 수수료율(살 때·팔 때 각각). 0.0025 = 0.25% */
  feeRate: number;
  /** 환전 스프레드(살 때·팔 때 각각, 기준환율 대비). 원화 종목이면 무시된다. */
  fxSpreadRate: number;
  tax: TaxParams;
};

export type LineResult = {
  /** 최종 금액 */
  finalValue: number;
  /** 넣은 돈 합계 */
  invested: number;
  /** 최종 금액 / 넣은 돈 − 1 */
  totalReturn: number;
  /** 연환산. 거치식이면 CAGR, 적립이 있으면 금액가중 수익률(IRR) */
  annualized: number | null;
  /** 최대 낙폭(음수). 적립금 유입 효과를 뺀 시간가중 지수 기준 */
  mdd: number;
  mddPeakDate: string;
  mddTroughDate: string;
};

export type AfterTaxResult = {
  startDate: string;
  endDate: string;
  years: number;
  hasFx: boolean;
  annualizedMethod: "cagr" | "irr";
  /** (a) 현지 통화 세전. 금액 단위는 거래 통화 */
  local: LineResult;
  /** (b) 원화 세전 */
  krwPreTax: LineResult;
  /** (c) 원화 세후(기간 말 전량 매도) */
  krwAfterTax: LineResult;
  /** 넣은 돈 → 최종 세후 금액까지의 분해(원). invested + price + fx + cost + tax = final */
  breakdown: {
    invested: number;
    /** 환율이 매수 시점에 고정됐다면 얻었을 손익 */
    price: number;
    /** 환율 변화로 더해지거나 깎인 금액(가격과의 교차 효과 포함) */
    fx: number;
    /** 수수료·스프레드로 줄어든 금액(음수) */
    cost: number;
    /** 세금으로 줄어든 금액(음수) */
    tax: number;
    final: number;
    costDetail: { fee: number; fxSpread: number };
    taxDetail: {
      /** 배당세 때문에 줄어든 금액(재투자 감소의 복리 효과 포함, 음수) */
      dividendDrag: number;
      /** 기간 말 매도 차익에 대한 세금(음수) */
      capitalGains: number;
      /** 증권거래세(음수) */
      transaction: number;
    };
  };
  /** 기간 말 매도의 과세 내역(원) */
  sale: {
    proceeds: number;
    costBasis: number;
    deductibleExpenses: number;
    gain: number;
    taxableGain: number;
  };
  dividends: {
    /** 기간 안에 반영한 배당 횟수 */
    applied: number;
    /** 비율이 비정상이라 건너뛴 배당 횟수(전체 데이터 기준) */
    skipped: number;
    /** 실제로 낸 배당세 합계(원, 각 배당락일 환율) */
    taxPaid: number;
    /** 한 해에 받은 세전 배당의 최대값(원)과 그 해 — 금융소득종합과세 경고용 */
    maxAnnualGross: number;
    maxAnnualGrossYear: number | null;
  };
  curve: {
    dates: string[];
    /** 누적 투입금(원) */
    invested: number[];
    /** (a) 평가액, 거래 통화 */
    local: number[];
    /** (a)의 누적 투입금, 거래 통화 */
    localInvested: number[];
    krwPreTax: number[];
    /** 그날 전량 매도했다면 손에 쥐는 금액 */
    krwAfterTax: number[];
  };
  warnings: { code: "fx_start_clamped" | "dividend_skipped" | "bad_prices_dropped"; message: string }[];
};

const DAY = 86_400_000;
const toTime = (s: string) => Date.parse(`${s}T00:00:00Z`);

/**
 * 0 이하이거나 숫자가 아닌 가격을 뺀다. 야후 수정종가에는 가끔 0이나 음수가 섞여 있다
 * (잘못된 배당 내역으로 과거 가격이 음수가 된 경우, 가격이 너무 작아 0.00으로 반올림된 경우).
 */
export function cleanPrices(prices: Series): Series {
  let ok = true;
  for (let k = 0; k < prices.length; k += 1) {
    if (!(prices[k][1] > 0) || !Number.isFinite(prices[k][1])) {
      ok = false;
      break;
    }
  }
  return ok ? prices : prices.filter((p) => p[1] > 0 && Number.isFinite(p[1]));
}

/** date 이상인 첫 인덱스 (없으면 length) */
export function firstIndexAtOrAfter(series: Series, date: string): number {
  let lo = 0;
  let hi = series.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (series[mid][0] < date) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** date 이하인 마지막 인덱스 (없으면 -1) */
export function lastIndexAtOrBefore(series: Series, date: string): number {
  return firstIndexAtOrAfter(series, `${date}￿`) - 1;
}

/**
 * 배당락일마다의 배당수익률 y(= 배당 / 배당락 전날의 실제 종가)를 수정종가에서 되짚어 구한다.
 * 반환 배열은 prices와 같은 길이이고, 배당락일 인덱스에만 값이 있다(나머지는 0).
 *
 * 원리: 수정종가 = 실제 종가 × F, F는 그날 이후 모든 배당의 (1 − y)를 곱한 값. 마지막 날은 F = 1.
 *       뒤에서부터 보면 배당락 전날 p에서  adj[p] = F_이후 × (raw[p] − D)  →  raw[p] = adj[p] / F_이후 + D,  y = D / raw[p].
 *
 * 근사인 이유
 * - 파일의 수정종가는 소수 둘째 자리(원화는 정수)로 반올림돼 있어 값이 작은 옛 구간에서 y가 흔들린다.
 * - 야후의 배당 내역이 수정종가 계산에 쓰인 것과 다르거나 빠져 있을 수 있다(특별배당, 정정 등).
 * - 실제로는 배당락일이 아니라 지급일에, 그날 가격으로 재투자된다.
 * 0 < y < 0.5 를 벗어난 값은 데이터 오류로 보고 건너뛴다.
 */
export function dividendYields(prices: Series, dividends: Series | undefined): { y: number[]; skipped: number } {
  const y: number[] = new Array(prices.length).fill(0);
  if (!dividends || dividends.length === 0) return { y, skipped: 0 };
  const perIndex: Record<number, number> = {};
  for (let k = 0; k < dividends.length; k += 1) {
    const amount = dividends[k][1];
    if (!(amount > 0)) continue;
    const e = firstIndexAtOrAfter(prices, dividends[k][0]);
    if (e < 1 || e >= prices.length) continue;
    perIndex[e] = (perIndex[e] ?? 0) + amount;
  }
  const idx = Object.keys(perIndex)
    .map(Number)
    .sort((a, b) => b - a);
  let factor = 1;
  let skipped = 0;
  for (let k = 0; k < idx.length; k += 1) {
    const e = idx[k];
    const d = perIndex[e];
    const rawPrev = prices[e - 1][1] / factor + d;
    const yield_ = d / rawPrev;
    if (!(yield_ > 0 && yield_ < 0.5) || !Number.isFinite(yield_)) {
      skipped += 1;
      continue;
    }
    y[e] = yield_;
    factor *= 1 - yield_;
  }
  return { y, skipped };
}

type PathOptions = {
  /** 날짜별 환율(구간 길이). 환율을 쓰지 않는 경로는 전부 1 */
  fx: number[];
  /** 날짜별 투입금(경로의 기준 통화) */
  contrib: number[];
  fee: number;
  spread: number;
  dividendTax: number;
  capitalGainsRate: number;
  deduction: number;
  transactionTax: number;
};

type PathOut = {
  mark: number[];
  liquidation: number[];
  invested: number[];
  dividendTaxPaid: number;
  dividendsApplied: number;
  grossDividendByYear: Record<string, number>;
  sale: { proceeds: number; costBasis: number; deductibleExpenses: number; gain: number; taxableGain: number; capitalGainsTax: number; transactionTax: number };
};

function runPath(prices: Series, yields: number[], s: number, e: number, o: PathOptions): PathOut {
  const n = e - s + 1;
  const mark: number[] = new Array(n);
  const liquidation: number[] = new Array(n);
  const invested: number[] = new Array(n);
  const grossDividendByYear: Record<string, number> = {};
  let units = 0;
  let basis = 0;
  let investedSum = 0;
  let dividendTaxPaid = 0;
  let dividendsApplied = 0;
  let sale: PathOut["sale"] = { proceeds: 0, costBasis: 0, deductibleExpenses: 0, gain: 0, taxableGain: 0, capitalGainsTax: 0, transactionTax: 0 };

  for (let k = 0; k < n; k += 1) {
    const i = s + k;
    const price = prices[i][1];
    const rate = o.fx[k];

    // 배당락: 전날까지 들고 있던 몫에만 배당이 붙는다.
    if (k > 0 && yields[i] > 0 && units > 0) {
      const gross = yields[i] * units * prices[i - 1][1];
      const taxLocal = gross * o.dividendTax;
      units *= 1 - o.dividendTax * yields[i];
      basis += (gross - taxLocal) * rate;
      dividendTaxPaid += taxLocal * rate;
      dividendsApplied += 1;
      const year = prices[i][0].slice(0, 4);
      grossDividendByYear[year] = (grossDividendByYear[year] ?? 0) + gross * rate;
    }

    const amount = o.contrib[k];
    if (amount > 0) {
      const local = amount / (rate * (1 + o.spread));
      units += (local * (1 - o.fee)) / price;
      basis += local * rate;
      investedSum += amount;
    }

    const grossLocal = units * price;
    const proceeds = grossLocal * rate;
    const sellFee = grossLocal * o.fee * rate;
    const transactionTax = proceeds * o.transactionTax;
    const gain = proceeds - sellFee - transactionTax - basis;
    const taxableGain = Math.max(0, gain - o.deduction);
    const capitalGainsTax = o.capitalGainsRate > 0 ? taxableGain * o.capitalGainsRate : 0;

    mark[k] = proceeds;
    liquidation[k] = (proceeds - sellFee) * (1 - o.spread) - transactionTax - capitalGainsTax;
    invested[k] = investedSum;
    if (k === n - 1) {
      sale = { proceeds, costBasis: basis, deductibleExpenses: sellFee + transactionTax, gain, taxableGain, capitalGainsTax, transactionTax };
    }
  }
  return { mark, liquidation, invested, dividendTaxPaid, dividendsApplied, grossDividendByYear, sale };
}

/** 적립금 유입을 뺀 시간가중 지수의 최대 낙폭. flows[k]는 k일에 새로 들어온 돈. */
export function timeWeightedDrawdown(values: number[], flows: number[], dates: string[]) {
  let index = 1;
  let peak = 1;
  let peakAt = 0;
  let mdd = 0;
  let mddPeakAt = 0;
  let mddTroughAt = 0;
  let started = false;
  for (let k = 0; k < values.length; k += 1) {
    if (!started) {
      if (values[k] > 0) {
        started = true;
        peakAt = k;
        mddPeakAt = k;
        mddTroughAt = k;
      }
      continue;
    }
    const prev = values[k - 1];
    if (prev > 0) index *= (values[k] - flows[k]) / prev;
    if (index > peak) {
      peak = index;
      peakAt = k;
    }
    const dd = index / peak - 1;
    if (dd < mdd) {
      mdd = dd;
      mddPeakAt = peakAt;
      mddTroughAt = k;
    }
  }
  return { mdd, peakDate: dates[mddPeakAt] ?? "", troughDate: dates[mddTroughAt] ?? "" };
}

/**
 * 금액가중 수익률(연 IRR). flows: [연 단위 시점, 금액] — 넣은 돈은 음수, 마지막에 받는 돈은 양수.
 * Σ 금액 / (1 + r)^시점 = 0 을 이분법으로 푼다. 해가 없으면 null.
 */
export function xirr(flows: [number, number][]): number | null {
  const f = (r: number) => {
    let sum = 0;
    for (let k = 0; k < flows.length; k += 1) sum += flows[k][1] / Math.pow(1 + r, flows[k][0]);
    return sum;
  };
  let lo = -0.9999;
  let hi = 1;
  let fLo = f(lo);
  let fHi = f(hi);
  let guard = 0;
  while (fLo * fHi > 0 && guard < 40) {
    hi *= 2;
    fHi = f(hi);
    guard += 1;
  }
  if (!Number.isFinite(fLo) || !Number.isFinite(fHi) || fLo * fHi > 0) return null;
  for (let it = 0; it < 200; it += 1) {
    const mid = (lo + hi) / 2;
    const fMid = f(mid);
    if (fLo * fMid <= 0) {
      hi = mid;
    } else {
      lo = mid;
      fLo = fMid;
    }
    if (hi - lo < 1e-12) break;
  }
  return (lo + hi) / 2;
}

function lineOf(values: number[], contrib: number[], dates: string[], years: number, lumpSum: boolean): LineResult {
  const n = values.length;
  let invested = 0;
  const flows: [number, number][] = [];
  const t0 = toTime(dates[0]);
  for (let k = 0; k < n; k += 1) {
    if (contrib[k] > 0) {
      invested += contrib[k];
      flows.push([(toTime(dates[k]) - t0) / (365.25 * DAY), -contrib[k]]);
    }
  }
  const finalValue = values[n - 1];
  let annualized: number | null = null;
  if (invested > 0 && finalValue > 0 && years > 0) {
    if (lumpSum) {
      annualized = Math.pow(finalValue / invested, 1 / years) - 1;
    } else {
      flows.push([years, finalValue]);
      annualized = xirr(flows);
    }
  }
  const dd = timeWeightedDrawdown(values, contrib, dates);
  return {
    finalValue,
    invested,
    totalReturn: invested > 0 ? finalValue / invested - 1 : 0,
    annualized,
    mdd: dd.mdd,
    mddPeakDate: dd.peakDate,
    mddTroughDate: dd.troughDate,
  };
}

export function simulateAfterTax(input: AfterTaxInput): AfterTaxResult {
  const prices = cleanPrices(input.prices);
  const warnings: AfterTaxResult["warnings"] = [];
  if (prices.length !== input.prices.length) {
    warnings.push({
      code: "bad_prices_dropped",
      message: `원본 데이터에서 0 이하로 기록된 가격 ${input.prices.length - prices.length}일치를 빼고 계산했습니다. 이 종목의 오래된 구간은 믿기 어렵습니다.`,
    });
  }
  if (prices.length < 2) throw new Error("가격 데이터가 부족합니다.");
  const hasFx = !!input.fx && input.fx.length > 0;

  let startDate = input.startDate;
  if (hasFx && input.fx![0][0] > startDate) {
    startDate = input.fx![0][0];
    warnings.push({ code: "fx_start_clamped", message: `환율 데이터가 ${startDate}부터 있어 시작일을 그날로 옮겼습니다.` });
  }
  const s = firstIndexAtOrAfter(prices, startDate);
  const e = lastIndexAtOrBefore(prices, input.endDate);
  if (s >= e) throw new Error("선택한 기간에 거래일이 2일 이상 있어야 합니다.");
  const n = e - s + 1;

  const dates: string[] = new Array(n);
  for (let k = 0; k < n; k += 1) dates[k] = prices[s + k][0];
  const years = (toTime(dates[n - 1]) - toTime(dates[0])) / (365.25 * DAY);

  // 환율: 그날 이하의 가장 최근 값
  const ones: number[] = new Array(n).fill(1);
  let fx = ones;
  if (hasFx) {
    const series = input.fx!;
    fx = new Array(n);
    let p = Math.max(0, lastIndexAtOrBefore(series, dates[0]));
    for (let k = 0; k < n; k += 1) {
      while (p + 1 < series.length && series[p + 1][0] <= dates[k]) p += 1;
      fx[k] = series[p][1];
    }
  }

  // 투입 일정: 시작일(초기금 + 첫 달 적립금), 이후 매달 첫 거래일. 마지막 날은 제외.
  const initial = Math.max(0, input.initialKrw);
  const monthly = Math.max(0, input.monthlyKrw);
  const contribKrw: number[] = new Array(n).fill(0);
  contribKrw[0] = initial + monthly;
  if (monthly > 0) {
    let month = dates[0].slice(0, 7);
    for (let k = 1; k < n - 1; k += 1) {
      const m = dates[k].slice(0, 7);
      if (m !== month) {
        month = m;
        contribKrw[k] = monthly;
      }
    }
  }
  if (!(contribKrw[0] > 0)) throw new Error("초기 투자금이나 월 적립금 중 하나는 0보다 커야 합니다.");
  // (a) 현지 통화 기준: 시작일 환율로 바꾼 같은 현지 통화 금액을 매번 넣는다.
  const contribLocal = contribKrw.map((v) => v / fx[0]);

  const { y, skipped } = dividendYields(prices, input.dividends);
  if (skipped > 0) {
    warnings.push({ code: "dividend_skipped", message: `배당 ${skipped}건은 비율이 비정상이라 배당세 계산에서 뺐습니다.` });
  }

  const fee = Math.max(0, input.feeRate);
  const spread = hasFx ? Math.max(0, input.fxSpreadRate) : 0;
  const none = { fee: 0, spread: 0, dividendTax: 0, capitalGainsRate: 0, deduction: 0, transactionTax: 0 };

  const pLocal = runPath(prices, y, s, e, { ...none, fx: ones, contrib: contribLocal });
  const pPrice = runPath(prices, y, s, e, { ...none, fx: ones, contrib: contribKrw });
  const pKrw = runPath(prices, y, s, e, { ...none, fx, contrib: contribKrw });
  const pFee = runPath(prices, y, s, e, { ...none, fx, contrib: contribKrw, fee });
  const pCost = runPath(prices, y, s, e, { ...none, fx, contrib: contribKrw, fee, spread });
  const pDiv = runPath(prices, y, s, e, { ...none, fx, contrib: contribKrw, fee, spread, dividendTax: input.tax.dividendTaxRate });
  const pFull = runPath(prices, y, s, e, {
    fx,
    contrib: contribKrw,
    fee,
    spread,
    dividendTax: input.tax.dividendTaxRate,
    capitalGainsRate: input.tax.capitalGainsRate,
    deduction: input.tax.capitalGainsDeductionKrw,
    transactionTax: input.tax.transactionTaxRate,
  });

  const last = n - 1;
  const lumpSum = monthly === 0;
  const invested = pFull.invested[last];
  const v1 = pPrice.mark[last];
  const v2 = pKrw.mark[last];
  const v3fee = pFee.liquidation[last];
  const v3 = pCost.liquidation[last];
  const v3d = pDiv.liquidation[last];
  const v4 = pFull.liquidation[last];

  let maxAnnualGross = 0;
  let maxAnnualGrossYear: number | null = null;
  const yearsWithDividends = Object.keys(pFull.grossDividendByYear);
  for (let k = 0; k < yearsWithDividends.length; k += 1) {
    const g = pFull.grossDividendByYear[yearsWithDividends[k]];
    if (g > maxAnnualGross) {
      maxAnnualGross = g;
      maxAnnualGrossYear = Number(yearsWithDividends[k]);
    }
  }

  return {
    startDate: dates[0],
    endDate: dates[last],
    years,
    hasFx,
    annualizedMethod: lumpSum ? "cagr" : "irr",
    local: lineOf(pLocal.mark, contribLocal, dates, years, lumpSum),
    krwPreTax: lineOf(pKrw.mark, contribKrw, dates, years, lumpSum),
    krwAfterTax: lineOf(pFull.liquidation, contribKrw, dates, years, lumpSum),
    breakdown: {
      invested,
      price: v1 - invested,
      fx: v2 - v1,
      cost: v3 - v2,
      tax: v4 - v3,
      final: v4,
      costDetail: { fee: v3fee - v2, fxSpread: v3 - v3fee },
      taxDetail: {
        dividendDrag: v3d - v3,
        capitalGains: -pFull.sale.capitalGainsTax,
        transaction: -pFull.sale.transactionTax,
      },
    },
    sale: {
      proceeds: pFull.sale.proceeds,
      costBasis: pFull.sale.costBasis,
      deductibleExpenses: pFull.sale.deductibleExpenses,
      gain: pFull.sale.gain,
      taxableGain: pFull.sale.taxableGain,
    },
    dividends: {
      applied: pFull.dividendsApplied,
      skipped,
      taxPaid: pFull.dividendTaxPaid,
      maxAnnualGross,
      maxAnnualGrossYear,
    },
    curve: {
      dates,
      invested: pFull.invested,
      local: pLocal.mark,
      localInvested: pLocal.invested,
      krwPreTax: pKrw.mark,
      krwAfterTax: pFull.liquidation,
    },
    warnings,
  };
}

/**
 * 기간 버튼(1·3·5·10년·전체)을 시작일로 바꾼다. 사이트의 다른 지표와 같은 규칙:
 * 마지막 거래일에서 N × 365.25일 전. 데이터 시작이 그보다 2주 넘게 늦으면 그 기간은 쓸 수 없다(null).
 * minStart(환율 데이터 시작일 등)가 있으면 그보다 앞설 수 없다.
 */
export function resolveStartDate(rawPrices: Series, years: number | null, minStart?: string | null): string | null {
  const prices = cleanPrices(rawPrices);
  if (prices.length < 2) return null;
  const dataStart = minStart && minStart > prices[0][0] ? minStart : prices[0][0];
  if (years == null) return dataStart;
  const endT = toTime(prices[prices.length - 1][0]);
  const target = endT - years * 365.25 * DAY;
  if (toTime(dataStart) > target + 14 * DAY) return null;
  // 사이트의 기존 지표(scripts/build_seo_data.mjs)와 같은 규칙: 목표 시각 "이후" 첫 거래일에서 시작한다.
  // 목표 시각은 365.25일 단위라 반나절이 붙는 해가 있다. 날짜만 잘라 쓰면 하루 앞에서 시작해 숫자가 어긋난다.
  for (let i = 0; i < prices.length; i += 1) {
    if (toTime(prices[i][0]) >= target) return prices[i][0] > dataStart ? prices[i][0] : dataStart;
  }
  return dataStart;
}
