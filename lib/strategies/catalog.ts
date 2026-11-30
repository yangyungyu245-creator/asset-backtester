/**
 * 전략 페이지(/strategies/[slug])에서 다루는 포트폴리오. 숫자는 전부 lib/strategies/compute.ts가 계산한다.
 * 여기에는 "무엇을 왜 보여주는지"만 적는다. 추천이 아니라 과거 기록의 비교다.
 */
export type Strategy = {
  slug: string;
  title: string;
  /** 검색어를 담은 부제 */
  keyword: string;
  summary: string;
  /** 이 전략을 볼 때 알아둘 점 */
  note: string;
  holdings: { ticker: string; weight: number }[];
};

export const STRATEGIES: Strategy[] = [
  {
    slug: "sp500",
    title: "S&P500 한 종목",
    keyword: "S&P500 10년 투자 수익률",
    summary: "미국 대형주 500개를 담은 지수 ETF 하나만 10년 들고 있었을 때의 기록입니다. 다른 전략을 평가하는 기준선으로 씁니다.",
    note: "가장 단순한 전략이지만, 많은 포트폴리오가 이 기준선을 이기지 못합니다.",
    holdings: [{ ticker: "SPY", weight: 100 }],
  },
  {
    slug: "nasdaq100",
    title: "나스닥100 한 종목",
    keyword: "QQQ 10년 투자 수익률",
    summary: "기술주 비중이 큰 나스닥100 ETF 하나만 보유했을 때입니다.",
    note: "수익률이 높았던 만큼 하락도 깊었습니다. 최대 낙폭을 함께 보세요.",
    holdings: [{ ticker: "QQQ", weight: 100 }],
  },
  {
    slug: "schd",
    title: "배당 성장 ETF 한 종목",
    keyword: "SCHD 10년 투자 수익률",
    summary: "배당을 꾸준히 늘려 온 미국 기업을 담은 SCHD만 보유했을 때입니다. 수익률은 배당을 재투자한 기준입니다.",
    note: "배당을 재투자하지 않고 쓰면 실제 자산은 이보다 적게 불어납니다.",
    holdings: [{ ticker: "SCHD", weight: 100 }],
  },
  {
    slug: "qqq-schd",
    title: "성장 + 배당 반반",
    keyword: "QQQ SCHD 5대5 포트폴리오",
    summary: "나스닥100(QQQ)과 배당 성장(SCHD)을 절반씩 담는, 국내 투자자에게 인기 있는 조합입니다.",
    note: "성장주와 배당주를 섞으면 수익은 QQQ보다 낮지만 하락 폭이 줄어드는지 확인해 보세요.",
    holdings: [
      { ticker: "QQQ", weight: 50 },
      { ticker: "SCHD", weight: 50 },
    ],
  },
  {
    slug: "60-40",
    title: "주식 60 : 채권 40",
    keyword: "60/40 포트폴리오 수익률",
    summary: "미국 주식 60%, 미국 종합채권 40%. 오랫동안 '교과서 포트폴리오'로 불린 자산 배분입니다.",
    note: "2022년처럼 주식과 채권이 함께 떨어진 해에는 분산 효과가 약했습니다.",
    holdings: [
      { ticker: "SPY", weight: 60 },
      { ticker: "BND", weight: 40 },
    ],
  },
  {
    slug: "all-weather",
    title: "올웨더(간이형)",
    keyword: "올웨더 포트폴리오 수익률",
    summary: "어떤 경제 환경에서도 버티도록 주식·장기채·종합채권·금을 나눠 담는 방식을 4개 ETF로 단순화했습니다.",
    note: "원래의 올웨더는 중기채와 원자재를 따로 담습니다. 여기서는 데이터가 있는 ETF로 대체한 간이형입니다.",
    holdings: [
      { ticker: "SPY", weight: 30 },
      { ticker: "TLT", weight: 40 },
      { ticker: "BND", weight: 15 },
      { ticker: "GLD", weight: 15 },
    ],
  },
  {
    slug: "sp500-gold",
    title: "S&P500 + 금 20%",
    keyword: "주식 금 분산 투자 수익률",
    summary: "S&P500에 금 ETF를 20% 섞었을 때 수익과 하락 폭이 어떻게 달라지는지 봅니다.",
    note: "금은 배당이 없지만 주식과 다르게 움직이는 해가 많았습니다.",
    holdings: [
      { ticker: "SPY", weight: 80 },
      { ticker: "GLD", weight: 20 },
    ],
  },
  {
    slug: "big-tech-7",
    title: "빅테크 7종목 균등",
    keyword: "매그니피센트7 10년 수익률",
    summary: "애플·마이크로소프트·엔비디아·알파벳·아마존·메타·테슬라를 같은 비중으로 담았을 때입니다.",
    note: "10년 전에 이 7개를 골랐다는 가정 자체가 결과를 알고 고른 것입니다(사후 선택 편향). 미래에도 같은 종목이 이긴다는 뜻이 아닙니다.",
    holdings: ["AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "META", "TSLA"].map((ticker, i) => ({ ticker, weight: i < 2 ? 15 : 14 })),
  },
  {
    slug: "korea-us",
    title: "코스피200 + S&P500 반반",
    keyword: "국내 미국 주식 분산 투자",
    summary: "국내 대표 지수(KODEX 200)와 미국 대표 지수(SPY)를 절반씩 담았을 때입니다.",
    note: "두 자산의 통화가 다릅니다. 여기 수익률은 각자의 통화 기준이며 환율 효과는 빠져 있습니다.",
    holdings: [
      { ticker: "069500.KS", weight: 50 },
      { ticker: "SPY", weight: 50 },
    ],
  },
  {
    slug: "semiconductor",
    title: "반도체 ETF 한 종목",
    keyword: "반도체 ETF 10년 수익률",
    summary: "엔비디아·TSMC·ASML 등 반도체 기업을 담은 SMH만 보유했을 때입니다.",
    note: "한 업종에 집중하면 호황기 수익이 크지만 업황이 꺾일 때 낙폭도 큽니다.",
    holdings: [{ ticker: "SMH", weight: 100 }],
  },
  {
    slug: "tqqq",
    title: "나스닥 3배 레버리지 장기 보유",
    keyword: "TQQQ 장기투자 결과",
    summary: "나스닥100의 하루 수익률을 3배로 따라가는 TQQQ를 10년 들고 있었다면 어땠는지 봅니다.",
    note: "레버리지 ETF는 하루 단위로 3배를 맞추기 때문에 장기 수익이 지수의 3배가 되지 않고, 고점 대비 80% 안팎까지 빠진 적이 있습니다. 운용사도 장기 보유용이 아니라고 안내합니다.",
    holdings: [{ ticker: "TQQQ", weight: 100 }],
  },
];

export function getStrategy(slug: string) {
  return STRATEGIES.find((s) => s.slug === slug);
}
