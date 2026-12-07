import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";
import { afterTax, priceFromYield, risk } from "@/lib/bond/bond";
import { BOND_RULES, BOND_SOURCES } from "@/lib/bond/rules";
import { BondCalculator } from "./BondCalculator";
import { TltSection, YieldCurveSection } from "./RateSection";

export const metadata: Metadata = {
  title: "채권 계산기 — 만기수익률(YTM)·듀레이션·세후 수익률",
  description:
    "채권 가격과 만기수익률을 양방향으로 계산하고, 듀레이션·볼록성, 금리가 1%p 변할 때의 가격 변화, 금리 상승 뒤 손익분기 보유 기간, 이자소득세 15.4%를 반영한 세후 수익률과 예금 환산 금리를 보여 줍니다.",
  alternates: { canonical: "/tools/bond" },
};

const p2 = (v: number) => `${(v * 100).toFixed(2)}%`;

export default function BondToolPage() {
  const tax = BOND_RULES.interestTaxRate;
  // 세전 수익률이 같은(연 4%) 10년 만기 채권 세 개 — 표면금리만 다르다
  const examples = [0.01, 0.04, 0.06].map((coupon) => {
    const b = { face: 10000, coupon, freq: 2, years: 10 };
    const price = priceFromYield(b, 0.04);
    const t = afterTax(b, price, tax);
    return { coupon, price, t, dur: risk(b, 0.04).macaulay };
  });

  const faq = [
    {
      q: "만기수익률(YTM)이 뭔가요?",
      a: "지금 가격에 사서 만기까지 들고, 받는 이자를 같은 수익률로 다시 굴린다고 가정했을 때의 연 수익률입니다. 채권의 가격과 수익률은 같은 것을 다르게 표현한 값이라, 하나가 정해지면 다른 하나가 계산됩니다. 이 계산기는 가격식을 이분법으로 풀어 수익률을 찾습니다.",
    },
    {
      q: "듀레이션이 길면 왜 위험한가요?",
      a: "듀레이션은 돈을 돌려받는 평균 시점이자, 금리 1%p 변화에 가격이 몇 % 움직이는지의 어림값입니다. 수정 듀레이션이 8이면 금리가 1%p 오를 때 가격이 약 8% 떨어집니다. 만기가 길고 표면금리가 낮을수록 듀레이션이 커집니다.",
    },
    {
      q: "금리가 올라 채권 가격이 떨어졌는데, 만기까지 들고 가면 손해가 아닌가요?",
      a: "개별 채권은 부도가 나지 않는 한 만기에 액면가와 약속한 이자를 그대로 받습니다. 처음 계산한 만기수익률은 지켜집니다. 다만 그 사이 더 높은 금리로 투자할 기회를 놓친 것은 맞고, 중간에 팔면 떨어진 가격에 팔아야 합니다. 만기가 없는 채권 ETF는 이 논리가 그대로 적용되지 않습니다.",
    },
    {
      q: "왜 표면금리가 낮은 채권이 세금 면에서 유리한가요?",
      a: `개인이 채권을 직접 사면 이자에는 ${(tax * 100).toFixed(1)}% 세금이 붙지만, 싸게 사서 액면가로 돌려받는 차익에는 세금이 없습니다(${BOND_RULES.year}년 현행). 표면금리가 낮은 채권은 수익의 대부분이 이 차익에서 나오므로, 세전 수익률이 같아도 세후 수익률이 높습니다. 단, 발행할 때부터 할인해서 판 채권(할인채)의 할인액은 이자로 보아 과세될 수 있고, 채권형 ETF·펀드는 수익 전체가 과세됩니다.`,
    },
    {
      q: "예금 환산 금리는 어떻게 읽나요?",
      a: "채권의 세후 수익률과 같은 돈을 은행 예금으로 벌려면 예금 금리(세전)가 몇 %여야 하는지를 뜻합니다. 예금 이자는 전부 과세되므로 세후 수익률을 (1 − 세율)로 나눠 구합니다. 채권은 원금 보장 상품이 아니고 예금자 보호도 없다는 차이는 숫자에 담기지 않습니다.",
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "채권 계산기", href: "/tools/bond" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Bond calculator · YTM · Duration</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          금리가 <span className="text-ember">1%p</span> 오르면
          <br />내 채권은 얼마나 빠질까
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          가격과 만기수익률을 서로 바꿔 계산하고, 금리 변화에 가격이 얼마나 움직이는지(듀레이션)와 세금을 뗀 뒤 실제로 남는 수익률을 함께 보여 줍니다. 모든 계산식과 가정은
          아래에 적어 두었습니다.
        </p>
      </header>

      <BondCalculator />

      <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">After-tax yield · {BOND_RULES.year}</p>
        <h2 className="mt-3 text-[22px] font-medium tracking-[-0.02em] text-primary sm:text-[26px]">세전 수익률이 같아도 세후는 다릅니다</h2>
        <p className="mt-3 max-w-3xl text-[14px] leading-7 text-secondary">
          만기 10년, 세전 만기수익률이 모두 연 4%인 채권 세 개입니다. 다른 것은 표면금리뿐입니다. 이자에만 {(tax * 100).toFixed(1)}%가 과세되고 매매차익은 과세되지 않기
          때문에, 싸게 사서 차익으로 버는 채권일수록 세후 수익률이 높아집니다.
        </p>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-right text-[13px] tabular-nums">
            <thead>
              <tr className="border-b border-border text-[12px] text-secondary">
                <th className="py-2 text-left font-medium">표면금리</th>
                <th className="py-2 font-medium">가격(액면 1만원)</th>
                <th className="py-2 font-medium">세전 수익률</th>
                <th className="py-2 font-medium">세후 수익률</th>
                <th className="py-2 font-medium">예금 환산 금리</th>
                <th className="py-2 font-medium">듀레이션</th>
              </tr>
            </thead>
            <tbody>
              {examples.map((e) => (
                <tr key={e.coupon} className="border-b border-border last:border-0">
                  <td className="py-3 text-left text-primary">연 {(e.coupon * 100).toFixed(0)}%</td>
                  <td className="py-3 text-secondary">{e.price.toLocaleString("ko-KR", { maximumFractionDigits: 0 })}원</td>
                  <td className="py-3 text-secondary">{e.t ? p2(e.t.preTax) : "—"}</td>
                  <td className="py-3 font-semibold text-primary">{e.t ? p2(e.t.afterTax) : "—"}</td>
                  <td className="py-3 text-primary">{e.t ? p2(e.t.depositEquivalent) : "—"}</td>
                  <td className="py-3 text-secondary">{e.dur.toFixed(2)}년</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12px] leading-5 text-secondary">
          연 2회 이자 지급, 만기 보유 가정. 표면금리가 낮은 채권은 세후로 유리한 대신 듀레이션이 길어 금리 변화에 더 크게 움직입니다. 세율·과세 방식은 {BOND_RULES.year}년 기준이며
          이후 변경 여부는 확인하지 못했습니다.
        </p>
      </section>

      <TltSection />
      <YieldCurveSection />

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { t: "1. 가격과 수익률", d: "가격 = 앞으로 받을 이자와 원금을 각각 (1 + 수익률 ÷ 연 지급 횟수)^회차 로 나눠 더한 값. 수익률은 이 식을 거꾸로(이분법으로) 풉니다." },
          { t: "2. 듀레이션과 볼록성", d: "맥컬리 듀레이션은 현금흐름을 받는 시점의 현재가치 가중 평균입니다. 수정 듀레이션 = 맥컬리 ÷ (1 + 수익률 ÷ 연 지급 횟수). 볼록성은 가격 곡선의 휘어진 정도입니다." },
          { t: "3. 세후 수익률", d: "이자에서 세금을 뗀 현금흐름으로 수익률을 다시 풉니다. 매수가와 액면가의 차이에는 세금을 매기지 않습니다. 예금 환산 금리 = 세후 수익률 ÷ (1 − 세율)." },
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
          <p className="font-semibold text-primary">채권 ETF를 주식과 섞으면 어땠는지 과거 데이터로 확인해 보세요</p>
          <p className="mt-1 text-sm text-secondary">TLT·BND·국고채 ETF를 포트폴리오에 넣어 낙폭과 수익률이 어떻게 달라졌는지 계산할 수 있습니다.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href="/tools/real-estate" className="rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium text-primary transition hover:bg-card-subtle">
            부동산 계산기
          </Link>
          <Link href="/advanced/dates" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-page transition hover:opacity-85">
            백테스트 하기 →
          </Link>
        </div>
      </div>

      <div className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        <p>
          과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다. 이 계산기는 이자 지급일 직후에 사서 남은 이자를 모두 받는 경우를 가정합니다(경과이자·영업일 관례 미반영).
          금리 변화는 모든 만기가 같은 폭으로 움직이는 경우만 다루며, 부도 위험·중도상환 조건·거래 수수료·호가 차이·환율은 반영하지 않았습니다. 세후 수익률은 국내 채권을 직접
          보유한 개인 기준이며 금융소득종합과세, 할인채의 할인액 과세, 보유 기간별 이자 과세의 세부 계산은 생략했습니다. 세율과 과세 방식은 {BOND_RULES.asOf}에 확인한{" "}
          {BOND_RULES.year}년 기준이고, 이후 변경 여부는 확인하지 못했습니다.
        </p>
        <p className="mt-2">
          출처:{" "}
          {BOND_SOURCES.map((s, i) => (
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
