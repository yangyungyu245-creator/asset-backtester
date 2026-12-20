import type { Metadata } from "next";
import { RetireLab } from "@/components/lab/retire/RetireLab";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";

export const metadata: Metadata = {
  title: "은퇴 성공 확률 시뮬레이터 — 4% 인출, 30년을 버틸 확률",
  description:
    "과거 월 수익률을 12개월 블록으로 다시 섞어 만든 가상 경로 2,000개로, 은퇴 자산이 바닥나지 않을 확률과 연차별 자산 분포, 인출률별 성공 확률, 수익률 순서 위험을 계산합니다.",
  alternates: { canonical: "/lab/retire" },
};

export default function RetirePage() {
  const faq = [
    {
      q: "성공 확률 95%면 안전한 건가요?",
      a: "이 숫자는 '과거에 있었던 달들을 다시 섞어 만든 2,000개의 가상 미래 가운데 몇 개가 버텼나'입니다. 과거에 없던 일(더 긴 침체, 더 높은 물가)은 들어 있지 않습니다. 실제 확률이 아니라, 같은 재료로 계획끼리 견줘 보는 잣대로 쓰는 편이 맞습니다.",
    },
    {
      q: "블록 부트스트랩이 뭔가요?",
      a: "과거 수익률을 한 달씩 따로 뽑지 않고, 연속된 12개월을 한 덩어리로 뽑아 이어 붙이는 방법입니다. 실제 시장에서는 나쁜 달이 몰려서 오는데, 한 달씩 섞으면 그 성질이 사라져 위험이 작게 나옵니다. 덩어리로 뽑으면 2008년 같은 연속 하락이 그대로 한 해에 들어갑니다. 다만 1년보다 긴 흐름(몇 년에 걸친 침체)은 덩어리 사이에서 끊깁니다.",
    },
    {
      q: "널리 알려진 4% 룰 결과와 같은가요?",
      a: "같은 질문을 다른 재료로 계산한 것입니다. 4% 룰의 바탕이 된 연구들(벤겐 1994, 트리니티 연구 1998)은 1926년 이후 미국 주식·채권의 실제 기록을 은퇴 시작 연도별로 따라갔고(트리니티 연구는 최대 30년 구간), 실제 물가를 반영했습니다. 이 시뮬레이터는 ETF가 상장된 뒤의 짧은 기간을 재표본하고 물가는 입력한 상수를 씁니다. 대공황과 1970년대 고물가는 표본에 없습니다.",
    },
    {
      q: "물가는 왜 직접 넣나요?",
      a: "이 사이트에는 물가 데이터가 없습니다. 그래서 인출액이 매년 같은 비율로 늘어난다고 가정합니다. 실제로는 물가가 치솟는 해에 주식·채권이 함께 떨어지기도 하는데(2022년), 그런 동시 충격은 이 계산에 반영되지 않습니다.",
    },
    {
      q: "원화로 생활하는데 달러 종목 수익률을 써도 되나요?",
      a: "계산은 종목의 거래 통화 기준 수익률을 그대로 씁니다. 원화로 생활비를 쓰는 사람에게는 환율 변동이 추가 위험이자 완충이 될 수 있지만 여기서는 빠져 있습니다. 세금, 건강보험료, 국민연금·퇴직연금도 넣지 않았습니다.",
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "은퇴 성공 확률", href: "/lab/retire" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Lab · Retirement Monte Carlo</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          이 돈으로 버틸 <span className="text-ember">확률</span>은
          <br />
          얼마나 될까
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          은퇴 자산에서 해마다 생활비를 꺼내 쓸 때, 시장이 어떤 순서로 움직이느냐에 따라 결과가 얼마나 갈리는지 봅니다. 과거의 월 수익률을 12개월씩 묶어 다시
          섞은 가상 경로 2,000개를 만들고, 그중 몇 개에서 돈이 끝까지 남는지 셉니다.
        </p>
      </header>

      <RetireLab />

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="mb-3 text-lg font-semibold text-primary">파이어족 계산기와 무엇이 다른가</h2>
        <p className="text-[14px] leading-7 text-secondary">
          파이어족 계산기는 수익률이 매년 똑같다고 가정합니다. 연 7%를 넣으면 30년 내내 7%씩 불어난다고 보고, 필요한 은퇴 자산과 거기 닿는 데 걸리는 시간을
          답합니다 — 답은 숫자 하나입니다. 이 시뮬레이터는 그 다음 질문, 은퇴한 뒤를 다룹니다. 수익률을 한 값으로 고정하지 않고 과거에 실제로 있었던 오르내림을
          다시 섞어 수천 가지 순서를 만들기 때문에, 답이 숫자 하나가 아니라 분포와 확률로 나옵니다. 평균 수익률이 같아도 은퇴 직후에 하락장이 오면 돈이 먼저
          바닥날 수 있다는 것은 고정 수익률 계산에서는 보이지 않습니다.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { t: "1. 과거를 덩어리로 섞기", d: "과거 월 수익률에서 연속 12개월을 무작위로 뽑아 이어 붙입니다. 주식과 채권은 같은 달을 함께 뽑아 둘의 관계를 지킵니다." },
          { t: "2. 해마다 꺼내고 다시 맞추기", d: "매년 초에 그해 생활비를 꺼내고 주식·채권 비중을 다시 맞춥니다. 생활비는 넣은 물가 상승률만큼 해마다 늘어납니다." },
          { t: "3. 버틴 경로 세기", d: "어느 해에 생활비를 다 꺼내지 못하면 실패입니다. 2,000개 경로 중 끝까지 버틴 비율이 성공 확률입니다. 시드를 고정해 같은 입력이면 같은 결과가 나옵니다." },
        ].map((x) => (
          <div key={x.t} className="border-t border-border-strong pt-5">
            <h2 className="text-[17px] font-medium text-primary">{x.t}</h2>
            <p className="mt-2 text-[14px] leading-7 text-secondary">{x.d}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">이 숫자의 한계 — 꼭 읽어 주세요</h2>
        <ul className="grid gap-2 text-[14px] leading-7 text-secondary">
          <li>
            · <strong className="font-medium text-primary">표본은 한 나라, 한 시기의 역사입니다.</strong> 기본 예시(SPY·BND)는 2007년 이후 미국 시장 약 19년이고, 주식만 써도
            1993년 이후 33년입니다. 미국 주식이 세계에서 가장 좋았던 시기에 치우쳐 있어 성공 확률이 실제보다 높게 나올 가능성이 큽니다.
          </li>
          <li>· 재표본은 과거에 있었던 달만 다시 씁니다. 표본에 없는 일 — 일본의 1990년대 같은 수십 년 침체, 1970년대 고물가 — 은 나올 수 없습니다.</li>
          <li>· 물가 상승률은 직접 넣는 상수입니다. 물가 데이터가 없어, 물가가 급등하는 해와 시장이 나쁜 해가 겹치는 상황을 재현하지 못합니다.</li>
          <li>· 12개월 덩어리 안의 연속 하락은 보존되지만, 덩어리 사이는 서로 무관하게 이어집니다. 여러 해에 걸친 침체는 실제보다 드물게 나옵니다.</li>
          <li>· 표본 30년으로 30년 은퇴 2,000가지를 만들었다고 정보가 2,000배가 되지는 않습니다. 같은 재료를 다시 배열한 것입니다.</li>
          <li>· 생활비를 줄이지 않고 끝까지 같은 금액(물가 반영)을 꺼낸다고 가정합니다. 실제로는 하락장에 지출을 줄여 버티는 경우가 많습니다.</li>
          <li>· 종목의 거래 통화 기준 수익률이며 환율, 세금, 수수료, 건강보험료, 연금 수입은 반영하지 않았습니다.</li>
        </ul>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">자주 묻는 질문</h2>
        <FaqBlock items={faq} />
      </section>

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다. 이 시뮬레이터는 과거 가격을 재표본한 참고용 도구이고 재무 상담이 아닙니다. 출처 Yahoo
        Finance 수정주가(배당·분할 반영) · 세금, 수수료, 환전 비용, 환율 변동은 반영하지 않았습니다.
      </p>
    </article>
  );
}
