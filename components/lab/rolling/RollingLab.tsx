"use client";

import { useEffect, useMemo, useState } from "react";
import { loadTickerData } from "@/lib/data/priceLoader";
import type { TickerData } from "@/lib/simulation/types";
import { analyzeRolling, spacedExtremes, HORIZONS, type HorizonStats, type Window } from "@/lib/lab/rolling";
import { TickerPicker, type Preset } from "@/components/lab/rolling/TickerPicker";
import { DistributionBands } from "@/components/lab/rolling/DistributionBands";
import { StartMonthChart } from "@/components/lab/rolling/StartMonthChart";
import { pct, share, tone, ym, ymd, spanOfDays } from "@/components/lab/rolling/format";

const PRESETS: Preset[] = [
  { ticker: "SPY", label: "S&P 500 (SPY)" },
  { ticker: "QQQ", label: "나스닥 100 (QQQ)" },
  { ticker: "069500.KS", label: "KODEX 200" },
  { ticker: "TLT", label: "미국 장기채 (TLT)" },
  { ticker: "GLD", label: "금 (GLD)" },
];

type Mode = "lump" | "dca";

function Segment<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: string; disabled?: boolean }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap rounded-2xl bg-card-subtle p-1 sm:rounded-full">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          disabled={o.disabled}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-full px-3.5 py-1.5 text-[13px] transition disabled:opacity-35 ${value === o.value ? "bg-primary font-semibold text-page" : "text-secondary hover:text-primary"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Num({ v, digits = 1 }: { v: number | null | undefined; digits?: number }) {
  return <span className={`tabular-nums ${tone(v)}`}>{pct(v, digits)}</span>;
}

function StatsTable({ stats, mode }: { stats: HorizonStats[]; mode: Mode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-right text-[13px]">
        <caption className="sr-only">보유 기간별 연환산 수익률 분포</caption>
        <thead>
          <tr className="border-b border-border text-[12px] text-secondary">
            <th scope="col" className="py-2 pr-3 text-left font-medium">보유 기간</th>
            <th scope="col" className="px-2 py-2 font-medium">구간 수</th>
            <th scope="col" className="px-2 py-2 font-medium">최악</th>
            <th scope="col" className="px-2 py-2 font-medium">하위 10%</th>
            <th scope="col" className="px-2 py-2 font-medium">중앙값</th>
            <th scope="col" className="px-2 py-2 font-medium">상위 10%</th>
            <th scope="col" className="px-2 py-2 font-medium">최고</th>
            <th scope="col" className="py-2 pl-2 font-medium">{mode === "lump" ? "손실로 끝난 비율" : "원금보다 적게 끝난 비율"}</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((s) => (
            <tr key={s.years} className="border-b border-border last:border-0">
              <th scope="row" className="py-2.5 pr-3 text-left font-medium text-primary">{s.years}년</th>
              {s.annual ? (
                <>
                  <td className="px-2 tabular-nums text-secondary">{s.count.toLocaleString("ko-KR")}</td>
                  <td className="px-2"><Num v={s.annual.min} /></td>
                  <td className="px-2"><Num v={s.annual.p10} /></td>
                  <td className="px-2 font-semibold"><Num v={s.annual.median} /></td>
                  <td className="px-2"><Num v={s.annual.p90} /></td>
                  <td className="px-2"><Num v={s.annual.max} /></td>
                  <td className="pl-2 tabular-nums text-primary">{share(s.lossShare)}</td>
                </>
              ) : (
                <td colSpan={7} className="px-2 text-left text-secondary">데이터가 {s.years}년보다 짧아요</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WindowTable({ title, rows, years }: { title: string; rows: Window[]; years: number }) {
  return (
    <div className="min-w-0">
      <h3 className="text-[14px] font-medium text-primary">{title}</h3>
      <table className="mt-2 w-full text-[13px]">
        <thead>
          <tr className="border-b border-border text-[12px] text-secondary">
            <th scope="col" className="py-2 text-left font-medium">시작 → 끝</th>
            <th scope="col" className="py-2 text-right font-medium">{years}년 총수익률</th>
            <th scope="col" className="py-2 text-right font-medium">연환산</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.startMonth} className="border-b border-border last:border-0">
              <td className="py-2.5 tabular-nums text-primary">
                {ym(w.startMonth)} <span className="text-secondary">→ {ym(w.endMonth)}</span>
              </td>
              <td className="py-2.5 text-right"><Num v={w.total} /></td>
              <td className="py-2.5 text-right"><Num v={w.annual} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RollingLab() {
  const [ticker, setTicker] = useState("SPY");
  const [mode, setMode] = useState<Mode>("lump");
  const [years, setYears] = useState<number>(10);
  const [data, setData] = useState<TickerData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    loadTickerData(ticker)
      .then((d) => {
        if (alive) setData(d);
      })
      .catch(() => {
        if (alive) {
          setData(null);
          setFailed(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [ticker]);

  const ready = data && data.ticker === ticker ? data : null;
  const analysis = useMemo(() => (ready ? analyzeRolling(ready.prices) : null), [ready]);
  const stats = analysis ? (mode === "lump" ? analysis.lump : analysis.dca) : null;

  // 고른 보유 기간에 구간이 없으면(데이터가 짧으면) 계산 가능한 가장 긴 기간으로 바꿔 보여 준다.
  const available = stats ? stats.filter((s) => s.count > 0) : [];
  const picked = stats ? stats.find((s) => s.years === years && s.count > 0) ?? available[available.length - 1] ?? null : null;
  const worst = useMemo(() => (picked ? spacedExtremes(picked.windows, 5, "worst") : []), [picked]);
  const best = useMemo(() => (picked ? spacedExtremes(picked.windows, 5, "best") : []), [picked]);

  const modeWord = mode === "lump" ? "한 번에 넣고" : "매달 같은 금액을 넣으며";

  return (
    <div className="grid min-w-0 gap-6">
      <div className="grid gap-5 rounded-none border border-border-strong bg-card p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <TickerPicker label="종목" value={ticker} onChange={setTicker} presets={PRESETS} />
        <div className="grid gap-2">
          <span className="text-[13px] font-medium text-secondary">넣는 방식</span>
          <Segment<Mode>
            label="넣는 방식"
            value={mode}
            onChange={setMode}
            options={[
              { value: "lump", label: "한 번에 (거치식)" },
              { value: "dca", label: "매달 (적립식)" },
            ]}
          />
        </div>
      </div>

      {failed ? (
        <div className="rounded-none border border-border-strong bg-card p-8 text-center">
          <p className="text-[20px] font-medium text-primary">이 종목의 가격을 불러오지 못했어요</p>
          <p className="mt-2 text-[14px] text-secondary">잠시 뒤 다시 시도하거나 다른 종목을 골라 주세요.</p>
          <button type="button" onClick={() => setTicker("SPY")} className="mt-5 h-11 rounded-full bg-primary px-6 text-[14px] font-semibold text-page transition hover:opacity-85">
            S&P 500으로 보기
          </button>
        </div>
      ) : null}

      {!failed && !analysis ? (
        <div className="grid gap-4" aria-busy="true" aria-label="계산 중">
          <div className="h-40 animate-pulse rounded-none bg-card-subtle" />
          <div className="h-72 animate-pulse rounded-none bg-card-subtle" />
        </div>
      ) : null}

      {ready && analysis && stats ? (
        <>
          <div className="surface rounded-none border border-border-strong p-6 shadow-medium sm:p-8" aria-live="polite">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">
              {ready.ticker} · {ready.currency}
            </p>
            <p className="mt-2 truncate text-[22px] font-medium tracking-[-0.02em] text-primary">{ready.name_ko || ready.name}</p>
            {picked && picked.annual && picked.worst && picked.best ? (
              <>
                <p className="mt-5 text-[15px] leading-7 text-secondary">
                  {modeWord} <strong className="font-medium text-primary">{picked.years}년</strong>을 들고 있었다면, 언제 시작했느냐에 따라 연환산 수익률은
                </p>
                <p className="mt-2 text-[30px] font-semibold leading-tight tracking-[-0.03em] tabular-nums sm:text-[40px]">
                  <span className={tone(picked.annual.min)}>{pct(picked.annual.min)}</span>
                  <span className="mx-2 text-[20px] font-normal text-secondary sm:mx-3">에서</span>
                  <span className={tone(picked.annual.max)}>{pct(picked.annual.max)}</span>
                </p>
                <p className="mt-3 text-[13px] leading-6 text-secondary">
                  최악은 {ym(picked.worst.startMonth)}에 시작한 {picked.years}년(총 {pct(picked.worst.total)}), 최고는 {ym(picked.best.startMonth)}에 시작한{" "}
                  {picked.years}년(총 {pct(picked.best.total)}). 중앙값은 연 {pct(picked.annual.median)}, {picked.count.toLocaleString("ko-KR")}개 구간 가운데{" "}
                  {share(picked.lossShare)}가 {mode === "lump" ? "손실" : "넣은 돈보다 적은 금액"}으로 끝났습니다.
                </p>
              </>
            ) : (
              <p className="mt-5 text-[15px] leading-7 text-secondary">이 종목은 데이터가 1년보다 짧아 구간 분석을 할 수 없어요.</p>
            )}
            <p className="mt-4 text-[12px] leading-5 text-secondary">
              월말 기준 {ym(analysis.firstMonth)} ~ {ym(analysis.lastMonth)} ({analysis.monthly.points.length.toLocaleString("ko-KR")}개월) · 배당을 다시 투자한 수정주가 · {ready.currency}{" "}
              기준(환율 변동 미반영)
              {analysis.monthly.droppedPartialMonth ? ` · 아직 끝나지 않은 ${ym(analysis.monthly.droppedPartialMonth)}은 뺐습니다` : ""}
              {analysis.monthly.filledMonths > 0 ? ` · 거래 기록이 없는 ${analysis.monthly.filledMonths}개 달은 직전 달 가격으로 채웠습니다` : ""}
            </p>
          </div>

          <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Distribution by holding period</p>
            <h2 className="mt-3 text-[22px] font-medium tracking-[-0.03em] text-primary sm:text-[26px]">오래 들고 있을수록 결과는 얼마나 모일까</h2>
            <p className="mt-2 text-[14px] leading-7 text-secondary">
              가능한 모든 시작 월에서 {modeWord} 각 기간을 보유했을 때의 연환산 수익률(1년에 몇 %씩 불어난 셈인지)입니다.
              {mode === "dca" ? " 적립식의 연환산은 돈이 들어간 시점을 반영한 내부수익률(IRR)입니다." : ""}
            </p>
            <div className="mt-6">
              <DistributionBands stats={stats} />
            </div>
            <div className="mt-6">
              <StatsTable stats={stats} mode={mode} />
            </div>
          </section>

          {picked ? (
            <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
              <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Start month matters</p>
              <h2 className="mt-3 text-[22px] font-medium tracking-[-0.03em] text-primary sm:text-[26px]">최악의 {picked.years}년은 언제 시작한 {picked.years}년이었나</h2>
              <div className="mt-4">
                <Segment<number>
                  label="보유 기간"
                  value={picked.years}
                  onChange={setYears}
                  options={HORIZONS.map((h) => ({ value: h, label: `${h}년`, disabled: !stats.some((s) => s.years === h && s.count > 0) }))}
                />
              </div>
              <p className="mt-4 text-[13px] leading-6 text-secondary">
                막대 하나가 그 달에 시작한 {picked.years}년 구간 하나의 연환산 수익률입니다. 왼쪽부터 시작 월 순서.
              </p>
              <div className="mt-3">
                <StartMonthChart stat={picked} />
              </div>
              <div className="mt-7 grid gap-8 md:grid-cols-2">
                <WindowTable title={`가장 나빴던 ${picked.years}년`} rows={worst} years={picked.years} />
                <WindowTable title={`가장 좋았던 ${picked.years}년`} rows={best} years={picked.years} />
              </div>
              <p className="mt-4 text-[12px] leading-5 text-secondary">
                한 달 차이로 시작한 구간은 사실상 같은 구간이라, 시작 월이 서로 1년 이상 떨어진 것만 골랐습니다.
              </p>
            </section>
          ) : null}

          <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Drawdowns · time to recover</p>
            <h2 className="mt-3 text-[22px] font-medium tracking-[-0.03em] text-primary sm:text-[26px]">떨어진 뒤 원금을 되찾기까지</h2>
            <p className="mt-2 text-[14px] leading-7 text-secondary">
              낙폭은 직전 최고가에서 얼마나 떨어졌는지를 뜻합니다. 깊이만큼 중요한 것이 회복 기간 — 최고가에 산 사람이 본전을 되찾기까지 걸린 시간입니다. 일별
              종가 기준, 깊은 순서로 5개.
            </p>
            {analysis.drawdowns.length === 0 ? (
              <p className="mt-5 text-[14px] text-secondary">이 기간에는 가격이 최고가 아래로 내려간 적이 없어요.</p>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[620px] text-[13px]">
                  <thead>
                    <tr className="border-b border-border text-[12px] text-secondary">
                      <th scope="col" className="py-2 text-left font-medium">고점</th>
                      <th scope="col" className="py-2 text-left font-medium">저점</th>
                      <th scope="col" className="py-2 text-right font-medium">깊이</th>
                      <th scope="col" className="py-2 text-right font-medium">고점→저점</th>
                      <th scope="col" className="py-2 text-right font-medium">원금 회복일</th>
                      <th scope="col" className="py-2 text-right font-medium">회복까지 걸린 기간</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.drawdowns.map((d) => (
                      <tr key={d.peakDate} className="border-b border-border last:border-0">
                        <td className="py-2.5 tabular-nums text-primary">{ymd(d.peakDate)}</td>
                        <td className="py-2.5 tabular-nums text-primary">{ymd(d.troughDate)}</td>
                        <td className="py-2.5 text-right font-semibold"><Num v={d.depth} /></td>
                        <td className="py-2.5 text-right tabular-nums text-secondary">{spanOfDays(d.daysToTrough)}</td>
                        <td className="py-2.5 text-right tabular-nums text-primary">{d.recovered ? ymd(d.recoveryDate) : "아직 회복 전"}</td>
                        <td className="py-2.5 text-right tabular-nums text-primary">
                          {d.recovered ? spanOfDays(d.daysToRecover) : `${spanOfDays(d.daysToRecover)}째 진행 중`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-4 text-[12px] leading-5 text-secondary">
              회복 기간은 고점 날짜부터 그 가격을 처음 다시 넘은 날까지의 달력 기간입니다. 배당 재투자를 포함한 가격이라, 배당을 꺼내 쓴 경우에는 더 오래
              걸립니다.
            </p>
          </section>
        </>
      ) : null}
    </div>
  );
}
