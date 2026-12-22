"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { CatalystStatus, TickerEvents } from "@/lib/catalyst/types";
import { EMPTY_TEXT, ESTIMATE_NOTE, ESTIMATE_TEXT, FINAL_CALL_CARD } from "@/lib/catalyst/wording";
import { CatalystCard, koDay } from "./CatalystCard";
import { roundedSign, signedPct } from "@/lib/catalyst/format";
import { SourceNote, StatusLine } from "./FinalCall";
import { WatchButton } from "./WatchButton";

type Payload = { status: CatalystStatus; events: Record<string, TickerEvents> };

/** 종목 페이지의 "최근 소식" 칸. 정적 페이지 위에 얹는 섬 — 데이터가 없어도 페이지는 그대로다. */
export function CatalystSection({ ticker, name }: { ticker: string; name: string }) {
  const [data, setData] = useState<Payload | null>(null);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);

  useEffect(() => {
    let off = false;
    fetch(`/api/catalyst?t=${encodeURIComponent(ticker)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: Payload) => !off && setData(j))
      .catch(() => !off && setFailed(true));
    return () => {
      off = true;
    };
  }, [ticker]);

  const ev = data?.events?.[ticker] ?? null;
  const cards = ev?.cards ?? [];
  const shown = more ? cards : cards.slice(0, 2);
  const e = ev?.earnings ?? null;

  return (
    <section id="catalyst" className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-primary">{name} 최근 소식</h2>
        <WatchButton ticker={ticker} name={name} />
      </div>
      {!data && !failed ? <div className="h-28 animate-pulse rounded-xl bg-card-subtle" aria-label="불러오는 중" /> : null}
      {failed || (data && !ev) ? <p className="rounded-xl bg-card-subtle px-4 py-3 text-sm text-secondary">{EMPTY_TEXT.noData}</p> : null}
      {ev ? (
        <div className="grid gap-4">
          <StatusLine updatedAt={data?.status.updatedAt ?? null} stale={Boolean(data?.status.stale)} asOf={`${koDay(ev.asOf)} 종가까지`} />
          {cards.length === 0 ? <p className="rounded-xl bg-card-subtle px-4 py-3 text-sm text-secondary">{EMPTY_TEXT.noCards}</p> : null}
          <div className="grid gap-3 lg:grid-cols-2">
            {shown.map((c) => (
              <CatalystCard key={c.id} card={c} labelsOn={Boolean(data?.status.labelsOn)} linkTicker={false} />
            ))}
          </div>
          {cards.length > 2 ? (
            <button type="button" onClick={() => setMore((v) => !v)} className="justify-self-start text-[13px] font-semibold text-brand">
              {more ? "접기" : `최근 30일 소식 ${cards.length}건 모두 보기`}
            </button>
          ) : null}
          {e ? (
            <div className="rounded-xl bg-card-subtle px-4 py-4 text-[13px] leading-6 text-secondary">
              <p className="font-semibold text-primary">
                다음 실적 발표 추정일 {koDay(e.next)} <span className="font-normal text-secondary">(추정)</span>
              </p>
              <p>
                {ESTIMATE_TEXT[e.basis]}입니다(기준이 된 발표일 {koDay(e.from)}). {ESTIMATE_NOTE}
              </p>
              {e.reactions.length ? (
                <p className="mt-1">
                  지난 실적 발표 뒤 첫 거래일:{" "}
                  {e.reactions.map((x, i) => (
                    <span key={x.date} className="tabular-nums">
                      {i ? " · " : ""}
                      {x.date.slice(2, 7).replace("-", ".")} <span className={roundedSign(x.r) > 0 ? "text-up" : roundedSign(x.r) < 0 ? "text-down" : "text-secondary"}>{signedPct(x.r)}</span>
                    </span>
                  ))}{" "}
                  (과거 기록이며 다음 발표 때의 방향을 뜻하지 않습니다)
                </p>
              ) : null}
            </div>
          ) : null}
          <p className="text-[12px] text-secondary">
            <Link href="/news/movers" className="font-semibold text-brand">
              가장 최근 거래일에 크게 움직인 종목 →
            </Link>
            <span className="mx-2">·</span>
            <Link href="/calendar" className="font-semibold text-brand">
              일정 달력 →
            </Link>
            <span className="mx-2">·</span>
            {FINAL_CALL_CARD}
          </p>
          <SourceNote />
        </div>
      ) : null}
    </section>
  );
}
