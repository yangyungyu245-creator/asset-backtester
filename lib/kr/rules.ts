/**
 * 한국 계좌·제도 값 모음.
 *
 * 이 파일의 모든 숫자는 2026-12-01에 웹에서 출처를 확인한 값이다. 화면은 이 값을 "기본값"으로만 쓰고
 * 사용자가 바꿀 수 있게 한다. 제도가 바뀌면 이 파일만 고친다.
 *
 * 표기: 금액은 원, 비율은 %(예: 16.5 = 16.5%).
 * confirmed: "official" = 정부·공공기관 자료에서 직접 확인, "secondary" = 언론·금융사 자료로만 확인,
 *            "pending" = 정부안·예산안 단계라 확정되지 않음(계산 기본값에 넣지 않는다).
 */

export const RULES_CHECKED_ON = "2026-12-01";

export type Confirmed = "official" | "secondary" | "pending";

export type SourceNote = {
  /** 무엇에 대한 값인지 */
  item: string;
  /** 화면에 보여 줄 값 요약 */
  value: string;
  /** 적용 연도 또는 시점 */
  applies: string;
  source: string;
  url: string;
  confirmed: Confirmed;
};

/* ------------------------------------------------------------------ */
/* 공통 세율                                                           */
/* ------------------------------------------------------------------ */

/**
 * 이자·배당소득 원천징수 15.4% (소득세 14% + 지방소득세 1.4%).
 * 출처: 금융위원회 카드뉴스 "청년도약계좌 10문 10답"(2024-05-24)에 "이자소득(세율 15.4%)" 명시,
 *       국세청 정책브리핑 "주식에도 세금이 있다?"(2026-09-27)에 배당 15.4% 명시.
 * https://www.fsc.go.kr/no040101?cnId=2237
 * https://www.korea.kr/news/policyNewsView.do?newsId=148972647
 * 적용: 2026년 현재.
 */
export const INTEREST_TAX_PCT = 15.4;

/* ------------------------------------------------------------------ */
/* 청년도약계좌 (신규 가입 종료)                                        */
/* ------------------------------------------------------------------ */

export type YouthLeapTier = {
  key: string;
  label: string;
  /** 총급여 상한(원). 이 금액 이하 */
  maxSalary: number;
  /** 기본 매칭 한도(월, 원) — 이 금액까지 matchPct 적용 */
  matchLimit: number;
  matchPct: number;
  /** 매칭 한도 초과 ~ 월 납입 한도 구간에 적용하는 비율 (2025년 1월 납입분부터) */
  extendedPct: number;
};

/**
 * 청년도약계좌.
 * - 신규 가입: 2025-12-31 종료. (토스뱅크 안내, 하나은행 상품 페이지 "2025.12.30 신규가입중단" 표기, 금융위 2026-06-17 카드뉴스)
 * - 가입 조건(가입 당시): 만 19~34세(병역 최대 6년 제외), 총급여 7,500만원 이하(종합소득 6,300만원 이하),
 *   가구소득 기준 중위소득 250% 이하. 총급여 6,000만원 초과 ~ 7,500만원은 기여금 없이 비과세만.
 *   출처: 금융위 카드뉴스 "청년도약계좌 10문 10답" 2024-05-24 https://www.fsc.go.kr/no040101?cnId=2237
 * - 월 1천원 ~ 70만원 자유 납입, 만기 5년. (같은 출처)
 * - 금리: 기본 연 4.5%(가입 후 3년 고정) + 우대 1.0~1.5%p = 최대 6.0%. 3년 초과 ~ 5년은 매 1년 변동.
 *   2026년 6월 서울경제 보도: 국민·신한·우리은행은 고정 기간이 끝난 계좌의 기본금리를 연 3.0%로 낮춤(우대 포함 최대 4.5%).
 *   https://v.daum.net/v/0qFv94iPyT  ← 언론 보도. 은행별 실제 적용 금리는 사용자가 확인해야 한다.
 * - 기여금: 소득 구간별 매칭 한도·비율. 2025년 1월 납입분부터 매칭 한도를 넘는 납입분(월 70만원까지)에 3.0% 추가.
 *   월 최대 3.3만 / 2.9만 / 2.5만 / 2.1만원.
 *   출처: 금융위 카드뉴스 "2025년 1월부터! 청년도약계좌 기여금 확대" 2024-12-27 https://www.fsc.go.kr/no040101?cnId=2586
 *         SBS Biz 2024-12-26(금융위 보도자료 표 인용) https://biz.sbs.co.kr/amp/article/20000209187
 *   주의: 3,600만원 이하 구간(4.6%)과 4,800만원 이하 구간(3.7%)의 비율은 금융위 표를 인용한 언론 기사로 확인했다.
 *         60만원 × 3.7% = 22,200원인데 금융위 자료는 "2.2만원"으로 적는다. 원 단위 절사 방식은 확인하지 못했다.
 * - 기여금에도 이자가 붙는다(기본금리 적용으로 계산). 금융위가 밝힌 "월 70만원·5년·연 6% → 약 5,000만원",
 *   "기여금 확대로 만기 수령액 최대 60만원 증가", "연 최대 9.54% 일반 적금 효과"가 이 가정에서 재현된다(scripts/check_kr.mjs).
 * - 이자소득 비과세(만기 또는 특별중도해지 시).
 * - 중도해지: 일반 중도해지는 기여금·비과세 없음. 3년 이상 유지 후 중도해지는 비과세 + 기여금 60%.
 *   특별중도해지(사망·해외이주, 퇴직, 폐업, 천재지변, 장기치료 질병, 생애최초 주택구입, 혼인·출산)는 기여금·비과세 유지.
 *   출처: 금융위 카드뉴스 2024-05-24, 2024-12-27 (위 URL)
 * - 부분인출: 가입 2년 경과 후 1회, 적립액의 40% 이내. 인출분 이자는 중도해지금리, 인출분에는 기여금 미지급
 *   (3년 이상이면 인출분 기여금의 60%를 해지 때 지급). 2025-07-10 시행.
 *   출처: 금융위 카드뉴스 2024-12-27(2년·40%), 세부는 취급은행 특약 개정 대비표를 인용한 2차 자료(확인 수준: secondary).
 * - 청년미래적금으로 갈아타기: 미래적금 가입 승인 후 도약계좌를 특별중도해지(기여금·비과세 유지). 도약계좌 만기 후에는 불가.
 *   출처: 금융위 카드뉴스 2026-06-17 https://www.fsc.go.kr/no040101?cnId=3272
 */
export const YOUTH_LEAP = {
  name: "청년도약계좌",
  newSignupClosedOn: "2025-12-31",
  termMonths: 60,
  monthlyCap: 700_000,
  fixedRateMonths: 36,
  baseRatePct: 4.5,
  /** 3년 고정 뒤 기본금리(2026년 6월 보도 기준, 은행별로 다를 수 있음) */
  baseRateAfterFixedPct: 3.0,
  maxPreferentialPct: 1.5,
  earlyExitAfter3yContributionSharePct: 60,
  partialWithdrawalAfterMonths: 24,
  partialWithdrawalMaxPct: 40,
  tiers: [
    { key: "t2400", label: "총급여 2,400만원 이하", maxSalary: 24_000_000, matchLimit: 400_000, matchPct: 6.0, extendedPct: 3.0 },
    { key: "t3600", label: "2,400만 ~ 3,600만원", maxSalary: 36_000_000, matchLimit: 500_000, matchPct: 4.6, extendedPct: 3.0 },
    { key: "t4800", label: "3,600만 ~ 4,800만원", maxSalary: 48_000_000, matchLimit: 600_000, matchPct: 3.7, extendedPct: 3.0 },
    { key: "t6000", label: "4,800만 ~ 6,000만원", maxSalary: 60_000_000, matchLimit: 700_000, matchPct: 3.0, extendedPct: 3.0 },
    { key: "t7500", label: "6,000만 ~ 7,500만원 (비과세만)", maxSalary: 75_000_000, matchLimit: 0, matchPct: 0, extendedPct: 0 },
  ] as YouthLeapTier[],
};

/* ------------------------------------------------------------------ */
/* 청년미래적금 (후속 상품, 2026년 6월 출시)                            */
/* ------------------------------------------------------------------ */

export type YouthFutureType = {
  key: "general" | "preferred" | "taxOnly";
  label: string;
  contributionPct: number;
  who: string;
};

/**
 * 청년미래적금.
 * - 출시: 2026-06-22 1차 신청(6/22~7/3), 2차 신청 2026-10-07~10-16(계좌 개설 11/16~11/27).
 *   출처: 금융위 카드뉴스 2026-06-17 https://www.fsc.go.kr/no040101?cnId=3272
 *         복지로(금융위 자료) 2026-09-18 https://www.bokjiro.go.kr/ssis-tbu/cms/pc/news/promotion/1310369_1118.html
 *         정책브리핑 2026-10-11 https://www.korea.kr/news/policyNewsView.do?newsId=148973168
 * - 다음 모집 일정: 2026-12-01 현재 공식 발표를 찾지 못했다(미확인). 초기 자료는 "연 2회(6월·12월)"라고 했으나
 *   실제 2차는 10월에 열렸다.
 * - 가입 나이 만 19~34세(병역 최대 6년 제외). 월 1천원 ~ 50만원 자유 납입, 만기 3년. (복지로·정책브리핑)
 * - 소득: 총급여 7,500만원 이하(종합소득 6,300만원 이하) 또는 연매출 3억원 이하 소상공인, 가구 중위소득 200% 이하.
 *   일반형(기여금 6%): 총급여 6,000만원 이하(종합소득 4,800만원 이하) 또는 연매출 3억원 이하 소상공인.
 *   우대형(기여금 12%): 총급여 3,600만원 이하(종합소득 2,600만원 이하) 중소기업 재직자, 연매출 1억원 이하 소상공인,
 *     중소기업 신규 취업자 등. 가구 중위소득 150% 이하. 중소기업 재직자는 만기 1개월 전까지 29개월 이상 재직해야 하고
 *     못 채우면 만기에 일반형으로 바뀐다.
 *   총급여 6,000만 초과 ~ 7,500만원: 기여금 없이 비과세만.
 *   출처: 복지로(금융위) 2026-09-18, 뉴스웨이 2026-04-23(금융위 발표 인용) https://v.daum.net/v/qJPXFbOcNc
 *   주의: 우대형의 세부 자격은 자료마다 서술이 조금씩 다르다. 본인 해당 여부는 서민금융진흥원(1397)에서 확인해야 한다.
 * - 금리: 기본 연 5.0%(3년 고정, 전 취급기관 공통). 총급여 3,600만원 이하 +0.5%p, 재무상담 이수 +0.2%p,
 *   은행별 우대를 합쳐 최고 연 7~8%.
 *   출처: 파이낸셜뉴스(뉴스1) 2026-06-21 https://www.fnnews.com/news/202606210601338618 , 하나은행 안내(2026.06.22 기준)
 * - 이자소득 비과세. 일반 중도해지는 기여금·비과세 없음. 특별중도해지(사망, 해외이주, 퇴직, 폐업, 질병 등)는 유지.
 * - 금융위 설명: 일반형 최대 연 13.2~14.4%, 우대형 18.2~19.4% 단리 적금과 비슷한 효과.
 *   → 기여금에 기본금리(5%) 이자가 붙는다고 계산하면 네 숫자가 모두 재현된다(scripts/check_kr.mjs).
 *     하나은행 예시(월 50만·3년·연 8%: 일반형 약 2,138만원, 우대형 약 2,255만원)도 같은 가정에서 재현된다.
 * - 미확정: 2027년 예산안에 우대형 기여금 12% → 15% 상향이 들어 있다(국회 심의 중, 확정되면 기존 가입자 소급).
 *   소득 제한 폐지·기여금 확대 개편도 발표됐으나 2027년 모집부터, 국회 승인 후 적용 예정. 기본값에는 넣지 않았다.
 *   출처: 복지로 2026-09-18, 더팩트 2026-09-16 https://news.tf.co.kr/read/economy/2366755.htm
 */
export const YOUTH_FUTURE = {
  name: "청년미래적금",
  launchedOn: "2026-06-22",
  lastRoundClosedOn: "2026-10-16",
  termMonths: 36,
  monthlyCap: 500_000,
  baseRatePct: 5.0,
  maxRatePct: 8.0,
  incomeBonusPct: 0.5,
  counselingBonusPct: 0.2,
  /** 국회 심의 중 — 기본 계산에 쓰지 않는다 */
  pendingPreferredContributionPct: 15,
  types: [
    { key: "general", label: "일반형 (기여금 6%)", contributionPct: 6, who: "총급여 6,000만원 이하 또는 연매출 3억원 이하 소상공인" },
    { key: "preferred", label: "우대형 (기여금 12%)", contributionPct: 12, who: "총급여 3,600만원 이하 중소기업 재직자, 연매출 1억원 이하 소상공인 등" },
    { key: "taxOnly", label: "비과세만 (기여금 없음)", contributionPct: 0, who: "총급여 6,000만 ~ 7,500만원" },
  ] as YouthFutureType[],
};

/* ------------------------------------------------------------------ */
/* ISA (개인종합자산관리계좌)                                           */
/* ------------------------------------------------------------------ */

/**
 * ISA — 2026년 현행.
 * - 납입 한도 연 2,000만원, 총 1억원(미사용 한도 이월 가능). 의무 가입 기간 3년.
 * - 비과세 한도: 일반형 200만원, 서민형·농어민형 400만원(계좌 내 손익을 통산한 순이익 기준). 초과분 9.9% 분리과세
 *   (소득세 9% + 지방소득세 0.9%).
 * - 서민형: 총급여 5,000만원 이하 또는 종합소득 3,800만원 이하.
 * - 가입 제외: 직전 3개 과세기간 중 1회 이상 금융소득종합과세 대상자.
 *   출처: 금융감독원 금융상품한눈에 ISA 안내 https://finlife.fss.or.kr/finlife/main/contents.do?menuNo=700061
 *         (연 2천만원·5년 1억원·200만원 비과세·9% 분리과세·3년 명시)
 *         금융투자협회 ISA 다모아 https://isa.kofia.or.kr/ (서민형 400만원·소득 기준 — 검색 결과 요약으로 확인, 원문 직접 열람은 인증서 오류로 실패)
 * - 2026년 세제개편안(2026-08-03 발표, 09-01 정부안 확정, 09-03 국회 제출):
 *   일반 ISA는 현행 유지(8월 초안의 이월 폐지·5년 제한은 철회). 국내 주식 등에만 투자하는 "생산적 금융 ISA" 신설안
 *   (연 2,000만원·총 2억원, 이자·배당 전액 비과세, 2027년 도입 목표)은 국회 심의 중 — 2026-12-01 현재 통과 여부 미확인.
 *   출처: 토스뱅크(재정경제부 2026-09-01 보도자료 인용, 2026-09-03 기준) https://www.tossbank.com/articles/productive-finance-isa
 *   비과세 한도 500만/1,000만원 상향은 2024년 발표 이후 입법되지 않았다(현행 200만/400만원).
 * - 국내 상장 주식·국내 주식형 ETF의 매매차익은 원래 비과세라 ISA 과세 대상 순이익에 들어가지 않는다(배당·분배금만 포함).
 *   해외 상장 주식·ETF는 ISA에서 살 수 없다. (아시아경제 2026-08-19 등 2차 자료)
 * - 중도 인출: 납입 원금 범위 안에서는 자유. 의무 기간(3년) 전에 해지하면 비과세·분리과세 혜택 없이 15.4% 과세.
 *   (금융사 안내 기준 — secondary)
 * - 만기 자금을 60일 안에 연금계좌로 옮기면 옮긴 금액의 10%(300만원 한도)만큼 세액공제 대상 한도가 늘어난다.
 *   출처: 소득세법 제59조의3(국가법령정보센터), 국세청 안내 https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7875
 */
export const ISA = {
  annualCap: 20_000_000,
  totalCap: 100_000_000,
  mandatoryYears: 3,
  exemptGeneral: 2_000_000,
  exemptLowIncome: 4_000_000,
  lowIncomeMaxSalary: 50_000_000,
  separateTaxPct: 9.9,
  /** 의무 기간 전 해지 시 적용되는 일반 과세 */
  earlyExitTaxPct: INTEREST_TAX_PCT,
  pensionTransferExtraPct: 10,
  pensionTransferExtraCap: 3_000_000,
};

/* ------------------------------------------------------------------ */
/* 연금저축 · IRP                                                      */
/* ------------------------------------------------------------------ */

/**
 * 연금계좌(연금저축 + IRP) — 2026년 귀속.
 * - 세액공제 대상 납입 한도: 연금저축 600만원, 퇴직연금(IRP) 포함 900만원.
 * - 공제율: 총급여 5,500만원(종합소득금액 4,500만원) 이하 15%, 초과 12%. 지방소득세 포함 16.5% / 13.2%.
 *   출처: 국세청 근로소득 안내 https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7875 , 소득세법 제59조의3
 * - 연 납입 한도: 연금저축 + IRP 합산 1,800만원(ISA 만기 전환액은 별도). 소득세법 시행령 제40조의2 — 이번 조사에서
 *   원문을 직접 열람하지 못했다(secondary, 금융사 안내 다수 일치).
 * - 운용 중에는 과세하지 않고 꺼낼 때 과세(과세 이연).
 * - 연금 수령 요건: 만 55세 이후 + 가입 5년 경과. 연간 연금수령한도 = 평가액 ÷ (11 − 연금수령연차) × 120%,
 *   11년차부터 한도 없음. 한도를 넘는 인출은 연금외수령. (법령 조문 검색 결과 + 미래에셋투자와연금센터 — secondary)
 * - 연금소득 원천징수세율(사적연금): 70세 미만 5%, 70~79세 4%, 80세 이상 3% (지방소득세 포함 5.5 / 4.4 / 3.3%).
 *   종신형 연금은 2026-01-01 이후 수령분부터 3%(종전 4%).
 *   사적연금 소득이 연 1,500만원 이하이면 저율 분리과세로 끝. 넘으면 종합과세 또는 15%(지방세 포함 16.5%) 분리과세 중 선택
 *   — 이때 세율은 넘는 금액이 아니라 전체 금액에 적용된다.
 *   출처: 국세청 "연금소득 원천징수방법" https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7888
 * - 연금외수령(중도 해지 등): 세액공제받은 원금과 운용수익에 기타소득세 15%(지방세 포함 16.5%) 분리과세. (같은 국세청 페이지)
 *   세액공제받지 않은 원금은 꺼낼 때 과세하지 않는다.
 * - 연금저축은 일부 인출이 가능하지만(16.5% 과세), IRP는 법에서 정한 사유(무주택자 주택 구입, 장기 요양, 파산 등)가 아니면
 *   일부 인출이 안 되고 전부 해지해야 한다. IRP는 위험자산 비중 70% 한도가 있다. (금융사 안내 — secondary)
 * - 미확정: 2026년 세제개편안에 "15~34세 청년의 IRP 납입액 공제율 15% 일괄 적용"이 들어 있다(국회 심의 중).
 *   출처: 정책브리핑 2026-08-13 https://www.korea.kr/news/policyNewsView.do?newsId=148969870
 */
export const PENSION = {
  deductLimitPensionSavings: 6_000_000,
  deductLimitWithIrp: 9_000_000,
  annualContributionCap: 18_000_000,
  creditSalaryThreshold: 55_000_000,
  creditPctLow: 16.5,
  creditPctHigh: 13.2,
  minPayoutAge: 55,
  minHoldingYears: 5,
  payoutLimitFactorPct: 120,
  payoutLimitYears: 10,
  /** [이 나이 미만이면, 세율%] 순서대로 */
  payoutTaxByAge: [
    { underAge: 70, pct: 5.5 },
    { underAge: 80, pct: 4.4 },
    { underAge: 999, pct: 3.3 },
  ],
  separateThreshold: 15_000_000,
  overThresholdPct: 16.5,
  nonPensionWithdrawalPct: 16.5,
};

/* ------------------------------------------------------------------ */
/* 일반 계좌                                                           */
/* ------------------------------------------------------------------ */

/**
 * 일반(과세) 계좌 — 2026년 현재.
 * - 해외 상장 주식·ETF: 매매차익은 양도소득세. 연 250만원 기본공제(국내·국외 주식 양도소득 합산) 후 22%(소득세 20% + 지방 2%).
 *   배당은 배당소득. 미국은 현지에서 15%를 떼며 국내 세율 14%보다 높아 국내 추가 징수가 없다(기본값 15%).
 *   출처: 국세청 정책브리핑 2026-09-27 https://www.korea.kr/news/policyNewsView.do?newsId=148972647
 *         국세청 "해외주식과 세금" 안내 책자(2025년 신고안내), 국세청 양도소득세 안내 https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=8800
 * - 국내 상장 해외 ETF(기타 ETF): 매매차익과 분배금 모두 배당소득 15.4%(보유기간 과세). 금융소득 합계가 연 2,000만원을 넘으면 종합과세.
 *   출처: 아시아경제 2026-08-19, KB자산운용 안내 등(secondary). 국세청 자료에서 직접 확인한 것은 배당 15.4%와 2,000만원 기준.
 * - 국내 상장 주식·국내 주식형 ETF: 매매차익 비과세(대주주 제외), 배당 15.4%. 금융투자소득세는 폐지되어 시행되지 않는다.
 * - 계산에 넣지 않은 것: 증권거래세, 고배당기업 배당 분리과세, 금융소득종합과세 누진세율, 건강보험료.
 */
export const TAXABLE = {
  overseasGainDeduction: 2_500_000,
  overseasGainTaxPct: 22,
  overseasDividendTaxPct: 15,
  domesticDividendTaxPct: INTEREST_TAX_PCT,
  krListedOverseasGainTaxPct: INTEREST_TAX_PCT,
  comprehensiveThreshold: 20_000_000,
};

/* ------------------------------------------------------------------ */
/* 화면 하단 "제도 값과 출처" 표에 쓰는 요약                              */
/* ------------------------------------------------------------------ */

export const YOUTH_SOURCES: SourceNote[] = [
  { item: "청년도약계좌 신규 가입", value: "2025년 12월 31일 종료", applies: "2026년~", source: "금융위원회 카드뉴스(2026-06-17), 토스뱅크 안내", url: "https://www.fsc.go.kr/no040101?cnId=3272", confirmed: "official" },
  { item: "청년도약계좌 납입·만기", value: "월 최대 70만원, 5년", applies: "가입 계좌 전체", source: "금융위원회 카드뉴스(2024-05-24)", url: "https://www.fsc.go.kr/no040101?cnId=2237", confirmed: "official" },
  { item: "청년도약계좌 기여금", value: "매칭 한도까지 6.0/4.6/3.7/3.0%, 초과분 3.0% (월 최대 3.3만원)", applies: "2025년 1월 납입분부터", source: "금융위원회 카드뉴스(2024-12-27), SBS Biz(2024-12-26)", url: "https://www.fsc.go.kr/no040101?cnId=2586", confirmed: "official" },
  { item: "청년도약계좌 금리", value: "기본 4.5%(3년 고정) + 우대 최대 1.5%p, 이후 매년 변동", applies: "가입 후 3년 / 4~5년차", source: "금융위원회 카드뉴스(2024-05-24)", url: "https://www.fsc.go.kr/no040101?cnId=2237", confirmed: "official" },
  { item: "고정 기간 뒤 기본금리", value: "연 3.0% (국민·신한·우리)", applies: "2026년 6월 보도", source: "서울경제(2026-06-23)", url: "https://v.daum.net/v/0qFv94iPyT", confirmed: "secondary" },
  { item: "청년미래적금 납입·만기", value: "월 최대 50만원, 3년", applies: "2026년 6월 출시", source: "금융위원회(복지로 게재, 2026-09-18)", url: "https://www.bokjiro.go.kr/ssis-tbu/cms/pc/news/promotion/1310369_1118.html", confirmed: "official" },
  { item: "청년미래적금 기여금", value: "일반형 6%, 우대형 12%", applies: "2026년 가입분", source: "금융위원회(복지로 게재, 2026-09-18)", url: "https://www.bokjiro.go.kr/ssis-tbu/cms/pc/news/promotion/1310369_1118.html", confirmed: "official" },
  { item: "청년미래적금 금리", value: "기본 5.0%(3년 고정), 우대 포함 최고 7~8%", applies: "2026년 6월 출시분", source: "파이낸셜뉴스(2026-06-21), 정책브리핑(2026-10-11)", url: "https://www.korea.kr/news/policyNewsView.do?newsId=148973168", confirmed: "official" },
  { item: "우대형 기여금 15% 상향", value: "2027년 예산안(국회 심의 중)", applies: "미확정", source: "금융위원회(복지로 게재, 2026-09-18)", url: "https://www.bokjiro.go.kr/ssis-tbu/cms/pc/news/promotion/1310369_1118.html", confirmed: "pending" },
  { item: "이자소득세", value: "15.4%", applies: "2026년", source: "금융위원회 카드뉴스(2024-05-24)", url: "https://www.fsc.go.kr/no040101?cnId=2237", confirmed: "official" },
];

export const TAX_SOURCES: SourceNote[] = [
  { item: "ISA 납입 한도·의무 기간", value: "연 2,000만원, 총 1억원, 3년", applies: "2026년", source: "금융감독원 금융상품한눈에", url: "https://finlife.fss.or.kr/finlife/main/contents.do?menuNo=700061", confirmed: "official" },
  { item: "ISA 비과세·분리과세", value: "일반형 200만원 / 서민형 400만원, 초과분 9.9%", applies: "2026년", source: "금융감독원 금융상품한눈에, 금융투자협회 ISA 다모아", url: "https://isa.kofia.or.kr/", confirmed: "official" },
  { item: "생산적 금융 ISA 신설", value: "정부안(국회 심의 중)", applies: "미확정", source: "토스뱅크(재정경제부 2026-09-01 자료 인용)", url: "https://www.tossbank.com/articles/productive-finance-isa", confirmed: "pending" },
  { item: "연금계좌 세액공제", value: "연금저축 600만원, IRP 포함 900만원 / 16.5%·13.2% (총급여 5,500만원 기준)", applies: "2026년 귀속", source: "국세청", url: "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7875", confirmed: "official" },
  { item: "연금소득세", value: "70세 미만 5.5%, 70대 4.4%, 80세 이상 3.3% / 연 1,500만원 초과 시 종합과세 또는 16.5%", applies: "2026년", source: "국세청 연금소득 원천징수방법", url: "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7888", confirmed: "official" },
  { item: "연금 외 수령(중도 해지)", value: "기타소득세 16.5%", applies: "2026년", source: "국세청 연금소득 원천징수방법", url: "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7888", confirmed: "official" },
  { item: "연금수령한도·연 납입 한도", value: "평가액 ÷ (11 − 연차) × 120% / 연 1,800만원", applies: "2026년", source: "소득세법 시행령(금융사 안내로 확인)", url: "https://investpension.miraeasset.com/contents/view.do?idx=22639", confirmed: "secondary" },
  { item: "ISA 만기 → 연금계좌 전환", value: "전환액의 10%, 300만원까지 공제 한도 추가", applies: "2026년", source: "소득세법 제59조의3, 국세청", url: "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7875", confirmed: "official" },
  { item: "해외 상장 주식 양도세", value: "연 250만원 공제 후 22%", applies: "2026년", source: "국세청(정책브리핑 2026-09-27)", url: "https://www.korea.kr/news/policyNewsView.do?newsId=148972647", confirmed: "official" },
  { item: "배당소득세", value: "15.4% (미국 주식은 현지 15%)", applies: "2026년", source: "국세청(정책브리핑 2026-09-27)", url: "https://www.korea.kr/news/policyNewsView.do?newsId=148972647", confirmed: "official" },
  { item: "국내 상장 해외 ETF", value: "매매차익·분배금 15.4%, 금융소득 2,000만원 초과 시 종합과세", applies: "2026년", source: "아시아경제(2026-08-19) 등", url: "https://view.asiae.co.kr/article/2026081915244676925", confirmed: "secondary" },
  { item: "청년 IRP 공제율 15% 일괄 적용", value: "정부안(국회 심의 중)", applies: "미확정", source: "정책브리핑(2026-08-13)", url: "https://www.korea.kr/news/policyNewsView.do?newsId=148969870", confirmed: "pending" },
];
