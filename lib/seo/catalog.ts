/**
 * 프로그래매틱 SEO 페이지의 손으로 고르는 부분.
 * 숫자는 전부 lib/seo/generated/seo-data.json(빌드 때 계산)에서 오고,
 * 여기에는 "무엇을 어떤 묶음으로 보여줄지"만 있다.
 */

export type HubKind = "sectors" | "etf" | "markets";

export type Hub = {
  kind: HubKind;
  slug: string;
  title: string;
  /** 제목 뒤에 붙는 검색어 */
  keyword: string;
  intro: string;
  tickers: string[];
};

/** index.json의 이름이 어색하거나 분류가 틀린 종목 보정 */
export const NAME_OVERRIDES: Record<string, { nameKo?: string; category?: string }> = {
  QLD: { nameKo: "나스닥100 2배 ETF", category: "us_etf" },
  QQQM: { nameKo: "인베스코 나스닥100 ETF (QQQM)" },
  SSO: { nameKo: "S&P500 2배 ETF", category: "us_etf" },
  UPRO: { nameKo: "S&P500 3배 ETF", category: "us_etf" },
  TECL: { nameKo: "기술주 3배 ETF", category: "us_etf" },
  ROM: { nameKo: "기술주 2배 ETF", category: "us_etf" },
  USD: { nameKo: "반도체 2배 ETF (ProShares Ultra Semiconductors)", category: "us_etf" },
  RXRX: { nameKo: "리커전 파마슈티컬스" },
};

const SEMICONDUCTOR = [
  "NVDA", "AMD", "AVGO", "TSM", "ASML", "QCOM", "INTC", "MU", "ARM", "AMAT", "LRCX", "KLAC",
  "ADI", "TXN", "MCHP", "MPWR", "MRVL", "NXPI", "ON", "SNPS", "CDNS", "SMCI",
  "005930.KS", "000660.KS", "042700.KS", "058470.KQ", "240810.KQ", "357780.KQ", "009150.KS",
];

const TECH = [
  "AAPL", "MSFT", "GOOGL", "GOOG", "META", "AMZN", "ORCL", "CRM", "ADBE", "NOW", "INTU", "WDAY",
  "IBM", "ACN", "CSCO", "ANET", "DELL", "HPQ", "STX", "WDC", "GLW", "APH", "TEL", "MSI", "ROP",
  "FICO", "SHOP", "TEAM", "MDB", "SNOW", "DDOG", "NET", "CRWD", "PANW", "UBER", "ABNB", "XYZ",
  "035420.KS", "035720.KS", "018260.KS", "053800.KQ", "6758.T", "6861.T", "9984.T", "6098.T",
  "BABA", "BIDU", "JD", "PDD", "INFY", "WIT",
];

const AI_QUANTUM = ["PLTR", "IONQ", "RGTI", "QBTS", "SOUN", "AI", "BBAI", "RXRX", "277810.KQ", "060280.KQ"];

const FINANCE = [
  "JPM", "BAC", "WFC", "GS", "MS", "BLK", "SCHW", "V", "MA", "AXP", "COF", "PNC", "USB", "BRK-B",
  "CB", "PGR", "AON", "AJG", "CME", "ICE", "SPGI", "MCO", "TROW", "HOOD", "SOFI", "AFRM", "UPST",
  "105560.KS", "055550.KS", "086790.KS", "316140.KS", "024110.KS", "138040.KS", "071050.KS",
  "006800.KS", "039490.KS", "000810.KS", "032830.KS", "8306.T", "8316.T",
];

const HEALTHCARE = [
  "LLY", "UNH", "JNJ", "ABBV", "MRK", "PFE", "AMGN", "GILD", "BMY", "REGN", "VRTX", "TMO", "DHR",
  "ABT", "ISRG", "SYK", "BSX", "MDT", "CVS", "CI", "ELV", "HUM", "MCK", "ZTS", "NVO", "AZN", "GSK",
  "207940.KS", "068270.KS", "000100.KS", "128940.KS", "196170.KQ", "028300.KQ", "141080.KQ",
  "145020.KQ", "950130.KQ",
];

const CONSUMER = [
  "WMT", "COST", "HD", "LOW", "TGT", "TJX", "ROST", "KO", "PEP", "PG", "MCD", "SBUX", "CMG", "YUM",
  "NKE", "BKNG", "MAR", "HLT", "AZO", "ORLY", "CCL", "RCL", "DAL", "UAL", "AMR",
  "033780.KS", "004370.KS", "097950.KS", "271560.KS", "051900.KS", "090430.KS", "139480.KS",
  "023530.KS", "008770.KS", "003490.KS", "950140.KQ",
];

const MEDIA_GAMES = [
  "DIS", "RDDT", "DJT", "PAVS", "7974.T", "036570.KS", "259960.KS", "251270.KS", "263750.KQ",
  "293490.KQ", "112040.KQ", "376300.KQ", "017670.KS", "030200.KS",
];

const INDUSTRIAL = [
  "LMT", "NOC", "GD", "RTX", "ETN", "EMR", "DE", "MMM", "UNP", "UPS", "FDX", "PCAR", "CARR", "RKLB",
  "047810.KS", "064350.KS", "272210.KS", "009540.KS", "329180.KS", "042660.KS",
  "010140.KS", "034020.KS", "267260.KS", "010120.KS", "241560.KS", "000720.KS", "006360.KS",
  "028050.KS", "028260.KS", "086280.KS", "000120.KS", "011200.KS", "180640.KS", "003550.KS",
  "034730.KS", "078930.KS", "001040.KS",
];

const ENERGY_MATERIALS = [
  "XOM", "COP", "EOG", "015760.KS", "010950.KS", "096770.KS", "011170.KS", "011780.KS",
  "009830.KS", "005490.KS", "004020.KS", "010130.KS", "047050.KS", "112610.KS", "PLUG",
];

const AUTO_BATTERY = [
  "TSLA", "GM", "F", "RIVN", "LCID", "NIO", "XPEV", "CHPT", "7203.T", "005380.KS", "000270.KS",
  "012330.KS", "204320.KS", "161390.KS", "373220.KS", "006400.KS", "051910.KS", "066570.KS",
  "003670.KS", "247540.KQ", "086520.KQ", "005070.KS",
];

const CRYPTO_RELATED = [
  "BTC-USD", "ETH-USD", "SOL-USD", "XRP-USD", "DOGE-USD", "COIN", "MSTR", "MARA", "RIOT", "HUT",
  "IREN", "WULF", "IBIT", "ETHA", "BITO", "BITX",
];

export const HUBS: Hub[] = [
  {
    kind: "sectors",
    slug: "semiconductor",
    title: "반도체",
    keyword: "반도체 주식 수익률 순위",
    intro:
      "엔비디아·TSMC·삼성전자·SK하이닉스 등 반도체 설계·제조·장비 종목의 과거 수익률을 같은 기준으로 비교합니다.",
    tickers: SEMICONDUCTOR,
  },
  {
    kind: "sectors",
    slug: "big-tech",
    title: "빅테크·소프트웨어",
    keyword: "빅테크 주식 수익률 순위",
    intro: "애플·마이크로소프트·알파벳·네이버 등 플랫폼, 소프트웨어, IT 하드웨어 종목입니다.",
    tickers: TECH,
  },
  {
    kind: "sectors",
    slug: "ai-quantum",
    title: "AI·양자컴퓨터",
    keyword: "AI 양자컴퓨터 관련주 수익률",
    intro:
      "팔란티어·아이온큐 등 AI와 양자컴퓨팅 테마 종목입니다. 상장 기간이 짧은 종목이 많아 장기 지표가 없는 경우가 많습니다.",
    tickers: AI_QUANTUM,
  },
  {
    kind: "sectors",
    slug: "finance",
    title: "금융",
    keyword: "금융주 수익률 순위",
    intro: "은행·보험·증권·카드·거래소 종목입니다. 국내 금융지주와 미국 대형 금융주를 함께 봅니다.",
    tickers: FINANCE,
  },
  {
    kind: "sectors",
    slug: "healthcare",
    title: "헬스케어·바이오",
    keyword: "바이오 헬스케어 주식 수익률",
    intro: "제약·바이오·의료기기·보험사 종목입니다. 일라이 릴리, 삼성바이오로직스, 알테오젠 등이 있습니다.",
    tickers: HEALTHCARE,
  },
  {
    kind: "sectors",
    slug: "consumer",
    title: "소비재·유통·여행",
    keyword: "소비재 주식 수익률 순위",
    intro: "생활필수품, 유통, 외식, 여행·항공 종목입니다. 경기에 따라 수익률이 크게 갈리는 묶음입니다.",
    tickers: CONSUMER,
  },
  {
    kind: "sectors",
    slug: "media-games",
    title: "미디어·게임·통신",
    keyword: "게임주 통신주 수익률",
    intro: "게임, 엔터테인먼트, 미디어, 통신 종목입니다.",
    tickers: MEDIA_GAMES,
  },
  {
    kind: "sectors",
    slug: "industrial",
    title: "산업재·방산·조선",
    keyword: "방산주 조선주 수익률",
    intro: "방산, 조선, 전력기기, 건설, 운송, 지주사 종목입니다.",
    tickers: INDUSTRIAL,
  },
  {
    kind: "sectors",
    slug: "energy-materials",
    title: "에너지·소재",
    keyword: "에너지 소재 주식 수익률",
    intro: "정유, 전력, 화학, 철강, 비철금속 종목입니다.",
    tickers: ENERGY_MATERIALS,
  },
  {
    kind: "sectors",
    slug: "auto-battery",
    title: "자동차·2차전지",
    keyword: "자동차 2차전지 주식 수익률",
    intro: "완성차, 부품, 전기차, 배터리·소재 종목입니다.",
    tickers: AUTO_BATTERY,
  },
  {
    kind: "sectors",
    slug: "crypto",
    title: "가상자산·관련주",
    keyword: "비트코인 이더리움 수익률",
    intro:
      "비트코인·이더리움 등 가상자산과 코인베이스·마이크로스트래티지 같은 관련 주식, 현물·선물 ETF입니다. 변동성이 매우 큽니다.",
    tickers: CRYPTO_RELATED,
  },
  {
    kind: "etf",
    slug: "index",
    title: "지수 ETF",
    keyword: "S&P500 나스닥 지수 ETF 수익률 비교",
    intro:
      "S&P500, 나스닥100, 코스피200 같은 시장 지수를 따라가는 ETF입니다. 국내 상장 미국 지수 ETF도 함께 비교합니다.",
    tickers: [
      "SPY", "VOO", "IVV", "VTI", "QQQ", "QQQM", "DIA", "IWM", "VTV", "VOOG", "VEA", "VWO", "EEM",
      "ACWI", "URTH", "069500.KS", "102110.KS", "278530.KS", "360750.KS", "379800.KS", "466920.KS",
      "133690.KS", "379810.KS", "360200.KS",
    ],
  },
  {
    kind: "etf",
    slug: "dividend",
    title: "배당·인컴 ETF",
    keyword: "배당 ETF 수익률 비교 SCHD JEPI",
    intro:
      "SCHD, JEPI, JEPQ처럼 배당이나 옵션 프리미엄으로 현금흐름을 노리는 ETF입니다. 수익률은 배당을 재투자한 수정주가 기준입니다.",
    tickers: ["SCHD", "JEPI", "JEPQ", "VTV", "211900.KS"],
  },
  {
    kind: "etf",
    slug: "leveraged",
    title: "레버리지·인버스 ETF",
    keyword: "레버리지 ETF 장기 수익률 TQQQ SOXL",
    intro:
      "하루 수익률의 2~3배(또는 반대)를 따라가는 ETF입니다. 장기로 들고 있으면 기초지수의 2~3배가 되지 않고, 낙폭이 매우 깊어집니다. 아래 최대낙폭 열을 꼭 함께 보세요.",
    tickers: [
      "TQQQ", "SQQQ", "QLD", "SSO", "UPRO", "SOXL", "SOXS", "TECL", "ROM", "USD", "TSLL", "NVDL",
      "MAGX", "BITX", "TMF", "122630.KS", "252670.KS", "233740.KS", "251340.KS",
    ],
  },
  {
    kind: "etf",
    slug: "bond-gold",
    title: "채권·금 ETF",
    keyword: "채권 ETF 금 ETF 수익률",
    intro: "미국 종합채권, 장기국채, 금, 국내 국고채 ETF입니다. 주식과 함께 담는 분산 자산으로 많이 쓰입니다.",
    tickers: ["BND", "TLT", "TMF", "GLD", "114260.KS", "148070.KS"],
  },
  {
    kind: "etf",
    slug: "sector-theme",
    title: "섹터·테마 ETF",
    keyword: "섹터 ETF 수익률 비교",
    intro: "반도체, 테크, 에너지, 금융, 2차전지 등 특정 업종이나 테마에 투자하는 ETF입니다.",
    tickers: [
      "SMH", "SOXX", "XLK", "XLE", "XLF", "XLI", "XLP", "XLRE", "XLU", "XLV", "XLY", "ARKK", "MAGS",
      "091160.KS", "091230.KS", "091170.KS", "091180.KS", "305540.KS", "364980.KS",
    ],
  },
];

/** 비교 페이지를 만드는 종목. 59개 → 조합 1,711개. 검색량이 있을 법한 것만 고른다. */
export const COMPARE_TARGETS = [
  // 지수·ETF
  "SPY", "VOO", "QQQ", "QQQM", "VTI", "DIA", "IWM", "SCHD", "JEPI", "JEPQ", "TQQQ", "SOXL", "SMH",
  "SOXX", "TLT", "GLD", "VTV", "VOOG", "ARKK", "IBIT",
  // 가상자산
  "BTC-USD", "ETH-USD",
  // 미국 주식
  "AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "META", "TSLA", "AVGO", "AMD", "TSM", "PLTR", "COST",
  "KO", "JPM", "BRK-B", "LLY", "V", "MA", "INTC", "MU", "ASML", "ORCL", "COIN", "MSTR", "WMT",
  // 국내
  "005930.KS", "000660.KS", "069500.KS", "360750.KS", "379800.KS", "133690.KS", "005380.KS",
  "035420.KS", "035720.KS", "373220.KS", "207940.KS", "000270.KS",
];

/** 첫 화면 내비게이션용 대표 비교쌍 */
export const FEATURED_PAIRS: [string, string][] = [
  ["QQQ", "SPY"],
  ["SCHD", "SPY"],
  ["VOO", "QQQ"],
  ["JEPI", "SCHD"],
  ["NVDA", "AMD"],
  ["AAPL", "MSFT"],
  ["005930.KS", "000660.KS"],
  ["360750.KS", "SPY"],
  ["TQQQ", "QQQ"],
  ["BTC-USD", "GLD"],
];

export const CATEGORY_LABEL: Record<string, string> = {
  us_stock: "미국 주식",
  us_etf: "미국 ETF",
  kr_stock: "국내 주식",
  kr_etf: "국내 ETF",
  intl_stock: "해외 주식",
  intl_etf: "해외 ETF",
  crypto: "가상자산",
};

export const MARKET_HUBS: { slug: string; title: string; categories: string[]; intro: string }[] = [
  { slug: "us-stocks", title: "미국 주식", categories: ["us_stock"], intro: "미국에 상장된 개별 주식입니다." },
  { slug: "us-etf", title: "미국 ETF", categories: ["us_etf", "intl_etf"], intro: "미국에 상장된 ETF입니다." },
  { slug: "kr-stocks", title: "국내 주식", categories: ["kr_stock"], intro: "코스피·코스닥 상장 주식입니다." },
  { slug: "kr-etf", title: "국내 ETF", categories: ["kr_etf"], intro: "국내에 상장된 ETF입니다." },
  {
    slug: "global",
    title: "일본·중국·인도 등 해외 주식",
    categories: ["intl_stock"],
    intro: "일본 증시 상장 종목과 미국에 상장된 해외 기업 ADR입니다.",
  },
  { slug: "crypto", title: "가상자산", categories: ["crypto"], intro: "비트코인, 이더리움 등 가상자산입니다." },
];
