import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, Disclaimer } from "@/components/seo/SeoBits";
import { dataEnd, drop, koDate, pct } from "@/lib/seo/data";
import { STRATEGIES } from "@/lib/strategies/catalog";
import { computeStrategy } from "@/lib/strategies/compute";

export const metadata: Metadata = {
  title: "투자 전략 10년 백테스트 비교 — S&P500, 60/40, 올웨더, QQQ+SCHD",
  description: "자주 이야기되는 투자 전략을 같은 규칙(최근 10년, 배당 재투자)으로 계산해 연평균 수익률과 최대낙폭을 비교합니다.",
  alternates: { canonical: "/strategies" },
};

export default function StrategiesIndex() {
  const rows = STRATEGIES.map((s) => ({ s, r: computeStrategy(s) }))
    .filter((x): x is { s: (typeof STRATEGIES)[number]; r: NonNullable<ReturnType<typeof computeStrategy>> } => Boolean(x.r))
    .sort((a, b) => b.r.cagr - a.r.cagr);

  return (
    <article className="grid grid-cols-1 gap-8">
      <Breadcrumbs items={[{ name: "투자 전략", href: "/strategies" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Strategies</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[48px]">
          유명한 전략들, <span className="text-ember">같은 자</span>로 재 보면
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          자주 이야기되는 {rows.length}가지 포트폴리오를 똑같은 규칙으로 계산했습니다. 최근 10년, 처음에 한 번 사서 보유, 배당 재투자. 수익률만
          보지 말고 <span className="text-primary">최대 낙폭</span>을 같이 보세요. {koDate(dataEnd)} 기준.
        </p>
      </header>

      <div className="-mx-2 overflow-x-auto rounded-none border border-border-strong bg-card px-4 py-2 sm:mx-0 sm:px-6">
        <table className="w-full min-w-[640px] text-[14px]">
          <thead>
            <tr className="text-left text-[12px] text-secondary">
              <th className="px-2 py-3 font-medium">#</th>
              <th className="px-2 py-3 font-medium">전략</th>
              <th className="px-2 py-3 text-right font-medium">연평균</th>
              <th className="px-2 py-3 text-right font-medium">최대낙폭</th>
              <th className="px-2 py-3 text-right font-medium">위험 대비</th>
              <th className="px-2 py-3 text-right font-medium">10년 적립식</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ s, r }, i) => (
              <tr key={s.slug} className="border-t border-border">
                <td className="px-2 py-3.5 tabular-nums text-secondary">{i + 1}</td>
                <td className="px-2 py-3.5">
                  <Link href={`/strategies/${s.slug}`} className="font-medium text-primary transition hover:opacity-80">
                    {s.title}
                  </Link>
                  <div className="mt-1 text-[12px] text-secondary">{r.holdings.map((h) => `${h.name} ${h.weight}%`).join(" · ")}</div>
                </td>
                <td className={`px-2 py-3.5 text-right font-semibold tabular-nums ${r.cagr >= 0 ? "text-up" : "text-down"}`}>{pct(r.cagr)}</td>
                <td className="px-2 py-3.5 text-right tabular-nums text-down">-{drop(r.mdd)}</td>
                <td className="px-2 py-3.5 text-right tabular-nums text-primary">{(r.cagr / Math.abs(r.mdd || 1)).toFixed(2)}</td>
                <td className={`px-2 py-3.5 text-right tabular-nums ${r.dca >= 0 ? "text-up" : "text-down"}`}>{pct(r.dca, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] leading-6 text-secondary">
        &quot;위험 대비&quot;는 연평균 수익률을 최대낙폭으로 나눈 값입니다. 높을수록 같은 하락을 견디고 더 많이 번 전략입니다. 지난 10년은 미국 주식,
        특히 기술주가 유난히 강했던 시기라는 점을 감안하세요. 다음 10년도 같으리라는 보장은 없습니다.
      </p>

      <Disclaimer dataEnd={dataEnd} />
    </article>
  );
}
