/** 빌드 때 만든 연관 종목·과거 통계(scripts/build_related.mjs, build_event_stats.mjs) */
import relatedRaw from "@/lib/seo/generated/related.json";
import statsRaw from "@/lib/seo/generated/event-stats.json";

export type Related = {
  name: string;
  bench: string | null;
  beta: number | null;
  etfCount: number;
  etfs: { etf: string; name: string; weight: number }[];
  hubs: { title: string; href: string; peers: string[] }[];
  corr: { ticker: string; name: string; rho: number; lag: number }[];
};
export type StatRow = { n: number; med5: number; up5: number; med20: number; up20: number } | null;
export type EventStats = { from: string; to: string; down5: StatRow; up5: StatRow; zDown: StatRow; zUp: StatRow };

const related = relatedRaw as unknown as { dataEnd: string; holdingsAsOf?: string; tickers: Record<string, Related> };
const stats = statsRaw as unknown as { tickers: Record<string, EventStats> };

export const relatedDataEnd = related.dataEnd;
export const holdingsAsOf = related.holdingsAsOf ?? null;
export const getRelated = (ticker: string): Related | null => related.tickers[ticker] ?? null;
export const getEventStats = (ticker: string): EventStats | null => stats.tickers[ticker] ?? null;
