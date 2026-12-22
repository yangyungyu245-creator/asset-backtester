"use client";

import { useEffect, useState } from "react";
import { NOTIFY_KEY } from "@/lib/catalyst/watch";

/**
 * 브라우저 알림 켜기. 서버 푸시(2단계, DB 필요)가 아니라, 이 사이트를 열었을 때
 * 관심 종목에 새 소식이 있으면 이 기기에서 한 번 알려 주는 방식이다.
 */
export function NotifyToggle() {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    const ok = typeof window !== "undefined" && "Notification" in window;
    setSupported(ok);
    if (ok) {
      setOn(window.localStorage.getItem(NOTIFY_KEY) === "1" && Notification.permission === "granted");
      setDenied(Notification.permission === "denied");
    }
  }, []);

  if (!supported) return <p className="text-[12px] text-secondary">이 브라우저는 알림을 지원하지 않습니다.</p>;

  async function toggle() {
    if (on) {
      window.localStorage.setItem(NOTIFY_KEY, "0");
      setOn(false);
      return;
    }
    const p = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (p === "granted") {
      window.localStorage.setItem(NOTIFY_KEY, "1");
      setOn(true);
    } else setDenied(p === "denied");
  }

  return (
    <div className="grid gap-1">
      <button type="button" role="switch" aria-checked={on} onClick={toggle} className="inline-flex h-11 items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 text-[14px] font-medium text-primary">
        <span>새 소식이 있으면 이 기기에서 알림</span>
        <span className={`inline-flex h-6 w-11 items-center rounded-full border border-border-strong px-0.5 ${on ? "justify-end bg-card-subtle" : "justify-start"}`}>
          <span className={`h-4 w-4 rounded-full ${on ? "bg-[var(--text-primary)]" : "bg-[var(--text-secondary)]"}`} />
        </span>
      </button>
      <p className="text-[12px] leading-5 text-secondary">
        {denied ? "브라우저에서 알림이 막혀 있습니다. 주소창의 사이트 설정에서 풀 수 있습니다." : "이 사이트를 열었을 때 확인해서 알려 드립니다. 사이트를 닫아 둔 동안에는 오지 않습니다."}
      </p>
    </div>
  );
}
