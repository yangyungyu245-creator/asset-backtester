"use client";

import { useEffect, useMemo, useState } from "react";
import type { DividendSchedule } from "@/lib/types/dividends";

/**
 * 종목별 최근 12개월 배당 기록. loaded가 true인데 Map에 종목이 없으면 "기록을 못 가져온 것"이다
 * (배당이 없는 종목은 payments가 빈 배열로 들어온다).
 */
export function useDividendSchedules(symbols: string[]) {
  const key = useMemo(
    () =>
      Array.from(new Set(symbols.map((s) => s.trim().toUpperCase()).filter((s) => s && !s.includes("=X") && !s.startsWith("^"))))
        .sort()
        .join(","),
    [symbols],
  );
  const [schedules, setSchedules] = useState<Map<string, DividendSchedule>>(new Map());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!key) {
      setSchedules(new Map());
      setLoaded(true);
      return;
    }
    let alive = true;
    setLoaded(false);
    fetch(`/api/dividends?symbols=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : { schedules: {} }))
      .then((data: { schedules?: Record<string, DividendSchedule> }) => {
        if (alive) setSchedules(new Map(Object.entries(data.schedules ?? {})));
      })
      .catch(() => {
        if (alive) setSchedules(new Map());
      })
      .finally(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [key]);

  return { schedules, loaded };
}
