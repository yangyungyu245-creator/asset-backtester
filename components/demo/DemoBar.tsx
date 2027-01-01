"use client";

import Link from "next/link";
import type { DemoTheme } from "@/components/demo/types";

/**
 * 파이어족 불꽃 마크. 공용 LogoMark는 그라데이션 id를 문서에서 하나만 쓰는데,
 * 시안 화면에서는 사이트 헤더가 숨겨져 있어 그 그라데이션이 그려지지 않는다. 그래서 단색으로 따로 그린다.
 */
export function DemoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 2.5c.6 3.1 3.9 4.9 5.2 8 1.6 3.8-.4 8.9-5.2 9.9-4.6 1-8.4-2.4-8.2-6.6.1-2.6 1.6-4.3 3-5.4.2 1.6.9 2.8 2.1 3.4-.4-3.7.9-6.8 3.1-9.3Z"
        fill="#FF6B35"
      />
      <path d="M8.4 16.2l2.3-2.4 1.9 1.6 3.2-3.6" stroke="#0B0B0F" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * 시안 화면 맨 위의 얇은 띠. 지금 보는 것이 운영 화면이 아니라 시안임을 알리고,
 * 다른 시안으로 건너가거나 밝은/어두운 바탕을 바꾼다.
 */
export function DemoBar({
  code,
  name,
  otherHref,
  otherLabel,
  theme,
  onTheme,
}: {
  code: "A" | "B";
  name: string;
  otherHref: string;
  otherLabel: string;
  theme: DemoTheme;
  onTheme: (t: DemoTheme) => void;
}) {
  return (
    <div className="demo-bar">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6">
        <p className="min-w-0 text-[12px] leading-snug">
          <span className="font-semibold">시안 {code}</span> · {name}
          <span className="demo-bar-sub"> — 운영 화면이 아닌 디자인 시안입니다</span>
        </p>
        <div className="flex items-center gap-3 text-[12px]">
          <div className="demo-seg" role="group" aria-label="바탕 밝기">
            {(["light", "dark"] as const).map((t) => (
              <button key={t} type="button" aria-pressed={theme === t} onClick={() => onTheme(t)} className="demo-seg-btn">
                {t === "light" ? "밝게" : "어둡게"}
              </button>
            ))}
          </div>
          <Link href="/demo" className="demo-bar-link">
            색인
          </Link>
          <Link href={`${otherHref}${theme === "dark" ? "?theme=dark" : ""}`} className="demo-bar-link font-semibold">
            {otherLabel} →
          </Link>
        </div>
      </div>
    </div>
  );
}
