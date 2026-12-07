import type { Metadata } from "next";
import { SourceTable } from "@/app/tools/_kr/ui";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";
import { RULES_CHECKED_ON, TAX_SOURCES } from "@/lib/kr/rules";
import { TaxAccountsCalculator } from "./TaxAccountsCalculator";

export const metadata: Metadata = {
  title: "절세 계좌 비교 계산기 — 일반 계좌 vs ISA vs 연금저축 vs IRP",
  description:
    "같은 돈을 일반 계좌, ISA, 연금저축, IRP에 넣었을 때 세후 금액이 얼마나 다른지 계산합니다. 세액공제 환급금, 연금 수령 방식, 돈이 묶이는 기간과 중도 인출 불이익까지 한 화면에서 비교하고, 연말정산 환급액도 거꾸로 계산합니다.",
  alternates: { canonical: "/tools/tax-accounts" },
};

export default function TaxAccountsPage() {
  const faq = [
    {
      q: "세액공제와 비과세는 어떻게 다른가요?",
      a: "세액공제는 넣은 돈의 일정 비율(13.2% 또는 16.5%)을 그해 세금에서 바로 돌려받는 것이고(연금저축·IRP), 비과세·분리과세는 불어난 수익에 붙는 세금을 없애거나 낮춰 주는 것입니다(ISA). 연금계좌는 대신 나중에 꺼낼 때 연금소득세(3.3~5.5%)를 냅니다.",
    },
    {
      q: "연금계좌는 왜 “묶이는 돈”이라고 하나요?",
      a: "만 55세가 되고 가입 5년이 지나야 연금으로 받을 수 있기 때문입니다. 그 전에 꺼내면 세액공제를 받았던 원금과 수익 전체에 16.5%를 냅니다. 총급여 5,500만원을 넘는 사람은 13.2%를 돌려받고 16.5%를 내게 되어, 중도 해지하면 원금 기준으로도 손해입니다.",
    },
    {
      q: "ISA는 3년만 지나면 자유로운가요?",
      a: "의무 가입 기간 3년이 지나면 해지해도 비과세(200만원 또는 400만원)와 9.9% 분리과세가 적용됩니다. 그 전에도 넣은 원금까지는 꺼낼 수 있지만, 계좌를 해지하면 혜택 없이 15.4%가 과세됩니다.",
    },
    {
      q: "국내 주식만 하는데 ISA가 의미가 있나요?",
      a: "국내 상장 주식의 매매차익은 일반 계좌에서도 세금이 없어서(대주주 제외) 차이가 배당에서만 생깁니다. 투자 대상을 “국내 주식”으로 바꾸면 계좌 간 차이가 크게 줄어드는 것을 볼 수 있습니다.",
    },
    {
      q: "연금을 1년에 1,500만원 넘게 받으면 어떻게 되나요?",
      a: "사적연금(연금저축·IRP에서 받는 돈 중 과세 대상) 합계가 연 1,500만원을 넘으면 저율 과세로 끝나지 않고, 다른 소득과 합쳐 종합과세하거나 전체 금액에 16.5% 분리과세하는 것 중 하나를 골라야 합니다. 이 계산기는 16.5% 분리과세로 계산하고 해당 사실을 표시합니다.",
    },
  ];

  const notes = [
    {
      t: "이 계산이 가정하는 것",
      items: [
        "해마다 같은 수익률, 매년 초 같은 금액 납입",
        "중간에 사고팔지 않고 마지막에 한 번에 정리",
        "계좌 한도를 넘는 돈은 일반 계좌에 투자",
        "환급금은 다음 해 초에 받아 일반 계좌에 재투자",
        "연금은 정한 기간에 걸쳐 매년 “남은 돈 ÷ 남은 햇수”만큼 수령",
      ],
    },
    {
      t: "넣지 않은 것",
      items: [
        "금융소득종합과세(연 2,000만원 초과)의 누진세율 — 경고만 표시",
        "건강보험료(지역가입자·피부양자 자격에 미치는 영향)",
        "증권거래세, 매매 수수료, 환전 비용, 계좌 수수료",
        "국내 상장 해외 ETF 분배금에서 먼저 떼이는 외국 세금(2025년부터 계좌 안에서도 일부 원천징수)",
        "국민연금 등 다른 연금소득, 퇴직금, 물가 상승",
      ],
    },
    {
      t: "아직 확정되지 않은 변화",
      items: [
        "국내 주식 등에만 투자하는 “생산적 금융 ISA” 신설(이자·배당 전액 비과세) — 2026년 세제개편안, 국회 심의 중",
        "만 15~34세 청년의 IRP 납입액 공제율 15% 일괄 적용 — 같은 개편안",
        "일반 ISA는 2026년 현행 유지(납입 한도 이월 폐지·5년 제한 안은 정부안에서 빠짐)",
        "확정되면 위 “제도 값 바꾸기”에서 숫자를 고쳐 계산할 수 있습니다",
      ],
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "절세 계좌 비교", href: "/tools/tax-accounts" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Tax-advantaged accounts · Korea only</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          같은 돈, 다른 계좌.
          <br />
          <span className="text-ember">세금</span>을 내고 나면 얼마일까
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          일반 계좌, ISA(개인종합자산관리계좌), 연금저축, IRP(개인형 퇴직연금)에 같은 돈을 넣었을 때의 세후 금액을 나란히 계산합니다. 수익만 보면 오해하기 쉬워서, 계좌마다 돈이 묶이는 기간과 중간에 꺼낼 때의
          불이익을 같은 자리에 적었습니다. 결과는 아래에 넣은 가정에서만 맞는 숫자입니다.
        </p>
      </header>

      <TaxAccountsCalculator />

      <section className="grid gap-4 md:grid-cols-3">
        {notes.map((x) => (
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

      <SourceTable rows={TAX_SOURCES} checkedOn={RULES_CHECKED_ON} />

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        이 계산기는 {RULES_CHECKED_ON}에 확인한 세법 값과 단순화한 가정에 따른 참고용 도구이며, 투자 권유나 세무 상담이 아닙니다. 과거 수익률이 미래를 보장하지 않으며 기대 수익률은 사용자가 넣은 가정일 뿐입니다.
        실제 세금은 다른 소득, 공제 항목, 매매 시점, 법 개정에 따라 달라집니다. 신고와 가입 전에는 국세청 홈택스와 금융회사, 세무 전문가를 통해 확인하세요.
      </p>
    </article>
  );
}
