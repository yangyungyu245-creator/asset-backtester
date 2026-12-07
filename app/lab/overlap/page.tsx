import type { Metadata } from "next";
import Link from "next/link";
import { OverlapTool } from "@/components/lab/overlap/OverlapTool";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";

export const metadata: Metadata = {
  title: "ETF 겹침 계산기 — QQQ와 SPY를 같이 사면 실제로 무엇을 들고 있을까",
  description:
    "여러 ETF를 섞은 포트폴리오를 개별 종목 단위로 풀어 보여 줍니다. ETF끼리 얼마나 겹치는지, 한 종목에 실제로 몇 %가 몰려 있는지 운용사 공시 보유 종목으로 계산합니다.",
  alternates: { canonical: "/lab/overlap" },
};

export default function OverlapPage() {
  const faq = [
    {
      q: "ETF 겹침이 뭔가요?",
      a: "두 ETF에 같은 종목이 얼마나 함께 들어 있는지를 나타내는 숫자입니다. 공통 종목마다 두 ETF 중 작은 쪽 비중을 골라 모두 더합니다. 예를 들어 A가 X 50%·Y 50%, B가 X 30%·Z 70%라면 공통 종목은 X뿐이고 겹침은 30%입니다.",
    },
    {
      q: "실질 노출(look-through)은 어떻게 계산하나요?",
      a: "포트폴리오에서 각 ETF가 차지하는 비중에 그 ETF 안에서 종목이 차지하는 비중을 곱해 종목별로 더합니다. 위 예에서 A와 B를 반반 들면 X는 50%×50% + 50%×30% = 40%입니다.",
    },
    {
      q: "겹침이 높으면 나쁜 건가요?",
      a: "좋고 나쁨의 문제가 아니라 알고 있어야 하는 사실입니다. 겹침이 높으면 ETF를 여러 개 들어도 실제로는 비슷한 종목에 돈이 몰려 있다는 뜻이고, 낮으면 서로 다른 종목으로 나뉘어 있다는 뜻입니다. 어느 쪽이 맞는지는 각자의 목적에 달려 있습니다.",
    },
    {
      q: "왜 어떤 ETF는 “부분 데이터”인가요?",
      a: "운용사가 전체 보유 종목을 자동으로 읽을 수 있는 형태로 공개하지 않는 경우, Yahoo Finance가 제공하는 상위 10개 종목만 사용합니다. 이때 나머지 종목은 모르는 것으로 두기 때문에 겹침과 종목별 노출이 실제보다 작게 나오며, 화면에 “≥”(적어도 이만큼)로 표시합니다.",
    },
    {
      q: "레버리지·커버드콜 ETF는 왜 넣을 수 없나요?",
      a: "TQQQ 같은 레버리지·인버스 ETF는 주식 대신 스와프·선물 계약으로 수익률을 만들고, JEPI 같은 커버드콜 ETF는 옵션 매도가 섞여 있어 보유 주식 비중만으로는 실제 노출을 말할 수 없습니다. 채권·금·가상자산 ETF도 개별 주식이 아니므로 뺐습니다.",
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "ETF 겹침 계산기", href: "/lab/overlap" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">ETF overlap · look-through</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          ETF를 섞으면
          <br />
          <span className="text-ember">실제로</span> 무엇을 들고 있을까
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          QQQ와 SPY를 반반 들면 엔비디아는 몇 %일까요? ETF 2~5개와 비중을 넣으면 껍데기를 벗겨 종목 단위로 다시 더하고, ETF끼리 얼마나 겹치는지 보여 줍니다.
        </p>
      </header>

      <OverlapTool />

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { t: "1. 종목으로 풀기", d: "각 ETF의 보유 종목과 비중을 가져와, 포트폴리오에서 그 ETF가 차지하는 비중을 곱합니다." },
          { t: "2. 같은 종목끼리 더하기", d: "여러 ETF에 들어 있는 같은 종목을 하나로 더합니다. 이것이 그 종목의 실질 노출입니다." },
          { t: "3. 겹침 재기", d: "두 ETF의 공통 종목마다 작은 쪽 비중을 더합니다. 100%에 가까울수록 사실상 같은 바구니입니다." },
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
        <div>
          <p className="font-semibold text-primary">이 조합이 과거에 어떻게 움직였는지도 확인해 보세요</p>
          <p className="mt-1 text-sm text-secondary">같은 비중으로 과거 수익률과 최대 낙폭을 계산할 수 있습니다.</p>
        </div>
        <Link href="/advanced/dates" className="shrink-0 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-page transition hover:opacity-85">
          백테스트 하기 →
        </Link>
      </div>

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        한계: 보유 종목은 운용사 공시(일부는 Yahoo Finance 상위 10개)를 주 1회 받아 둔 것으로, 오늘의 실제 구성과 다를 수 있습니다. ETF마다 기준일이 다르면 그
        사이의 주가 변동만큼 비중이 어긋납니다. 일부 ETF의 비중은 공시된 보유 수량에 주가를 곱해 계산한 값이며 현금·선물은 뺐습니다. 부분 데이터가 섞인 결과는
        하한값입니다. 과거 수익률이 미래를 보장하지 않으며, 이 화면은 정보 제공용 도구로 투자 권유가 아닙니다.
      </p>
    </article>
  );
}
