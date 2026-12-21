"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DEFAULTS, fireDday, KEY, localToday, type FireDday as Dday, type Inputs } from "@/lib/fire/simulate";
import type { CatalystCard as Card, CatalystStatus, MoversLatest, TickerEvents } from "@/lib/catalyst/types";
import { onWatchChange, readWatch } from "@/lib/catalyst/watch";
import { EMPTY_TEXT, FINAL_CALL_CARD, HOME_NOTE_OFF, HOME_NOTE_ON } from "@/lib/catalyst/wording";
import { CatalystCard, koDay } from "./CatalystCard";
import { SourceNote, StatusLine } from "./FinalCall";

function won(man: number) {
  const a = Math.round(man);
  if (a >= 10000) return `${Math.floor(a / 10000).toLocaleString("ko-KR")}억${a % 10000 ? ` ${(a % 10000).toLocaleString("ko-KR")}만` : ""}원`;
  return `${a.toLocaleString("ko-KR")}만원`;
}

/** 파이어 목표까지 남은 날. 계산기에 값을 저장한 사람에게만 숫자를 보여 준다. */
export function FireDday() {
  const [d, setD] = useState<Dday | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<Inputs>;
        if (saved.savedAt) setD(fireDday({ ...DEFAULTS, ...saved }, localToday()));
      }
    } catch {
      /* 저장값이 깨졌으면 안내만 */
    }
    setReady(true);
  }, []);

  return (
    <div className="flex min-h-[132px] flex-col justify-between rounded-2xl border border-border bg-card p-5">
      <p className="text-[12px] font-medium text-secondary">내 파이어 목표까지</p>
      {!ready ? <div className="h-9 w-32 animate-pulse rounded bg-card-subtle" /> : null}
      {ready && !d ? (
        <p className="text-[15px] leading-6 text-primary">
          계산기에 내 숫자를 넣으면 남은 날을 여기서 세어 드립니다.
        </p>
      ) : null}
      {d?.state === "counting" ? (
        <div>
          <p className="text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary">D-{d.days.toLocaleString("ko-KR")}</p>
          <p className="mt-2 text-[12px] leading-5 text-secondary">
            목표 {won(d.target)} · {koDay(d.date)} 도달 (저장한 가정이 그대로일 때의 계산이며 예측이 아닙니다)
          </p>
        </div>
      ) : null}
      {d?.state === "reached" ? <p className="text-[17px] font-semibold text-primary">저장한 숫자로는 이미 목표 {won(d.target)}에 닿았습니다.</p> : null}
      {d?.state === "unreachable" ? <p className="text-[15px] leading-6 text-primary">저장한 숫자로는 70년 안에 목표 {won(d.target)}에 닿지 않습니다.</p> : null}
      <Link href="/fire" className="mt-2 text-[13px] font-semibold text-brand">
        {d ? "가정 바꾸기 →" : "파이어 계산기 열기 →"}
      </Link>
    </div>
  );
}

type TPayload = { status: CatalystStatus; events: Record<string, TickerEvents> };
type LPayload = { status: CatalystStatus; latest: MoversLatest | null };

/** 홈의 "내 종목 소식" 묶음. 관심 종목이 없으면 가장 최근 거래일의 큰 움직임을 보여 준다. */
export function HomeBundle() {
  const [watch, setWatch] = useState<string[] | null>(null);
  const [cards, setCards] = useState<Card[] | null>(null);
  const [status, setStatus] = useState<CatalystStatus | null>(null);
  const [mine, setMine] = useState(false);

  useEffect(() => {
    const sync = () => setWatch(readWatch());
    sync();
    return onWatchChange(sync);
  }, []);

  const key = watch === null ? null : watch.join(",");
  useEffect(() => {
    if (key === null) return undefined;
    let off = false;
    const fallback = () =>
      fetch("/api/catalyst?view=latest")
        .then((r) => r.json())
        .then((j: LPayload) => {
          if (off) return;
          const all: Card[] = [];
          for (const b of Object.values(j.latest?.markets ?? {})) if (b) all.push(...b.cards);
          setStatus(j.status);
          setMine(false);
          setCards(all.sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, 3));
        });
    const run = key
      ? fetch(`/api/catalyst?t=${encodeURIComponent(key)}`)
          .then((r) => r.json())
          .then((j: TPayload) => {
            if (off) return undefined;
            const all: Card[] = [];
            for (const e of Object.values(j.events ?? {})) all.push(...e.cards);
            if (!all.length) return fallback();
            setStatus(j.status);
            setMine(true);
            setCards(all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : Math.abs(b.z) - Math.abs(a.z))).slice(0, 3));
            return undefined;
          })
      : fallback();
    run.catch(() => !off && setCards([]));
    return () => {
      off = true;
    };
  }, [key]);

  return (
    <div className="grid gap-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <FireDday />
        <div className="flex min-h-[132px] flex-col justify-between rounded-2xl border border-border bg-card p-5">
          <p className="text-[12px] font-medium text-secondary">{mine ? "내 관심 종목의 최근 소식" : "가장 최근 거래일에 크게 움직인 종목"}</p>
          <p className="text-[15px] leading-6 text-primary">
            {mine ? `담아 둔 ${watch?.length ?? 0}종목에서 최근 30일 동안 기준을 넘은 움직임과 공시입니다.` : "평소 변동의 2.5배 넘게 움직인 종목입니다. 관심 종목을 담으면 내 종목만 먼저 보여 드립니다."}
          </p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
            <Link href="/watchlist" className="font-semibold text-brand">관심 종목 관리 →</Link>
            <Link href="/news/movers" className="font-semibold text-brand">전체 보기 →</Link>
            <Link href="/calendar" className="font-semibold text-brand">일정 달력 →</Link>
          </p>
        </div>
      </div>
      {cards === null ? <div className="h-40 animate-pulse rounded-2xl bg-card-subtle" aria-label="불러오는 중" /> : null}
      {cards && cards.length === 0 ? <p className="rounded-2xl border border-border bg-card px-5 py-5 text-sm text-secondary">{status?.updatedAt ? EMPTY_TEXT.noMovers : EMPTY_TEXT.noData}</p> : null}
      {cards && cards.length ? (
        <div className="grid gap-3 lg:grid-cols-3">
          {cards.map((c) => (
            <CatalystCard key={c.id} card={c} labelsOn={Boolean(status?.labelsOn)} compact />
          ))}
        </div>
      ) : null}
      {status ? <StatusLine updatedAt={status.updatedAt} stale={status.stale} /> : null}
      <p className="text-[12px] text-secondary">{FINAL_CALL_CARD} {status?.labelsOn ? HOME_NOTE_ON : HOME_NOTE_OFF}</p>
      <SourceNote />
    </div>
  );
}
