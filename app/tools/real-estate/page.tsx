import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";
import { RE_RULES, RE_SOURCES } from "@/lib/realestate/rules";
import { conversionCap } from "@/lib/realestate/tax";
import { CompareCalculator } from "./CompareCalculator";
import { LoanCalculator } from "./LoanCalculator";

export const metadata: Metadata = {
  title: "전세 vs 월세 vs 매매 계산기 · 대출 상환·DSR 계산기",
  description:
    "매매·전세·월세를 같은 돈으로 시작해 기간 말 순자산으로 비교하고, 집값이 연 몇 % 올라야 매매가 유리한지(손익분기 상승률)를 계산합니다. 취득세·중개보수·재산세·양도세 반영. 원리금균등·원금균등 상환표와 스트레스 DSR 한도 계산 포함.",
  alternates: { canonical: "/tools/real-estate" },
};

const eok = (v: number) => `${(v / 100_000_000).toLocaleString("ko-KR")}억원`;
const p = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;

export default function RealEstateToolPage() {
  const R = RE_RULES;
  const cap = conversionCap(R.conversion);
  const st = R.dsr.stress;

  const ruleRows: { k: string; v: string; note: string }[] = [
    {
      k: "취득세 (1주택 매매)",
      v: `${eok(R.acquisition.lowLimit)} 이하 ${p(R.acquisition.lowRate, 0)} · ${eok(R.acquisition.highLimit)} 초과 ${p(R.acquisition.highRate, 0)}`,
      note: "그 사이는 (매매가(억) × 2/3 − 3)%. 지방교육세(취득세의 10%)와 85㎡ 초과 시 농어촌특별세 0.2% 추가",
    },
    { k: "중개보수 상한 (매매)", v: "2억~9억 0.4% · 9억~12억 0.5% · 12억~15억 0.6% · 15억 이상 0.7%", note: "2억 미만은 0.5~0.6%에 한도액. 상한 안에서 협의, 부가세 별도" },
    { k: "중개보수 상한 (전·월세)", v: "1억~6억 0.3% · 6억~12억 0.4% · 12억~15억 0.5% · 15억 이상 0.6%", note: "월세는 보증금 + 월세 × 100으로 환산" },
    { k: "재산세", v: `과세표준 = 공시가격 × ${p(R.propertyTax.fairMarketRatio, 0)}, 세율 0.1~0.4% 누진`, note: "도시지역분 0.14%, 지방교육세(재산세의 20%) 포함. 1주택 특례는 적용 여부 미확인이라 넣지 않음" },
    {
      k: "양도세 (1세대 1주택)",
      v: `${R.capitalGains.exemptMinHoldYears}년 이상 보유 시 ${eok(R.capitalGains.highPriceThreshold)}까지 비과세`,
      note: "초과분은 차익 × (양도가 − 12억) ÷ 양도가만 과세. 3년 이상 보유·2년 이상 거주 시 장기보유특별공제 연 8%(최대 80%). 세율 6~45% + 지방소득세",
    },
    { k: "전월세 전환율 상한", v: `연 ${p(cap, 2)}`, note: `기준금리 ${p(R.conversion.baseRate, 2)}(${R.conversion.baseRateDate}) + 2%p와 연 10% 중 낮은 값. 계약 중·갱신 때 전환에 적용` },
    { k: "DSR 한도", v: `은행 ${p(R.dsr.bankLimit, 0)} · 2금융권 ${p(R.dsr.nonBankLimit, 0)}`, note: "총대출 1억원 초과 차주에게 적용" },
    {
      k: "스트레스 DSR 가산금리",
      v: `수도권·규제지역 주담대 ${p(st.metroMortgage.rate * st.metroMortgage.baseRatio, 2)}p · 지방 주담대 ${p(st.localMortgage.rate * st.localMortgage.baseRatio, 2)}p`,
      note: `${st.periodLabel} 기준, 변동형일 때. 고정 기간이 길수록 낮아짐. 2027년 이후는 미확인`,
    },
  ];

  const faq = [
    {
      q: "전세·월세·매매를 어떻게 같은 기준으로 비교하나요?",
      a: "세 경우 모두 같은 현금으로 시작해 매달 같은 금액을 주거와 저축에 쓴다고 봅니다. 집이나 보증금에 묶이지 않은 돈과 주거비를 내고 남는 돈은 입력한 투자 수익률로 불어납니다. 기간이 끝나면 집을 팔거나 보증금을 돌려받아 대출을 갚고 남는 순자산을 비교합니다. 이렇게 하면 보증금·자기자본을 다른 곳에 투자했다면 벌었을 돈(기회비용)이 자동으로 반영됩니다.",
    },
    {
      q: "손익분기 집값 상승률이 뭔가요?",
      a: "매매했을 때의 기간 말 순자산이 전세(또는 월세)로 살았을 때와 정확히 같아지는 연 집값 상승률입니다. 실제 상승률이 이 값보다 높으면 매매가, 낮으면 임차가 숫자상 유리합니다. 미래 집값은 알 수 없으므로 '얼마나 올라야 본전인가'를 기준으로 판단할 수 있게 한 값입니다.",
    },
    {
      q: "DSR 40%는 무슨 뜻인가요?",
      a: "모든 대출의 1년 치 원금과 이자를 합한 금액이 연 소득의 40%를 넘지 않게 대출해 준다는 규제입니다(은행 기준, 2금융권 50%). 연 소득 6,000만원이면 연간 원리금이 2,400만원을 넘을 수 없습니다.",
    },
    {
      q: "스트레스 DSR은 실제 이자가 오르는 건가요?",
      a: "아닙니다. 앞으로 금리가 오를 가능성을 감안해 대출 한도를 계산할 때만 실제 금리에 가산금리를 얹습니다. 내는 이자는 그대로지만 빌릴 수 있는 금액이 줄어듭니다. 2026년 하반기에는 수도권·규제지역 주택담보대출에 3.0%p, 그 밖의 지방에는 0.75%p(변동형 기준)가 적용됩니다.",
    },
    {
      q: "원리금균등과 원금균등 중 어느 쪽이 이자가 적은가요?",
      a: "같은 금리·기간이면 원금균등이 총이자가 적습니다. 원금을 처음부터 빨리 갚기 때문입니다. 대신 초기 상환액이 큽니다. 3억원을 연 4%로 30년 빌리면 원리금균등은 매달 약 143만원에 총이자 약 2억 1,561만원, 원금균등은 첫 달 약 183만원에서 시작해 총이자 1억 8,050만원입니다.",
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "부동산 계산기", href: "/tools/real-estate" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Rent vs buy · Mortgage · DSR</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          집값이 <span className="text-ember">몇 %</span> 올라야
          <br />
          사는 게 이득일까
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          매매·전세·월세를 같은 돈으로 시작해 몇 년 뒤 순자산으로 비교합니다. 취득세·중개보수·재산세·양도세와, 보증금을 투자했다면 벌었을 돈까지 넣어 계산합니다. 아래에는 대출
          상환표와 DSR 한도 계산기가 있습니다.
        </p>
        <div className="mt-5 flex flex-wrap gap-2 text-[13px]">
          <a href="#compare" className="rounded-full border border-border-strong px-3 py-1.5 text-secondary transition hover:border-border-strong hover:text-primary">
            전세 vs 월세 vs 매매
          </a>
          <a href="#loan" className="rounded-full border border-border-strong px-3 py-1.5 text-secondary transition hover:border-border-strong hover:text-primary">
            대출 상환·DSR
          </a>
          <a href="#rules" className="rounded-full border border-border-strong px-3 py-1.5 text-secondary transition hover:border-border-strong hover:text-primary">
            적용한 제도 값
          </a>
        </div>
      </header>

      <section id="compare" className="scroll-mt-24">
        <CompareCalculator />
      </section>

      <section id="loan" className="grid scroll-mt-24 gap-6">
        <div className="max-w-3xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Mortgage calculator · DSR</p>
          <h2 className="mt-4 text-[26px] font-medium leading-[1.2] tracking-[-0.03em] text-primary sm:text-[32px]">매달 얼마를 갚고, 얼마까지 빌릴 수 있나</h2>
          <p className="mt-3 text-[15px] leading-7 text-secondary">
            상환 방식별 월 상환액과 총이자, 금리가 1%p 오를 때의 변화, 그리고 DSR(총부채원리금상환비율: 연 소득에서 대출 원리금이 차지하는 비율) 규제 안에서 빌릴 수 있는 최대
            금액을 계산합니다.
          </p>
        </div>
        <LoanCalculator />
      </section>

      <section id="rules" className="min-w-0 scroll-mt-24 rounded-none border border-border-strong bg-card p-5 sm:p-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Rules applied · {R.year}</p>
        <h2 className="mt-3 text-[22px] font-medium tracking-[-0.02em] text-primary sm:text-[26px]">이 계산기에 넣은 제도 값</h2>
        <p className="mt-3 max-w-3xl text-[14px] leading-7 text-secondary">
          {R.asOf}에 확인한 {R.year}년 기준입니다. 2026년 8월 정부가 발표한 세제개편안(양도세 장기보유특별공제를 거주 중심으로 개편 등, 2027년 이후 양도분)은 국회 통과 여부를
          확인하지 못해 반영하지 않았습니다.
        </p>
        <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
          {ruleRows.map((x) => (
            <div key={x.k} className="grid gap-1 bg-card px-4 py-3 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
              <dt className="text-secondary">{x.k}</dt>
              <dd className="min-w-0">
                <span className="font-medium tabular-nums text-primary">{x.v}</span>
                <span className="mt-0.5 block text-[12px] leading-5 text-secondary">{x.note}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[12px] leading-5 text-secondary">
          단순화한 부분: 다주택·법인 취득세 중과와 양도세 중과, 생애최초·출산 취득세 감면, 일시적 2주택, 조정대상지역 거주 요건 판정, 장기보유특별공제의 세부 예외, 재산세 세부담
          상한과 1주택 특례, 종합부동산세는 계산하지 않습니다. 실제 세액은 세무사나 국세청·위택스에서 확인해 주세요.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">REITs · Indirect</p>
          <h2 className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-primary">부동산에 간접 투자하는 방법</h2>
          <p className="mt-3 text-[14px] leading-7 text-secondary">
            리츠(REITs)는 여러 사람의 돈을 모아 건물에 투자하고 임대료를 배당으로 나눠 주는 회사입니다. 주식처럼 사고팔 수 있어 적은 돈으로 부동산에 투자할 수 있지만, 가격은
            주식처럼 흔들리고 금리에 민감합니다. 이 사이트에는 미국 부동산 섹터 ETF 한 종목의 과거 데이터가 있습니다.
          </p>
          <Link
            href="/stocks/xlre"
            className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-border-strong px-4 py-3 text-[14px] text-primary transition hover:border-border-strong hover:bg-card-subtle"
          >
            <span className="min-w-0 truncate">
              XLRE · 부동산 섹터 ETF <span className="text-secondary">(S&amp;P500 안의 리츠·부동산 기업)</span>
            </span>
            <span aria-hidden>↗</span>
          </Link>
          <p className="mt-3 text-[12px] leading-5 text-secondary">리얼티인컴(O), 뱅가드 리츠 ETF(VNQ), 국내 상장 리츠는 아직 데이터에 없습니다.</p>
        </div>
        <div className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Not included</p>
          <h2 className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-primary">실제 아파트 가격 데이터는 아직 없습니다</h2>
          <p className="mt-3 text-[14px] leading-7 text-secondary">
            이 계산기의 집값 상승률은 직접 넣는 가정입니다. 지역별 실거래가와 가격지수(국토교통부 실거래가 공개시스템, 한국부동산원 통계)는 공공데이터 이용 신청이 필요해 아직
            연결하지 못했습니다. 과거 상승률은{" "}
            <a href="https://www.reb.or.kr/r-one/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-primary">
              한국부동산원 부동산통계정보
            </a>
            나{" "}
            <a href="https://rt.molit.go.kr/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-primary">
              국토교통부 실거래가 공개시스템
            </a>
            에서 확인해 넣어 주세요.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-border-strong bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">자주 묻는 질문</h2>
        <FaqBlock items={faq} />
      </section>

      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-border-strong bg-card p-6 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="font-semibold text-primary">투자 수익률 가정이 현실적인지 과거 데이터로 확인해 보세요</p>
          <p className="mt-1 text-sm text-secondary">보증금을 굴렸을 때의 수익률은 결과를 크게 바꿉니다. 실제 자산의 과거 연평균 수익률과 낙폭을 볼 수 있습니다.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href="/tools/bond" className="rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium text-primary transition hover:bg-card-subtle">
            채권 계산기
          </Link>
          <Link href="/advanced/dates" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-page transition hover:opacity-85">
            백테스트 하기 →
          </Link>
        </div>
      </div>

      <div className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        <p>
          과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다. 이 계산기는 단순화한 가정에 따른 참고용 도구로, 세무·대출 상담을 대신하지 않습니다. 집값과 투자 수익률이 해마다
          일정하다고 가정하지만 실제로는 크게 흔들리며, 집에 사는 편익·이사 부담·주거 안정성처럼 숫자로 잡히지 않는 요소는 담지 못합니다. 제도 값은 {R.asOf}에 확인한 {R.year}년
          기준이고 시·도 조례와 개인 사정에 따라 다를 수 있습니다.
        </p>
        <p className="mt-2">
          출처:{" "}
          {RE_SOURCES.map((s, i) => (
            <span key={s.url}>
              {i > 0 ? " · " : ""}
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-primary">
                {s.label}
              </a>
            </span>
          ))}
        </p>
      </div>
    </article>
  );
}
