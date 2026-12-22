"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { CatalystCard as Card, CatalystStatus, TickerEvents } from "@/lib/catalyst/types";
import { ESTIMATE_NOTE, ESTIMATE_TEXT, SHORT_NOTICE } from "@/lib/catalyst/wording";
import { markSeen, NOTIFY_KEY, onWatchChange, readSeen, readWatch, toggleWatch, WATCH_MAX, writeWatch } from "@/lib/catalyst/watch";
import { CatalystCard, koDay, stockHref } from "./CatalystCard";
import { StatusLine } from "./FinalCall";
import { NotifyToggle } from "./NotifyToggle";

type Payload = { status: CatalystStatus; events: Record<string, TickerEvents> };
type IndexRow = { ticker: string; name: string; name_ko?: string; category: string };
const TARGETS = ["us_stock", "intl_stock", "kr_stock"];

export function WatchlistView() {
  const [list, setList] = useState<string[] | null>(null);
  const [data, setData] = useState<Payload | null>(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState<IndexRow[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    const sync = () => setList(readWatch());
    sync();
    return onWatchChange(sync);
  }, []);

  useEffect(() => {
    fetch("/data/index.json")
      .then((r) => r.json())
      .then((j: { tickers: IndexRow[] }) => setIndex(j.tickers.filter((t) => TARGETS.includes(t.category))))
      .catch(() => setIndex([]));
  }, []);

  const key = (list ?? []).join(",");
  useEffect(() => {
    if (!key) {
      setData(null);
      return undefined;
    }
    let off = false;
    setFailed(false);
    fetch(`/api/catalyst?t=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: Payload) => !off && setData(j))
      .catch(() => !off && setFailed(true));
    return () => {
      off = true;
    };
  }, [key]);

  const cards = useMemo(() => {
    const all: Card[] = [];
    for (const t of list ?? []) all.push(...(data?.events?.[t]?.cards ?? []));
    return all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : Math.abs(b.z) - Math.abs(a.z)));
  }, [data, list]);

  // 새 소식 알림(이 기기, 사이트를 열었을 때만)
  useEffect(() => {
    if (!cards.length) return;
    const seen = new Set(readSeen());
    const fresh = cards.filter((c) => !seen.has(c.id));
    if (!fresh.length) return;
    if (seen.size && window.localStorage.getItem(NOTIFY_KEY) === "1" && "Notification" in window && Notification.permission === "granted") {
      new Notification("파이어족 관심 종목", { body: `새 소식 ${fresh.length}건: ${fresh.slice(0, 3).map((c) => c.name).join(", ")}. ${SHORT_NOTICE}` });
    }
    markSeen(fresh.map((c) => c.id));
  }, [cards]);

  const nameOf = (t: string) => {
    const row = index.find((x) => x.ticker === t);
    return data?.events?.[t]?.name ?? row?.name_ko ?? row?.name ?? t;
  };
  const found = q.trim()
    ? index.filter((t) => `${t.ticker} ${t.name} ${t.name_ko ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()) && !(list ?? []).includes(t.ticker)).slice(0, 8)
    : [];
  const earnings = (list ?? [])
    .map((t) => ({ t, e: data?.events?.[t]?.earnings ?? null }))
    .filter((x) => x.e)
    .sort((a, b) => ((a.e?.next ?? "") < (b.e?.next ?? "") ? -1 : 1));

  if (list === null) return <div className="h-40 animate-pulse rounded-2xl bg-card-subtle" aria-label="불러오는 중" />;

  return (
    <div className="grid gap-8">
      <section className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold text-primary">
          관심 종목 {list.length}/{WATCH_MAX}
        </h2>
        <label className="grid gap-2">
          <span className="text-[13px] font-medium text-secondary">종목 이름이나 기호로 찾아 담기</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 엔비디아, NVDA, 삼성전자" className="h-12 rounded-xl border border-transparent bg-card-subtle px-4 text-[16px] text-primary outline-none focus:border-border-strong" />
        </label>
        {found.length ? (
          <ul className="flex flex-wrap gap-2">
            {found.map((t) => (
              <li key={t.ticker}>
                <button
                  type="button"
                  disabled={list.length >= WATCH_MAX}
                  onClick={() => {
                    toggleWatch(t.ticker);
                    setQ("");
                  }}
                  className="inline-flex h-10 items-center rounded-full border border-border px-3 text-[13px] text-primary hover:border-border-strong disabled:opacity-50"
                >
                  + {t.name_ko ?? t.name} <span className="ml-1.5 text-secondary">{t.ticker}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {list.length ? (
          <ul className="flex flex-wrap gap-2">
            {list.map((t) => (
              <li key={t} className="inline-flex h-10 items-center rounded-full border border-border-strong bg-card-subtle pl-3 text-[13px] text-primary">
                <Link href={stockHref(t)} className="hover:underline">
                  {nameOf(t)}
                </Link>
                <button type="button" aria-label={`${nameOf(t)} 빼기`} onClick={() => writeWatch(list.filter((x) => x !== t))} className="ml-1 h-10 w-9 text-secondary hover:text-primary">
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-card-subtle px-4 py-3 text-sm leading-6 text-secondary">
            아직 담은 종목이 없습니다. 위에서 찾아 담거나, 종목 페이지의 &lsquo;관심 종목에 담기&rsquo;를 누르면 여기에 모입니다. 이 기기에만 저장되며 로그인이 필요 없습니다.
          </p>
        )}
        <NotifyToggle />
      </section>

      {list.length ? (
        <section className="grid gap-4">
          <div className="border-t border-border-strong pt-4">
            <h2 className="text-[20px] font-semibold text-primary">내 종목의 최근 30일 소식</h2>
            <p className="mt-1 text-[13px] leading-6 text-secondary">관심 종목은 기준을 낮춰 ±3% 이상이거나 평소 변동의 2배 이상인 날, 그리고 공시가 나온 날을 모두 보여 드립니다.</p>
            {data ? (
              <div className="mt-2">
                <StatusLine updatedAt={data.status.updatedAt} stale={data.status.stale} />
              </div>
            ) : null}
          </div>
          {!data && !failed ? <div className="h-28 animate-pulse rounded-xl bg-card-subtle" aria-label="불러오는 중" /> : null}
          {failed ? <p className="rounded-xl bg-card-subtle px-4 py-3 text-sm text-secondary">소식을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p> : null}
          {data && cards.length === 0 ? <p className="rounded-xl bg-card-subtle px-4 py-3 text-sm text-secondary">최근 30일 동안 담은 종목에 기준을 넘는 움직임이나 공시가 없습니다.</p> : null}
          <div className="grid gap-3 lg:grid-cols-2">
            {cards.slice(0, 24).map((c) => (
              <CatalystCard key={c.id} card={c} labelsOn={Boolean(data?.status.labelsOn)} />
            ))}
          </div>
        </section>
      ) : null}

      {earnings.length ? (
        <section className="grid gap-3">
          <h2 className="border-t border-border-strong pt-4 text-[20px] font-semibold text-primary">내 종목의 다음 실적 발표 (추정)</h2>
          <ul className="grid gap-2">
            {earnings.map(({ t, e }) => (
              <li key={t} className="flex flex-wrap items-baseline justify-between gap-2 rounded-2xl border border-border bg-card px-5 py-3 text-[14px]">
                <Link href={stockHref(t)} className="font-medium text-primary hover:underline">
                  {nameOf(t)}
                </Link>
                <span className="tabular-nums text-secondary">
                  {e ? `${koDay(e.next)} · ${ESTIMATE_TEXT[e.basis]}` : ""}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-[12px] leading-5 text-secondary">종목마다 적힌 방식으로 추정한 날짜입니다. {ESTIMATE_NOTE}</p>
        </section>
      ) : null}
    </div>
  );
}
