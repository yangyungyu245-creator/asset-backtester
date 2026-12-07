import type { Metadata } from "next";
import Link from "next/link";
import { AfterTaxLab } from "@/components/lab/aftertax/AfterTaxLab";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";
import { KR_TAX_RULES, RULES_CHECKED_ON, RULES_TAX_YEAR } from "@/lib/tax/rules";

export const metadata: Metadata = {
  title: "세후·원화 수익률 계산기 — 같은 수익률, 손에 쥐는 돈은 얼마일까",
  description:
    "미국 주식·ETF의 달러 수익률을 원화로 바꾸고, 수수료·환전 비용·배당세·양도소득세를 뺀 실제 수익률을 계산합니다. 수익이 가격·환율·세금·비용으로 어떻게 갈렸는지 보여 줍니다.",
  alternates: { canonical: "/lab/after-tax" },
};

const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
const man = (v: number) => `${(v / 10_000).toLocaleString("ko-KR")}만원`;

export default function AfterTaxPage() {
  const r = KR_TAX_RULES;
  const faq = [
    {
      q: "왜 사이트의 다른 화면과 숫자가 다른가요?",
      a: "다른 화면의 수익률은 각 종목이 거래되는 통화 기준이고 세금과 비용을 0으로 둡니다. 이 계산기는 같은 가격 데이터에 그날그날의 환율을 적용해 원화로 바꾸고, 수수료·환전 비용·배당세·매도 차익에 대한 세금을 뺍니다.",
    },
    {
      q: "해외 주식 세금은 어떻게 계산했나요?",
      a: `기간 말에 전부 판다고 보고, 원화로 환산한 차익에서 ${man(r.foreignStock.basicDeductionKrw)}을 뺀 금액에 ${pct(r.foreignStock.totalRate, 0)}(양도소득세 ${pct(r.foreignStock.incomeTaxRate, 0)} + 지방소득세)를 매겼습니다. 배당은 미국에서 ${pct(r.foreignDividend.usWithholdingRate, 0)}를(일본 상장 종목은 일본에서 ${pct(r.foreignDividend.jpWithholdingRate, 3)}를) 떼고 들어온다고 보았습니다. ${RULES_TAX_YEAR}년 귀속 기준입니다.`,
    },
    {
      q: "매년 조금씩 팔아 250만원 공제를 여러 번 받으면요?",
      a: "그 방법은 반영하지 않았습니다. 이 계산은 기간 내내 들고 있다가 마지막에 한 번 파는 경우이고 공제도 한 번만 적용합니다. 해마다 공제 한도만큼 이익을 실현하면 실제 세금은 이보다 적을 수 있습니다.",
    },
    {
      q: "배당세는 정확한가요?",
      a: "근사입니다. 가격 데이터는 배당이 세금 없이 재투자된 수정주가라서, 배당 내역으로 배당락일마다의 배당수익률을 되짚어 구한 뒤 세금만큼 재투자분을 줄였습니다. 실제 지급일·재투자 가격과는 차이가 있고, 야후의 배당 내역이 빠져 있으면 그만큼 세금이 적게 잡힙니다.",
    },
    {
      q: "연금저축·IRP·ISA 계좌도 계산되나요?",
      a: "아니요. 일반 위탁 계좌만 다룹니다. 절세 계좌는 과세 시점과 세율이 전혀 달라 이 계산과 맞지 않습니다.",
    },
    {
      q: "배당이 많으면 세금이 더 늘 수 있나요?",
      a: `이자와 배당을 합친 금융소득이 한 해 ${man(r.comprehensive.thresholdKrw)}을 넘으면 넘는 부분이 다른 소득과 합쳐져 누진세율로 과세됩니다(금융소득종합과세). 이 계산기는 그 경우를 계산하지 않고, 넘을 것으로 보이면 경고만 띄웁니다.`,
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "세후·원화 수익률", href: "/lab/after-tax" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Lab · After-tax return in KRW</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          같은 수익률,
          <br />
          <span className="text-ember">손에 쥐는</span> 돈은 얼마일까
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          달러로 본 수익률과 원화로 손에 쥐는 수익률은 다릅니다. 환율이 움직이고, 수수료와 세금이 빠지기 때문입니다. 같은 종목·같은 기간을 세 가지 기준으로 나란히
          놓고, 차이가 어디서 생겼는지 보여 드립니다.
        </p>
      </header>

      <AfterTaxLab />

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { t: "1. 원화로 바꾸기", d: "돈을 넣는 날의 환율로 사고, 평가하는 날의 환율로 되바꿉니다. 원화가 약해지면 수익이 늘고 강해지면 줄어듭니다." },
          { t: "2. 비용 빼기", d: "살 때와 팔 때의 매매 수수료, 환전할 때 기준환율과 벌어지는 폭(스프레드)을 뺍니다. 값은 직접 바꿀 수 있습니다." },
          { t: "3. 세금 빼기", d: "배당을 받을 때마다 배당세를 떼고, 기간 말에 전부 판다고 보고 차익에 대한 세금을 뺍니다. 세율과 공제도 바꿀 수 있습니다." },
        ].map((x) => (
          <div key={x.t} className="border-t border-border-strong pt-5">
            <h2 className="text-[17px] font-medium text-primary">{x.t}</h2>
            <p className="mt-2 text-[14px] leading-7 text-secondary">{x.d}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-border-strong bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">자주 묻는 질문</h2>
        <FaqBlock items={faq} />
      </section>

      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-border-strong bg-card p-6 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="font-semibold text-primary">계산식과 가정을 전부 공개합니다</p>
          <p className="mt-1 text-sm text-secondary">데이터 출처, 수익률·낙폭 계산식, 세금 근사 방법과 알려진 한계를 한 문서에 적었습니다.</p>
        </div>
        <Link href="/methodology" className="shrink-0 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-page transition hover:opacity-85">
          계산 방법 보기 →
        </Link>
      </div>

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다. 세금 계산은 {RULES_TAX_YEAR}년 귀속 규칙({RULES_CHECKED_ON} 확인)을 과거 전 기간에 똑같이 적용한
        단순화이고 세무 상담이 아닙니다. 일반 위탁 계좌의 소액주주를 가정하며 금융소득종합과세, 대주주 과세, 연금·ISA 계좌, 건강보험료 영향, 매도 전 손익통산은
        반영하지 않았습니다. 배당세는 수정주가에서 되짚은 근사값입니다. 가격·환율 출처는 Yahoo Finance이며 오류가 있을 수 있습니다. 실제 신고 전에는 국세청 안내나
        세무 전문가에게 확인하세요.
      </p>
    </article>
  );
}
