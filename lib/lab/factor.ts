/**
 * 수익의 출처 분해 — Fama-French 요인 회귀 (순수 함수, 화면·네트워크와 무관).
 *
 * 모형:  (자산 월수익률 − RF)_t = α + Σ_k β_k · F_k,t + ε_t
 *   - 3요인: MKT(시장 초과수익), SMB(규모), HML(가치)
 *   - 5요인: + RMW(수익성), CMA(투자)
 *   - 5요인+모멘텀: + MOM
 * 추정: 보통최소제곱(OLS). 정규방정식 (X'X)b = X'y 를 부분 피벗 가우스 소거로 직접 푼다.
 * 표준오차: 고전적(등분산·무자기상관 가정) OLS 표준오차. 이분산·자기상관 보정(HAC)은 하지 않는다.
 *
 * 단위 약속: 이 파일의 모든 수익률은 **퍼센트**다 (1.23 = +1.23%).
 *   - 요인 데이터(_factors.json)는 원본이 퍼센트라 그대로 쓴다.
 *   - 자산 월수익률도 퍼센트로 만들어 넣는다 (monthlyReturnsFromPrices 가 퍼센트로 돌려준다).
 *
 * 누적 수익 분해: 매달 r_t = RF_t + Σ β_k F_k,t + α + ε_t 는 항등식이다(산술).
 *   그런데 누적 수익률 R = Π(1+r_t) − 1 은 곱셈이라 월별 항을 그냥 더하면 R이 되지 않는다.
 *   성과 분석 실무의 로그 연결(Carino 1999)을 쓴다:
 *     k_t = ln(1+r_t)/r_t,  K = ln(1+R)/R  →  Σ_t (k_t/K)·r_t = R  (항등식)
 *   각 항의 Σ_t (k_t/K)·(항_t) 를 그 항의 "누적 기여"로 정의하면 기여의 합이 R과 정확히 같다.
 *   잔차 ε 는 단순 합이 0이지만 k_t 가중 합은 0이 아니므로 별도 항으로 남는다. k_t 는 오른 달에 작고
 *   내린 달에 크기 때문에, 이 항은 사실상 "요인으로 설명 안 되는 출렁임이 복리에서 깎아 먹은 몫"이고
 *   변동이 큰 개별 종목에서 크게 음수가 된다 (측정: 2016-10~2026-09 SPY −0.1%p, SCHD −3.3%p, NVDA −1,475%p).
 *   대안인 월초 자산 크기 가중(Σ V_{t-1}·항_t)도 합은 맞지만 마지막 몇 달이 결과를 좌우하고
 *   지수형 ETF에서 잔차가 더 컸다(SPY 전체 기간 +22.8%p vs 로그 연결 −2.5%p). −100% 이하 달이 있어
 *   로그를 쓸 수 없을 때만 대체 수단으로 쓴다.
 *
 * 연평균 분해(average): 월평균 × 12 로 본 산술 분해. 잔차 평균이 정확히 0이라 잔차 항 없이 딱 떨어진다.
 */

export type FactorKey = "MKT" | "SMB" | "HML" | "RMW" | "CMA" | "MOM";
export type FactorModel = "ff3" | "ff5" | "ff5mom";

export const MODEL_FACTORS: Record<FactorModel, FactorKey[]> = {
  ff3: ["MKT", "SMB", "HML"],
  ff5: ["MKT", "SMB", "HML", "RMW", "CMA"],
  ff5mom: ["MKT", "SMB", "HML", "RMW", "CMA", "MOM"],
};

export const MIN_OBSERVATIONS = 36;
/** |t| 가 이 값 미만이면 "0과 통계적으로 구분되지 않음"으로 표시한다 (대략 5% 유의수준) */
export const T_THRESHOLD = 2;

/** _factors.json 의 한 행: [month, MKT_RF, SMB, HML, RMW, CMA, MOM(null 가능), RF] — 모두 퍼센트 */
export type FactorRow = [string, number, number, number, number, number, number | null, number];

export type FactorFile = {
  source: string;
  source_url: string;
  copyright: string;
  unit: "percent";
  columns: string[];
  start_month: string;
  end_month: string;
  fetched_at: string;
  rows: FactorRow[];
};

export type MonthlyReturn = { month: string; ret: number }; // ret: 퍼센트

const FACTOR_COL: Record<FactorKey, number> = { MKT: 1, SMB: 2, HML: 3, RMW: 4, CMA: 5, MOM: 6 };
const RF_COL = 7;

/** "YYYY-MM" → 연속 정수 (월 간격 계산용) */
export function monthIndex(month: string): number {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
}

/**
 * 일별 수정주가 → 월수익률(퍼센트). 각 달의 마지막 거래일 가격을 월말 가격으로 본다.
 * m월 수익률 = (m월 말 가격 / m−1월 말 가격 − 1) × 100. 직전 달 가격이 없으면(상장 첫 달, 중간 공백) 그 달은 건너뛴다.
 * 주의: 데이터의 마지막 달이 아직 끝나지 않았다면 그 달 수익률은 "월중까지"의 값이다 —
 *       요인 데이터가 그 달을 아직 포함하지 않으므로 회귀에서는 자연히 빠진다.
 */
export function monthlyReturnsFromPrices(prices: [string, number][]): MonthlyReturn[] {
  const ends: { month: string; price: number }[] = [];
  for (let i = 0; i < prices.length; i += 1) {
    const month = prices[i][0].slice(0, 7);
    const price = prices[i][1];
    if (!(price > 0)) continue;
    if (ends.length > 0 && ends[ends.length - 1].month === month) ends[ends.length - 1].price = price;
    else ends.push({ month, price });
  }
  const out: MonthlyReturn[] = [];
  for (let i = 1; i < ends.length; i += 1) {
    if (monthIndex(ends[i].month) !== monthIndex(ends[i - 1].month) + 1) continue;
    out.push({ month: ends[i].month, ret: (ends[i].price / ends[i - 1].price - 1) * 100 });
  }
  return out;
}

/**
 * 매월 리밸런싱 포트폴리오의 월수익률(퍼센트) = Σ 비중 × 종목 월수익률.
 * 모든 종목에 수익률이 있는 달만 남긴다. 비중은 합이 1이 되도록 정규화한다.
 */
export function portfolioMonthlyReturns(series: MonthlyReturn[][], weights: number[]): MonthlyReturn[] {
  if (series.length === 0 || series.length !== weights.length) return [];
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!(sum > 0)) return [];
  const w = weights.map((x) => x / sum);
  const maps = series.map((s) => {
    const m: Record<string, number> = {};
    for (let i = 0; i < s.length; i += 1) m[s[i].month] = s[i].ret;
    return m;
  });
  const out: MonthlyReturn[] = [];
  for (let i = 0; i < series[0].length; i += 1) {
    const month = series[0][i].month;
    let r = 0;
    let ok = true;
    for (let k = 0; k < maps.length; k += 1) {
      const v = maps[k][month];
      if (v === undefined) {
        ok = false;
        break;
      }
      r += w[k] * v;
    }
    if (ok) out.push({ month, ret: r });
  }
  return out;
}

/** 정방행렬의 역행렬 (부분 피벗 가우스-조르당). 특이행렬이면 null */
export function invertMatrix(a: number[][]): number[][] | null {
  const n = a.length;
  const m: number[][] = a.map((row, i) => {
    const ext = row.slice();
    for (let j = 0; j < n; j += 1) ext.push(i === j ? 1 : 0);
    return ext;
  });
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    if (Math.abs(m[pivot][col]) < 1e-12) return null;
    if (pivot !== col) {
      const tmp = m[pivot];
      m[pivot] = m[col];
      m[col] = tmp;
    }
    const d = m[col][col];
    for (let j = 0; j < 2 * n; j += 1) m[col][j] /= d;
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const f = m[r][col];
      if (f === 0) continue;
      for (let j = 0; j < 2 * n; j += 1) m[r][j] -= f * m[col][j];
    }
  }
  return m.map((row) => row.slice(n));
}

export type OlsResult = {
  /** 계수. [0]은 절편, 그 뒤는 X의 열 순서 */
  coef: number[];
  se: number[];
  t: number[];
  r2: number;
  adjR2: number;
  /** 잔차 표준편차 (자유도 n−p 보정) */
  sigma: number;
  residuals: number[];
  n: number;
  /** 추정한 모수 개수 (절편 포함) */
  p: number;
};

/**
 * 절편을 포함한 다중 선형회귀. X는 행=관측, 열=설명변수 (절편 열은 넣지 않는다).
 * 수치 안정성을 위해 설명변수의 스케일(열 표준편차)로 나눠 푼 뒤 되돌린다.
 */
export function ols(y: number[], X: number[][]): OlsResult | null {
  const n = y.length;
  const k = n > 0 ? X[0].length : 0;
  const p = k + 1;
  if (n <= p) return null;

  const scale: number[] = [1];
  for (let j = 0; j < k; j += 1) {
    let s = 0;
    let s2 = 0;
    for (let i = 0; i < n; i += 1) {
      s += X[i][j];
      s2 += X[i][j] * X[i][j];
    }
    const sd = Math.sqrt(Math.max(0, s2 / n - (s / n) * (s / n)));
    if (!(sd > 0)) return null; // 변하지 않는 설명변수 → 절편과 구분 불가
    scale.push(sd);
  }

  // 정규방정식 X'X, X'y (절편 열 = 1)
  const xtx: number[][] = [];
  const xty: number[] = [];
  for (let a = 0; a < p; a += 1) {
    xtx.push(new Array<number>(p).fill(0));
    xty.push(0);
  }
  const row = new Array<number>(p);
  for (let i = 0; i < n; i += 1) {
    row[0] = 1;
    for (let j = 0; j < k; j += 1) row[j + 1] = X[i][j] / scale[j + 1];
    for (let a = 0; a < p; a += 1) {
      xty[a] += row[a] * y[i];
      for (let b = a; b < p; b += 1) xtx[a][b] += row[a] * row[b];
    }
  }
  for (let a = 0; a < p; a += 1) for (let b = 0; b < a; b += 1) xtx[a][b] = xtx[b][a];

  const inv = invertMatrix(xtx);
  if (!inv) return null; // 설명변수끼리 완전한 선형 관계

  const bScaled = inv.map((r) => r.reduce((acc, v, j) => acc + v * xty[j], 0));
  const coef = bScaled.map((b, j) => b / scale[j]);

  let yMean = 0;
  for (let i = 0; i < n; i += 1) yMean += y[i];
  yMean /= n;
  let sse = 0;
  let sst = 0;
  const residuals: number[] = [];
  for (let i = 0; i < n; i += 1) {
    let fit = coef[0];
    for (let j = 0; j < k; j += 1) fit += coef[j + 1] * X[i][j];
    const e = y[i] - fit;
    residuals.push(e);
    sse += e * e;
    sst += (y[i] - yMean) * (y[i] - yMean);
  }
  const s2 = sse / (n - p);
  const se = inv.map((r, j) => Math.sqrt(Math.max(0, s2 * r[j])) / scale[j]);
  const t = coef.map((c, j) => (se[j] > 0 ? c / se[j] : c === 0 ? 0 : c > 0 ? Infinity : -Infinity));
  const r2 = sst > 0 ? 1 - sse / sst : 0;
  const adjR2 = sst > 0 ? 1 - (sse / (n - p)) / (sst / (n - 1)) : 0;
  return { coef, se, t, r2, adjR2, sigma: Math.sqrt(s2), residuals, n, p };
}

export type FactorExposure = {
  key: FactorKey;
  beta: number;
  se: number;
  t: number;
  /** |t| ≥ T_THRESHOLD */
  significant: boolean;
  /** 기간 중 요인 월평균 (퍼센트) */
  factorMean: number;
  /** 누적 수익률에 대한 기여 (퍼센트포인트) */
  contribution: number;
};

export type FactorRegressionOk = {
  ok: true;
  model: FactorModel;
  /** 회귀에 실제로 쓰인 첫 달·끝 달 (YYYY-MM) */
  startMonth: string;
  endMonth: string;
  n: number;
  /** 요청 기간 안에서 자산이나 요인 데이터가 없어 빠진 달 수 */
  skippedMonths: number;
  factors: FactorExposure[];
  alpha: {
    /** 월 알파 (퍼센트) */
    monthly: number;
    /** 연환산 = 월 알파 × 12 (단순 환산, 퍼센트) */
    annual: number;
    se: number;
    t: number;
    significant: boolean;
  };
  r2: number;
  adjR2: number;
  /** 잔차 표준편차, 월 (퍼센트) */
  residualSd: number;
  decomposition: {
    /** 기간 누적 수익률 (퍼센트). 아래 항목의 합과 같다 */
    total: number;
    riskFree: number;
    factors: { key: FactorKey; value: number }[];
    alpha: number;
    residual: number;
    /** 연환산 수익률(CAGR, 퍼센트) */
    cagr: number;
    method: "log-linked" | "wealth-weighted";
  };
  /**
   * 연평균(산술) 분해, 퍼센트/년 = 월평균 × 12. 잔차 평균이 정확히 0이라 잔차 항이 없다:
   * total = riskFree + Σ factors + alpha
   */
  average: {
    total: number;
    riskFree: number;
    factors: { key: FactorKey; value: number }[];
    alpha: number;
  };
};

export type FactorRegressionFail = { ok: false; reason: string; n: number };
export type FactorRegressionResult = FactorRegressionOk | FactorRegressionFail;

export type FactorRegressionInput = {
  /** 자산(또는 포트폴리오) 월수익률, 퍼센트 */
  returns: MonthlyReturn[];
  /** _factors.json 의 rows */
  factorRows: FactorRow[];
  model: FactorModel;
  /** 포함할 첫 달·끝 달 (YYYY-MM, 양끝 포함). 생략하면 겹치는 전체 기간 */
  startMonth?: string;
  endMonth?: string;
};

export function runFactorRegression(input: FactorRegressionInput): FactorRegressionResult {
  const keys = MODEL_FACTORS[input.model];
  const byMonth: Record<string, FactorRow> = {};
  for (let i = 0; i < input.factorRows.length; i += 1) byMonth[input.factorRows[i][0]] = input.factorRows[i];

  const months: string[] = [];
  const y: number[] = [];
  const X: number[][] = [];
  const rf: number[] = [];
  const asset: number[] = [];
  let skipped = 0;

  for (let i = 0; i < input.returns.length; i += 1) {
    const { month, ret } = input.returns[i];
    if (input.startMonth && month < input.startMonth) continue;
    if (input.endMonth && month > input.endMonth) continue;
    const f = byMonth[month];
    if (!f || !Number.isFinite(ret)) {
      skipped += 1;
      continue;
    }
    const xs: number[] = [];
    let ok = true;
    for (let j = 0; j < keys.length; j += 1) {
      const v = f[FACTOR_COL[keys[j]]];
      if (v === null || !Number.isFinite(v)) {
        ok = false;
        break;
      }
      xs.push(v as number);
    }
    if (!ok) {
      skipped += 1;
      continue;
    }
    months.push(month);
    asset.push(ret);
    rf.push(f[RF_COL]);
    y.push(ret - f[RF_COL]);
    X.push(xs);
  }

  const n = y.length;
  if (n < MIN_OBSERVATIONS) {
    return {
      ok: false,
      n,
      reason: `겹치는 월 자료가 ${n}개월뿐입니다. 요인 ${keys.length}개를 믿을 만하게 추정하려면 최소 ${MIN_OBSERVATIONS}개월(3년)이 필요합니다.`,
    };
  }
  const fit = ols(y, X);
  if (!fit) {
    return { ok: false, n, reason: "회귀식을 풀 수 없습니다(설명변수가 서로 완전히 겹치거나 변동이 없습니다)." };
  }

  // 누적 기여: 로그 연결(Carino). 가중치 w_t = k_t / K
  let v = 1;
  let linkable = true;
  for (let i = 0; i < n; i += 1) {
    if (!(1 + asset[i] / 100 > 0)) linkable = false;
    v *= 1 + asset[i] / 100;
  }
  const totalDec = v - 1;
  if (!(v > 0)) linkable = false;
  const K = Math.abs(totalDec) < 1e-12 ? 1 : Math.log(1 + totalDec) / totalDec;
  let cRf = 0;
  let cAlpha = 0;
  let cRes = 0;
  const cF = keys.map(() => 0);
  const fMean = keys.map(() => 0);
  let rfMean = 0;
  let assetMean = 0;
  let wealth = 1;
  for (let i = 0; i < n; i += 1) {
    const r = asset[i] / 100;
    // 연결 불가(−100% 이하 수익률)면 월초 자산 크기 가중으로 대체 — 이것도 합이 정확히 맞는다
    const w = linkable ? (Math.abs(r) < 1e-12 ? 1 : Math.log(1 + r) / r) / K : wealth;
    cRf += w * rf[i];
    cAlpha += w * fit.coef[0];
    cRes += w * fit.residuals[i];
    for (let j = 0; j < keys.length; j += 1) {
      cF[j] += w * fit.coef[j + 1] * X[i][j];
      fMean[j] += X[i][j] / n;
    }
    rfMean += rf[i] / n;
    assetMean += asset[i] / n;
    wealth *= 1 + r;
  }
  const total = (v - 1) * 100;
  const cagr = v > 0 ? (Math.pow(v, 12 / n) - 1) * 100 : -100;

  return {
    ok: true,
    model: input.model,
    startMonth: months[0],
    endMonth: months[n - 1],
    n,
    skippedMonths: skipped,
    factors: keys.map((key, j) => ({
      key,
      beta: fit.coef[j + 1],
      se: fit.se[j + 1],
      t: fit.t[j + 1],
      significant: Math.abs(fit.t[j + 1]) >= T_THRESHOLD,
      factorMean: fMean[j],
      contribution: cF[j],
    })),
    alpha: {
      monthly: fit.coef[0],
      annual: fit.coef[0] * 12,
      se: fit.se[0],
      t: fit.t[0],
      significant: Math.abs(fit.t[0]) >= T_THRESHOLD,
    },
    r2: fit.r2,
    adjR2: fit.adjR2,
    residualSd: fit.sigma,
    decomposition: {
      total,
      riskFree: cRf,
      factors: keys.map((key, j) => ({ key, value: cF[j] })),
      alpha: cAlpha,
      residual: cRes,
      cagr,
      method: linkable ? "log-linked" : "wealth-weighted",
    },
    average: {
      total: assetMean * 12,
      riskFree: rfMean * 12,
      factors: keys.map((key, j) => ({ key, value: fit.coef[j + 1] * fMean[j] * 12 })),
      alpha: fit.coef[0] * 12,
    },
  };
}
