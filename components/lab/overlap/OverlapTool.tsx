"use client";

import { useEffect, useMemo, useState } from "react";
import { josa } from "@/lib/text/josa";
import { lookThrough, overlapMatrix, SHARE_CLASS_ALIASES } from "@/lib/lab/overlap";
import { ExposureBars, MatrixCard, SectorCard, SourcesCard } from "./OverlapResults";
import { buildStockNames, etfLabel, FUND_COLORS, fmtPct, resolveRow, type HoldingsFile, type Resolved, type Row } from "./holdingsData";

/**
 * ETF 겹침·실질 노출 도구.
 * 보유 종목 데이터(/data/_holdings.json)를 한 번 받아 브라우저에서 계산한다. 계산은 lib/lab/overlap.ts.
 */
const MAX_ROWS = 5;
const DEFAULT_ROWS: Row[] = [
  { id: 1, kind: "etf", ticker: "QQQ", weight: 50 },
  { id: 2, kind: "etf", ticker: "SPY", weight: 50 },
];
const EXCLUDED_KIND_KO: Record<string, string> = {
  leveraged: "레버리지",
  inverse: "인버스",
  covered_call: "커버드콜",
  bond: "채권",
  commodity: "원자재",
  crypto: "가상자산",
};

export function OverlapTool() {
  const [data, setData] = useState<HoldingsFile | null>(null);
  const [error, setError] = useState(false);
  const [rows, setRows] = useState<Row[]>(DEFAULT_ROWS);
  const [nextId, setNextId] = useState(3);
  const [useTwin, setUseTwin] = useState(true);
  const [mergeClasses, setMergeClasses] = useState(true);
  const [stockInput, setStockInput] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/data/_holdings.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: HoldingsFile) => {
        if (alive) setData(j);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const stockNames = useMemo(() => (data ? buildStockNames(data) : {}), [data]);
  const options = useMemo(() => {
    if (!data) return { full: [] as string[], partial: [] as string[], excluded: [] as string[] };
    const all = Object.keys(data.etfs).sort();
    return {
      full: all.filter((t) => data.etfs[t].status === "full"),
      partial: all.filter((t) => data.etfs[t].status === "partial"),
      excluded: all.filter((t) => data.etfs[t].status === "excluded"),
    };
  }, [data]);

  const resolved = useMemo(() => {
    if (!data) return [] as Resolved[];
    const seen: Record<string, boolean> = {};
    const out: Resolved[] = [];
    rows.forEach((row) => {
      if (!(row.weight > 0)) return;
      const r = resolveRow(row, data, useTwin, stockNames);
      if (!r || seen[r.fund.ticker]) return; // 같은 티커가 두 줄이면 첫 줄만 쓴다
      seen[r.fund.ticker] = true;
      out.push(r);
    });
    return out;
  }, [data, rows, useTwin, stockNames]);

  const aliases = mergeClasses ? SHARE_CLASS_ALIASES : undefined;
  const lt = useMemo(() => lookThrough(resolved.map((r) => ({ fund: r.fund, weight: r.row.weight })), aliases), [resolved, aliases]);
  const matrix = useMemo(() => overlapMatrix(resolved.map((r) => r.fund), aliases), [resolved, aliases]);

  const weightSum = rows.reduce((s, r) => s + (r.weight > 0 ? r.weight : 0), 0);
  const duplicate = rows.some((r, i) => rows.findIndex((x) => x.ticker.toUpperCase() === r.ticker.toUpperCase()) !== i);
  const twinAvailable = !!data && rows.some((r) => r.kind === "etf" && data.etfs[r.ticker]?.partial && data.etfs[r.ticker]?.indexTwin);

  const update = (id: number, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id: number) => setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  const add = (kind: Row["kind"], ticker: string) => {
    if (rows.length >= MAX_ROWS || !ticker) return;
    setRows((prev) => [...prev, { id: nextId, kind, ticker, weight: 0 }]);
    setNextId((v) => v + 1);
  };
  const equalize = () => {
    const each = Math.round((100 / rows.length) * 10) / 10;
    setRows((prev) => prev.map((r, i) => ({ ...r, weight: i === prev.length - 1 ? Math.round((100 - each * (prev.length - 1)) * 10) / 10 : each })));
  };
  const addStock = () => {
    const sym = stockInput.trim().toUpperCase().replace(/[./ ]/g, "-");
    if (!/^[A-Z0-9-]{1,12}$/.test(sym)) return;
    add("stock", sym);
    setStockInput("");
  };

  if (error) {
    return (
      <div className="rounded-[24px] border border-border bg-card p-8 text-center">
        <p className="text-[18px] font-medium text-primary">보유 종목 데이터를 불러오지 못했어요</p>
        <p className="mt-2 text-[14px] text-secondary">잠시 뒤 새로 고침해 주세요.</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]" aria-busy="true">
        <div className="h-[320px] animate-pulse rounded-[24px] bg-card-subtle" />
        <div className="h-[320px] animate-pulse rounded-[24px] bg-card-subtle" />
      </div>
    );
  }

  const firstUnused = options.full.concat(options.partial).filter((t) => !rows.some((r) => r.ticker === t))[0];
  const top = lt.top;
  const lower = lt.isLowerBound;

  return (
    <div className="grid min-w-0 gap-6">
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* 입력 */}
        <div className="min-w-0 rounded-[24px] border border-border bg-card p-5 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[13px] font-medium text-secondary">포트폴리오 구성 (최대 {MAX_ROWS}개)</p>
            <button type="button" onClick={equalize} className="text-[12px] text-secondary underline underline-offset-2 hover:text-primary">
              똑같이 나누기
            </button>
          </div>

          <ul className="mt-4 grid gap-3">
            {rows.map((row, idx) => {
              const e = row.kind === "etf" ? data.etfs[row.ticker] : undefined;
              return (
                <li key={row.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_104px_36px] items-center gap-2">
                  <span className="flex h-12 min-w-0 items-center gap-2 rounded-xl border border-transparent bg-card-subtle px-3 transition focus-within:border-border-strong focus-within:bg-card">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: FUND_COLORS[idx % FUND_COLORS.length] }} />
                    {row.kind === "etf" ? (
                      <select
                        aria-label={`${idx + 1}번째 ETF`}
                        value={row.ticker}
                        onChange={(ev) => update(row.id, { ticker: ev.target.value })}
                        className="min-w-0 flex-1 truncate bg-transparent text-[15px] font-medium text-primary outline-none"
                      >
                        <optgroup label="전체 보유 종목이 있는 ETF">
                          {options.full.map((t) => (
                            <option key={t} value={t}>
                              {t} · {etfLabel(t, data.etfs[t])}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="상위 10개만 있는 ETF (부분 데이터)">
                          {options.partial.map((t) => (
                            <option key={t} value={t}>
                              {t} · {etfLabel(t, data.etfs[t])}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    ) : (
                      <span className="flex min-w-0 flex-1 items-baseline gap-2">
                        <span className="shrink-0 text-[15px] font-medium text-primary">{row.ticker}</span>
                        <span className="truncate text-[12px] text-secondary">{stockNames[row.ticker] || "개별 주식"}</span>
                      </span>
                    )}
                    {e?.partial ? <span className="hidden shrink-0 rounded-full border border-brand/50 px-2 py-0.5 text-[10px] text-brand sm:inline">부분</span> : null}
                  </span>
                  <span className="flex h-12 items-center rounded-xl border border-transparent bg-card-subtle px-3 transition focus-within:border-border-strong focus-within:bg-card">
                    <input
                      type="number"
                      inputMode="decimal"
                      aria-label={`${row.ticker} 비중`}
                      value={Number.isFinite(row.weight) ? row.weight : 0}
                      min={0}
                      max={100}
                      step={5}
                      onChange={(ev) => {
                        const v = Number(ev.target.value);
                        update(row.id, { weight: Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0 });
                      }}
                      className="min-w-0 flex-1 bg-transparent text-right text-[16px] font-medium tabular-nums text-primary outline-none"
                    />
                    <span className="ml-1 shrink-0 text-[14px] text-secondary">%</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(row.id)}
                    disabled={rows.length <= 1}
                    aria-label={`${row.ticker} 빼기`}
                    className="h-9 w-9 rounded-full text-[18px] leading-none text-secondary transition hover:bg-card-subtle hover:text-primary disabled:opacity-30"
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>

          <p className={`mt-3 text-[12px] tabular-nums ${Math.abs(weightSum - 100) < 0.05 ? "text-secondary" : "text-brand"}`}>
            비중 합계 {weightSum.toFixed(1)}%
            {Math.abs(weightSum - 100) < 0.05 ? "" : weightSum > 0 ? " — 100%가 아니어서, 입력한 비율대로 100%에 맞춰 계산합니다." : " — 비중을 입력해 주세요."}
          </p>
          {duplicate ? <p className="mt-1 text-[12px] text-brand">같은 종목이 두 번 들어 있어요. 첫 줄만 계산에 씁니다.</p> : null}

          {rows.length < MAX_ROWS ? (
            <div className="mt-5 grid gap-2 sm:grid-cols-[auto_minmax(0,1fr)]">
              <button
                type="button"
                onClick={() => firstUnused && add("etf", firstUnused)}
                className="h-11 rounded-full bg-primary px-5 text-[14px] font-semibold text-page transition hover:opacity-85"
              >
                ETF 추가
              </button>
              <form
                onSubmit={(ev) => {
                  ev.preventDefault();
                  addStock();
                }}
                className="flex min-w-0 items-center gap-2"
              >
                <input
                  value={stockInput}
                  onChange={(ev) => setStockInput(ev.target.value)}
                  placeholder="개별 주식 티커 (예: NVDA)"
                  aria-label="개별 주식 티커"
                  maxLength={12}
                  className="h-11 min-w-0 flex-1 rounded-full border border-transparent bg-card-subtle px-4 text-[14px] text-primary outline-none transition placeholder:text-secondary focus:border-border-strong focus:bg-card"
                />
                <button type="submit" className="h-11 shrink-0 rounded-full border border-border-strong px-4 text-[14px] font-medium text-primary transition hover:bg-card-subtle">
                  주식 추가
                </button>
              </form>
            </div>
          ) : null}

          <div className="mt-6 grid gap-3 border-t border-border pt-5 text-[13px] text-secondary">
            {twinAvailable ? (
              <label className="flex items-start gap-3">
                <input type="checkbox" checked={useTwin} onChange={(ev) => setUseTwin(ev.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-current" />
                <span className="leading-6">
                  <span className="text-primary">같은 지수 ETF의 전체 목록으로 대신 계산</span>
                  <br />
                  SPY·IVV는 전체 보유 종목을 구하지 못했습니다. 같은 S&amp;P 500 지수를 따르는 VOO의 전체 목록으로 대신 계산합니다. 끄면 상위 10개만으로 계산합니다.
                </span>
              </label>
            ) : null}
            <label className="flex items-start gap-3">
              <input type="checkbox" checked={mergeClasses} onChange={(ev) => setMergeClasses(ev.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-current" />
              <span className="leading-6">
                <span className="text-primary">같은 회사의 다른 주식 종류를 합쳐서 보기</span>
                <br />
                알파벳(구글) A주 GOOGL과 C주 GOOG처럼 한 회사의 주식이 둘로 나뉜 경우 하나로 더합니다.
              </span>
            </label>
          </div>
        </div>

        {/* 요약 */}
        <aside className="min-w-0 lg:sticky lg:top-24" aria-live="polite">
          <div className="surface rounded-[24px] border border-border p-6 shadow-medium">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">한 종목 최대 노출</p>
            {top ? (
              <>
                <p className="mt-3 flex min-w-0 items-baseline gap-3">
                  <span className="text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary">
                    {lower ? "≥ " : ""}
                    {fmtPct(top.weight, 1)}
                  </span>
                  <span className="truncate text-[18px] font-medium text-brand">{top.symbol}</span>
                </p>
                <p className="mt-3 text-[13px] leading-6 text-secondary">
                  이 포트폴리오에 100만 원을 넣으면 그중 {lower ? "적어도 " : "약 "}
                  <span className="tabular-nums text-primary">{Math.round(top.weight * 10000).toLocaleString("ko-KR")}원</span>이 {top.name} 한 종목입니다.
                </p>
                {top.via.length > 1 ? (
                  <p className="mt-1 text-[12px] tabular-nums text-secondary">{top.via.map((v) => `${v.ticker}에서 ${v.weight.toFixed(2)}%`).join(" + ")}</p>
                ) : null}
              </>
            ) : (
              <p className="mt-3 text-[15px] text-secondary">비중을 입력하면 결과가 나옵니다.</p>
            )}

            <dl className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-border bg-border text-[13px]">
              <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
                <dt className="text-secondary">상위 10개 종목 합계</dt>
                <dd className="font-medium tabular-nums text-primary">
                  {lower ? "≥ " : ""}
                  {fmtPct(lt.top10Pct)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
                <dt className="text-secondary">들어 있는 종목 수</dt>
                <dd className="font-medium tabular-nums text-primary">
                  {lt.count.toLocaleString("ko-KR")}개{lower ? " 이상" : ""}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
                <dt className="min-w-0 text-secondary">
                  유효 종목 수
                  <span className="block text-[11px] leading-4">똑같이 나눠 담았다면 몇 종목인 셈인지</span>
                </dt>
                <dd className="shrink-0 font-medium tabular-nums text-primary">{lower ? "–" : `${lt.effectiveCount.toFixed(1)}개`}</dd>
              </div>
              {matrix.tickers.length === 2 && matrix.cells[0][1] ? (
                <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
                  <dt className="text-secondary">
                    {matrix.tickers[0]} × {matrix.tickers[1]} 겹침
                  </dt>
                  <dd className="font-medium tabular-nums text-primary">
                    {matrix.cells[0][1].isLowerBound ? "≥ " : ""}
                    {fmtPct(matrix.cells[0][1].overlap)}
                  </dd>
                </div>
              ) : null}
              {lower ? (
                <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
                  <dt className="text-secondary">무엇인지 모르는 비중</dt>
                  <dd className="font-medium tabular-nums text-brand">{fmtPct(lt.unknownPct)}</dd>
                </div>
              ) : null}
            </dl>

            {lower ? (
              <p className="mt-4 rounded-xl border border-brand/40 px-3 py-2.5 text-[12px] leading-5 text-secondary">
                <span className="font-medium text-brand">하한값입니다.</span> {josa(lt.partialTickers.join(", "), "은", "는")} 상위 10개 종목만 알려져 있습니다. 나머지{" "}
                {fmtPct(lt.unknownPct)}에 무엇이 들었는지 모르므로, 종목별 노출과 겹침은 실제보다 작게 나옵니다.
              </p>
            ) : (
              <p className="mt-4 text-[11px] leading-5 text-secondary">
                전체 보유 종목으로 계산했습니다.
                {lt.residualPct > 0.05 ? ` 현금 등 종목으로 풀리지 않은 비중 ${fmtPct(lt.residualPct, 2)}.` : ""} 기준일과 출처는 아래 “이 계산에 쓴 데이터”에 있습니다.
              </p>
            )}
          </div>
        </aside>
      </div>

      {resolved.length ? (
        <>
          <ExposureBars lt={lt} resolved={resolved} />
          <div className="grid min-w-0 items-start gap-6 lg:grid-cols-2">
            <MatrixCard matrix={matrix} resolved={resolved} />
            <SectorCard lt={lt} />
          </div>
          <SourcesCard resolved={resolved} generatedAt={data.generatedAt} />
        </>
      ) : null}

      <details className="rounded-2xl border border-border bg-card p-5 text-[13px]">
        <summary className="cursor-pointer font-medium text-primary">종목으로 풀 수 없어 뺀 ETF {options.excluded.length}개</summary>
        <p className="mt-3 leading-6 text-secondary">
          아래 상품은 주식을 그대로 들고 있지 않거나(스와프·선물·옵션), 주식이 아닌 자산을 담고 있어 “어느 종목이 몇 %”로 말할 수 없습니다.
        </p>
        <ul className="mt-3 grid gap-2">
          {options.excluded.map((t) => (
            <li key={t} className="grid min-w-0 grid-cols-[56px_64px_minmax(0,1fr)] gap-2 leading-5">
              <span className="font-medium text-primary">{t}</span>
              <span className="text-secondary">{EXCLUDED_KIND_KO[data.etfs[t].excludedKind || ""] || "기타"}</span>
              <span className="min-w-0 text-secondary">{data.etfs[t].reason}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
