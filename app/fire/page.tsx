import type { Metadata } from "next";
import Link from "next/link";
import { FireCalculator } from "@/components/fire/FireCalculator";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";
import { getTicker, pct } from "@/lib/seo/data";

export const metadata: Metadata = {
  title: "파이어족 계산기 — 얼마 모으면 은퇴할 수 있을까 (4% 룰)",
  description: "한 달 생활비와 지금 모은 돈, 매달 저축액을 넣으면 필요한 은퇴 자산과 경제적 자유까지 남은 기간을 계산합니다. 물가 상승을 반영한 FIRE 계산기.",
  alternates: { canonical: "/fire" },
};

export default function FirePage() {
  const spy = getTicker("SPY")?.periods[10];
  const faq = [
    {
      q: "파이어족(FIRE)이 뭔가요?",
      a: "Financial Independence, Retire Early의 줄임말로, 투자 자산에서 나오는 돈으로 생활비를 충당해 일하지 않아도 되는 상태를 일찍 만들려는 사람들을 말합니다.",
    },
    {
      q: "4% 룰이 뭔가요?",
      a: "은퇴 첫해에 자산의 4%를 꺼내 쓰고 이듬해부터는 그 금액을 물가만큼만 늘려 가는 방식입니다. 미국의 재무설계사 윌리엄 벤겐이 1994년에 미국 주식·국채의 과거 기록으로 계산해 내놓은 기준이고, 1998년 트리니티 연구가 같은 질문을 '성공률'로 다시 계산했습니다. 뒤집으면 연 생활비의 25배가 필요하다는 뜻입니다. 미국 주식·채권의 과거 기록에 기반한 것이라 한국 투자자나 30년보다 긴 은퇴 기간에는 3~3.5%처럼 더 보수적으로 잡기도 합니다.",
    },
    {
      q: "월 300만 원을 쓰려면 얼마가 필요한가요?",
      a: "4% 룰로는 300만 원 × 12개월 ÷ 4% = 9억 원입니다. 인출률을 3.5%로 낮추면 약 10억 2,900만 원, 3%면 12억 원이 필요합니다.",
    },
    {
      q: "기대 수익률은 몇 %로 넣어야 하나요?",
      a: `정답은 없습니다. 참고로 S&P500의 최근 10년 연평균 수익률은 ${spy ? pct(spy.cagr) : "약 10%"}였지만, 이 기간은 유난히 좋았던 시기입니다. 장기 계획에는 5~7%처럼 보수적인 값을 넣고, 낮은 값에서도 계획이 버티는지 보는 편이 안전합니다.`,
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "파이어족 계산기", href: "/fire" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">FIRE calculator</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          <span className="text-ember">얼마</span>를 모으면
          <br />
          일을 그만둘 수 있을까
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          은퇴 후 한 달 생활비를 넣으면 필요한 자산과, 지금 속도로 몇 년이 걸리는지 바로 계산합니다. 모든 금액은 물가 상승을 반영한 오늘 돈 가치입니다.
        </p>
        <Link href="/fire/guide" className="mt-4 inline-block text-[14px] text-secondary underline decoration-border-strong underline-offset-4 transition hover:text-primary">
          파이어족이 무엇인지, 4% 룰이 어디서 나왔는지 먼저 읽기 →
        </Link>
      </header>

      <FireCalculator />

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { t: "1. 필요한 돈", d: "한 해 생활비를 인출률로 나눕니다. 4%라면 연 생활비의 25배입니다." },
          { t: "2. 걸리는 시간", d: "지금 자산이 실질 수익률(수익률 − 물가)로 불어나고, 매달 저축이 더해진다고 보고 목표에 닿는 시점을 찾습니다." },
          { t: "3. 바꿀 수 있는 것", d: "저축을 늘리거나 생활비를 줄이면 얼마나 앞당겨지는지 함께 보여드립니다. 어느 쪽이 더 빠른지는 사람마다 달라서 두 숫자를 나란히 놓았습니다." },
        ].map((x) => (
          <div key={x.t} className="border-t border-border-strong pt-5">
            <h2 className="text-[17px] font-medium text-primary">{x.t}</h2>
            <p className="mt-2 text-[14px] leading-7 text-secondary">{x.d}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">자주 묻는 질문</h2>
        <FaqBlock items={faq} />
      </section>

      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <div>
          <p className="font-semibold text-primary">수익률 가정이 맞는지, 과거 데이터로 확인해 보세요</p>
          <p className="mt-1 text-sm text-secondary">내 포트폴리오가 지난 10년 동안 실제로 연 몇 %였는지 계산할 수 있습니다.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href="/strategies" className="rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium text-primary transition hover:bg-card-subtle">
            전략 비교
          </Link>
          <Link href="/lab/retire" className="rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium text-primary transition hover:bg-card-subtle">
            성공 확률 보기
          </Link>
          <Link href="/advanced/dates" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-page transition hover:opacity-85">
            백테스트 하기 →
          </Link>
        </div>
      </div>

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        이 계산기는 단순화된 가정에 따른 참고용 도구이며 투자 권유나 재무 상담이 아닙니다. 세금, 건강보험료, 국민연금·퇴직연금, 주거 비용 변화는 반영하지
        않았습니다. 실제 수익률은 해마다 크게 달라지며, 은퇴 직후 하락장이 오면 같은 평균 수익률에서도 결과가 나빠질 수 있습니다.
      </p>
    </article>
  );
}
