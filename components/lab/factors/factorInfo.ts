import type { FactorKey, FactorModel } from "@/lib/lab/factor";

/** 요인별 화면 표기와 일반인용 풀이. 범주 색에는 빨강·파랑(상승·하락 전용)을 쓰지 않는다. */
export const FACTOR_INFO: Record<FactorKey, { name: string; en: string; what: string; plus: string; minus: string }> = {
  MKT: {
    name: "시장",
    en: "Mkt−RF",
    what: "미국 주식시장 전체가 예금 같은 무위험 금리보다 더 번 몫. 베타 1이면 시장만큼, 1.2면 시장보다 20% 더 크게 움직입니다.",
    plus: "시장보다 크게 움직임",
    minus: "시장과 반대로 움직임",
  },
  SMB: {
    name: "규모",
    en: "SMB",
    what: "작은 회사 주식이 큰 회사 주식보다 더 번 몫(Small Minus Big).",
    plus: "소형주 쪽 성향",
    minus: "대형주 쪽 성향",
  },
  HML: {
    name: "가치",
    en: "HML",
    what: "장부가치에 비해 싼 주식(가치주)이 비싼 주식(성장주)보다 더 번 몫(High Minus Low).",
    plus: "가치주 쪽 성향",
    minus: "성장주 쪽 성향",
  },
  RMW: {
    name: "수익성",
    en: "RMW",
    what: "이익을 잘 내는 회사가 못 내는 회사보다 더 번 몫(Robust Minus Weak).",
    plus: "이익이 탄탄한 회사 쪽",
    minus: "이익이 약한 회사 쪽",
  },
  CMA: {
    name: "투자",
    en: "CMA",
    what: "자산을 천천히 늘리는 보수적인 회사가 공격적으로 늘리는 회사보다 더 번 몫(Conservative Minus Aggressive).",
    plus: "보수적으로 투자하는 회사 쪽",
    minus: "공격적으로 투자하는 회사 쪽",
  },
  MOM: {
    name: "모멘텀",
    en: "Mom",
    what: "최근 1년(직전 달 제외) 많이 오른 주식이 많이 내린 주식보다 더 번 몫.",
    plus: "최근 오른 주식 쪽",
    minus: "최근 내린 주식 쪽",
  },
};

export const MODEL_LABEL: Record<FactorModel, { label: string; sub: string }> = {
  ff3: { label: "3요인", sub: "시장·규모·가치" },
  ff5: { label: "5요인", sub: "+ 수익성·투자" },
  ff5mom: { label: "5요인+모멘텀", sub: "+ 모멘텀" },
};

/** 부호 붙은 퍼센트. 큰 값은 소수점을 줄이고 천 단위 구분 */
export function signedPct(v: number, digits = 1, unit = "%"): string {
  if (!Number.isFinite(v)) return "–";
  const a = Math.abs(v);
  const d = a >= 1000 ? 0 : digits;
  const body = a.toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const zero = Number(a.toFixed(d)) === 0;
  return `${zero ? "" : v > 0 ? "+" : "−"}${body}${unit}`;
}

export function toneClass(v: number, digits = 1): string {
  if (!Number.isFinite(v) || Number(Math.abs(v).toFixed(digits)) === 0) return "text-secondary";
  return v > 0 ? "text-up" : "text-down";
}

export function monthLabel(m: string): string {
  return `${m.slice(0, 4)}년 ${Number(m.slice(5, 7))}월`;
}
