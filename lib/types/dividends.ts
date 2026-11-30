export type DividendSchedule = {
  symbol: string;
  currency: string | null;
  /** 최근 12개월 배당락일과 주당 배당금 (종목의 거래 통화) */
  payments: { date: string; amount: number }[];
  /** 달(0=1월)별 주당 배당금 합계 */
  byMonth: number[];
  /** 최근 12개월 주당 배당금 합계 */
  annual: number;
};
