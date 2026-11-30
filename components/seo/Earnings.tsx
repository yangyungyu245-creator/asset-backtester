import { Section } from "@/components/seo/SeoBits";
import { earningsFacts, fundamentalsDate, growth, quarterLabel, usd, yearAgo, type Fundamentals } from "@/lib/seo/fundamentals";

/** 종목 페이지의 분기 실적 섹션 (SEC 공시 기반). 매출 막대 + 최근 8분기 표. */
export function Earnings({ name, f }: { name: string; f: Fundamentals }) {
  const facts = earningsFacts(name, f);
  const bars = f.quarters.filter((q) => q.revenue != null);
  const max = Math.max(...bars.map((q) => q.revenue ?? 0), 1);
  const rows = [...f.quarters].slice(-8).reverse();

  return (
    <Section title={`${name} 분기 실적`} aside={<span className="text-xs text-secondary">SEC 공시 · {fundamentalsDate} 수집</span>}>
      <div className="grid gap-1.5 text-[15px] leading-relaxed text-primary">
        {facts.map((s) => (
          <p key={s}>{s}</p>
        ))}
      </div>

      <div className="mt-6" role="img" aria-label={`${name} 분기별 매출 추이`}>
        <div className="flex h-32 items-end gap-1.5 sm:gap-2">
          {bars.map((q, i) => (
            <div key={q.end} className="flex h-full min-w-0 flex-1 flex-col justify-end">
              <div
                className={`w-full rounded-t-md ${i === bars.length - 1 ? "bg-brand" : "bg-border-strong"}`}
                style={{ height: `${Math.max(3, ((q.revenue ?? 0) / max) * 100)}%` }}
                title={`${q.end} 매출 ${usd(q.revenue)}`}
              />
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5 sm:gap-2">
          {bars.map((q, i) => (
            <span key={q.end} className="min-w-0 flex-1 overflow-hidden text-center text-[10px] tabular-nums text-secondary">
              {/* 좁은 화면에서는 라벨이 겹쳐 페이지가 옆으로 늘어난다 → 하나 걸러 하나만 */}
              <span className={(bars.length - 1 - i) % 2 === 1 ? "hidden sm:inline" : ""}>{quarterLabel(q.end)}</span>
            </span>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-secondary">분기별 매출 (분기 종료 연.월)</p>
      </div>

      <div className="-mx-2 mt-5 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-xs text-secondary">
              <th className="px-2 py-2 font-semibold">분기 종료</th>
              <th className="px-2 py-2 text-right font-semibold">매출</th>
              <th className="px-2 py-2 text-right font-semibold">전년 동기 대비</th>
              <th className="px-2 py-2 text-right font-semibold">영업이익</th>
              <th className="px-2 py-2 text-right font-semibold">순이익</th>
              <th className="px-2 py-2 text-right font-semibold">주당순이익</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((q) => {
              const g = growth(q.revenue, yearAgo(f.quarters, q)?.revenue);
              return (
                <tr key={q.end} className="border-t border-border">
                  <td className="px-2 py-2.5 tabular-nums text-primary">{q.end}</td>
                  <td className="px-2 py-2.5 text-right font-semibold tabular-nums text-primary">{usd(q.revenue)}</td>
                  <td className={`px-2 py-2.5 text-right tabular-nums ${g == null ? "text-secondary" : g >= 0 ? "text-up" : "text-down"}`}>
                    {g == null ? "—" : `${g >= 0 ? "+" : ""}${(g * 100).toFixed(0)}%`}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-primary">{usd(q.operatingIncome)}</td>
                  <td className={`px-2 py-2.5 text-right tabular-nums ${(q.netIncome ?? 0) < 0 ? "text-down" : "text-primary"}`}>{usd(q.netIncome)}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-primary">{q.eps == null ? "—" : `$${q.eps.toFixed(2)}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs leading-5 text-secondary">
        출처: 미국 증권거래위원회(SEC) EDGAR에 회사가 제출한 10-Q·10-K 공시. 회계연도는 회사마다 다르며, 4분기 수치는 연간 실적에서 앞 세 분기를
        뺀 값입니다(주당순이익은 근사치). {f.industry ? `SEC 업종 분류: ${f.industry}.` : ""}
      </p>
    </Section>
  );
}
