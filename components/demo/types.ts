/**
 * 디자인 시안(/demo/*) 전용 타입과 고정 문구. 운영 화면에서는 쓰지 않는다.
 * 브라우저 컴포넌트가 import하므로 lib/seo/data.ts(지표 JSON 1.2MB)를 여기서 불러오지 않는다.
 */

export type DemoRow = {
  p: number;
  start: string;
  total: number;
  cagr: number;
  dca: number | null;
  mdd: number;
  vol: number | null;
  totalKrw: number | null;
} | { p: number; missing: true };

export type DemoItem = {
  ticker: string;
  slug: string;
  /** 칩에 쓰는 짧은 이름 */
  label: string;
  name: string;
  category: string;
  price: string;
  start: string;
  dataEnd: string;
  total: number;
  cagr: number;
  mdd: number;
  vol: number | null;
  /** "달러 기준" · "원화 기준" */
  basis: string;
  foreign: boolean;
  /** 시작 = 1로 맞춘 가격 흐름 */
  points: number[];
  rows: DemoRow[];
};

export type DemoData = {
  items: DemoItem[];
  assetCount: number;
  pairCount: number;
  dataEnd: string;
  principal: number;
  years: number;
};

export type DemoTheme = "light" | "dark";

/** 지금 사이트 헤더(components/layout/Header.tsx)의 메뉴 항목 그대로 */
export const NAV_ITEMS: { href: string; label: string }[] = [
  { href: "/simple", label: "간단 모드" },
  { href: "/advanced/dates", label: "고급 모드" },
  { href: "/search", label: "종목 검색" },
  { href: "/stocks", label: "수익률 순위" },
  { href: "/board", label: "커뮤니티" },
  { href: "/strategies", label: "전략" },
  { href: "/lab", label: "실험실" },
];

export type FeatureKey = "backtest" | "stocks" | "lab" | "fire" | "board" | "hall";

export const FEATURES: { key: FeatureKey; href: string; title: string; desc: string }[] = [
  { key: "backtest", href: "/advanced/dates", title: "백테스트", desc: "종목과 비중, 기간을 골라 과거 시장 데이터로 포트폴리오를 돌려봅니다." },
  { key: "stocks", href: "/stocks", title: "종목·비교", desc: "1·3·5·10년 성적표를 같은 기준으로 보고, 두 종목을 나란히 놓습니다." },
  { key: "lab", href: "/lab", title: "실험실", desc: "세후 수익률, 시작 시점별 분포, 은퇴 성공 확률, ETF 겹침을 계산합니다." },
  { key: "fire", href: "/fire", title: "파이어족 계산기", desc: "얼마를 모으면 일을 그만둘 수 있는지, 몇 년 걸리는지 계산합니다." },
  { key: "board", href: "/board", title: "커뮤니티", desc: "백테스트 결과와 포트폴리오를 나눕니다. 감이 아니라 숫자로 이야기합니다." },
  { key: "hall", href: "/hall", title: "명예의 전당", desc: "사용자가 만든 포트폴리오를 같은 규칙(최근 10년)으로 채점한 순위입니다." },
];

/** 시작 = 1인 가격 흐름을 SVG 좌표로. lo/hi에는 산 가격(1)을 항상 포함한다. */
export function sparkGeometry(points: number[], w: number, h: number, pad: number) {
  const lo = Math.min.apply(null, points.concat([1]));
  const hi = Math.max.apply(null, points.concat([1]));
  const x = (i: number) => (i / (points.length - 1)) * w;
  const y = (v: number) => pad + (h - pad * 2) * (1 - (v - lo) / (hi - lo || 1));
  const coords = points.map((v, i) => [x(i), y(v)] as [number, number]);
  const line = coords.map(([cx, cy]) => `${cx.toFixed(1)},${cy.toFixed(1)}`).join(" ");
  const area = `M0,${h} L${coords.map(([cx, cy]) => `${cx.toFixed(1)},${cy.toFixed(1)}`).join(" L")} L${w},${h} Z`;
  return { line, area, baseY: y(1), last: coords[coords.length - 1] };
}

export function volText(v: number | null) {
  return v != null ? `${(v * 100).toFixed(0)}%` : "—";
}

export function ym(iso: string) {
  return iso.slice(0, 7).replace("-", ".");
}

/** 지금 사이트 푸터(components/layout/Footer.tsx)에서 줄인 것 */
export const FOOTER_COLUMNS: { title: string; links: [string, string][] }[] = [
  {
    title: "서비스",
    links: [
      ["/simple", "간단 백테스트"],
      ["/advanced/dates", "고급 백테스트"],
      ["/lab", "실험실 (분석 도구)"],
      ["/fire", "파이어족 계산기"],
      ["/board", "커뮤니티"],
    ],
  },
  {
    title: "수익률",
    links: [
      ["/stocks", "종목별 10년 수익률"],
      ["/strategies", "투자 전략 비교"],
      ["/etf/index", "지수 ETF 비교"],
      ["/etf/dividend", "배당 ETF 비교"],
      ["/hall", "명예의 전당"],
    ],
  },
  {
    title: "안내",
    links: [
      ["/about", "소개"],
      ["/methodology", "계산 방법과 한계"],
      ["/terms", "이용약관"],
      ["/privacy", "개인정보처리방침"],
    ],
  },
];
