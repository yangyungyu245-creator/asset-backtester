/**
 * 채권 과세 규칙 — 한국 거주 개인 투자자, 국내 채권 직접 투자 기준.
 * 확인한 날짜: 2026-12-01 · 적용 연도: 2026년
 *
 * 이 파일의 값은 화면에서 입력란의 기본값으로만 쓰인다(사용자가 바꿀 수 있다).
 */

export const BOND_RULES = {
  /**
   * 이자소득 원천징수세율 15.4% = 소득세 14% + 지방소득세 1.4%.
   * 채권의 표면이자(와 발행 때 정해진 할인액)가 이자소득이다.
   * 출처: 삼일PwC 「자산관리를 위한 One Point Tax ⑩」
   *   https://www.pwc.com/kr/ko/insights/issue-brief/samilpwc_one-point-tax-10.pdf
   *   ("표면이자: 이자소득으로 15.4% 원천징수", "매매차익은 소득세법상 열거되지 아니하여 과세되지 아니함")
   * 국세청·법령 원문(소득세법 제16조, 제129조)은 직접 열어 보지 못했다 — 2차 자료로 확인.
   */
  interestTaxRate: 0.154,
  incomeTaxPart: 0.14,
  localTaxPart: 0.014,

  /**
   * 개인이 채권을 직접 사고팔아 얻은 매매차익은 과세 대상이 아니다(소득세법이 과세 대상으로 열거하지 않음).
   * 매매차익까지 과세하려던 금융투자소득세는 2024-12-10 국회 본회의에서 폐지가 확정됐다.
   * 출처: https://biz.sbs.co.kr/amp/article/20000206343 (금투세 폐지 소득세법 개정안 가결, 2024-12-10)
   * 2026년 세제개편안(2026-08-03 정부 발표)에서 채권 매매차익 과세를 새로 넣었다는 내용은 찾지 못했다.
   * 단, 국회 심의 결과는 확인하지 못했다 → "2026년 기준, 2027년 이후 변경 여부 미확인".
   */
  capitalGainTaxed: false,

  /**
   * 금융소득종합과세: 이자·배당 합계가 연 2,000만원을 넘으면 초과분이 다른 소득과 합산되어 누진세율로 과세된다.
   * 이 계산기는 반영하지 않는다(세율 입력란을 직접 바꿔서 볼 수 있다).
   */
  comprehensiveThresholdKrw: 20_000_000,

  /**
   * 주의: 채권형 ETF는 다르다. 국내 상장 채권 ETF의 매매차익과 분배금은 배당소득으로 15.4% 과세된다.
   * 출처: 위 PwC 자료 ("ETF를 매매하여 얻는 매매차익도 배당소득으로 15.4% 원천징수")
   */
  asOf: "2026-12-01",
  year: 2026,
} as const;

export const BOND_SOURCES: { label: string; url: string }[] = [
  { label: "삼일PwC, 자산관리를 위한 One Point Tax ⑩ (채권 과세)", url: "https://www.pwc.com/kr/ko/insights/issue-brief/one-point-tax-10.html" },
  { label: "금융투자소득세 폐지 소득세법 개정안 국회 통과 (2024-12-10)", url: "https://biz.sbs.co.kr/amp/article/20000206343" },
  { label: "미국 재무부 일별 국채 수익률 곡선", url: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve" },
];
