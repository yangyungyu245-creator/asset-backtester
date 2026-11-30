/**
 * ETF 겹침과 실질 노출(look-through) 계산 — 순수 함수.
 *
 * 용어
 *   - 겹침(overlap): 두 ETF에 같은 종목이 들어 있을 때, 종목마다 "둘 중 작은 비중"을 더한 값. Σ min(w_a, w_b).
 *     0%면 완전히 다른 바구니, 100%면 똑같은 바구니다.
 *   - 실질 노출(look-through): 포트폴리오에서 ETF 껍데기를 벗기고 개별 종목 기준으로 다시 더한 비중.
 *     노출_종목 = Σ (포트폴리오 내 ETF 비중 × ETF 안에서 그 종목 비중).
 *
 * 부분 데이터(partial)
 *   상위 10개만 아는 ETF가 섞이면, 그 ETF의 나머지 종목은 "모름"이다. 모르는 부분은 겹침·노출에 0으로 들어가므로
 *   결과는 실제보다 작거나 같다(하한). 실제 값이 얼마나 더 클 수 있는지(상한)도 함께 돌려준다.
 *
 * 이 파일은 다른 모듈을 import하지 않는다 — node로 바로 실행해 검증할 수 있게(scripts/check_overlap.mjs).
 * 모든 비중의 단위는 %(0~100)다.
 */

export type Holding = { symbol: string; name: string; weight: number; sector?: string };

export type SectorWeight = { key: string; name: string; weight: number };

/** 한 ETF(또는 개별 주식 한 종목)의 구성 */
export type Fund = {
  ticker: string;
  holdings: Holding[];
  /** true면 holdings가 전체가 아니라 일부(예: 상위 10개)다 */
  partial?: boolean;
  /** ETF 수준 섹터 비중(있으면). 합이 100에 못 미칠 수 있다 */
  sectors?: SectorWeight[];
};

export type Position = { fund: Fund; weight: number };

/** 같은 회사의 다른 주식 종류를 하나로 본다 (예: 알파벳 C주 GOOG → A주 GOOGL) */
export type AliasMap = Record<string, string>;

export const SHARE_CLASS_ALIASES: AliasMap = {
  GOOG: "GOOGL",
  "BRK-A": "BRK-B",
  FOX: "FOXA",
  NWS: "NWSA",
};

function canon(symbol: string, aliases?: AliasMap): string {
  return (aliases && aliases[symbol]) || symbol;
}

/** symbol → 비중 합. 같은 종목이 여러 줄이거나 별칭으로 합쳐지는 경우를 처리한다 */
function weightMap(fund: Fund, aliases?: AliasMap): { w: Record<string, number>; name: Record<string, string> } {
  const w: Record<string, number> = {};
  const name: Record<string, string> = {};
  for (let i = 0; i < fund.holdings.length; i += 1) {
    const h = fund.holdings[i];
    if (!(h.weight > 0)) continue;
    const s = canon(h.symbol, aliases);
    w[s] = (w[s] || 0) + h.weight;
    // 이름은 별칭의 대표 종목(예: GOOGL) 것을 우선한다
    if (!name[s] || h.symbol === s) name[s] = h.name;
  }
  return { w, name };
}

/** 알려진 보유 종목 비중의 합(%). 전체 데이터면 100 근처, 상위 10개만 있으면 그 합계 */
export function coverage(fund: Fund): number {
  let sum = 0;
  for (let i = 0; i < fund.holdings.length; i += 1) sum += Math.max(0, fund.holdings[i].weight);
  return sum;
}

/** 부분 데이터인 ETF에서 "무엇이 들었는지 모르는" 비중(%) */
export function unknownShare(fund: Fund): number {
  return fund.partial ? Math.max(0, 100 - coverage(fund)) : 0;
}

export type CommonHolding = { symbol: string; name: string; weightA: number; weightB: number; overlap: number };

export type PairOverlap = {
  /** Σ min(w_a, w_b) — 알려진 종목만으로 계산한 값(%) */
  overlap: number;
  /** 둘 중 하나라도 부분 데이터면 true → overlap은 하한 */
  isLowerBound: boolean;
  /** 모르는 부분이 전부 겹친다고 쳤을 때의 최댓값(%). 전체 데이터끼리는 overlap과 같다 */
  upperBound: number;
  commonCount: number;
  /** 겹치는 비중이 큰 순 */
  common: CommonHolding[];
  countA: number;
  countB: number;
};

/** (a) 두 ETF의 겹침 */
export function pairOverlap(a: Fund, b: Fund, aliases?: AliasMap): PairOverlap {
  const A = weightMap(a, aliases);
  const B = weightMap(b, aliases);
  const common: CommonHolding[] = [];
  let overlap = 0;
  const keysA = Object.keys(A.w);
  for (let i = 0; i < keysA.length; i += 1) {
    const s = keysA[i];
    const wb = B.w[s];
    if (!(wb > 0)) continue;
    const m = Math.min(A.w[s], wb);
    overlap += m;
    common.push({ symbol: s, name: A.name[s] || B.name[s] || s, weightA: A.w[s], weightB: wb, overlap: m });
  }
  common.sort((x, y) => y.overlap - x.overlap);
  const isLowerBound = !!a.partial || !!b.partial;
  // 상한: 알려진 종목 가운데 아직 짝을 못 찾은 비중과 모르는 비중이 서로 최대한 겹친다고 가정.
  //   겹침은 어느 쪽 합계도 넘을 수 없고, 양쪽 다 "알려져 있는데 안 겹친" 부분끼리는 겹칠 수 없다.
  const ua = unknownShare(a);
  const ub = unknownShare(b);
  const knownOnlyA = coverage(a) - overlap; // a에서 알려졌지만 b의 알려진 종목과 안 겹친 비중
  const knownOnlyB = coverage(b) - overlap;
  const extra = Math.min(knownOnlyA, ub) + Math.min(knownOnlyB, ua) + Math.min(Math.max(0, ua - knownOnlyB), Math.max(0, ub - knownOnlyA));
  const upperBound = isLowerBound ? Math.min(100, overlap + extra) : overlap;
  return { overlap, isLowerBound, upperBound, commonCount: common.length, common, countA: keysA.length, countB: Object.keys(B.w).length };
}

export type OverlapMatrix = { tickers: string[]; cells: (PairOverlap | null)[][] };

/** 쌍별 겹침 행렬. 대각선은 null */
export function overlapMatrix(funds: Fund[], aliases?: AliasMap): OverlapMatrix {
  const n = funds.length;
  const cells: (PairOverlap | null)[][] = [];
  for (let i = 0; i < n; i += 1) {
    cells.push([]);
    for (let j = 0; j < n; j += 1) cells[i].push(null);
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const p = pairOverlap(funds[i], funds[j], aliases);
      cells[i][j] = p;
      // 뒤집힌 칸은 A·B 비중만 바꿔서 채운다
      cells[j][i] = {
        ...p,
        countA: p.countB,
        countB: p.countA,
        common: p.common.map((c) => ({ ...c, weightA: c.weightB, weightB: c.weightA })),
      };
    }
  }
  return { tickers: funds.map((f) => f.ticker), cells };
}

export type Exposure = {
  symbol: string;
  name: string;
  /** 포트폴리오 전체에서 이 종목이 차지하는 실질 비중(%) */
  weight: number;
  /** 어느 ETF를 통해 얼마씩 들어왔는지 (합 = weight) */
  via: { ticker: string; weight: number }[];
};

export type LookThrough = {
  /** 실질 비중이 큰 순 */
  exposures: Exposure[];
  /** 입력 비중의 합(정규화 전). 100이 아니면 100으로 맞춰 계산했다는 뜻 */
  inputWeightSum: number;
  /** 종목까지 풀어낸 비중(%) */
  knownPct: number;
  /** 부분 데이터 때문에 무엇인지 모르는 비중(%) */
  unknownPct: number;
  /** 전체 데이터인데도 합이 100에 못 미치는 부분 — 현금, 0.01% 미만으로 버려진 종목 등(%) */
  residualPct: number;
  /** 부분 데이터가 섞여 종목별 노출이 "최소 이만큼"이라는 뜻이면 true */
  isLowerBound: boolean;
  partialTickers: string[];
  /** 한 종목 최대 노출 */
  top: Exposure | null;
  /** 상위 10개 종목 노출의 합(%) — 집중도 */
  top10Pct: number;
  /** 알려진 종목 수 */
  count: number;
  /** 유효 종목 수 = 1 / Σ(비중²). 똑같은 비중으로 나눠 담았다면 몇 종목에 해당하는지. 부분 데이터면 알려진 부분만으로 계산한 상한 */
  effectiveCount: number;
  /** 섹터별 노출(%). 섹터 정보가 있는 구성 요소만 반영 */
  sectors: SectorWeight[];
  /** 섹터 정보가 없어 분류하지 못한 비중(%) */
  sectorUnknownPct: number;
};

/**
 * (b) 여러 ETF(+개별 주식)와 비중 → 실질 종목별 노출.
 * 개별 주식은 holdings가 [{그 종목, 100}] 인 Fund로 넣는다(stockAsFund).
 * 비중 합이 100이 아니면 100으로 정규화한다. 비중 0 이하는 무시한다.
 */
export function lookThrough(positions: Position[], aliases?: AliasMap): LookThrough {
  const active = positions.filter((p) => p.weight > 0);
  let inputWeightSum = 0;
  for (let i = 0; i < active.length; i += 1) inputWeightSum += active[i].weight;

  const acc: Record<string, Exposure> = {};
  const sectorAcc: Record<string, SectorWeight> = {};
  let unknownPct = 0;
  let residualPct = 0;
  let sectorKnown = 0;
  const partialTickers: string[] = [];

  for (let i = 0; i < active.length; i += 1) {
    const p = active[i];
    const share = inputWeightSum > 0 ? p.weight / inputWeightSum : 0; // 0~1
    const m = weightMap(p.fund, aliases);
    const keys = Object.keys(m.w);
    let covered = 0;
    for (let k = 0; k < keys.length; k += 1) {
      const s = keys[k];
      const w = m.w[s] * share;
      covered += m.w[s];
      if (!acc[s]) acc[s] = { symbol: s, name: m.name[s] || s, weight: 0, via: [] };
      acc[s].weight += w;
      acc[s].via.push({ ticker: p.fund.ticker, weight: w });
    }
    const missing = Math.max(0, 100 - covered) * share;
    if (p.fund.partial) {
      unknownPct += missing;
      if (partialTickers.indexOf(p.fund.ticker) < 0) partialTickers.push(p.fund.ticker);
    } else {
      residualPct += missing;
    }

    // 섹터: ETF 수준 섹터 비중이 있으면 그것을, 없으면 종목별 sector 꼬리표를 쓴다
    if (p.fund.sectors && p.fund.sectors.length) {
      for (let k = 0; k < p.fund.sectors.length; k += 1) {
        const sw = p.fund.sectors[k];
        const w = sw.weight * share;
        if (!sectorAcc[sw.key]) sectorAcc[sw.key] = { key: sw.key, name: sw.name, weight: 0 };
        sectorAcc[sw.key].weight += w;
        sectorKnown += w;
      }
    } else {
      for (let k = 0; k < p.fund.holdings.length; k += 1) {
        const h = p.fund.holdings[k];
        if (!h.sector || !(h.weight > 0)) continue;
        const w = h.weight * share;
        if (!sectorAcc[h.sector]) sectorAcc[h.sector] = { key: h.sector, name: h.sector, weight: 0 };
        sectorAcc[h.sector].weight += w;
        sectorKnown += w;
      }
    }
  }

  const exposures = Object.keys(acc)
    .map((s) => acc[s])
    .sort((x, y) => y.weight - x.weight);
  let knownPct = 0;
  let sq = 0;
  for (let i = 0; i < exposures.length; i += 1) {
    knownPct += exposures[i].weight;
    sq += (exposures[i].weight / 100) * (exposures[i].weight / 100);
    exposures[i].via.sort((x, y) => y.weight - x.weight);
  }
  let top10Pct = 0;
  for (let i = 0; i < Math.min(10, exposures.length); i += 1) top10Pct += exposures[i].weight;

  const sectors = Object.keys(sectorAcc)
    .map((k) => sectorAcc[k])
    .sort((x, y) => y.weight - x.weight);

  return {
    exposures,
    inputWeightSum,
    knownPct,
    unknownPct,
    residualPct,
    isLowerBound: partialTickers.length > 0,
    partialTickers,
    top: exposures.length ? exposures[0] : null,
    top10Pct,
    count: exposures.length,
    effectiveCount: sq > 0 ? 1 / sq : 0,
    sectors,
    sectorUnknownPct: active.length ? Math.max(0, 100 - sectorKnown) : 0,
  };
}

/** 개별 주식 한 종목을 "그 종목 100%"인 Fund로 만든다 */
export function stockAsFund(symbol: string, name?: string, sector?: string): Fund {
  return { ticker: symbol, holdings: [{ symbol, name: name || symbol, weight: 100, ...(sector ? { sector } : {}) }] };
}
