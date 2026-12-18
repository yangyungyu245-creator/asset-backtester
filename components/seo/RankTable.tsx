import Link from "next/link";
import { drop, josa, longestPeriod, pct, rankKey, shortName, type SeoTicker } from "@/lib/seo/data";

/** 허브 순위표. 10년 연평균 순(10년 데이터가 없는 종목은 더 짧은 기간 순으로 뒤에). */
export function RankTable({ tickers }: { tickers: SeoTicker[] }) {
  const rows = [...tickers].sort((a, b) => rankKey(b) - rankKey(a));
  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full min-w-[680px] text-sm">
        <thead>
          <tr className="text-left text-xs text-secondary">
            <th className="px-2 py-2 font-semibold">#</th>
            <th className="px-2 py-2 font-semibold">종목</th>
            <th className="px-2 py-2 text-right font-semibold">1년</th>
            <th className="px-2 py-2 text-right font-semibold">3년 연평균</th>
            <th className="px-2 py-2 text-right font-semibold">5년 연평균</th>
            <th className="px-2 py-2 text-right font-semibold">10년 연평균</th>
            <th className="px-2 py-2 text-right font-semibold">최대낙폭</th>
            <th className="px-2 py-2 text-right font-semibold" title="연평균 수익률 ÷ 최대낙폭. 높을수록 같은 하락을 견디고 더 많이 번 종목">위험 대비</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t, i) => {
            const lp = longestPeriod(t);
            const cell = (v: number | null | undefined) =>
              v == null ? (
                <span className="text-secondary">—</span>
              ) : (
                <span className={v >= 0 ? "text-up" : "text-down"}>{pct(v)}</span>
              );
            return (
              <tr key={t.ticker} className="border-t border-border">
                <td className="px-2 py-2.5 tabular-nums text-secondary">{i + 1}</td>
                <td className="px-2 py-2.5">
                  <Link href={`/stocks/${t.slug}`} className="font-semibold text-primary hover:text-brand">
                    {shortName(t)}
                  </Link>
                  {/^\d/.test(t.ticker) ? null : <span className="ml-1.5 text-xs text-secondary">{t.nameKo !== t.ticker ? t.nameKo : ""}</span>}
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums">{cell(t.periods[1]?.total)}</td>
                <td className="px-2 py-2.5 text-right tabular-nums">{cell(t.periods[3]?.cagr)}</td>
                <td className="px-2 py-2.5 text-right tabular-nums">{cell(t.periods[5]?.cagr)}</td>
                <td className="px-2 py-2.5 text-right font-bold tabular-nums">{cell(t.periods[10]?.cagr)}</td>
                <td className="px-2 py-2.5 text-right tabular-nums text-down">{lp ? `-${drop(t.periods[lp]!.mdd)}` : "—"}</td>
                <td className="px-2 py-2.5 text-right tabular-nums text-secondary">
                  {lp && t.periods[lp]!.mdd < 0 ? (t.periods[lp]!.cagr / Math.abs(t.periods[lp]!.mdd)).toFixed(2) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** 허브 요약 문장: 1위, 시장 대비 이긴 종목 수, 가장 깊은 낙폭 */
export function hubSummary(tickers: SeoTicker[], spyCagr10: number | null) {
  const ten = tickers.filter((t) => t.periods[10]);
  const out: string[] = [];
  if (ten.length >= 2) {
    const sorted = [...ten].sort((a, b) => b.periods[10]!.cagr - a.periods[10]!.cagr);
    const top = sorted[0];
    const last = sorted[sorted.length - 1];
    out.push(
      `10년 데이터가 있는 ${ten.length}개 중 연평균 수익률 1위는 ${shortName(top)}(${pct(top.periods[10]!.cagr)}), 꼴찌는 ${shortName(last)}(${pct(last.periods[10]!.cagr)})입니다.`,
    );
    if (spyCagr10 != null) {
      const beat = ten.filter((t) => t.periods[10]!.cagr > spyCagr10).length;
      out.push(`S&P500(연 ${pct(spyCagr10)})보다 높았던 종목은 ${beat}개입니다.`);
    }
    const deepest = [...ten].sort((a, b) => a.periods[10]!.mdd - b.periods[10]!.mdd)[0];
    out.push(`같은 10년 동안 가장 깊게 빠진 종목은 ${josa(shortName(deepest), "으로", "로")}, 고점 대비 ${drop(deepest.periods[10]!.mdd)}까지 내려간 적이 있습니다.`);
  }
  const one = tickers.filter((t) => t.periods[1]);
  if (one.length >= 2) {
    const best = [...one].sort((a, b) => b.periods[1]!.total - a.periods[1]!.total)[0];
    out.push(`최근 1년만 보면 ${josa(shortName(best), "이", "가")} ${pct(best.periods[1]!.total, 0)}로 가장 많이 올랐습니다.`);
  }
  return out;
}
