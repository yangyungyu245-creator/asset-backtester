import type { Metadata } from "next";
import { SourceTable } from "@/app/tools/_kr/ui";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";
import { RULES_CHECKED_ON, YOUTH_FUTURE, YOUTH_LEAP, YOUTH_SOURCES } from "@/lib/kr/rules";
import { YouthLeapCalculator } from "./YouthLeapCalculator";

export const metadata: Metadata = {
  title: "청년도약계좌·청년미래적금 계산기 — 만기 수령액과 S&P500 비교",
  description:
    "월 납입액과 소득 구간, 금리를 넣으면 만기 수령액을 원금·이자·정부 기여금·비과세 효과로 나눠 보여 주고, 일반 적금으로 치면 연 몇 %인지, 같은 돈을 S&P500에 매달 넣었던 과거 구간들과 어떻게 다른지 계산합니다.",
  alternates: { canonical: "/tools/youth-leap" },
};

export default function YouthLeapPage() {
  const faq = [
    {
      q: "청년도약계좌에 지금 새로 가입할 수 있나요?",
      a: "아니요. 청년도약계좌는 2025년 12월 31일로 신규 가입이 끝났습니다. 이미 가입한 계좌는 만기(5년)까지 그대로 유지되고 기여금과 비과세도 계속 적용됩니다. 새로 가입할 수 있는 후속 상품은 2026년 6월에 나온 청년미래적금입니다.",
    },
    {
      q: "청년미래적금은 청년도약계좌와 무엇이 다른가요?",
      a: "만기가 5년에서 3년으로 짧아졌고, 월 납입 한도는 70만원에서 50만원으로 줄었습니다. 기여금은 소득 구간별 3~6%에서 일반형 6%·우대형 12%로 바뀌었고, 기본금리는 연 5.0%(3년 고정)입니다. 두 상품을 함께 가질 수는 없습니다.",
    },
    {
      q: "“연 14% 적금 효과”는 금리가 14%라는 뜻인가요?",
      a: "아닙니다. 실제 금리는 5~8%이고, 여기에 정부 기여금과 이자 비과세를 더한 총이익을 “세금을 내는 일반 적금이라면 금리가 몇 %여야 같은 돈을 받는가”로 바꿔 말한 숫자입니다. 이 계산기의 “일반 적금으로 치면”이 같은 방식이며, 금융위원회가 밝힌 13.2~14.4%(일반형), 18.2~19.4%(우대형)가 그대로 나오는지 확인했습니다.",
    },
    {
      q: "중간에 해지하면 어떻게 되나요?",
      a: "일반 중도해지는 정부 기여금과 비과세를 받지 못합니다. 다만 사망·해외이주, 퇴직, 폐업, 장기 치료가 필요한 질병 같은 사유는 특별중도해지로 인정되어 혜택이 유지됩니다(청년도약계좌는 생애 최초 주택 구입, 혼인·출산도 포함). 청년도약계좌는 3년 이상 유지한 뒤 해지하면 비과세와 기여금의 60%를 받을 수 있습니다.",
    },
    {
      q: "적금과 S&P500 중 어느 쪽이 낫나요?",
      a: "이 도구는 답을 정해 주지 않습니다. 적금은 결과가 정해져 있고 원금이 줄지 않습니다. S&P500 적립은 시작 시점에 따라 적금보다 훨씬 많이 남기도 했고 원금보다 줄어들기도 했습니다(1993년 이후 달러 기준 3년 적립 구간의 약 14%, 5년 적립 구간의 약 13%가 원금 손실). 어느 쪽이 더 많았는지는 금리와 가입 유형에 따라 달라지므로 위 계산 결과에서 직접 확인하세요. 돈을 써야 하는 날짜가 정해져 있는지, 중간에 평가액이 줄어도 버틸 수 있는지에 따라 사람마다 답이 다릅니다.",
    },
  ];

  const facts = [
    {
      t: "청년미래적금 — 누가 가입하나",
      items: [
        "만 19~34세(병역 기간은 최대 6년까지 나이에서 뺌)",
        "총급여 7,500만원 이하(종합소득 6,300만원 이하) 또는 연매출 3억원 이하 소상공인",
        "가구 소득이 기준 중위소득의 200% 이하(우대형은 150% 이하)",
        "총급여 6,000만원을 넘으면 기여금 없이 비과세만 적용",
        "직전 3년 중 금융소득종합과세 대상이었다면 가입 불가",
      ],
    },
    {
      t: "청년도약계좌 — 이미 가입했다면",
      items: [
        `월 최대 ${YOUTH_LEAP.monthlyCap / 10000}만원, 만기 5년. 금리는 3년 고정 뒤 해마다 변동`,
        "2025년 1월 납입분부터 기여금 확대: 월 최대 3.3만원(총급여 2,400만원 이하)",
        `가입 2년 뒤 한 번, 적립액의 ${YOUTH_LEAP.partialWithdrawalMaxPct}%까지 부분인출 가능(인출분은 중도해지 금리)`,
        `3년 이상 유지 뒤 해지하면 비과세 + 기여금의 ${YOUTH_LEAP.earlyExitAfter3yContributionSharePct}%`,
        "청년미래적금으로 옮기려면 미래적금 가입 승인 뒤 특별중도해지(모집 기간에만, 도약계좌 만기 뒤에는 불가)",
      ],
    },
    {
      t: "계산에 들어가지 않은 것",
      items: [
        "납입을 쉬거나 금액을 바꾸는 경우(매달 같은 금액으로 계산)",
        "우대금리 조건을 중간에 못 채우는 경우",
        "우대형 유지 조건(중소기업 29개월 이상 재직 등)을 못 채워 일반형으로 바뀌는 경우",
        "청년도약계좌의 2024년 이전 납입분(당시에는 기여금이 더 적었음)",
        "물가 상승 — 모든 금액은 받는 시점의 명목 금액",
      ],
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "청년 적금 계산기", href: "/tools/youth-leap" }]} />

      <div className="rounded-2xl border border-border-strong bg-card px-5 py-4 text-[14px] leading-7 text-primary">
        <p className="font-medium">
          청년도약계좌는 {YOUTH_LEAP.newSignupClosedOn.replace(/-/g, ".")}로 신규 가입이 끝났습니다. 후속 상품은 {YOUTH_FUTURE.name}({YOUTH_FUTURE.launchedOn.slice(0, 4)}년 6월 출시)입니다.
        </p>
        <p className="mt-1 text-[13px] leading-6 text-secondary">
          청년미래적금은 2026년 6월과 10월 두 차례 가입자를 모집했습니다. 다음 모집 일정은 {RULES_CHECKED_ON} 현재 공식 발표를 확인하지 못했습니다. 우대형 기여금을 15%로 올리고 소득 기준을 넓히는 안은 국회
          심의 중이라 이 계산에는 넣지 않았습니다. 가입 전에는 서민금융진흥원(국번 없이 1397)에서 최신 조건을 확인하세요.
        </p>
      </div>

      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Youth savings · Korea only</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          정부가 얹어 주는 적금,
          <br />
          <span className="text-ember">만기</span>에 얼마를 받을까
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          청년미래적금과 청년도약계좌의 만기 수령액을 원금, 이자, 정부 기여금(정부가 납입액에 비례해 얹어 주는 돈), 비과세 효과로 나눠 계산합니다. 일반 적금으로 치면 연 몇 %인지, 같은 돈을 S&amp;P500에 매달
          넣었던 과거 구간들과는 어떻게 달랐는지도 함께 봅니다.
        </p>
      </header>

      <YouthLeapCalculator />

      <section className="grid gap-4 md:grid-cols-3">
        {facts.map((x) => (
          <div key={x.t} className="min-w-0 border-t border-border-strong pt-5">
            <h2 className="text-[17px] font-medium text-primary">{x.t}</h2>
            <ul className="mt-3 grid gap-2 text-[13px] leading-6 text-secondary">
              {x.items.map((s) => (
                <li key={s}>· {s}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-border-strong bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">자주 묻는 질문</h2>
        <FaqBlock items={faq} />
      </section>

      <SourceTable rows={YOUTH_SOURCES} checkedOn={RULES_CHECKED_ON} />

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        이 계산기는 {RULES_CHECKED_ON}에 확인한 제도 값과 단순화한 가정에 따른 참고용 도구이며, 금융상품 가입 권유나 투자 권유가 아닙니다. 과거 수익률이 미래를 보장하지 않습니다. 실제 수령액은 가입 은행의 이자
        계산 방식, 우대금리 충족 여부, 납입 이력, 제도 변경에 따라 달라집니다. 본인의 가입 자격과 기여금은 서민금융진흥원과 가입 은행에서 확인하세요.
      </p>
    </article>
  );
}
