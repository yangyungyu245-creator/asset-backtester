export type Market = "us" | "kr" | "jp";
export type Label = "good" | "bad" | "neutral";

export type CatalystSource = { src: "SEC" | "DART"; form: string; items: string[]; url: string; acceptedAt: string; session: string };

export type CatalystCard = {
  id: string;
  ticker: string;
  name: string;
  market: Market;
  currency: string | null;
  date: string;
  tier: "mover" | "watch" | "filing";
  r: number;
  sigma: number;
  z: number;
  bench: { ticker: string; name: string; r: number } | null;
  beta: number | null;
  excess: number | null;
  ze: number | null;
  /** 화면에 찍는 숫자 글자. 파이프라인이 원값에서 한 번만 반올림해 만든다 */
  text: { r: string; z: string; excess: string | null; sigma: string; bench: string | null };
  /** 딱지 칸: 딱지 / 판단 보류 / 정기 공시 / 공시 없음(찾아봤는데 없음) / 공시 미연결(찾아보지 않은 시장) */
  /** filed: 공시는 있지만 판정을 보여 주지 않는 상태(딱지 표시를 껐을 때) */
  status: "labeled" | "hold" | "routine" | "none" | "unlinked" | "filed";
  label: Label | null;
  hold: boolean;
  confidence: "high" | "mid" | "low" | null;
  score: number | null;
  eventType: string | null;
  eventLabel: string | null;
  reason: string | null;
  title: string;
  lines: string[];
  reaction: string;
  contrary: string | null;
  caveat: string;
  /** 딱지 표시를 껐을 때 쓰는 문장(판정에 관한 말이 없다) */
  plain?: { caveat: string };
  marketDay: string | null;
  sources: CatalystSource[];
  coMovers: { ticker: string; name: string; r: number; text: string }[];
  links: { naver: string; google: string };
  dartGap?: boolean;
};

export type MarketBlock = {
  market: Market;
  date: string;
  bench: { ticker: string; name: string; r: number; sigma: number; z: number } | null;
  marketDay: { dir: string; byBench: boolean; byCount: boolean } | null;
  detected: number;
  explained: number;
  cards: CatalystCard[];
};

export type MoversLatest = { updatedAt: string; markets: Partial<Record<Market, MarketBlock>>; recent?: Partial<Record<Market, string[]>> };
export type MoversDay = { date: string; updatedAt: string; markets: Partial<Record<Market, MarketBlock>> };
export type MoversIndex = { updatedAt: string; dates: ({ date: string } & Partial<Record<Market, { detected: number; explained: number }>>)[] };

export type EarningsInfo = { next: string; basis: "yoy364" | "q91"; from: string; last: string; reactions: { date: string; day: string; r: number }[] };
export type TickerEvents = { ticker: string; name: string; market: Market; updatedAt: string; asOf: string; cards: CatalystCard[]; earnings: EarningsInfo | null };

export type EstimateBasis = "yoy364" | "q91";
export type MacroEvent = { date: string; kind: string; title: string; note: string | null; time: string | null; source: string; url: string; checkedAt: string; provisional: boolean };
export type CalendarData = { updatedAt: string; from: string; macro: MacroEvent[]; earnings: { ticker: string; name: string; date: string; basis: EstimateBasis; reactions: { date: string; day: string; r: number }[] }[] };

export type CatalystMeta = {
  updatedAt: string;
  engine: string;
  accuracy: { pass: boolean; accuracy: number; measuredAt: string; n: number } | null;
  markets: Partial<Record<Market, { name: string; date: string; detected: number; explained: number; unchanged: boolean; updatedAt: string }>>;
  steps: { prices: { ok: boolean }; sec: { ok: boolean; requests: number; failures: number }; dart: { enabled: boolean } };
  counts: Record<string, unknown>;
};

/** 화면에 같이 내려 주는 상태 */
export type CatalystStatus = { updatedAt: string | null; stale: boolean; labelsOn: boolean; secOk: boolean; dartOn: boolean; phase2: { summary: boolean; opendart: boolean; press: boolean; push: boolean } };
