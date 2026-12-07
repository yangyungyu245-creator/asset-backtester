import type { Metadata } from "next";
import { FactorLab } from "@/components/lab/factors/FactorLab";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";

export const metadata: Metadata = {
  title: "수익의 출처 분해 — 시장 덕인가, 성향 덕인가 (Fama-French 요인 분석)",
  description:
    "미국 주식·ETF나 내 포트폴리오의 수익을 시장·규모·가치·수익성·투자·모멘텀 요인과 설명되지 않는 알파로 나눠 봅니다. Fama-French 5요인+모멘텀 회귀, 베타와 t값, R²까지 한 화면에.",
  alternates: { canonical: "/lab/factors" },
};

export default function FactorLabPage() {
  const faq = [
    {
      q: "요인(팩터) 분석이 뭔가요?",
      a: "어떤 종목의 수익을 '시장 전체가 올라서 번 몫'과 '작은 회사·싼 회사·이익 잘 내는 회사 같은 성향 때문에 번 몫'으로 나눠 보는 방법입니다. 유진 파마와 케네스 프렌치 교수가 만든 모형이 자산운용 업계의 표준으로 쓰입니다.",
    },
    {
      q: "베타가 1.2라는 건 무슨 뜻인가요?",
      a: "그 요인이 한 달에 1% 움직일 때 이 자산은 평균적으로 1.2% 함께 움직였다는 뜻입니다. 시장 베타 1.2면 시장이 10% 오를 때 12% 오르고, 10% 내릴 때 12% 내리는 경향이 있었다는 이야기입니다.",
    },
    {
      q: "알파가 플러스면 좋은 종목인가요?",
      a: "그렇게 단정할 수 없습니다. 알파는 '이 모형의 요인들로 설명하고 남은 수익'일 뿐입니다. 고른 기간에 따라 크게 달라지고, 이미 많이 오른 종목을 지금 골라 과거를 돌려 보면 알파가 크게 나오는 것이 당연합니다. t값이 2보다 작으면 우연과 구분하기도 어렵습니다.",
    },
    {
      q: "왜 한국 주식이나 코인은 고를 수 없나요?",
      a: "여기서 쓰는 요인은 미국 상장 주식으로 만든 것이고 달러 수익률입니다. 한국 종목이나 코인을 이 잣대로 재면 환율 변동과 시장 차이가 뒤섞여 숫자의 의미가 흐려집니다. 틀린 숫자를 보여 드리는 것보다 막는 편이 낫다고 판단했습니다.",
    },
    {
      q: "R²가 낮게 나왔어요. 계산이 잘못된 건가요?",
      a: "아닙니다. 시장 전체를 담은 ETF는 R²가 0.99 가까이 나오지만, 개별 종목은 0.3~0.5도 흔합니다. 회사 고유의 사건(실적, 신제품, 사고)으로 움직이는 부분이 그만큼 크다는 뜻이고, 이 경우 베타와 알파의 오차 범위도 넓습니다.",
    },
    {
      q: "기간 누적과 연평균 분해는 왜 숫자가 다른가요?",
      a: "연평균은 월평균 수익에 12를 곱한 단순 평균이라 요인별 몫이 깔끔하게 더해집니다. 기간 누적은 복리로 불어난 실제 수익률을 같은 비율로 나눈 것입니다. 수익이 출렁일수록 복리 수익은 단순 평균보다 낮아지는데, 그 차이 중 요인으로 설명되지 않는 부분이 '복리 차이' 막대로 따로 표시됩니다.",
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "수익의 출처 분해", href: "/lab/factors" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Lab · Factor attribution</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          그 수익, <span className="text-ember">어디서</span>
          <br />
          왔을까
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          수익 중 얼마가 그냥 시장이 오른 덕이고, 얼마가 대형주·성장주 같은 성향 때문이며, 설명되지 않는 나머지(알파)는 얼마인지 나눠 봅니다. 자산운용
          현업에서 쓰는 Fama-French 5요인 + 모멘텀 모형으로, 미국 상장 주식과 ETF를 달러 기준으로 계산합니다.
        </p>
      </header>

      <FactorLab />

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { t: "1. 월수익률을 만든다", d: "배당을 재투자한 수정주가의 월말 값으로 매달 수익률을 구하고, 예금처럼 위험 없이 얻는 금리(미국 1개월 국채)를 뺍니다." },
          { t: "2. 요인에 견준다", d: "그 초과수익을 시장·규모·가치·수익성·투자·모멘텀 요인의 같은 달 수익과 나란히 놓고, 가장 잘 맞는 민감도(베타)를 최소제곱법으로 찾습니다." },
          { t: "3. 남는 것이 알파", d: "베타×요인으로 설명하고 남은 월평균이 알파입니다. 숫자마다 오차 범위(t값)를 함께 보여 드리고, 믿기 어려운 값은 흐리게 표시합니다." },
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

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다. 이 페이지는 과거 자료를 통계적으로 나눠 보는 도구이고, 요인 성향과 알파는 기간에 따라
        달라집니다. 요인은 미국 시장 기준·달러 수익률이며 환율, 세금, 매매 수수료는 반영하지 않았습니다. 최소 36개월 자료가 있어야 계산합니다. 요인 자료 출처:
        Kenneth R. French Data Library (Copyright Eugene F. Fama and Kenneth R. French). 가격 출처: Yahoo Finance 수정주가.
      </p>
    </article>
  );
}
