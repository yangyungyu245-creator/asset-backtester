/**
 * 한국 거주 개인 투자자의 금융투자 과세 규칙 — 한 파일에 모은다.
 *
 * 확인일: 2026-12-04 · 적용 연도: 2026년 귀속(양도·지급분)
 *   2026-12-04에 법령 본문(국가법령정보센터)으로 다시 확인한 것: 배당 원천징수·지방소득세, 해외 배당(미국·일본), 국내 상장 ETF, 가상자산.
 *   그 밖의 항목(해외 주식 양도세, 대주주 기준, 증권거래세, 고배당 분리과세)은 2026-12-01 확인 그대로다.
 * 원칙: 값마다 출처와 "어디까지 확인했는지"를 적는다. 화면에서는 전부 입력란의 기본값으로만 쓰이고
 *       사용자가 바꿀 수 있다. 이 파일은 다른 모듈을 불러오지 않는다(검증 스크립트가 node로 직접 읽는다).
 *
 * 여기 값은 세무 상담이 아니다. 개인별 상황(대주주, 금융소득 2천만원 초과, 비거주자, 연금·ISA 계좌 등)은 다루지 않는다.
 */

/** 엔진에 들어가는 세금 매개변수. 자산 유형과 무관한 숫자 네 개로 환원한다. */
export type TaxParams = {
  /** 기간 말 매도 차익에 붙는 세율(지방소득세 포함). 0이면 차익 비과세. */
  capitalGainsRate: number;
  /** 매도 차익에서 먼저 빼는 공제액(원). 해외 주식 기본공제 250만원 등. */
  capitalGainsDeductionKrw: number;
  /** 배당·분배금에 붙는 실효 세율(지방소득세 포함, 현지 원천징수 포함). */
  dividendTaxRate: number;
  /** 매도 금액에 붙는 증권거래세율(농어촌특별세 포함). */
  transactionTaxRate: number;
};

/**
 * 자산 유형.
 * - foreign: 해외 거래소 상장 주식·ETF (미국·일본 등)
 * - kr_stock: 국내 상장 주식, 소액주주(대주주 아님), 장내 거래
 * - kr_equity_etf: 국내 주식형 ETF (국내 주식만 담는 ETF. 레버리지·인버스 제외)
 * - kr_other_etf: 국내 상장 "기타 ETF" (해외지수·채권·원자재·파생형·레버리지·인버스)
 * - untaxed: 세금을 떼지 않는 경우(2026년까지의 가상자산, 또는 세전 비교용)
 */
export type AssetKind = "foreign" | "kr_stock" | "kr_equity_etf" | "kr_other_etf" | "untaxed";

export const RULES_CHECKED_ON = "2026-12-04";
export const RULES_TAX_YEAR = 2026;

export const KR_TAX_RULES = {
  /**
   * 해외 상장 주식·ETF 양도소득세.
   * 세율 20%(중소기업 주식 10%) + 지방소득세(양도세의 10%) = 22%. 국내·국외 주식 양도소득을 합산한 금액에서 연 250만원 공제.
   * 예정신고 없음, 다음 해 5월 확정신고(증권사가 떼지 않고 본인이 신고).
   * 출처: 국세청 보도자료 "'25년 귀속 양도소득세, 홈택스로 편리하게 신고하세요"(2026-05-04) — "국외주식: 20%(중소기업 주식은 10%)",
   *       "국내주식과 국외주식의 양도소득을 합산한 금액에서 연 250만 원 공제"
   *       https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?mi=2201&bbsId=1028&nttSn=1350890
   *       국세청 "주식등 양도소득세" 안내 https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=8800&mi=12274
   * 확인 수준: 세율·공제는 국세청 자료로 확인(2025년 귀속 안내). 2026년 귀속분에 대한 변경 공지는 찾지 못함.
   *           지방소득세 10%(합계 22%)는 증권사 안내 기준이며 법 조문(지방세법)은 직접 열어 보지 못함.
   */
  foreignStock: {
    incomeTaxRate: 0.2,
    localTaxRatio: 0.1,
    /** 20% × 1.1 */
    totalRate: 0.22,
    basicDeductionKrw: 2_500_000,
  },

  /**
   * 배당소득 원천징수(국내).
   * 소득세 14% + 지방소득세 1.4% = 15.4%. 금융소득(이자+배당)이 연 2천만원 이하이면 원천징수로 끝난다.
   * 출처: 국세청 금융소득 종합과세 안내(2천만원 이하이면 원천징수 14%로 납세의무 종결)
   *       https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?mi=6703&nttSn=74287
   *       소득세법 제129조 제1항 제2호 나목(14%) https://www.law.go.kr/법령/소득세법/제129조
   *       지방세법 제103조의13 제1항(원천징수하는 소득세의 10%를 특별징수) https://www.law.go.kr/법령/지방세법
   * 확인 수준: 14%·2천만원 기준은 국세청 자료와 소득세법 조문으로, 지방소득세(소득세의 10% → 1.4%)는 지방세법 조문으로 확인(2026-12-04).
   */
  dividend: {
    incomeTaxRate: 0.14,
    localTaxRatio: 0.1,
    totalRate: 0.154,
  },

  /**
   * 해외 배당의 현지 원천징수.
   * 미국: 한·미 조세조약 제한세율 15%. 국내 원천징수세율(14%)보다 높으므로 국내에서 추가로 떼지 않는다.
   * 현지 세율이 14%보다 낮은 나라의 배당은 차액(14% − 현지세율)과 그 10%의 지방소득세를 국내에서 더 뗀다.
   * 일본: 일본 국내법상 비거주자가 받는 상장주식 배당 원천징수 15.315%(소득세 15% + 부흥특별소득세 0.315%, 지분 3% 이상 대주주 제외).
   *       한·일 조세조약 제한세율은 15%이지만, 지급일 전날까지 "조세조약에 관한 신고서"를 지급자를 거쳐 낸 경우에만 적용된다.
   *       15%든 15.315%든 14% 이상이라 국내 추가 징수는 없다.
   * 출처: 소득세법 제127조 제5항(국내 지급 대리인의 원천징수), 제129조 제4항(외국소득세액 차감, 초과분은 없는 것으로 봄)
   *       소득세법 시행령 제117조 제1항(차감되는 외국소득세액은 조약 제한세율까지) — 국가법령정보센터 https://www.law.go.kr/법령/소득세법/제129조
   *       한·미: IRS Tax Treaty Table 1 "Korea, South" 배당 15%(조약 제12조(2)) https://www.irs.gov/pub/irs-lbi/tax-treaty-table-1.pdf
   *       일본: 일본 국세청 No.2884 "非居住者等に対する源泉徴収・源泉徴収の税率"(2026-04-01 현재 법령) https://www.nta.go.jp/taxes/shiraberu/taxanswer/gensen/2884.htm
   *       한·일 조세조약 제10조 제2항 https://www.law.go.kr/LSW/trtyInfoP.do?trtySeq=1127
   * 확인 수준: 위 조문·조약·일본 국세청 본문으로 확인(2026-12-04). 금융소득 2천만원 이하(원천징수로 종결)일 때의 값이다.
   *           미확인: 국내 증권사 계좌에서 일본 배당에 실제로 떼이는 율(조약 신고서를 내 15%인지, 15.315%인지). 15.315%라는 안내가 많으나 공식 자료는 못 봄.
   *           미확인: 미국에 상장된 미국 외 기업(ADR)의 배당 원천징수율. 통화가 USD이면 전부 미국 15%를 넣는다.
   *           그 밖의 나라는 확인하지 않았으므로 미국 값을 기본으로 넣고 화면에서 사용자가 바꾸도록 한다.
   */
  foreignDividend: {
    usWithholdingRate: 0.15,
    jpWithholdingRate: 0.15315,
  },

  /**
   * 국내 상장 주식 매매차익 — 소액주주가 장내에서 판 경우 비과세.
   * 대주주 기준(2024-01-01 이후 양도분): 코스피 지분 1% / 코스닥 2% / 코넥스 4% 또는 종목당 시가총액 50억원 이상.
   * 2025년 세제개편안에서 10억원으로 낮추려 했으나 2025-09-15 기획재정부가 50억원 유지를 발표.
   * 금융투자소득세: 2024-12-10 국회 본회의에서 소득세법 개정안 가결로 폐지(시행된 적 없음).
   * 출처: 국세청 "주식등 양도소득세" https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=8800&mi=12274
   *       금투세 폐지 보도 https://biz.sbs.co.kr/amp/article/20000206343
   *       대주주 50억 유지 보도 https://biz.sbs.co.kr/amp/article/20000259536
   * 확인 수준: 대주주 기준·소액주주 비과세는 국세청 페이지로 확인. 금투세 폐지·50억 유지는 언론 보도 기준.
   */
  domesticStock: {
    smallShareholderGainTaxRate: 0,
    majorShareholderThresholdKrw: 5_000_000_000,
  },

  /**
   * 증권거래세(매도 금액 기준, 2026-01-01 이후 양도분).
   * 코스피: 증권거래세 0.05% + 농어촌특별세 0.15% = 0.20%. 코스닥: 0.20%. 코넥스: 0.10%. ETF는 증권거래세 과세 대상이 아님.
   * 2025년까지는 코스피 0%(+농특세 0.15%), 코스닥 0.15%였다. 금투세 폐지에 따라 2023년 수준으로 환원.
   * 출처: 증권거래세법 시행령 제5조(대통령령 제36001호, 2025-12-31 개정, 2026-01-01 시행) — 국가법령정보센터
   *       https://www.law.go.kr/법령/증권거래세법시행령
   *       기획재정부 "'25년 세제개편안 관련 세법 시행령 개정 추진" https://www.korea.kr/briefing/pressReleaseView.do?newsId=156732268
   * 확인 수준: 시행령 조문 요지(1만분의 5, 1만분의 20)를 검색 결과로 확인. 농특세 0.15%는 언론 보도 기준.
   */
  transactionTax: {
    kospi: 0.002,
    kosdaq: 0.002,
    konex: 0.001,
    etf: 0,
  },

  /**
   * 국내 상장 ETF.
   * - 국내 주식형 ETF: 매매차익 비과세, 분배금은 배당소득세 15.4%.
   * - 기타 ETF(해외지수·채권·원자재·파생형·레버리지·인버스): 매매차익과 분배금 모두 배당소득세 15.4%.
   *   매매차익의 과세 대상은 "실제 매매차익"과 "과표기준가 증가분" 중 적은 금액(보유기간 과세). 손실은 다른 이익과 통산되지 않는다.
   *   기본공제 없음. 금융소득종합과세 합산 대상.
   * 출처: 소득세법 제17조 제1항 제5호(집합투자기구로부터의 이익 = 배당소득)
   *       소득세법 시행령 제26조의2 제4항(상장 증권·장내파생상품 손익 제외)·제5항(국내 주식 지수 추종 ETF의 매도 차익)
   *       소득세법 시행규칙 제13조 제2항·제3항(과세표준기준가격 기준 금액과 실제 매매가격 기준 금액 중 적은 금액)
   *       — 국가법령정보센터 https://www.law.go.kr/법령/소득세법시행령 , https://www.law.go.kr/법령/소득세법시행규칙
   *       세율: 소득세법 제129조 제1항 제2호 나목(14%) + 지방세법 제103조의13(그 10%)
   *       참고(2차): KB자산운용 https://kbam.co.kr/insights/guide/etf-tax-guide-domestic-vs-other-types
   * 확인 수준: 세율과 과세 방식은 위 조문으로 확인(2026-12-04). "손실 통산 불가·기본공제 없음"은 배당소득의 조문 구조와 운용사 안내 기준(명문 조항을 따로 찾은 것은 아님).
   *           이 사이트에는 과표기준가 데이터가 없어 실제 매매차익 전체에 과세한다(세금을 실제보다 크게 잡는 쪽).
   */
  domesticEtf: {
    equityGainTaxRate: 0,
    otherGainTaxRate: 0.154,
    distributionTaxRate: 0.154,
  },

  /**
   * 금융소득종합과세 기준금액. 이자·배당소득 합계가 연 2,000만원을 넘으면 다른 소득과 합산해 누진세율(6~45%)로 과세한다.
   * 이 계산기는 종합과세를 반영하지 않고, 넘을 가능성이 있을 때 경고만 띄운다.
   * 출처: 국세청 https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?mi=6703&nttSn=74287
   */
  comprehensive: {
    thresholdKrw: 20_000_000,
  },

  /**
   * 고배당기업 배당소득 분리과세 (2026-01-01 이후 지급분부터, 한시).
   * 요건을 채운 고배당 상장법인의 현금배당은 종합과세 대신 14%(2천만원 이하) / 20%(2천만원~3억원) / 25%(3억원~50억원) / 30%(50억원 초과)로
   * 분리과세를 선택할 수 있다(지방소득세 별도). 자동 적용이 아니고 종합소득세 신고 때 신청서를 내야 한다. 펀드·리츠는 제외.
   * 2천만원 이하 구간은 기존 원천징수(14%)와 같으므로 이 계산기의 결과에는 영향이 없다 — 문서 안내용으로만 둔다.
   * 출처: 국세청(2026-03-09) "배당도 받고 세금혜택도 누리고…" https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?mi=2201&bbsId=1028&nttSn=1349597
   *       정책브리핑 https://www.korea.kr/news/policyNewsView.do?newsId=148960552
   *       구간별 세율(국회 통과안, 2025-12-02) https://www.newsis.com/view/NISX20251202_0003425833
   * 확인 수준: 시행·한시 적용·신청 방식은 국세청 자료로 확인. 구간별 세율은 언론 보도 기준.
   */
  highDividendSeparate: {
    effectiveFrom: "2026-01-01",
    brackets: [
      { upToKrw: 20_000_000, rate: 0.14 },
      { upToKrw: 300_000_000, rate: 0.2 },
      { upToKrw: 5_000_000_000, rate: 0.25 },
      { upToKrw: null, rate: 0.3 },
    ],
  },

  /**
   * 가상자산.
   * 2026년 귀속분까지 과세 없음. 현행(공포된) 소득세법은 2027-01-01 이후 양도·대여분부터 기타소득으로 분리과세한다:
   * (가상자산소득금액 − 250만원) × 20%, 지방소득세 포함 22%.
   * 과세 시작을 2029-01-01로 2년 더 미루는 소득세법 개정안이 2026-12-02 국회 본회의에서 가결됐다고 보도됐다(세율·공제는 유지).
   * 출처: 법률 제17757호 부칙 제1조 제2호·제5조 제1항(2024-12-31 개정, 시행일 2027-01-01), 소득세법 제64조의3 제2항·제84조 제3호
   *       — 국가법령정보센터 https://www.law.go.kr/법령/소득세법 · 국세청 https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=238935
   *       본회의 가결 보도(2026-12-02): YTN https://www.ytn.co.kr/_ln/0101_202612022202306409
   *       파이낸셜뉴스 https://www.fnnews.com/news/202612022307529318 · 뉴스1 https://www.news1.kr/politics/assembly/6374017
   * 확인 수준: 현행법의 시행일·세율·공제는 조문으로 확인(2026-12-04). 본회의 가결은 언론 3곳 기준이고 **공포는 미확인** —
   *           2026-12-04에 내려받은 소득세법 본문은 아직 2027-01-01이다. 그래서 scheduledFrom은 바꾸지 않았다.
   *           공포(관보·법령정보센터 연혁)를 확인한 뒤 "2029-01-01"로 바꾸고 안내 문구의 "2026년 귀속분까지"도 함께 고친다.
   *           이 계산기는 가상자산을 "세금 없음"으로 두고 화면에 이 사실을 적는다.
   */
  crypto: {
    taxedThroughYear2026: false,
    scheduledRate: 0.22,
    scheduledDeductionKrw: 2_500_000,
    scheduledFrom: "2027-01-01",
  },
} as const;

/** 해외 배당의 실효 세율. 현지 원천징수율이 14% 이상이면 그것으로 끝, 낮으면 차액과 그 지방소득세를 국내에서 더 낸다. */
export function effectiveForeignDividendRate(foreignWithholdingRate: number): number {
  const kr = KR_TAX_RULES.dividend.incomeTaxRate;
  if (foreignWithholdingRate >= kr) return foreignWithholdingRate;
  return foreignWithholdingRate + (kr - foreignWithholdingRate) * (1 + KR_TAX_RULES.dividend.localTaxRatio);
}

/**
 * 종목의 거래 통화로 본 현지 배당 원천징수율. JPY(일본 상장)는 일본 값, 그 밖에는 미국 값.
 * 미국 외 나라는 일본만 확인했다. EUR 등 다른 통화와 미국 상장 ADR은 확인하지 않았고 미국 값이 들어간다.
 */
export function foreignWithholdingRate(currency?: string): number {
  const d = KR_TAX_RULES.foreignDividend;
  return currency === "JPY" ? d.jpWithholdingRate : d.usWithholdingRate;
}

/**
 * 자산 유형별 기본 세금 매개변수(2026년 귀속 기준). 화면 입력란의 기본값이다.
 * currency는 해외 상장(foreign)일 때만 쓰인다 — 배당의 현지 원천징수율을 고른다.
 */
export function defaultTaxParams(kind: AssetKind, currency?: string): TaxParams {
  const r = KR_TAX_RULES;
  switch (kind) {
    case "foreign":
      return {
        capitalGainsRate: r.foreignStock.totalRate,
        capitalGainsDeductionKrw: r.foreignStock.basicDeductionKrw,
        dividendTaxRate: effectiveForeignDividendRate(foreignWithholdingRate(currency)),
        transactionTaxRate: 0,
      };
    case "kr_stock":
      return {
        capitalGainsRate: r.domesticStock.smallShareholderGainTaxRate,
        capitalGainsDeductionKrw: 0,
        dividendTaxRate: r.dividend.totalRate,
        transactionTaxRate: r.transactionTax.kospi,
      };
    case "kr_equity_etf":
      return {
        capitalGainsRate: r.domesticEtf.equityGainTaxRate,
        capitalGainsDeductionKrw: 0,
        dividendTaxRate: r.domesticEtf.distributionTaxRate,
        transactionTaxRate: r.transactionTax.etf,
      };
    case "kr_other_etf":
      return {
        capitalGainsRate: r.domesticEtf.otherGainTaxRate,
        capitalGainsDeductionKrw: 0,
        dividendTaxRate: r.domesticEtf.distributionTaxRate,
        transactionTaxRate: r.transactionTax.etf,
      };
    default:
      return { capitalGainsRate: 0, capitalGainsDeductionKrw: 0, dividendTaxRate: 0, transactionTaxRate: 0 };
  }
}

export const ASSET_KIND_LABEL: Record<AssetKind, string> = {
  foreign: "해외 상장 주식·ETF",
  kr_stock: "국내 상장 주식 (소액주주)",
  kr_equity_etf: "국내 주식형 ETF",
  kr_other_etf: "국내 상장 기타 ETF (해외지수·채권·레버리지 등)",
  untaxed: "세금 없음 (가상자산 등)",
};

export const ASSET_KIND_NOTE: Record<AssetKind, string> = {
  foreign: "매도 차익에서 연 250만원을 뺀 금액에 22%, 배당은 현지에서 15%(미국) 또는 15.315%(일본)를 뗍니다.",
  kr_stock: "매도 차익은 비과세(대주주 제외), 배당 15.4%, 팔 때 증권거래세 0.20%.",
  kr_equity_etf: "매도 차익은 비과세, 분배금 15.4%, 증권거래세 없음.",
  kr_other_etf: "매도 차익과 분배금 모두 배당소득세 15.4%. 공제 없음.",
  untaxed:
    "2026년 귀속분까지 가상자산 매매차익에는 세금이 없습니다. 현행법상 2027년 1월 1일부터 과세될 예정이며, 이를 2029년 1월 1일로 미루는 소득세법 개정안이 2026년 12월 2일 국회 본회의를 통과했다고 보도됐습니다(공포 전, 2026-12-04 확인).",
};

/**
 * 종목 메타데이터로 자산 유형을 짐작한다. 이름 기반 추정이라 틀릴 수 있으므로 화면에서 바꿀 수 있게 한다.
 * 국내 ETF는 이름에 해외지수·채권·레버리지·인버스·선물 낱말이 있으면 "기타 ETF"로 본다.
 */
export function guessAssetKind(meta: { ticker: string; category?: string; currency?: string; name_ko?: string; name?: string }): AssetKind {
  if (meta.category === "crypto") return "untaxed";
  if (meta.currency && meta.currency !== "KRW") return "foreign";
  if (meta.category === "kr_etf") {
    const name = `${meta.name_ko ?? ""} ${meta.name ?? ""}`;
    return /미국|나스닥|S&P|차이나|중국|일본|인도|유로|글로벌|국고채|채권|단기|금리|달러|원유|골드|금현물|레버리지|인버스|선물|2X/i.test(name)
      ? "kr_other_etf"
      : "kr_equity_etf";
  }
  return "kr_stock";
}
