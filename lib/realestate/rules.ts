/**
 * 부동산 제도 값 — 한 곳에 모은다. 화면에서는 입력란의 기본값으로만 쓰이고 사용자가 바꿀 수 있다.
 * 확인한 날짜: 2026-12-01 · 적용 연도: 2026년
 *
 * 2026-08-03 정부가 발표한 「2026년 세제개편안」은 양도세 장기보유특별공제를 거주 중심으로 바꾸는 등
 * 2027년 이후 양도분부터의 변경을 담고 있다. 국회 통과 여부를 확인하지 못했으므로 여기에는 넣지 않았다
 * (아래 값은 2026년에 취득·양도할 때의 현행 규정).
 */

export type Bracket = { upTo: number; rate: number };

export const RE_RULES = {
  asOf: "2026-12-01",
  year: 2026,

  /**
   * 취득세 — 주택 유상거래, 1주택 기준(지방세법 제11조).
   * 6억 이하 1%, 6억 초과 9억 이하 (취득가액(억원) × 2/3 − 3)%, 9억 초과 3%.
   * 출처: 김해시 지방세 안내 https://www.gimhae.go.kr/00610/07901/09195.web (6억 이하 1.00%, 6~9억 1.01~2.99%, 9억 초과 3.00%)
   * 6~9억 산식과 부가세는 2차 자료로 확인: https://kbthink.com/house/costs.html
   * - 지방교육세: 취득세율의 절반 × 20% (= 취득세액의 10%)
   * - 농어촌특별세: 전용 85㎡ 초과 주택만 0.2%
   * 단순화: 다주택·법인 중과(8%, 12%), 생애최초·출산 감면은 계산하지 않는다.
   */
  acquisition: {
    lowLimit: 600_000_000,
    highLimit: 900_000_000,
    lowRate: 0.01,
    highRate: 0.03,
    localEduShareOfTax: 0.1,
    ruralTaxRateOver85: 0.002,
  },

  /**
   * 중개보수 상한 — 주택. 2021-10-19 이후 계약분(공인중개사법 시행규칙), 서울은 조례로 2021-12-30부터.
   * 출처: 서울부동산정보광장 https://land.seoul.go.kr/land/broker/brokerageCommission.do
   * 상한 요율이며 실제 보수는 그 안에서 협의한다. 부가가치세 별도. 시·도 조례에 따라 다를 수 있다.
   * limit = 한도액(없으면 null).
   */
  brokerageSale: [
    { below: 50_000_000, rate: 0.006, limit: 250_000 },
    { below: 200_000_000, rate: 0.005, limit: 800_000 },
    { below: 900_000_000, rate: 0.004, limit: null },
    { below: 1_200_000_000, rate: 0.005, limit: null },
    { below: 1_500_000_000, rate: 0.006, limit: null },
    { below: Infinity, rate: 0.007, limit: null },
  ] as { below: number; rate: number; limit: number | null }[],
  brokerageLease: [
    { below: 50_000_000, rate: 0.005, limit: 200_000 },
    { below: 100_000_000, rate: 0.004, limit: 300_000 },
    { below: 600_000_000, rate: 0.003, limit: null },
    { below: 1_200_000_000, rate: 0.004, limit: null },
    { below: 1_500_000_000, rate: 0.005, limit: null },
    { below: Infinity, rate: 0.006, limit: null },
  ] as { below: number; rate: number; limit: number | null }[],
  /** 월세의 거래금액 환산: 보증금 + 월세 × 100. 그 값이 5천만원 미만이면 보증금 + 월세 × 70 (시행규칙 제20조 제5항) */
  leaseMonthlyMultiple: 100,
  leaseMonthlyMultipleSmall: 70,
  leaseSmallThreshold: 50_000_000,

  /**
   * 재산세 — 주택 표준세율(지방세법 제111조).
   * 과세표준 = 공시가격 × 공정시장가액비율(주택 60%).
   * 출처: 구리시 재산세 안내 https://www.guri.go.kr/www/contents.do?key=227
   * - 6천만 이하 0.1% / 1.5억 이하 6만원 + 초과분 0.15% / 3억 이하 19.5만원 + 초과분 0.25% / 3억 초과 57만원 + 초과분 0.4%
   * - 도시지역분: 과세표준 × 0.14% (고시 지역)
   * - 지방교육세: 재산세액 × 20% — 2차 자료로만 확인
   * 미확인: 1세대 1주택 특례(공시가 9억 이하 세율 0.05%p 인하, 공정시장가액비율 43~45%)가 2026년에도
   *   적용되는지 자료가 엇갈린다. 여기서는 특례 없이 60%·표준세율로 계산한다(세액이 다소 크게 나온다).
   * 단순화: 세부담 상한, 종합부동산세는 계산하지 않는다.
   */
  propertyTax: {
    fairMarketRatio: 0.6,
    brackets: [
      { upTo: 60_000_000, rate: 0.001 },
      { upTo: 150_000_000, rate: 0.0015 },
      { upTo: 300_000_000, rate: 0.0025 },
      { upTo: Infinity, rate: 0.004 },
    ] as Bracket[],
    urbanRate: 0.0014,
    localEduShareOfTax: 0.2,
  },

  /**
   * 양도소득세 — 2026년 양도분 현행 규정.
   * 기본세율(소득세법 제55조, '23년 이후): 출처 국세청 https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=2312&cntntsId=7711
   * 주택 단기 보유: 1년 미만 70%, 2년 미만 60% (같은 국세청 페이지)
   * 1세대 1주택 고가주택 기준 12억원, 초과분만 과세: 국세청 https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=12271&cntntsId=8799
   *   과세 양도차익 = 전체 양도차익 × (양도가액 − 12억) ÷ 양도가액
   * 장기보유특별공제(1세대 1주택, 2년 이상 거주): 3년 이상 보유부터 보유 연 4% + 거주 연 4%, 각각 최대 40%, 합계 최대 80%
   *   (국세청 안내: "2년 이상 거주, 3년 이상 보유 24%, 매년 8%씩, 10년 이상 80%")
   * 미확인(기억에 의존):
   *   - 일반 장기보유특별공제(표1): 3년 6%부터 연 2%씩, 15년 이상 30%
   *   - 양도소득 기본공제 연 250만원 (토스뱅크 2026-08-03 정리글에서 "현행 250만원" 확인: https://www.tossbank.com/articles/real-estate-tax-2026)
   *   - 지방소득세 = 양도소득세의 10%
   * 단순화: 1세대 1주택 비과세는 "2년 이상 보유(+조정대상지역은 2년 거주)"만 본다. 다주택 중과(2026-05-10 이후 재시행),
   *   일시적 2주택, 조정대상지역 판정, 비사업용 토지, 감면은 계산하지 않는다.
   */
  capitalGains: {
    highPriceThreshold: 1_200_000_000,
    exemptMinHoldYears: 2,
    basicDeduction: 2_500_000,
    localIncomeTaxShare: 0.1,
    shortTermUnder1y: 0.7,
    shortTermUnder2y: 0.6,
    brackets: [
      { upTo: 14_000_000, rate: 0.06 },
      { upTo: 50_000_000, rate: 0.15 },
      { upTo: 88_000_000, rate: 0.24 },
      { upTo: 150_000_000, rate: 0.35 },
      { upTo: 300_000_000, rate: 0.38 },
      { upTo: 500_000_000, rate: 0.4 },
      { upTo: 1_000_000_000, rate: 0.42 },
      { upTo: Infinity, rate: 0.45 },
    ] as Bracket[],
    /** 1세대 1주택(표2): 보유·거주 각각 연 4%, 3년 이상 보유 + 2년 이상 거주부터, 각 40% 한도 */
    ltOneHouse: { minHoldYears: 3, minLiveYears: 2, perYearHold: 0.04, perYearLive: 0.04, capEach: 0.4 },
    /** 일반(표1): 3년 6%, 연 2%씩, 15년 30% — 미확인 */
    ltGeneral: { minHoldYears: 3, perYear: 0.02, cap: 0.3 },
  },

  /**
   * 전월세 전환율 법정 상한 — 주택임대차보호법 제7조의2, 시행령 제9조.
   * min(연 10%, 한국은행 기준금리 + 연 2%p). 계약 기간 중이나 갱신 때 보증금을 월세로 돌리는 경우에 적용된다(신규 계약은 합의).
   * 출처: 법제처 https://www.moleg.go.kr/lawinfo/nwLwAnInfo.mo?cs_seq=425261 ("연 2퍼센트", 2020-09 종전 3.5%에서 인하)
   * 기준금리 3.25% — 2026-11-26 금융통화위원회가 3.00%에서 인상.
   * 출처: https://www.seoul.co.kr/news/economy/finance/2026/11/26/20261126500036 , https://www.news1.kr/economy/trend/6366779
   */
  conversion: {
    fixedCap: 0.1,
    baseRate: 0.0325,
    baseRateDate: "2026-11-26",
    addOn: 0.02,
  },

  /**
   * DSR(총부채원리금상환비율) 규제 — 총대출 1억원 초과 차주: 은행 40%, 2금융권 50%.
   * 출처: 금융위원회 https://www.fsc.go.kr/po040200/78432 , https://www.korea.kr/news/policyNewsView.do?newsId=148894803
   *
   * 스트레스 DSR — 한도를 계산할 때만 실제 금리에 가산금리를 얹는다(실제 이자에는 붙지 않는다).
   * 3단계: 2025-07-01 시행, 스트레스 금리 1.50%. 출처: 금융위원회 https://www.fsc.go.kr/edu/news/84634
   * 2026년 하반기(07-01~12-31) 운영: 출처 은행연합회 발표를 전한 헤럴드경제 https://v.daum.net/v/9gu8Ptx2HD
   *   - 수도권·규제지역 주택담보대출: 스트레스 금리 3.0%(2025-10-15 대책) × 기본 적용비율 100%
   *   - 그 밖의 지방 주택담보대출: 1.5% × 50% = 0.75%p (3단계 적용 유예, 2026-12-31까지. 연말에 재검토 예정)
   *   - 신용대출(잔액 1억원 초과): 1.5% × 100%
   *   가산금리 = 스트레스 금리 × 기본 적용비율 × 대출유형별 적용비율
   *   유형별 비율: 변동형·고정기간 5년 미만 100%, 21년 이상 순수 고정 0%, 주기형 20~40%(지방 10~30%), 혼합형은 고정 기간에 따라 20~100%
   * 단순화: 혼합형·주기형은 구간의 대표값 하나만 기본값으로 두고, 가산금리 입력란을 직접 고칠 수 있게 했다.
   * 미확인: 2027-01-01 이후 지방 유예 연장 여부와 스트레스 금리.
   */
  dsr: {
    bankLimit: 0.4,
    nonBankLimit: 0.5,
    thresholdTotalLoan: 100_000_000,
    stress: {
      periodLabel: "2026년 하반기(7.1~12.31)",
      metroMortgage: { rate: 0.03, baseRatio: 1 },
      localMortgage: { rate: 0.015, baseRatio: 0.5 },
      creditLoan: { rate: 0.015, baseRatio: 1 },
      typeRatio: { variable: 1, mixed: 0.8, periodic: 0.4, fixed: 0 },
    },
  },
};

export type ReRules = typeof RE_RULES;

export const RE_SOURCES: { label: string; url: string }[] = [
  { label: "취득세율 — 김해시 지방세 안내", url: "https://www.gimhae.go.kr/00610/07901/09195.web" },
  { label: "중개보수 요율표 — 서울부동산정보광장", url: "https://land.seoul.go.kr/land/broker/brokerageCommission.do" },
  { label: "재산세 세율 — 구리시 안내", url: "https://www.guri.go.kr/www/contents.do?key=227" },
  { label: "양도소득세 세율 — 국세청", url: "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=2312&cntntsId=7711" },
  { label: "1세대 1주택 고가주택 계산 — 국세청", url: "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=12271&cntntsId=8799" },
  { label: "전월세 전환율 산정률 — 법제처", url: "https://www.moleg.go.kr/lawinfo/nwLwAnInfo.mo?cs_seq=425261" },
  { label: "기준금리 3.25% (2026-11-26) — 서울신문", url: "https://www.seoul.co.kr/news/economy/finance/2026/11/26/20261126500036" },
  { label: "3단계 스트레스 DSR 시행방안 — 금융위원회", url: "https://www.fsc.go.kr/edu/news/84634" },
  { label: "2026년 하반기 스트레스 DSR 운영 — 헤럴드경제", url: "https://v.daum.net/v/9gu8Ptx2HD" },
  { label: "차주 단위 DSR 40%·50% — 금융위원회", url: "https://www.fsc.go.kr/po040200/78432" },
];
