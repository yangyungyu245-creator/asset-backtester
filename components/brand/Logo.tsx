import { SITE_NAME_EN } from "@/lib/site";

/**
 * 파이어족(FIREZOK) 마크 — 지오메트릭 판. 네모 타일 안에 삼각형 불꽃과 반원 그릇(화로).
 * 타일과 그릇 색은 테마를 따라 뒤집히고, 불꽃은 언제나 브랜드 주황이다.
 */
export function LogoMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" fill="var(--text-primary)" />
      <path d="M12 3.5L18.6 12.6H5.4Z" fill="#FF6B35" />
      <path d="M4.5 14.2H19.5A7.5 7.5 0 0 1 4.5 14.2Z" fill="var(--bg-page)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="text-[15px] font-extrabold tracking-[0.16em] text-primary">{SITE_NAME_EN}</span>
    </span>
  );
}
