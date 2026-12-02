export type DividendSchedule = {
  symbol: string;
  currency: string | null;
  /** 최근 12개월 배당락일과 주당 배당금 (종목의 거래 통화) */
  payments: { date: string; amount: number }[];
  /** 달(0=1월)별 주당 배당금 합계 */
  byMonth: number[];
  /** 최근 12개월 주당 배당금 합계 */
  annual: number;
  /** 평소(중앙값)의 4배가 넘는 배당 — 특별배당처럼 내년에 반복되지 않을 수 있는 것 */
  outliers?: { date: string; amount: number }[];
};
