"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 결과를 남에게 보내는 작은 보조 버튼.
 * 터치 기기에서 Web Share API가 있으면 공유 시트를 열고, 아니면 주소를 클립보드에 복사한다.
 * 링크를 받은 쪽 미리보기에는 페이지의 공유 카드(/api/og/seo — 숫자가 들어간 이미지)가 뜬다.
 */
type Props = { title: string; text: string; url: string; className?: string };

type State = "idle" | "copied" | "failed";

function legacyCopy(value: string) {
  try {
    const el = document.createElement("textarea");
    el.value = value;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

async function copy(value: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // 권한 거부 등 — 아래 옛 방식으로 다시 시도
  }
  return legacyCopy(value);
}

export function ShareButton({ title, text, url, className = "" }: Props) {
  const [state, setState] = useState<State>("idle");
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  function flash(next: State) {
    setState(next);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2200);
  }

  async function onClick() {
    // 데스크톱 브라우저의 공유 창은 번거롭다. 손가락으로 쓰는 기기에서만 공유 시트를 연다.
    const touch = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
    if (touch && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (e) {
        // 사용자가 공유 시트를 닫은 경우는 아무것도 하지 않는다
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    flash((await copy(url)) ? "copied" : "failed");
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="이 페이지 링크 복사 또는 공유"
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border-strong px-3.5 text-[13px] font-medium text-primary transition hover:bg-card-subtle ${className}`}
    >
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 15V4" />
        <path d="M8 8l4-4 4 4" />
        <path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
      </svg>
      <span aria-live="polite">{state === "copied" ? "링크 복사됨" : state === "failed" ? "복사하지 못했어요" : "링크 복사 · 공유"}</span>
    </button>
  );
}
