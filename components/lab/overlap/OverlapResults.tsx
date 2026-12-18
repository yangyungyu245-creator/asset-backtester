"use client";

import { useState } from "react";
import { josa } from "@/lib/text/josa";
import type { LookThrough, OverlapMatrix } from "@/lib/lab/overlap";
import { FUND_COLORS, fmtPct, type Resolved } from "./holdingsData";

const EYEBROW = "text-[11px] font-medium uppercase tracking-[0.24em] text-secondary";

/** 실질 상위 종목 막대 — 어느 ETF를 통해 들어왔는지 색으로 나눈다 */
export function ExposureBars({ lt, resolved }: { lt: LookThrough; resolved: Resolved[] }) {
  const [more, setMore] = useState(false);
  const list = lt.exposures.slice(0, more ? 30 : 12);
  const max = list.length ? list[0].weight : 1;
  const colorOf: Record<string, string> = {};
  resolved.forEach((r, i) => {
    colorOf[r.fund.ticker] = FUND_COLORS[i % FUND_COLORS.length];
  });

  return (
    <section className="min-w-0 rounded-[24px] border border-border bg-card p-5 sm:p-7">
      <p className={EYEBROW}>Look-through</p>
      <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">실제로 들고 있는 종목</h2>
      <p className="mt-1 text-[13px] leading-6 text-secondary">
        ETF 껍데기를 벗기고 종목별로 다시 더한 비중입니다. 막대 색은 그 종목이 어느 ETF를 통해 들어왔는지를 뜻합니다.
        {lt.isLowerBound ? " 일부 ETF는 상위 10개만 알려져 있어, 아래 숫자는 “적어도 이만큼”입니다." : ""}
      </p>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-secondary">
        {resolved.map((r) => (
          <span key={r.row.id} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: colorOf[r.fund.ticker] }} />
            {r.fund.ticker}
          </span>
        ))}
      </div>

      <ol className="mt-5 grid gap-3">
        {list.map((e, i) => (
          <li key={e.symbol} className="grid min-w-0 grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
            <span className="text-[12px] tabular-nums text-secondary">{i + 1}</span>
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="shrink-0 text-[14px] font-medium text-primary">{e.symbol}</span>
              <span className="truncate text-[12px] text-secondary">{e.name}</span>
            </span>
            <span className={`text-[14px] font-semibold tabular-nums ${i === 0 ? "text-brand" : "text-primary"}`}>
              {lt.isLowerBound ? "≥ " : ""}
              {fmtPct(e.weight, 2)}
            </span>
            <span className="col-start-2 col-end-4 flex h-2 overflow-hidden rounded-full bg-card-subtle" title={e.via.map((v) => `${v.ticker} ${v.weight.toFixed(2)}%`).join(" + ")}>
              {e.via.map((v) => (
                <span key={v.ticker} className="h-full" style={{ width: `${(v.weight / max) * 100}%`, background: colorOf[v.ticker] }} />
              ))}
            </span>
          </li>
        ))}
      </ol>

      {lt.exposures.length > 12 ? (
        <button type="button" onClick={() => setMore((v) => !v)} className="mt-5 rounded-full border border-border-strong px-4 py-2 text-[13px] font-medium text-primary transition hover:bg-card-subtle">
          {more ? "12개만 보기" : `30개까지 보기 (전체 ${lt.count.toLocaleString("ko-KR")}종목)`}
        </button>
      ) : null}
    </section>
  );
}

/** 쌍별 겹침 행렬 + 고른 쌍의 공통 종목 */
export function MatrixCard({ matrix, resolved }: { matrix: OverlapMatrix; resolved: Resolved[] }) {
  const n = matrix.tickers.length;
  const [sel, setSel] = useState<[number, number]>([0, 1]);
  const i = sel[0] < n && sel[1] < n && sel[0] !== sel[1] ? sel[0] : 0;
  const j = sel[0] < n && sel[1] < n && sel[0] !== sel[1] ? sel[1] : 1;
  const pair = n >= 2 ? matrix.cells[i][j] : null;
  if (n < 2 || !pair) return null;
  const anyLower = matrix.cells.some((row) => row.some((c) => c && c.isLowerBound));

  return (
    <section className="min-w-0 rounded-[24px] border border-border bg-card p-5 sm:p-7">
      <p className={EYEBROW}>Overlap matrix</p>
      <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">둘씩 짝지어 본 겹침</h2>
      <p className="mt-1 text-[13px] leading-6 text-secondary">
        겹침은 두 ETF에 함께 들어 있는 종목마다 둘 중 작은 비중을 더한 값입니다. 0%면 완전히 다른 바구니, 100%면 같은 바구니입니다. 칸을 누르면 공통 종목이
        아래에 나옵니다.
      </p>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[280px] border-separate border-spacing-1 text-center text-[13px] tabular-nums">
          <thead>
            <tr>
              <th className="w-14" />
              {matrix.tickers.map((t) => (
                <th key={t} className="px-1 py-1 text-[12px] font-medium text-secondary">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.cells.map((row, r) => (
              <tr key={matrix.tickers[r]}>
                <th className="px-1 text-left text-[12px] font-medium text-secondary">{matrix.tickers[r]}</th>
                {row.map((c, k) =>
                  c ? (
                    <td key={k} className="p-0">
                      <button
                        type="button"
                        onClick={() => setSel([r, k])}
                        aria-pressed={r === i && k === j}
                        aria-label={`${josa(matrix.tickers[r], "과", "와")} ${matrix.tickers[k]}의 겹침 ${c.overlap.toFixed(1)}%`}
                        className={`relative h-11 w-full overflow-hidden rounded-lg border text-[13px] font-medium text-primary transition ${
                          (r === i && k === j) || (r === j && k === i) ? "border-primary" : "border-transparent hover:border-border-strong"
                        }`}
                      >
                        <span className="absolute inset-0 bg-brand" style={{ opacity: 0.06 + (Math.min(100, c.overlap) / 100) * 0.5 }} />
                        <span className="relative">
                          {c.isLowerBound ? "≥ " : ""}
                          {c.overlap.toFixed(1)}%
                        </span>
                      </button>
                    </td>
                  ) : (
                    <td key={k} className="h-11 rounded-lg bg-card-subtle text-secondary">
                      –
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {anyLower ? (
        <p className="mt-3 text-[12px] leading-5 text-secondary">
          “≥” 표시는 상위 10개만 알려진 ETF가 낀 쌍입니다. 알려진 종목만으로 계산했으므로 실제 겹침은 이 값보다 크거나 같습니다.
        </p>
      ) : null}

      <div className="mt-6 rounded-2xl bg-card-subtle p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[14px] font-medium text-primary">
            {matrix.tickers[i]} × {matrix.tickers[j]}
          </p>
          <p className="text-[12px] tabular-nums text-secondary">
            공통 종목 {pair.commonCount.toLocaleString("ko-KR")}개 · {matrix.tickers[i]} {pair.countA.toLocaleString("ko-KR")}종목 · {matrix.tickers[j]}{" "}
            {pair.countB.toLocaleString("ko-KR")}종목
          </p>
        </div>
        <p className="mt-2 text-[26px] font-semibold tabular-nums tracking-[-0.02em] text-primary">
          {pair.isLowerBound ? "최소 " : ""}
          {pair.overlap.toFixed(1)}%
        </p>
        {pair.isLowerBound ? (
          <p className="mt-1 text-[12px] leading-5 text-secondary">
            알려지지 않은 종목이 전부 겹친다고 쳐도 {pair.upperBound.toFixed(1)}%를 넘지 않습니다. 실제 값은 그 사이 어딘가입니다.
          </p>
        ) : null}
        {pair.common.length ? (
          <table className="mt-4 w-full table-fixed text-[13px] tabular-nums">
            <thead>
              <tr className="text-[11px] text-secondary">
                <th className="py-1 text-left font-medium">공통 종목</th>
                <th className="w-[64px] py-1 text-right font-medium">{matrix.tickers[i]}</th>
                <th className="w-[64px] py-1 text-right font-medium">{matrix.tickers[j]}</th>
                <th className="w-[64px] py-1 text-right font-medium">겹침</th>
              </tr>
            </thead>
            <tbody>
              {pair.common.slice(0, 10).map((c) => (
                <tr key={c.symbol} className="border-t border-border">
                  <td className="truncate py-1.5 text-left text-primary">
                    {c.symbol} <span className="text-[12px] text-secondary">{c.name}</span>
                  </td>
                  <td className="py-1.5 text-right text-secondary">{c.weightA.toFixed(2)}</td>
                  <td className="py-1.5 text-right text-secondary">{c.weightB.toFixed(2)}</td>
                  <td className="py-1.5 text-right font-medium text-primary">{c.overlap.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-3 text-[13px] text-secondary">알려진 보유 종목 가운데 겹치는 것이 없습니다.</p>
        )}
        {pair.common.length > 10 ? <p className="mt-2 text-[12px] text-secondary">겹치는 비중이 큰 10개만 표시했습니다. 단위 %.</p> : null}
      </div>
      <p className="sr-only">{resolved.map((r) => r.label).join(", ")}</p>
    </section>
  );
}

/** 섹터별 노출 */
export function SectorCard({ lt }: { lt: LookThrough }) {
  if (!lt.sectors.length) return null;
  const max = lt.sectors[0].weight;
  return (
    <section className="min-w-0 rounded-[24px] border border-border bg-card p-5 sm:p-7">
      <p className={EYEBROW}>Sectors</p>
      <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">업종(섹터)별 비중</h2>
      <p className="mt-1 text-[13px] leading-6 text-secondary">각 ETF의 업종 비중(Yahoo Finance 분류)을 포트폴리오 비중대로 더했습니다.</p>
      <ul className="mt-5 grid gap-2.5">
        {lt.sectors.map((s) => (
          <li key={s.key} className="grid min-w-0 grid-cols-[84px_minmax(0,1fr)_52px] items-center gap-3 text-[13px]">
            <span className="truncate text-secondary">{s.name}</span>
            <span className="h-2 overflow-hidden rounded-full bg-card-subtle">
              <span className="block h-full rounded-full bg-primary opacity-70" style={{ width: `${(s.weight / max) * 100}%` }} />
            </span>
            <span className="text-right font-medium tabular-nums text-primary">{s.weight.toFixed(1)}%</span>
          </li>
        ))}
      </ul>
      {lt.sectorUnknownPct > 0.5 ? (
        <p className="mt-4 text-[12px] leading-5 text-secondary">
          분류하지 못한 비중 {lt.sectorUnknownPct.toFixed(1)}% — 개별 주식으로 넣은 종목과 현금 등은 업종 정보가 없어 빠졌습니다.
        </p>
      ) : null}
    </section>
  );
}

/** 데이터 기준일·출처·부분 데이터 여부 */
export function SourcesCard({ resolved, generatedAt }: { resolved: Resolved[]; generatedAt: string }) {
  return (
    <section className="min-w-0 rounded-[24px] border border-border bg-card p-5 sm:p-7">
      <p className={EYEBROW}>Data</p>
      <h2 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-primary">이 계산에 쓴 데이터</h2>
      <ul className="mt-4 grid gap-px overflow-hidden rounded-2xl border border-border bg-border text-[13px]">
        {resolved.map((r) => {
          const e = r.entry;
          return (
            <li key={r.row.id} className="grid min-w-0 gap-1 bg-card px-4 py-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="font-medium text-primary">{r.fund.ticker}</span>
                <span className="min-w-0 truncate text-secondary">{r.label}</span>
                {!e ? (
                  <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-secondary">개별 주식</span>
                ) : r.fund.partial ? (
                  <span className="rounded-full border border-brand/50 px-2 py-0.5 text-[11px] text-brand">부분 데이터 · 상위 {e.count}개</span>
                ) : (
                  <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-secondary">전체 {e.count?.toLocaleString("ko-KR")}종목</span>
                )}
              </div>
              {e ? (
                <p className="text-[12px] leading-5 text-secondary">
                  {r.proxied ? `${r.fund.ticker}의 전체 목록을 구하지 못해, 같은 지수를 따르는 ${r.dataTicker}의 보유 종목으로 대신 계산했습니다. ` : ""}
                  기준일 {e.asOf ?? `알 수 없음(${e.fetchedAt} 조회)`} · 출처{" "}
                  {e.sourceUrl ? (
                    <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2 hover:text-primary">
                      {e.source}
                    </a>
                  ) : (
                    e.source
                  )}
                  {e.method ? ` · ${e.method}` : ""}
                  {r.fund.partial ? ` · 알려진 비중 합계 ${e.coveragePct?.toFixed(1)}%` : ""}
                </p>
              ) : (
                <p className="text-[12px] leading-5 text-secondary">그 종목 100%로 계산합니다.</p>
              )}
              {e && r.fund.partial && e.reason ? <p className="text-[12px] leading-5 text-secondary">전체 목록이 없는 이유: {e.reason}</p> : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[12px] leading-5 text-secondary">
        데이터 파일을 만든 날: {generatedAt}. ETF마다 공시 주기가 달라 기준일이 서로 다를 수 있고, 그 사이 주가가 움직인 만큼 비중도 달라집니다.
      </p>
    </section>
  );
}
