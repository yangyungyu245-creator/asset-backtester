export type FeatureKey = "backtest" | "stocks" | "lab" | "fire" | "board" | "hall" | "simple" | "search";

/**
 * 사이트 전체에서 쓰는 도형. 장식으로 흩뿌리지 않고 뜻에 묶는다:
 *  - 반복 원 = 매달 쌓는 돈(적립)   - 올라가는 화살표 = 오른 만큼
 *  - 내려가는 파란 삼각형 = 빠진 만큼(낙폭). 빨강·파랑은 오름·내림에만 쓴다.
 * 색은 CSS 변수(--s-*)에서 오고, 입자 질감은 app/layout.tsx에 한 번 둔 #geo-grain 필터다.
 */

type P = { className?: string; title?: string };

const INK = "var(--text-primary)";
const ON = "var(--s-on)";

/** 적립: 같은 크기의 원이 반복된다 */
export function ShapeDeposits({ className }: P) {
  return (
    <svg viewBox="0 0 252 100" className={`geo-grain ${className ?? ""}`} aria-hidden>
      <path d="M40 50H212" stroke={INK} strokeWidth="5" />
      <circle cx="44" cy="50" r="40" fill="var(--s-yellow)" />
      <circle cx="126" cy="50" r="40" fill="var(--s-green)" />
      <circle cx="208" cy="50" r="40" fill="var(--s-orange)" />
    </svg>
  );
}

/** 상승: 원에서 오른쪽 위로 뻗는 화살표 */
export function ShapeRise({ className, color = "var(--s-orange)" }: P & { color?: string }) {
  return (
    <svg viewBox="0 0 150 100" className={`geo-grain ${className ?? ""}`} aria-hidden>
      <circle cx="52" cy="52" r="46" fill={color} />
      <path d="M26 76L128 12" stroke={INK} strokeWidth="9" strokeLinecap="square" />
      <path d="M92 8H134V50" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

/** 하락: 원에서 오른쪽 아래로 뻗는 화살표 */
export function ShapeFall({ className }: P) {
  return (
    <svg viewBox="0 0 150 100" className={`geo-grain ${className ?? ""}`} aria-hidden>
      <circle cx="52" cy="48" r="46" fill="var(--s-down)" />
      <path d="M26 24L128 88" stroke={INK} strokeWidth="9" strokeLinecap="square" />
      <path d="M92 92H134V50" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

/** 낙폭: 아래를 가리키는 파란 삼각형 */
export function ShapeDrop({ className }: P) {
  return (
    <svg viewBox="0 0 100 100" className={`geo-grain ${className ?? ""}`} aria-hidden>
      <path d="M4 10H96L50 94Z" fill="var(--s-down)" />
    </svg>
  );
}

/** 변동성: 흔들리는 선 */
export function ShapeWobble({ className }: P) {
  return (
    <svg viewBox="0 0 140 100" className={`geo-grain ${className ?? ""}`} aria-hidden>
      <path d="M6 62L34 22L62 78L90 30L118 66L134 44" fill="none" stroke="var(--s-violet)" strokeWidth="12" strokeLinejoin="miter" strokeLinecap="square" />
    </svg>
  );
}

/** 연평균: 해마다 같은 보폭 — 같은 간격의 작은 원 */
export function ShapeYears({ className }: P) {
  return (
    <svg viewBox="0 0 140 100" className={`geo-grain ${className ?? ""}`} aria-hidden>
      <circle cx="24" cy="72" r="20" fill="var(--s-green)" />
      <circle cx="70" cy="50" r="20" fill="var(--s-green)" />
      <circle cx="116" cy="28" r="20" fill="var(--s-green)" />
    </svg>
  );
}

const FEATURE_SHAPES: Record<FeatureKey, JSX.Element> = {
  // 백테스트: 시간을 되감는 고리 화살표
  backtest: (
    <>
      <path d="M78 22A40 40 0 1 0 90 50" fill="none" stroke="var(--s-orange)" strokeWidth="14" />
      <path d="M58 6L84 24L56 40Z" fill="var(--s-orange)" />
      <path d="M50 50V30M50 50L64 60" stroke={INK} strokeWidth="6" strokeLinecap="square" />
    </>
  ),
  // 종목·비교: 나란히 놓은 두 반원
  stocks: (
    <>
      <path d="M48 8A42 42 0 0 0 48 92Z" fill="var(--s-violet)" />
      <path d="M54 22A35 35 0 0 1 54 92Z" fill="var(--s-green)" />
    </>
  ),
  // 실험실: 맞은 것(원)과 틀린 것(×)을 가린다
  lab: (
    <>
      <circle cx="32" cy="50" r="26" fill="var(--s-green)" />
      <path d="M62 30L96 70M96 30L62 70" stroke={INK} strokeWidth="9" strokeLinecap="square" />
    </>
  ),
  // 파이어족 계산기: 목표 금액이라는 과녁
  fire: (
    <>
      <circle cx="50" cy="50" r="44" fill="var(--s-yellow)" />
      <circle cx="50" cy="50" r="24" fill="var(--s-orange)" />
      <circle cx="50" cy="50" r="7" fill={ON} />
    </>
  ),
  // 커뮤니티: 말풍선
  board: (
    <>
      <path d="M8 12H92V70H44L24 92V70H8Z" fill="var(--s-yellow)" />
      <path d="M24 42H58" stroke={ON} strokeWidth="6" strokeDasharray="6 7" />
      <circle cx="74" cy="42" r="7" fill={ON} />
    </>
  ),
  // 명예의 전당: 시상대
  hall: (
    <>
      <rect x="6" y="52" width="28" height="40" fill="var(--s-violet)" />
      <rect x="36" y="20" width="28" height="72" fill="var(--s-orange)" />
      <rect x="66" y="64" width="28" height="28" fill="var(--s-green)" />
    </>
  ),
  // 간단 백테스트: 복리로 커지는 원
  simple: (
    <>
      <circle cx="16" cy="78" r="12" fill="var(--s-yellow)" />
      <circle cx="42" cy="62" r="18" fill="var(--s-green)" />
      <circle cx="72" cy="36" r="26" fill="var(--s-orange)" />
    </>
  ),
  // 종목 검색: 돋보기
  search: (
    <>
      <circle cx="42" cy="42" r="32" fill="var(--s-violet)" />
      <circle cx="42" cy="42" r="14" fill="var(--bg-card)" />
      <path d="M66 66L92 92" stroke={INK} strokeWidth="10" strokeLinecap="square" />
    </>
  ),
};

export function FeatureShape({ k, className }: { k: FeatureKey; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`geo-grain ${className ?? ""}`} aria-hidden>
      {FEATURE_SHAPES[k]}
    </svg>
  );
}

/** 입자 질감 필터 정의. 화면에 한 번만 둔다. */
export function GrainDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        <filter id="geo-grain" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.08  0 0 0 0 0.07  0 0 0 0 0.06  1.9 0 0 0 -0.82" result="speck" />
          <feComposite in="speck" in2="SourceAlpha" operator="in" result="grain" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="grain" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  );
}
