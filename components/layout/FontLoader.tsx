"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";

/**
 * Pretendard를 "첫 화면이 그려진 뒤" 받아 두고, 다음 화면부터 쓴다.
 *
 * 왜: 글꼴이 첫 그림보다 늦게(느린 4G에서 0.3~2초 뒤) 도착해 바뀌면 글자 폭이 달라져 문단 줄 수가 바뀌고,
 * 그 아래 카드가 통째로 밀린다. 운영 측정에서 비교·종목 페이지 CLS 0.25~0.28의 거의 전부가 이것이었다
 * (글꼴 파일을 막으면 0~0.001).
 *
 * 어떻게:
 * 1. 첫 방문 페이지는 시스템 글꼴로 그린다(globals.css의 body).
 * 2. 페이지가 다 뜬 뒤 쉬는 틈에 지금 화면 글자에 필요한 Pretendard 조각을 받아 두고 localStorage에 표시한다.
 * 3. 표시가 있으면 다음 화면부터 Pretendard(html.pf). 새로고침·재방문은 layout의 인라인 스크립트가
 *    첫 그림 전에 html.pf를 붙이고, 사이트 안 이동은 새 화면이 그려지기 직전(아래 layout effect)에 붙인다.
 */
const KEY = "pf";

// 서버 렌더에서는 useLayoutEffect 경고가 나므로 브라우저에서만 쓴다
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function marked() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function FontLoader() {
  const pathname = usePathname();

  useEffect(() => {
    if (document.documentElement.classList.contains("pf")) return;
    let cancelled = false;
    let idleId: number | null = null;

    const load = () => {
      if (cancelled || !document.fonts?.load) return;
      const text = (document.body.innerText || "").slice(0, 4000);
      document.fonts
        .load('16px "Pretendard Variable"', text || "가나다 ABC 123")
        .then((faces) => {
          if (!faces.length) return; // 글꼴 CSS가 안 왔으면 표시하지 않는다
          try {
            localStorage.setItem(KEY, "1");
          } catch {
            /* 저장이 막혀 있으면 계속 시스템 글꼴 */
          }
        })
        .catch(() => {});
    };
    const schedule = () => {
      // requestIdleCallback이 없는 브라우저(사파리 일부)는 잠시 뒤에
      idleId = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(load, { timeout: 5000 }) : setTimeout(load, 1500) as unknown as number;
    };

    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", schedule);
      if (idleId != null) {
        if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
        else clearTimeout(idleId);
      }
    };
  }, []);

  // 사이트 안에서 화면을 옮길 때: 새 화면이 그려지기 직전에 바꾸면 밀릴 기존 내용이 거의 없다
  useBrowserLayoutEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("pf") && marked()) root.classList.add("pf");
  }, [pathname]);

  return null;
}
