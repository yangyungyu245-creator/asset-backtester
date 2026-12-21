/**
 * 화면 숫자 표기. 부호가 붙는 퍼센트는 전부 이 함수 하나로 만든다.
 * 반올림을 먼저 하고 부호를 붙인다 — 반올림해서 0이면 부호가 없다("−0.0%"가 나오지 않는다).
 * 음수 부호는 U+2212(−).
 */
export function signedPct(v: number, digits = 1): string {
  const abs = Math.abs(v * 100).toFixed(digits);
  if (Number(abs) === 0) return `${abs}%`;
  return `${v > 0 ? "+" : "−"}${abs}%`;
}

/** 반올림한 뒤의 방향: 1(오름) / −1(내림) / 0(변동 없음). 색을 고를 때 쓴다 */
export function roundedSign(v: number, digits = 1): -1 | 0 | 1 {
  const abs = Number(Math.abs(v * 100).toFixed(digits));
  return abs === 0 ? 0 : v > 0 ? 1 : -1;
}
