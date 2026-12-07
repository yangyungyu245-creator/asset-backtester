import type { Metadata } from "next";
import { RollingLab } from "@/components/lab/rolling/RollingLab";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";

export const metadata: Metadata = {
  title: "시작 시점이 달랐다면 — 보유 기간별 수익률 분포와 회복 기간",
  description:
    "최근 10년 수익률 한 숫자 대신, 가능한 모든 시작 월에서 1·3·5·10·15·20년을 보유했을 때의 최악·중앙값·최고 수익률과 손실 구간 비율, 낙폭 뒤 원금 회복까지 걸린 기간을 계산합니다.",
  alternates: { canonical: "/lab/rolling" },
};

export default function RollingPage() {
  const faq = [
    {
      q: "구간 이동 분석(롤링 수익률)이 뭔가요?",
      a: "시작 시점을 한 달씩 옮겨 가며 같은 길이의 보유 기간을 전부 계산하는 방법입니다. 예를 들어 30년 치 데이터가 있으면 10년 구간은 약 240개가 나옵니다. '최근 10년 수익률' 하나는 그 240개 가운데 마지막 하나일 뿐입니다.",
    },
    {
      q: "구간이 수백 개면 그만큼 믿을 만한가요?",
      a: "아닙니다. 한 달 차이로 시작한 두 10년 구간은 119개월이 겹칩니다. 33년 치 데이터에 서로 겹치지 않는 10년은 세 번뿐입니다. 그래서 이 표의 '하위 10%'는 통계적 확률이 아니라 '이 기간에 실제로 있었던 일의 범위'로 읽어야 합니다.",
    },
    {
      q: "연환산 수익률은 어떻게 계산하나요?",
      a: "거치식은 (1 + 총수익률)의 N제곱근에서 1을 뺀 값(N은 보유 햇수), 즉 매년 같은 비율로 불었다면 몇 %였는지입니다. 적립식은 매달 넣은 돈마다 투자된 기간이 다르므로, 넣은 시점을 반영한 내부수익률(IRR)을 씁니다.",
    },
    {
      q: "원화로 투자한 사람의 결과와 같은가요?",
      a: "다릅니다. 미국 종목은 달러 기준 수익률이고 환율 변동은 넣지 않았습니다. 세금과 수수료, 환전 비용도 빠져 있어 실제 손에 쥔 결과는 이보다 낮습니다.",
    },
  ];

  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "시작 시점별 수익률 분포", href: "/lab/rolling" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Lab · Rolling returns</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          <span className="text-ember">언제</span> 시작했느냐가
          <br />
          결과를 얼마나 바꿨나
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          &ldquo;최근 10년 수익률&rdquo;은 수백 개의 10년 가운데 하나입니다. 가능한 모든 시작 월에서 같은 기간을 보유했다면 결과가 어디서 어디까지 퍼져
          있었는지, 그리고 크게 떨어진 뒤 본전을 되찾는 데 얼마나 걸렸는지를 계산합니다.
        </p>
      </header>

      <RollingLab />

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { t: "1. 달마다 한 번씩", d: "매달 마지막 거래일 종가만 남겨 월말 시계열을 만듭니다. 아직 끝나지 않은 마지막 달은 뺍니다." },
          { t: "2. 모든 시작 월", d: "어느 달 말에 사서 정확히 N년 뒤 달 말에 판 경우를, 시작 월을 한 달씩 옮겨 가며 전부 계산합니다." },
          { t: "3. 줄 세우기", d: "결과를 낮은 순으로 줄 세워 최악, 하위 10%, 중앙값, 상위 10%, 최고를 읽습니다. 0% 아래로 끝난 구간의 비율도 셉니다." },
        ].map((x) => (
          <div key={x.t} className="border-t border-border-strong pt-5">
            <h2 className="text-[17px] font-medium text-primary">{x.t}</h2>
            <p className="mt-2 text-[14px] leading-7 text-secondary">{x.d}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-border-strong bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">이 숫자의 한계</h2>
        <ul className="grid gap-2 text-[14px] leading-7 text-secondary">
          <li>· 구간들은 서로 크게 겹칩니다. 구간 수가 많아 보여도 독립된 역사는 몇 번뿐이라, 분위수는 확률이 아니라 과거에 있었던 범위입니다.</li>
          <li>· 표본은 한 종목이 상장된 뒤의 한 시기입니다. 미국 주식 ETF는 대부분 1990년대 이후, 즉 미국 시장이 유난히 좋았던 시기에 치우쳐 있습니다.</li>
          <li>· 지금까지 살아남아 목록에 있는 종목만 볼 수 있습니다. 사라진 종목의 나쁜 결과는 여기에 없습니다.</li>
          <li>· 보유 기간이 길수록 구간 수가 줄어듭니다. 20년 구간의 &lsquo;최악&rsquo;은 몇 안 되는 역사 가운데 최악입니다.</li>
          <li>· 종목의 거래 통화 기준이며 환율, 세금, 수수료, 물가는 반영하지 않았습니다.</li>
        </ul>
      </section>

      <section className="rounded-2xl border border-border-strong bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">자주 묻는 질문</h2>
        <FaqBlock items={faq} />
      </section>

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다. 이 페이지는 과거 가격으로 계산한 참고용 도구입니다. 출처 Yahoo Finance 수정주가(배당·분할
        반영) · 세금, 수수료, 환전 비용, 환율 변동은 반영하지 않았습니다.
      </p>
    </article>
  );
}
