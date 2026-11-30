import type { Fund, Holding, SectorWeight } from "@/lib/lab/overlap";
import { stockAsFund } from "@/lib/lab/overlap";

/** public/data/_holdings.json 의 모양 (scripts/fetch_etf_holdings.mjs 가 만든다) */
export type EtfEntry = {
  name: string;
  nameKo: string | null;
  status: "full" | "partial" | "excluded";
  partial: boolean;
  /** 제외했거나 상위 10개로 대체한 이유 */
  reason?: string;
  excludedKind?: string;
  /** 보유 종목 기준일. 상위 10개(Yahoo)는 기준일을 알 수 없어 null */
  asOf?: string | null;
  fetchedAt?: string;
  source?: string;
  sourceUrl?: string;
  method?: string;
  count?: number;
  /** 알려진 종목 비중 합계(%) */
  coveragePct?: number;
  top10Pct?: number;
  /** 같은 지수를 따르고 전체 보유 종목이 있는 ETF */
  indexTwin?: string;
  indexName?: string;
  sectors?: SectorWeight[];
  sectorSource?: string;
  otherPct?: number;
  otherCount?: number;
  holdings: Holding[];
};

export type HoldingsFile = { generatedAt: string; note?: string; etfs: Record<string, EtfEntry> };

export type Row = { id: number; kind: "etf" | "stock"; ticker: string; weight: number };

/** 화면에서 쓰는 한 줄의 해석 결과 */
export type Resolved = {
  row: Row;
  fund: Fund;
  label: string;
  /** 실제로 보유 종목을 가져온 ETF (같은 지수 ETF로 대신했으면 그 티커) */
  dataTicker: string;
  proxied: boolean;
  entry: EtfEntry | null;
};

export function etfLabel(ticker: string, e: EtfEntry | undefined): string {
  return e ? e.nameKo || e.name : ticker;
}

/**
 * 입력 한 줄 → 계산에 넣을 Fund.
 * useTwin이 켜져 있고 그 ETF가 상위 10개만 있는데 같은 지수의 다른 ETF에 전체 목록이 있으면 그것으로 대신한다.
 */
export function resolveRow(row: Row, data: HoldingsFile, useTwin: boolean, stockNames: Record<string, string>): Resolved | null {
  if (row.kind === "stock") {
    const sym = row.ticker.trim().toUpperCase().replace(/[./ ]/g, "-");
    if (!sym) return null;
    return { row, fund: stockAsFund(sym, stockNames[sym]), label: stockNames[sym] || sym, dataTicker: sym, proxied: false, entry: null };
  }
  const e = data.etfs[row.ticker];
  if (!e || e.status === "excluded" || e.holdings.length === 0) return null;
  const twin = e.indexTwin ? data.etfs[e.indexTwin] : undefined;
  if (useTwin && e.partial && twin && twin.status === "full") {
    return {
      row,
      fund: { ticker: row.ticker, holdings: twin.holdings, partial: false, sectors: twin.sectors },
      label: etfLabel(row.ticker, e),
      dataTicker: e.indexTwin as string,
      proxied: true,
      entry: twin,
    };
  }
  return { row, fund: { ticker: row.ticker, holdings: e.holdings, partial: e.partial, sectors: e.sectors }, label: etfLabel(row.ticker, e), dataTicker: row.ticker, proxied: false, entry: e };
}

/** 모든 ETF의 보유 종목에서 symbol → 이름 사전을 만든다 (개별 주식 이름 표시용) */
export function buildStockNames(data: HoldingsFile): Record<string, string> {
  const names: Record<string, string> = {};
  Object.keys(data.etfs).forEach((t) => {
    const hs = data.etfs[t].holdings;
    for (let i = 0; i < hs.length; i += 1) if (!names[hs[i].symbol]) names[hs[i].symbol] = hs[i].name;
  });
  return names;
}

export const FUND_COLORS = ["#FF8A5B", "#9CA3AF", "#06C167", "#FFBB00", "#A78BFA"];

export function fmtPct(v: number, digits = 1): string {
  if (!Number.isFinite(v)) return "–";
  if (v > 0 && v < 0.05 && digits <= 1) return "0.1% 미만";
  return `${v.toFixed(digits)}%`;
}
