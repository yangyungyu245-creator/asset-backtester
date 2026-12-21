import Link from "next/link";
import { getEventStats, getRelated, holdingsAsOf, type StatRow } from "@/lib/catalyst/static";
import { stockHref } from "./CatalystCard";

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(1)}%`;
const share = (v: number) => `${Math.round(v * 100)}%`;
const BENCH = { SPY: "S&P500(SPY)", "069500.KS": "코스피200(KODEX 200)" } as Record<string, string>;

function Row({ label, s }: { label: string; s: StatRow }) {
  if (!s) return null;
  return (
    <tr className="border-t border-border">
      <th scope="row" className="py-2.5 pr-3 text-left font-medium text-primary">{label}</th>
      <td className="py-2.5 pr-3 text-right tabular-nums">{s.n}번</td>
      <td className="py-2.5 pr-3 text-right tabular-nums">
        {signed(s.med5)} <span className="text-secondary">({share(s.up5)})</span>
      </td>
      <td className="py-2.5 text-right tabular-nums">
        {signed(s.med20)} <span className="text-secondary">({share(s.up20)})</span>
      </td>
    </tr>
  );
}

/** 과거 통계(사후 기록) — 서버에서 정적으로 그린다 */
export function EventStatsBlock({ ticker, name }: { ticker: string; name: string }) {
  const s = getEventStats(ticker);
  if (!s) return null;
  return (
    <section className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-primary">{name}, 크게 움직인 다음에는</h2>
      <p className="mt-1 text-[12px] leading-5 text-secondary">
        {s.from} ~ {s.to} 수정 종가 기준 · 그 날 종가부터 5·20거래일 뒤까지의 수익률 중앙값, 괄호는 오른 비율
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[420px] text-[13px] text-primary">
          <thead>
            <tr className="text-[11px] text-secondary">
              <th scope="col" className="pb-2 text-left font-normal">그 날</th>
              <th scope="col" className="pb-2 pr-3 text-right font-normal">횟수</th>
              <th scope="col" className="pb-2 pr-3 text-right font-normal">5거래일 뒤</th>
              <th scope="col" className="pb-2 text-right font-normal">20거래일 뒤</th>
            </tr>
          </thead>
          <tbody>
            <Row label="하루 −5% 이하" s={s.down5} />
            <Row label="하루 +5% 이상" s={s.up5} />
            <Row label="평소의 2.5배 넘게 하락" s={s.zDown} />
            <Row label="평소의 2.5배 넘게 상승" s={s.zUp} />
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[12px] leading-5 text-secondary">
        20번 미만인 경우는 표에서 뺐습니다. 지난 기록을 센 것일 뿐이며, 다음에도 같으리라는 뜻이 아닙니다. 투자 권유가 아닙니다.
      </p>
    </section>
  );
}

/** 연관 종목 — 사실 관계(ETF 편입·같은 업종·가격 상관)만 */
export function RelatedBlock({ ticker, name }: { ticker: string; name: string }) {
  const r = getRelated(ticker);
  if (!r || (!r.etfs.length && !r.corr.length && r.beta == null)) return null;
  return (
    <section className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-primary">{name}와 함께 움직이는 것들</h2>
      <div className="mt-3 grid gap-4 text-[13px] leading-6 text-secondary">
        {r.beta != null && r.bench ? (
          <p>
            <span className="font-semibold text-primary">시장 민감도(베타) {r.beta.toFixed(2)}</span> — 최근 250거래일 동안 {BENCH[r.bench] ?? r.bench}가 1% 움직일 때 평균 {r.beta.toFixed(2)}% 움직였습니다.
          </p>
        ) : null}
        {r.corr.length ? (
          <div>
            <p className="font-semibold text-primary">하루 수익률이 비슷하게 움직인 종목 (상관계수, 최근 250거래일)</p>
            <ul className="mt-1 flex flex-wrap gap-2">
              {r.corr.map((c) => (
                <li key={c.ticker}>
                  <Link href={stockHref(c.ticker)} className="inline-flex h-9 items-center rounded-full border border-border px-3 text-primary hover:border-border-strong">
                    {c.name} <span className="ml-1.5 tabular-nums text-secondary">{c.rho.toFixed(2)}</span>
                    {c.lag ? <span className="ml-1 text-[11px] text-secondary">(하루 시차)</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {r.etfs.length ? (
          <div>
            <p className="font-semibold text-primary">이 종목을 담은 ETF {r.etfCount}개 중 비중이 큰 순서</p>
            <ul className="mt-1 flex flex-wrap gap-2">
              {r.etfs.map((e) => (
                <li key={e.etf}>
                  <Link href={stockHref(e.etf)} className="inline-flex h-9 items-center rounded-full border border-border px-3 text-primary hover:border-border-strong">
                    {e.etf} <span className="ml-1.5 tabular-nums text-secondary">{e.weight.toFixed(1)}%</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      <p className="mt-3 text-[12px] leading-5 text-secondary">
        상관계수는 지난 기록의 통계이며 원인을 뜻하지 않습니다.{holdingsAsOf ? ` ETF 편입 비중은 ${holdingsAsOf} 기준, 이 사이트가 다루는 ETF만 셌습니다.` : ""}
      </p>
    </section>
  );
}
