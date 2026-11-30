"use client";

import { useEffect, useRef } from "react";

/**
 * 애드센스 자리. 환경변수가 없으면 아무것도 그리지 않는다(레이아웃 흔들림 0).
 *   NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX
 *   NEXT_PUBLIC_ADSENSE_SLOT_INARTICLE=1234567890
 * 첫 화면에는 두지 않는다(설계 문서: 지표 표 아래 1개, 본문 중간 1개).
 */
const CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdSlot({ slot = process.env.NEXT_PUBLIC_ADSENSE_SLOT_INARTICLE }: { slot?: string }) {
  const ref = useRef<HTMLModElement>(null);
  useEffect(() => {
    if (!CLIENT || !slot || !ref.current || ref.current.dataset.loaded) return;
    ref.current.dataset.loaded = "1";
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* 광고 차단기 */
    }
  }, [slot]);

  if (!CLIENT || !slot) return null;
  return (
    <div className="my-2 min-h-[100px] overflow-hidden rounded-xl" aria-label="광고">
      <ins
        ref={ref}
        className="adsbygoogle block"
        style={{ display: "block" }}
        data-ad-client={CLIENT}
        data-ad-slot={slot}
        data-ad-format="fluid"
        data-ad-layout="in-article"
        data-full-width-responsive="true"
      />
    </div>
  );
}
