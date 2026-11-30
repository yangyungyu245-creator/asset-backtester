/** 원 단위 금액을 "1억 2,345만원" 꼴로. 1만원 미만은 원 단위로 적는다. */
export function won(value: number): string {
  if (!Number.isFinite(value)) return "-";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs < 10000) return `${sign}${Math.round(abs).toLocaleString("ko-KR")}원`;
  const man = Math.round(abs / 10000);
  if (man >= 10000) {
    const eok = Math.floor(man / 10000);
    const rest = man % 10000;
    return `${sign}${eok.toLocaleString("ko-KR")}억${rest ? ` ${rest.toLocaleString("ko-KR")}만` : ""}원`;
  }
  return `${sign}${man.toLocaleString("ko-KR")}만원`;
}

/** 부호를 붙인 금액: "+123만원" */
export function signedWon(value: number): string {
  if (!Number.isFinite(value)) return "-";
  if (Math.abs(value) < 0.5) return "0원";
  return `${value > 0 ? "+" : ""}${won(value)}`;
}

export function pct(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "-";
  return `${value.toFixed(digits)}%`;
}

export function signedPct(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "-";
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

/** "2004-03-08" → "2004.03" */
export function ym(date: string): string {
  return `${date.slice(0, 4)}.${date.slice(5, 7)}`;
}
