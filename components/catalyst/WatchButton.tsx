"use client";

import { useEffect, useState } from "react";
import { onWatchChange, readWatch, toggleWatch, WATCH_MAX } from "@/lib/catalyst/watch";

/** 관심 종목 담기. 이 기기에만 저장된다(로그인 불필요). */
export function WatchButton({ ticker, name }: { ticker: string; name: string }) {
  const [on, setOn] = useState(false);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const sync = () => setOn(readWatch().includes(ticker));
    sync();
    return onWatchChange(sync);
  }, [ticker]);

  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        if (!on && readWatch().length >= WATCH_MAX) {
          setFull(true);
          return;
        }
        toggleWatch(ticker);
      }}
      className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-[13px] font-semibold transition ${on ? "border-border-strong bg-card-subtle text-primary" : "border-border text-secondary hover:text-primary"}`}
    >
      <span aria-hidden>{on ? "★" : "☆"}</span>
      {full ? `관심 종목은 ${WATCH_MAX}개까지` : on ? `${name} 관심 종목에 담김` : "관심 종목에 담기"}
    </button>
  );
}
