import { useId } from "react";

/**
 * "오늘의 시장" 카드 아이콘. 지수에는 쓸 수 있는 공식 로고가 없어(지수 사업자 상표),
 * 글자 원 대신 그 시장의 국기를 쓴다. 환율은 두 나라 국기를 겹치고, VIX는 변동성을 뜻하는 꺾은선.
 */

function UsFlag() {
  const stripes = Array.from({ length: 7 }, (_, index) => index);
  return (
    <>
      <rect width="28" height="28" fill="#F5F5F5" />
      {stripes.map((index) => (
        <rect key={index} y={index * 4.31} width="28" height="2.15" fill="#C8414B" />
      ))}
      <rect width="14" height="12.9" fill="#3C4C8A" />
      {[3.5, 7, 10.5].map((x) =>
        [3.2, 6.45, 9.7].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.8" fill="#F5F5F5" />),
      )}
    </>
  );
}

function KrFlag() {
  const bars = [-1.9, 0, 1.9];
  const corners = [
    { x: 6.6, y: 6.6, angle: -45 },
    { x: 21.4, y: 6.6, angle: 45 },
    { x: 6.6, y: 21.4, angle: 45 },
    { x: 21.4, y: 21.4, angle: -45 },
  ];
  return (
    <>
      <rect width="28" height="28" fill="#F5F5F5" />
      {/* 태극: 위 빨강, 아래 파랑, 가운데 S자 */}
      <g transform="rotate(-33.7 14 14)">
        <path d="M8 14a6 6 0 0 1 12 0Z" fill="#C8414B" />
        <path d="M8 14a6 6 0 0 0 12 0Z" fill="#3C4C8A" />
        <circle cx="11" cy="14" r="3" fill="#C8414B" />
        <circle cx="17" cy="14" r="3" fill="#3C4C8A" />
      </g>
      {corners.map((corner) => (
        <g key={`${corner.x}-${corner.y}`} transform={`rotate(${corner.angle} ${corner.x} ${corner.y})`}>
          {bars.map((offset) => (
            <rect key={offset} x={corner.x - 2.6} y={corner.y + offset - 0.55} width="5.2" height="1.1" fill="#26262B" />
          ))}
        </g>
      ))}
    </>
  );
}

function RoundFlag({ country, size }: { country: "us" | "kr"; size: number }) {
  const clipId = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" className="block shrink-0">
      <defs>
        <clipPath id={clipId}>
          <circle cx="14" cy="14" r="14" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>{country === "us" ? <UsFlag /> : <KrFlag />}</g>
      <circle cx="14" cy="14" r="13.5" fill="none" stroke="rgba(255,255,255,0.14)" />
    </svg>
  );
}

const COUNTRY_BY_SYMBOL: Record<string, "us" | "kr"> = {
  "^GSPC": "us",
  "^IXIC": "us",
  "^DJI": "us",
  "^KS11": "kr",
  "^KQ11": "kr",
};

export function MarketIcon({ symbol }: { symbol: string }) {
  if (symbol === "KRW=X") {
    return (
      <span className="relative block h-7 w-9 shrink-0" aria-hidden="true">
        <span className="absolute left-0 top-0">
          <RoundFlag country="us" size={22} />
        </span>
        <span className="absolute bottom-0 right-0 rounded-full ring-2 ring-card-subtle">
          <RoundFlag country="kr" size={22} />
        </span>
      </span>
    );
  }

  if (symbol === "^VIX") {
    return (
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[999px] border border-border-strong bg-card text-secondary"
        aria-hidden="true"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1.5 9.5 4 5l2.5 7L9 3l2.5 8 1.5-3h1.5" />
        </svg>
      </span>
    );
  }

  const country = COUNTRY_BY_SYMBOL[symbol];
  if (!country) return null;
  return <RoundFlag country={country} size={28} />;
}

export default MarketIcon;
