import { useId } from "react";
import { SITE_NAME_EN } from "@/lib/site";
/** 파이어족(FIREZOK) 마크: 불꽃을 위로 오르는 차트 선으로 그린 것. */
export function LogoMark({ size = 22, className }: { size?: number; className?: string }) {
  // 한 화면에 마크가 둘(헤더·푸터) 있어도 서로의 <defs> 를 참조하지 않도록 id 를 따로 준다
  const gid = `fl-mark-${useId().replace(/:/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={gid} x1="4" y1="22" x2="20" y2="2" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF6B35" />
          <stop offset="1" stopColor="#FFC29E" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5c.6 3.1 3.9 4.9 5.2 8 1.6 3.8-.4 8.9-5.2 9.9-4.6 1-8.4-2.4-8.2-6.6.1-2.6 1.6-4.3 3-5.4.2 1.6.9 2.8 2.1 3.4-.4-3.7.9-6.8 3.1-9.3Z"
        fill={`url(#${gid})`}
      />
      <path d="M8.4 16.2l2.3-2.4 1.9 1.6 3.2-3.6" stroke="#0B0B0F" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="text-[13px] font-semibold tracking-[0.22em] text-primary">{SITE_NAME_EN}</span>
    </span>
  );
}
