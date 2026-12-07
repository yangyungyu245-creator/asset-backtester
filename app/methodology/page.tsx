import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/seo/SeoBits";
import { allTickers, dataEnd, koDate } from "@/lib/seo/data";
import { KR_TAX_RULES, RULES_CHECKED_ON, RULES_TAX_YEAR } from "@/lib/tax/rules";

export const metadata: Metadata = {
  title: "계산 방법과 한계 — 데이터 출처, 수익률·낙폭 계산식, 세후 가정",
  description:
    "파이어족(FIREZOK)의 모든 숫자가 어떤 데이터와 계산식에서 나오는지, 그리고 무엇을 반영하지 못하는지 적은 문서입니다. 수정주가, 연환산 수익률, 최대 낙폭, 적립식, 세후·원화 계산의 가정과 알려진 한계.",
  alternates: { canonical: "/methodology" },
};

const TOC = [
  { id: "data", t: "데이터 출처와 갱신" },
  { id: "adjusted", t: "수정주가란" },
  { id: "returns", t: "수익률·연환산·최대 낙폭" },
  { id: "dca", t: "적립식" },
  { id: "portfolio", t: "전략과 백테스트" },
  { id: "aftertax", t: "세후·원화 계산" },
  { id: "limits", t: "알려진 한계" },
  { id: "checks", t: "검증" },
];

function Sec({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="min-w-0 scroll-mt-24 border-t border-border-strong pt-8">
      <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">{eyebrow}</p>
      <h2 className="mt-3 text-[26px] font-medium tracking-[-0.03em] text-primary sm:text-[32px]">{title}</h2>
      <div className="mt-5 grid min-w-0 gap-4 text-[15px] leading-7 text-secondary">{children}</div>
    </section>
  );
}

function Formula({ children }: { children: ReactNode }) {
  return <pre className="min-w-0 overflow-x-auto rounded-xl bg-card-subtle px-4 py-3 text-[13px] leading-6 tabular-nums text-primary">{children}</pre>;
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="grid min-w-0 gap-2">
      {items.map((x, i) => (
        <li key={i} className="flex min-w-0 gap-2.5">
          <span aria-hidden className="mt-[11px] h-1 w-1 shrink-0 rounded-[999px] bg-secondary" />
          <span className="min-w-0">{x}</span>
        </li>
      ))}
    </ul>
  );
}

const B = ({ children }: { children: ReactNode }) => <span className="font-medium text-primary">{children}</span>;
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
const man = (v: number) => `${(v / 10_000).toLocaleString("ko-KR")}만원`;

export default function MethodologyPage() {
  const count = allTickers().length;
  const r = KR_TAX_RULES;

  return (
    <article className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-12 py-2 sm:py-6">
      <div>
        <Breadcrumbs items={[{ name: "계산 방법과 한계", href: "/methodology" }]} />
        <header>
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Methodology</p>
          <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[44px]">
            숫자가 <span className="text-ember">어디서</span> 오는지
          </h1>
          <p className="mt-5 text-[15px] leading-7 text-secondary">
            이 사이트의 숫자가 어떤 데이터에서, 어떤 식으로 계산되는지 적었습니다. 계산하지 못하는 것과 틀릴 수 있는 지점도 함께 적었습니다. 현재 {count}개 종목,
            데이터 기준일 {koDate(dataEnd)}.
          </p>
        </header>
        <nav aria-label="목차" className="mt-8 flex flex-wrap gap-1.5">
          {TOC.map((x, i) => (
            <a key={x.id} href={`#${x.id}`} className="rounded-full border border-border-strong px-3 py-1.5 text-[12px] text-secondary transition hover:text-primary">
              <span className="tabular-nums">{String(i + 1).padStart(2, "0")}</span> {x.t}
            </a>
          ))}
        </nav>
      </div>

      <Sec id="data" eyebrow="01 · Data" title="데이터 출처와 갱신">
        <p>
          가격·배당·환율은 모두 <B>Yahoo Finance</B>에서 받습니다. 공개 라이브러리 yfinance로 종목마다 상장 이후 전체 기간의 일별 <B>수정종가(Adj Close)</B>와 배당 내역을
          내려받아 정적 파일로 저장합니다. 거래소나 유료 데이터 업체의 공식 데이터가 아닙니다.
        </p>
        <List
          items={[
            <>
              <B>갱신 주기</B> — 매주 월요일 03:00(한국 시간)에 자동으로 전 종목을 처음부터 다시 받습니다. 주중에는 갱신하지 않으므로 화면의 마지막 날짜는 최대 일주일쯤
              늦을 수 있습니다. 모든 화면에 데이터 기준일을 적습니다.
            </>,
            <>
              <B>저장 정밀도</B> — 달러·엔 가격은 소수 둘째 자리, 원화 가격은 정수, 배당은 소수 넷째 자리로 반올림해 저장합니다.
            </>,
            <>
              <B>환율</B> — 달러/원(KRW=X), 엔/원, 유로/원의 일별 값. 달러/원과 엔/원은 2003년 12월 1일부터 있습니다. 은행 고시 환율이나 매매기준율이 아니라 야후가
              제공하는 시세입니다.
            </>,
            <>
              <B>전체를 다시 받는다는 것의 의미</B> — 야후가 과거 수정종가를 다시 계산하면(새 배당·분할이 생길 때마다 그렇습니다) 이 사이트의 과거 숫자도 다음 갱신 때 함께
              바뀝니다. 지난주에 본 수익률과 소수점 아래가 다를 수 있습니다.
            </>,
            <>
              <B>실적 데이터</B> — 미국 종목의 분기 실적은 별도로 SEC EDGAR 공시에서 받습니다. 받지 못한 주에는 지난주 값이 남습니다.
            </>,
          ]}
        />
      </Sec>

      <Sec id="adjusted" eyebrow="02 · Adjusted close" title="수정주가란">
        <p>
          수정주가는 <B>배당과 액면분할을 반영해 과거 가격을 다시 쓴 값</B>입니다. 배당을 받는 날마다 그 배당으로 같은 주식을 더 샀다고 가정한 것과 같아서, 두 날짜의
          수정주가 비율이 곧 &quot;배당을 재투자한 총수익&quot;이 됩니다.
        </p>
        <Formula>{`배당락 전날까지의 모든 과거 가격 × (1 − 주당 배당 ÷ 배당락 전날 종가)`}</Formula>
        <List
          items={[
            "그래서 화면의 과거 가격은 그날 실제로 거래된 가격과 다릅니다. 오래된 날짜일수록 실제보다 낮게 보입니다.",
            "배당은 세금 없이, 수수료 없이, 배당락일에 전액 재투자된 것으로 계산됩니다. 실제 투자자는 배당세를 떼인 뒤 며칠 늦게 받습니다.",
            "이 사이트의 모든 수익률은 따로 적지 않는 한 이 수정주가 기준, 즉 세전·비용 0·배당 재투자입니다.",
          ]}
        />
      </Sec>

      <Sec id="returns" eyebrow="03 · Returns" title="수익률·연환산·최대 낙폭">
        <p>종목·ETF 페이지와 순위표의 1·3·5·10년 지표는 아래 식으로 미리 계산해 둡니다.</p>
        <Formula>{`기간 시작일  = 마지막 거래일에서 N × 365.25일 전, 그날 이후 첫 거래일
총수익률     = 마지막 수정종가 ÷ 시작일 수정종가 − 1
연환산(CAGR) = (1 + 총수익률) ^ (1 ÷ 실제 경과 연수) − 1
최대 낙폭    = 기간 중 (그날 종가 ÷ 그때까지의 최고 종가 − 1)의 최솟값
변동성       = 일별 로그수익률의 표준편차 × √(연간 관측 횟수)`}</Formula>
        <List
          items={[
            "상장이 기간 시작일보다 2주 넘게 늦은 종목은 그 기간의 지표를 계산하지 않습니다. 짧은 기록을 긴 기간처럼 보이게 하지 않기 위해서입니다.",
            "경과 연수는 달력상 날짜 차이를 365.25로 나눈 값입니다.",
            "최대 낙폭은 종가 기준입니다. 장중에 더 깊이 내려갔던 순간은 잡히지 않습니다.",
            "변동성의 연간 관측 횟수는 252로 고정하지 않고 실제 거래일 수로 계산합니다. 가상자산은 1년 내내 거래되기 때문입니다.",
            <>
              기본은 <B>각 종목의 거래 통화 기준</B>입니다. 달러·엔 종목은 원화 환산 총수익률도 함께 계산합니다: (마지막 가격 × 마지막 날 환율) ÷ (시작 가격 × 시작일 환율) − 1.
              환율은 그날 또는 그 직전의 가장 최근 값을 씁니다.
            </>,
            "연도별 수익률은 전년도 마지막 종가에서 그해 마지막 종가까지입니다. 올해 값은 연초부터 데이터 기준일까지입니다.",
          ]}
        />
      </Sec>

      <Sec id="dca" eyebrow="04 · Monthly investing" title="적립식">
        <p>
          종목·ETF 페이지의 적립식(매달 같은 금액을 넣는 방식)은 <B>매달 마지막 거래일</B>에 같은 금액으로 수정종가에 산다고 계산합니다. 최근 N×12개 달에 한 번씩 사고
          데이터 기준일 종가로 평가하므로 10년이면 120번입니다. 기준일이 속한 달에는 사지 않습니다. 소수점 주식을 살 수 있다고 가정합니다.
        </p>
        <Formula>{`보유 수량  = Σ (매달 넣은 돈 ÷ 그날 수정종가)
원금 대비 수익률 = 보유 수량 × 마지막 수정종가 ÷ 넣은 돈 합계 − 1`}</Formula>
        <List
          items={[
            "종목 페이지의 적립식 수익률은 '원금 대비 몇 % 늘었나'이고 연환산이 아닙니다. 돈이 들어간 시점이 제각각이라 같은 기간의 거치식 수익률과 직접 비교하면 안 됩니다.",
            "종목 페이지 위쪽 타일, 기간별 표, 적립식 계산기는 모두 이 규칙 하나로 계산하므로 같은 기간이면 같은 숫자가 나옵니다. 매 빌드마다 전 종목에서 둘이 같은지 자동으로 확인합니다.",
            "원화 기준 적립식은 매달 같은 원화 금액을 그날 환율로 바꿔 산 것으로 계산합니다. 화면에는 '원화 환산'이라고 따로 적습니다.",
            "세후 계산기처럼 매달 첫 거래일에 사는 것으로 계산하는 도구도 있습니다. 그런 화면은 각자 적어 둔 가정을 따릅니다.",
            <>
              세후·원화 계산기는 적립식의 연환산을 <B>금액가중 수익률(IRR)</B>로 계산합니다. 넣은 돈 각각이 실제로 굴러간 기간을 반영해, &quot;모든 납입금에 똑같이 적용했을 때
              최종 금액이 나오는 연 수익률&quot;을 찾는 방식입니다.
            </>,
          ]}
        />
      </Sec>

      <Sec id="portfolio" eyebrow="05 · Strategies & backtest" title="전략과 백테스트">
        <p>
          <B>전략 비교</B>(고정 비중 포트폴리오)는 최근 10년의 월말 종가 121개로 계산합니다.
        </p>
        <List
          items={[
            "매수 후 보유: 처음에 정한 비중대로 사서 그대로 둡니다. 연 1회 리밸런싱(12개월마다 원래 비중으로 되돌리기) 결과도 함께 냅니다. 리밸런싱의 매매 비용과 세금은 0입니다.",
            "최대 낙폭은 월말 값만으로 재므로 일별로 잰 낙폭보다 얕게 나옵니다. 달 중간의 급락은 잡히지 않습니다.",
            "여러 통화의 종목이 섞여도 환율을 적용하지 않고 각 종목의 거래 통화 기준 수익률을 그대로 비중대로 더합니다. 원화 투자자가 실제로 겪는 결과와 다릅니다.",
          ]}
        />
        <p>
          <B>백테스트</B>(직접 만드는 시뮬레이션)는 원화 금액을 넣어 브라우저에서 계산합니다.
        </p>
        <List
          items={[
            "넣는 날 또는 그 뒤 첫 거래일의 수정종가로 삽니다. 환율 적용을 켜면 그날의 환율(없으면 직전 값)로 환산합니다.",
            "환율 데이터가 시작되기 전(2003년 12월 이전)의 날짜에는 가장 오래된 환율을 대신 쓰고 경고를 띄웁니다. 그 구간의 원화 결과는 정확하지 않습니다.",
            "리밸런싱은 월말에 비용 없이 이뤄집니다. 평가액은 월말마다 기록합니다.",
            <>
              결과 화면의 연환산은 <B>(최종 금액 ÷ 넣은 돈 합계) ^ (1 ÷ 경과 연수) − 1</B>입니다. 거치식에서는 CAGR과 같지만, 적립식에서는 나중에 넣은 돈도 처음부터 있었던
              것처럼 취급하므로 실제 굴러간 속도(IRR)보다 낮게 나옵니다.
            </>,
            "최대 낙폭은 월말 평가액(그동안 넣은 돈 포함)으로 잽니다. 적립 중에는 새로 들어온 돈이 하락을 가려 낙폭이 실제보다 얕게 보입니다.",
            "물가 반영 옵션은 실제 물가 지수가 아니라 연 2% 고정값으로 나눕니다.",
            "미래 구간 예측은 예측이 아니라 가정입니다. 각 종목의 최근 5년 연환산 수익률을 비중대로 평균해 매달 같은 속도로 불어난다고 둡니다. 과거 5년이 반복된다는 보장은 없습니다.",
          ]}
        />
      </Sec>

      <Sec id="aftertax" eyebrow="06 · After-tax, in KRW" title="세후·원화 계산">
        <p>
          <Link href="/lab/after-tax" className="font-medium text-primary underline decoration-border-strong underline-offset-4">
            세후·원화 수익률 계산기
          </Link>
          는 같은 가격 데이터로 세 줄을 만듭니다. (a) 현지 통화 세전, (b) 원화 세전, (c) 원화 세후. 세금 규칙은 {RULES_TAX_YEAR}년 귀속 기준이며 {RULES_CHECKED_ON}에
          확인했습니다. 모든 세율·공제는 화면에서 바꿀 수 있습니다.
        </p>
        <Formula>{`살 때    현지 통화 금액 = 넣은 원화 ÷ (그날 환율 × (1 + 환전 스프레드))
         수량 = 현지 통화 금액 × (1 − 수수료율) ÷ 수정종가
배당락일 수량 × (1 − 배당세율 × 배당수익률)
팔 때    판 금액   = 수량 × 수정종가 × 매도일 환율
         차익      = 판 금액 − 매도 수수료 − 증권거래세 − 산 금액
         세금      = max(0, 차익 − 공제) × 세율
         손에 쥐는 돈 = (판 금액 − 매도 수수료) × (1 − 환전 스프레드) − 증권거래세 − 세금`}</Formula>
        <List
          items={[
            <>
              <B>해외 상장 주식·ETF</B> — 차익에서 연 {man(r.foreignStock.basicDeductionKrw)}을 뺀 금액에 {pct(r.foreignStock.totalRate, 0)}(양도소득세{" "}
              {pct(r.foreignStock.incomeTaxRate, 0)} + 지방소득세). 차익은 살 때와 팔 때를 각각 그날 환율로 원화 환산해 구하므로 환율로 생긴 이익에도 세금이 붙습니다. 배당은
              미국 원천징수 {pct(r.foreignDividend.usWithholdingRate, 0)}로 끝난다고 봅니다(국내 원천징수율 {pct(r.dividend.incomeTaxRate, 0)}보다 높아 국내 추가 징수 없음). 일본 상장
              종목은 일본 원천징수 {pct(r.foreignDividend.jpWithholdingRate, 3)}를 넣습니다(한·일 조세조약 한도는 15%이나 신고서를 낸 경우에만 적용되고, 국내 증권사의 실제
              징수율은 확인하지 못했습니다).
            </>,
            <>
              <B>국내 상장 주식</B> — 소액주주의 장내 매매차익은 비과세. 배당 {pct(r.dividend.totalRate)}, 팔 때 증권거래세 {pct(r.transactionTax.kospi, 2)}(2026년부터 코스피는
              거래세 0.05% + 농어촌특별세 0.15%, 코스닥은 0.20%).
            </>,
            <>
              <B>국내 주식형 ETF</B> — 매매차익 비과세, 분배금 {pct(r.domesticEtf.distributionTaxRate)}, 증권거래세 없음.
            </>,
            <>
              <B>국내 상장 기타 ETF</B>(해외지수·채권·원자재·레버리지·인버스) — 매매차익과 분배금 모두 배당소득세 {pct(r.domesticEtf.otherGainTaxRate)}, 공제 없음. 법은 &quot;실제
              차익&quot;과 &quot;과표기준가 증가분&quot; 중 적은 쪽에 과세하지만 과표기준가 데이터가 없어 실제 차익 전체에 과세합니다. 세금을 실제보다 크게 잡는 쪽입니다.
            </>,
            <>
              <B>가상자산</B> — {RULES_TAX_YEAR}년 귀속분까지 과세가 없어 세금 0으로 둡니다. 현행법상 2027년 1월 1일부터 과세될 예정이며, 이를 2029년 1월 1일로 미루는
              소득세법 개정안이 2026년 12월 2일 국회 본회의를 통과했다고 보도됐습니다(공포 전, {RULES_CHECKED_ON} 확인). 가격은 달러 시세에
              환율을 곱한 값이라 국내 거래소 가격(이른바 김치 프리미엄)과 다릅니다.
            </>,
          ]}
        />
        <p>
          <B>배당세는 근사입니다.</B> 수정주가에는 배당이 세전으로 이미 재투자돼 있어 세금을 직접 뗄 수 없습니다. 그래서 배당 내역(배당락일, 주당 배당)으로 수정주가를
          뒤에서부터 되짚어 배당락일마다의 배당수익률을 복원하고, 그날 보유 수량을 (1 − 세율 × 배당수익률)배로 줄입니다. 세금만큼 재투자가 줄어든 것과 같은 효과입니다.
          세후 배당 재투자분은 산 금액(취득가액)에 더합니다.
        </p>
        <List
          items={[
            "수익 분해(가격 → 환율 → 비용 → 세금)는 이 순서로 하나씩 켜 가며 최종 금액의 차이를 잰 것입니다. 네 칸의 합은 정확히 최종 손익과 같지만, 순서를 바꾸면 각 칸의 크기가 조금 달라집니다. 환율 칸에는 '가격이 오른 만큼에 붙은 환율 효과'가 함께 들어 있습니다.",
            "(a) 현지 통화 줄은 적립식일 때 시작일 환율로 바꾼 같은 현지 통화 금액을 매달 넣는 것으로 계산합니다.",
            "최대 낙폭은 새로 들어온 돈의 효과를 뺀 시간가중 지수로 잽니다. 세후 줄은 '그날 전부 팔았다면 손에 쥐는 돈' 기준이라, 가격이 내리면 낼 세금도 줄어 세전보다 얕게 나올 수 있습니다.",
            "세금은 기간 말 한 번의 매도에 한 번 계산합니다. 공제도 한 번입니다. 해마다 공제 한도만큼 나눠 파는 방법, 손실 종목과의 손익통산은 반영하지 않습니다.",
            "현재의 세법을 과거 전 기간에 똑같이 적용합니다. 과거의 실제 세율·거래세율은 지금과 달랐습니다.",
            `금융소득종합과세(이자·배당 연 ${man(r.comprehensive.thresholdKrw)} 초과), 대주주 과세, 연금저축·IRP·ISA 계좌, 건강보험료 영향은 계산하지 않습니다. 2026년부터 시행된 고배당기업 배당소득 분리과세는 2,000만원 이하 구간의 세율이 기존 원천징수와 같아 결과에 영향이 없습니다.`,
            "세금 납부 시점(해외 주식은 다음 해 5월)의 시간 가치는 무시합니다. 매매 수수료는 배당 재투자에는 붙이지 않습니다.",
          ]}
        />
      </Sec>

      <Sec id="limits" eyebrow="07 · Known limitations" title="알려진 한계">
        <List
          items={[
            <>
              <B>생존 편향</B> — 목록에는 지금 상장돼 거래되는 종목만 있습니다. 상장폐지되거나 합병으로 사라진 종목은 없습니다. &quot;10년 전에 이 종목들 중 골랐다면&quot;의
              결과는, 10년 전에 실제로 고를 수 있었던 종목 전체의 결과보다 좋게 나옵니다. 순위표와 평균값을 읽을 때 특히 주의해야 합니다.
            </>,
            <>
              <B>종목 선정</B> — 종목 목록은 사람이 골랐고 이용자 요청으로 늘어납니다. 시장 전체를 대표하는 표본이 아닙니다.
            </>,
            <>
              <B>야후 데이터의 오류 가능성</B> — 분할·배당 조정이 빠지거나 늦게 반영되는 일, 배당 내역 누락, 특정 일자의 잘못된 가격이 있을 수 있습니다. 하루 ±60%를 넘는
              급변은 빌드 때 경고로 잡습니다. 원본과 대조해 검증한 데이터가 아닙니다. 수집 단계에서 두 가지만 자동으로 고칩니다. 야후의 수정주가가 0 이하로 나오는
              구간은 통째로 뺍니다(SK하이닉스는 2003년 감자 이전 구간이 음수로 나와 2002년 12월 27일부터만 씁니다). 하루 만에 2.5배 넘게 움직였다가 다음 날 원래 수준으로
              돌아온 값은 입력 오류로 보고 전날 가격으로 바꿉니다. 고친 종목은 데이터 파일의 <code>data_quality</code> 항목에 기록됩니다. 분할이 반영되지 않은 구간처럼
              이 규칙으로 잡히지 않는 오류는 남아 있을 수 있습니다.
            </>,
            <>
              <B>반올림</B> — 가격은 유효숫자 6자리로 저장합니다(2026년 12월 이전에는 소수 둘째 자리로 저장해, 수정주가가 1달러 아래로 내려가는 오래된 구간에서 0.00이
              되거나 오차가 ±10%를 넘는 문제가 있었습니다). 지금은 가격 크기와 상관없이 상대 오차가 100만분의 1 수준입니다.
            </>,
            <>
              <B>환율 데이터 시작일</B> — 달러/원과 엔/원은 2003년 12월 1일부터입니다. 그 이전 기간의 원화 환산은 할 수 없거나(세후 계산기는 시작일을 옮깁니다) 가장 오래된
              환율로 대신합니다(백테스트). 환율은 야후 시세이고 실제 환전에 적용되는 은행·증권사 환율과 다릅니다.
            </>,
            <>
              <B>거래 가능성</B> — 종가에, 원하는 금액만큼, 소수점 수량으로 살 수 있다고 가정합니다. 호가 차이, 체결 지연, 거래 정지, 최소 주문 단위는 반영하지 않습니다.
              한국과 미국의 거래일·시차 차이도 무시합니다.
            </>,
            <>
              <B>세금</B> — 세후·원화 계산기 밖의 모든 숫자는 세금·수수료·환전 비용이 0입니다. 계산기 안의 세금도 위에 적은 근사와 단순화를 거친 값입니다.
            </>,
            <>
              <B>ETF 보수</B> — 운용보수는 ETF 가격에 이미 녹아 있어 따로 빼지 않습니다. 개별 주식으로 만든 포트폴리오와 비교할 때 이 차이를 기억해야 합니다.
            </>,
            <>
              <B>과거와 미래</B> — 최근 10년은 미국 대형 기술주에 유난히 좋았던 시기입니다. 이 구간의 수익률을 장기 기대 수익률로 쓰면 지나치게 낙관적인 계획이 됩니다.
            </>,
          ]}
        />
      </Sec>

      <Sec id="checks" eyebrow="08 · Verification" title="검증">
        <List
          items={[
            "미리 계산한 지표는 빌드할 때마다 다른 방식의 코드로 원본 가격에서 다시 계산해 비교합니다(총수익률·연환산·최대 낙폭). 어긋나면 배포가 중단됩니다.",
            "세후·원화 엔진은 손으로 답을 알 수 있는 인공 시계열(가격 2배·환율 +10%·세율 22%·공제 250만원 등)에서 기대값과 일치하는지 확인하는 스크립트가 있습니다. 실제 QQQ 10년 데이터의 현지 통화·원화 총수익률이 사이트의 기존 지표와 일치하는지도 함께 확인합니다.",
            "이 검증들은 '계산식이 코드에 적힌 대로 돌아가는지'를 확인할 뿐, 원본 데이터가 옳은지는 확인하지 못합니다.",
          ]}
        />
        <p>
          숫자가 이상해 보이면{" "}
          <Link href="/board" className="font-medium text-primary underline decoration-border-strong underline-offset-4">
            게시판
          </Link>
          에 알려 주세요. 종목, 기간, 기대한 값과 화면의 값을 적어 주시면 확인합니다.
        </p>
      </Sec>

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다. 이 사이트는 과거 데이터를 계산해 보여 주는 도구이고, 세금 관련 내용은 세무 상담이 아닙니다. 데이터
        기준일 {koDate(dataEnd)} · 출처 Yahoo Finance · 세금 규칙 확인일 {RULES_CHECKED_ON}.
      </p>
    </article>
  );
}
