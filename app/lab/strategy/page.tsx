import type { Metadata } from "next";
import Link from "next/link";
import { StrategyLab } from "@/components/lab/strategy/StrategyLab";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";

export const metadata: Metadata = {
  title: "전략 실험실 — 이동평균·듀얼 모멘텀 백테스트와 과최적화 점검",
  description:
    "이동평균 추세 추종, 듀얼 모멘텀, 리밸런싱, 변동성 목표 전략을 과거 데이터로 시험합니다. 다음 날 체결·거래 비용을 반영하고, 표본 외 성과와 매개변수 민감도, 시도 횟수 보정으로 과최적화를 함께 점검합니다.",
  alternates: { canonical: "/lab/strategy" },
};

export default function StrategyLabPage() {
  const faq = [
    {
      q: "백테스트 결과가 좋으면 앞으로도 통하나요?",
      a: "아니요. 백테스트는 과거에 그 규칙이 어땠는지만 알려 줍니다. 규칙과 숫자를 여러 번 바꿔 가장 좋은 것을 고르면 우연히 과거에 맞은 조합이 뽑히기 쉽고(과최적화), 그런 결과는 다음 기간에 사라지는 일이 흔합니다. 이 페이지가 표본 외 성과와 민감도 표를 함께 보여 주는 이유입니다.",
    },
    {
      q: "미래 정보 누설(look-ahead)이 뭔가요?",
      a: "그 시점에는 알 수 없었던 정보로 매매한 것처럼 계산하는 실수입니다. 예를 들어 오늘 종가를 보고 판단했는데 오늘 종가에 샀다고 계산하면, 실제로는 불가능한 거래가 수익에 들어갑니다. 이 실험실은 월말 종가까지의 자료만 잘라서 신호를 계산하고, 체결은 다음 거래일 종가로 합니다.",
    },
    {
      q: "표본 내, 표본 외가 무슨 뜻인가요?",
      a: "전체 기간의 앞 60%를 '표본 내'로 두고 거기서 가장 좋은 매개변수를 고릅니다. 고를 때 보지 않은 뒤 40%가 '표본 외'입니다. 표본 내에서만 좋고 표본 외에서 평범하다면, 그 숫자는 과거에 맞춰진 것일 가능성이 큽니다. 다만 표본 외도 이미 지나간 과거이므로 통과했다고 미래가 보장되지는 않습니다.",
    },
    {
      q: "10개월 이동평균 전략은 매수 후 보유보다 좋은가요?",
      a: "이 사이트의 자료(SPY, 1994년 2월 ~ 2026년 11월, 편도 비용 0.1%)로 계산하면 최대 낙폭은 −55.2%에서 −27.9%로 얕아졌지만 연환산 수익률은 10.6%에서 8.8%로 낮아졌습니다. 덜 흔들리는 대신 덜 번 규칙이었고, 2013년 이후 구간만 보면 샤프도 매수 후 보유보다 낮았습니다. 어느 쪽이 나은지는 사람마다 견딜 수 있는 낙폭이 달라 정해져 있지 않습니다.",
    },
    {
      q: "샤프(Sharpe)는 어떻게 계산했나요?",
      a: "하루 수익률의 평균을 1년으로 환산한 값을 연환산 변동성으로 나눴습니다. 원래 정의는 무위험 수익률(예금·단기 국채 금리)을 빼지만 여기서는 0으로 두었습니다. 금리가 높았던 시기에는 실제 샤프가 이보다 낮습니다. 현금 구간의 이자도 0으로 계산했습니다.",
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "전략 실험실", href: "/lab/strategy" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Strategy lab · Rule-based backtest</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          좋은 백테스트에
          <br />
          <span className="text-ember">속지</span> 않는 법
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          규칙 하나를 정해 과거 데이터에 돌려 봅니다. 결과만 보여 주지 않고, 그 결과가 숫자를 잘 고른 덕인지 확인하는 세 가지 점검 — 고를 때 보지 않은 기간의
          성과, 숫자를 바꿨을 때의 변화, 여러 번 시도하면 운으로 나오는 수준 — 을 함께 계산합니다.
        </p>
      </header>

      <StrategyLab />

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { t: "1. 내일을 미리 보지 않습니다", d: "판단은 매월 마지막 거래일 종가까지의 자료로만 하고, 매매는 다음 거래일 종가에 체결합니다. 신호 계산 함수에는 판단일 뒤의 가격이 아예 전달되지 않습니다." },
          { t: "2. 비용을 뺍니다", d: "사고팔 때마다 거래 금액의 일정 비율(기본 0.1%)을 뗍니다. 비용이 0일 때의 결과를 나란히 두어 얼마나 깎이는지 볼 수 있습니다." },
          { t: "3. 고른 숫자를 의심합니다", d: "앞 60% 기간에서 고른 값이 뒤 40%에서 어땠는지, N을 3~12개월로 바꾼 전부가 어땠는지, 그만큼 시도하면 운으로 얼마나 나오는지를 보여 줍니다." },
        ].map((x) => (
          <div key={x.t} className="border-t border-border-strong pt-5">
            <h2 className="text-[17px] font-medium text-primary">{x.t}</h2>
            <p className="mt-2 text-[14px] leading-7 text-secondary">{x.d}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-border-strong bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">계산 방법</h2>
        <ul className="grid gap-2 text-[13px] leading-6 text-secondary">
          <li>· 가격은 배당을 재투자한 것으로 보는 일별 수정종가입니다. 여러 종목을 쓰면 모두 거래된 날만 사용합니다.</li>
          <li>· 신호를 계산할 자료가 쌓일 때까지 처음 12개월(N이 더 길면 N개월)은 준비 기간으로 쓰고 결과에서 뺍니다. N을 바꿔도 모든 결과가 같은 날 시작합니다.</li>
          <li>· 이동평균은 최근 N개 월말 종가(이번 달 포함)의 단순 평균입니다. 모멘텀은 N개월 전 월말 대비 수익률입니다.</li>
          <li>· 변동성 목표의 실제 변동성은 최근 N개월 일간 수익률의 표준편차에 √252를 곱한 값입니다.</li>
          <li>· 연환산 수익률은 달력 일수 기준(365.25일), 변동성과 샤프는 일간 수익률 기준(연 252거래일)입니다. 샤프의 무위험 수익률은 0으로 두었습니다.</li>
          <li>· 거래 횟수와 회전율에는 처음 한 번 사는 것이 들어가지 않습니다.</li>
          <li>
            · 운으로 나오는 샤프의 기대 최대값은 Bailey &amp; López de Prado(2014)의 Deflated Sharpe Ratio에 쓰인 극값 근사를 따랐고, 시도 횟수를 표의 N 개수로 두는
            단순화를 했습니다.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-border-strong bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">자주 묻는 질문</h2>
        <FaqBlock items={faq} />
      </section>

      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-border-strong bg-card p-6 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="font-semibold text-primary">규칙 없이 그냥 들고 있었다면?</p>
          <p className="mt-1 text-sm text-secondary">종목과 기간을 정해 적립식·거치식 결과를 계산해 볼 수 있습니다.</p>
        </div>
        <Link href="/advanced/dates" className="shrink-0 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-page transition hover:opacity-85">
          백테스트 하기 →
        </Link>
      </div>

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다. 과거에 통한 규칙이 앞으로도 통한다는 보장은 없습니다. 이 계산은 세금(양도소득세·배당소득세
        등)을 반영하지 않았고, 매매가 잦은 전략일수록 실제 세후 결과는 여기 숫자보다 나빠집니다. 환율, 현금 이자, 호가 차이와 체결 지연, 상장폐지된 종목의 영향도
        반영하지 않았습니다. 자료에 있는 종목은 지금까지 살아남은 종목이라는 점(생존 편향)도 감안해야 합니다.
      </p>
    </article>
  );
}
