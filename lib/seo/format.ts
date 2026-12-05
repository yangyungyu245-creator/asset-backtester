/**
 * 숫자·날짜 표기. 의존성이 없어서 브라우저 컴포넌트에서도 쓸 수 있다
 * (lib/seo/data.ts는 지표 JSON 1.2MB를 불러오므로 "use client" 파일에서 import하면 안 된다).
 * 서버 쪽은 지금처럼 lib/seo/data.ts에서 다시 내보낸 것을 써도 된다.
 */

export function pct(v: number | null | undefined, digits = 1, signed = true) {
  if (v == null || !Number.isFinite(v)) return "—";
  const x = v * 100;
  const s = Math.abs(x) >= 1000 ? Math.round(x).toLocaleString("ko-KR") : x.toFixed(digits);
  return `${signed && x > 0 ? "+" : ""}${s}%`;
}

export function won(amount: number) {
  const a = Math.round(amount);
  if (a >= 100_000_000) {
    const eok = Math.floor(a / 100_000_000);
    const man = Math.round((a % 100_000_000) / 10_000);
    return man > 0 ? `${eok.toLocaleString("ko-KR")}억 ${man.toLocaleString("ko-KR")}만 원` : `${eok}억 원`;
  }
  return `${Math.round(a / 10_000).toLocaleString("ko-KR")}만 원`;
}

export function koDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

/** 낙폭을 양수 퍼센트로: -0.52 → "52%" */
export function drop(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return "—";
  return `${Math.abs(v * 100).toFixed(0)}%`;
}
