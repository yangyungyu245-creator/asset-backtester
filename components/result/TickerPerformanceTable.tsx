"use client";

import Link from "next/link";
import { StockLogo } from "@/components/asset/StockLogo";
import type { TickerPerformance } from "@/lib/simulation/types";
import { formatCompactKRW, formatPercentValue } from "./format";

type TickerPerformanceTableProps = {
  rows: TickerPerformance[];
};

function getValueClassName(value: number) {
  if (value > 0) {
    return "text-up";
  }

  if (value < 0) {
    return "text-down";
  }

  return "text-secondary";
}

export function TickerPerformanceTable({ rows }: TickerPerformanceTableProps) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-border-strong bg-card p-4 shadow-subtle sm:p-5">
      <div>
        <h2 className="text-[22px] font-semibold text-primary">
          종목별 최종 성과
        </h2>
        <p className="mt-1 text-sm text-secondary">
          각 종목에 투입된 원금과 종료 시점 평가액을 비교합니다.
        </p>
      </div>

      <div className="mt-5 max-w-full overflow-x-auto">
        <table className="min-w-[760px] w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase text-secondary">
            <tr>
              <th className="py-3 pr-4 font-medium">종목</th>
              <th className="px-4 py-3 text-right font-medium">최종 원금</th>
              <th className="px-4 py-3 text-right font-medium">평가액</th>
              <th className="px-4 py-3 text-right font-medium">수익금</th>
              <th className="px-4 py-3 text-right font-medium">수익률</th>
              <th className="py-3 pl-4 text-right font-medium">최종 비중</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 dark:divide-white/10">
            {rows.map((row) => (
              <tr key={row.ticker}>
                <td className="py-3 pr-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <StockLogo
                      symbol={row.ticker}
                      name={row.name_ko || row.name}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <Link
                        href={`/asset/${encodeURIComponent(row.ticker)}`}
                        className="block max-w-52 truncate text-[14px] font-medium text-primary transition hover:opacity-70"
                      >
                        {row.name_ko || row.name || row.ticker}
                      </Link>
                      <div className="mt-0.5 text-[12px] tabular-nums text-secondary">
                        {row.ticker}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-right text-secondary">
                  {formatCompactKRW(row.contributions)}
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-primary">
                  {formatCompactKRW(row.finalValue)}
                </td>
                <td
                  className={`px-4 py-3 text-right font-medium ${getValueClassName(
                    row.profit,
                  )}`}
                >
                  {formatCompactKRW(row.profit)}
                </td>
                <td
                  className={`px-4 py-3 text-right font-medium ${getValueClassName(
                    row.returnRate,
                  )}`}
                >
                  {formatPercentValue(row.returnRate, 1)}
                </td>
                <td className="py-3 pl-4 text-right text-secondary">
                  {formatPercentValue(row.finalWeight, 1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
