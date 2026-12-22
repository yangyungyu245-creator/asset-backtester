/**
 * 파이어 계산(순수 함수). 계산기 화면과 홈의 D-일수가 같은 식을 쓴다.
 * 모든 금액은 "오늘 돈 가치" — 수익률에서 물가상승률을 뺀 실질 수익률로 계산한다.
 */
export type Inputs = {
  age: number;
  assets: number; // 만원
  saving: number; // 월, 만원
  spending: number; // 은퇴 후 월 생활비, 만원
  returnPct: number;
  inflationPct: number;
  withdrawPct: number;
  /** 마지막으로 값을 저장한 날(YYYY-MM-DD). D-일수의 기준일 */
  savedAt?: string;
};

export const DEFAULTS: Inputs = { age: 30, assets: 5000, saving: 150, spending: 250, returnPct: 7, inflationPct: 2.5, withdrawPct: 4 };
export const KEY = "firezok.fire.v1";
export const MAX_YEARS = 70;

/** 목표 자산에 닿기까지 걸리는 달 수와 자산 경로(연 단위). 못 닿으면 months = null */
export function simulate(i: Inputs, saving = i.saving) {
  const target = (i.spending * 12) / (i.withdrawPct / 100);
  const real = (1 + i.returnPct / 100) / (1 + i.inflationPct / 100) - 1;
  const monthly = (1 + real) ** (1 / 12) - 1;
  let assets = i.assets;
  let months: number | null = assets >= target ? 0 : null;
  const path = [assets];
  for (let m = 1; m <= MAX_YEARS * 12; m += 1) {
    assets = assets * (1 + monthly) + saving;
    if (months === null && assets >= target) months = m;
    if (m % 12 === 0) path.push(assets);
    if (months !== null && m >= months + 60 && m % 12 === 0) break;
  }
  return { target, real, months, path };
}

/** 이 기기 시간대의 오늘(YYYY-MM-DD) */
export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** YYYY-MM-DD 에 달 수를 더한다. 그 달에 같은 날이 없으면 말일로 */
export function addMonths(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = total % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

export type FireDday =
  | { state: "reached"; target: number }
  | { state: "unreachable"; target: number }
  | { state: "counting"; target: number; months: number; date: string; days: number };

/**
 * 저장한 날(savedAt) 기준으로 목표에 닿는 날짜와 오늘부터 남은 날 수.
 * 예: 기본값 + savedAt 2026-12-21 → 256개월 → 2048-04-21.
 */
export function fireDday(i: Inputs, today: string): FireDday {
  const r = simulate(i);
  if (r.months === 0) return { state: "reached", target: r.target };
  if (r.months == null) return { state: "unreachable", target: r.target };
  const date = addMonths(i.savedAt ?? today, r.months);
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  if (days <= 0) return { state: "reached", target: r.target };
  return { state: "counting", target: r.target, months: r.months, date, days };
}
