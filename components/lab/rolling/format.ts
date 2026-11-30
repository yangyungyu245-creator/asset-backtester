/** 실험실(lab) 화면 공통 표기 */

export function pct(v: number | null | undefined, digits = 1): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const s = (v * 100).toFixed(digits);
  // -0.0 같은 표기를 막는다
  const zero = Number(s) === 0;
  return `${v > 0 && !zero ? "+" : ""}${zero ? (0).toFixed(digits) : s}%`;
}

/** 부호 없는 비율(확률, 비중) */
export function share(v: number | null | undefined, digits = 1): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return `${(v * 100).toFixed(digits)}%`;
}

export function tone(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v) || v === 0) return "text-primary";
  return v > 0 ? "text-up" : "text-down";
}

/** "1999-02" → "1999년 2월" */
export function ym(month: string | null | undefined): string {
  if (!month) return "—";
  return `${month.slice(0, 4)}년 ${Number(month.slice(5, 7))}월`;
}

/** "2009-03-09" → "2009.03.09" */
export function ymd(date: string | null | undefined): string {
  if (!date) return "—";
  return date.replace(/-/g, ".");
}

/** 달력 일수 → "4년 10개월" / "5개월" / "33일" */
export function spanOfDays(days: number): string {
  if (days < 60) return `${days}일`;
  const months = Math.round(days / 30.4375);
  const y = Math.floor(months / 12);
  const m = months % 12;
  return `${y ? `${y}년` : ""}${y && m ? " " : ""}${m ? `${m}개월` : ""}`;
}

/** 만원 단위 금액 → "12억 3,400만원" */
export function won(man: number): string {
  if (!Number.isFinite(man)) return "—";
  const v = Math.round(man);
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  if (a >= 10000) {
    const eok = Math.floor(a / 10000);
    const rest = a % 10000;
    return `${sign}${eok.toLocaleString("ko-KR")}억${rest ? ` ${rest.toLocaleString("ko-KR")}만` : ""}원`;
  }
  return `${sign}${a.toLocaleString("ko-KR")}만원`;
}
