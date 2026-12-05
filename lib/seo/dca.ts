/**
 * 종목 페이지의 적립식 계산 — 타일·기간별 표·계산기·자주 묻는 질문이 모두 이 규칙 하나를 쓴다.
 *
 * 규칙: 월말 종가 시계열의 마지막 (N×12 + 1)개를 쓴다.
 *   - 앞의 N×12개 달은 각각 그 달 마지막 거래일 종가에 같은 금액을 산다.
 *   - 마지막 점(데이터 기준일의 종가)으로 평가한다. 기준일이 속한 달에는 사지 않는다.
 *   - 그래서 10년이면 정확히 120번 넣는다.
 *
 * 빌드 때 미리 계산하는 값(scripts/build_seo_data.mjs의 dcaMonthEnd)도 같은 규칙이고,
 * scripts/check_seo_data.mjs가 매 빌드마다 둘이 같은지 전 종목에서 확인한다.
 * 화면과 분리된 순수 함수다(scripts/check_dca.mjs에서 손계산과 대조).
 */

export type MonthlyDca = {
  /** 실제로 넣은 횟수. 기록이 모자라면 years×12보다 작다. */
  months: number;
  /** 원금 대비 수익률 (최종 평가액 ÷ 넣은 돈 − 1) */
  ret: number;
  /** 매달 말 시점의 평가액 ÷ 그때까지 넣은 돈. 길이 = months */
  path: number[];
  /** path 중 가장 나빴던 시점의 수익률 (0 이하) */
  worst: number;
};

/**
 * @param closes 월말 종가(오래된 것부터). 마지막 값은 데이터 기준일 종가.
 * @param years  기간(년)
 */
export function monthlyDca(closes: number[], years: number): MonthlyDca | null {
  const n = Math.round(years * 12);
  const slice = closes.slice(-(n + 1));
  const months = slice.length - 1;
  if (months < 1) return null;
  for (let i = 0; i < slice.length; i += 1) {
    if (!(slice[i] > 0) || !Number.isFinite(slice[i])) return null;
  }

  let units = 0; // 매달 1씩 넣는다고 보고 수량을 쌓는다
  let worst = 0;
  const path: number[] = [];
  for (let i = 0; i < months; i += 1) {
    units += 1 / slice[i];
    const ratio = (units * slice[i + 1]) / (i + 1);
    path.push(ratio);
    worst = Math.min(worst, ratio - 1);
  }
  return { months, ret: path[months - 1] - 1, path, worst };
}
