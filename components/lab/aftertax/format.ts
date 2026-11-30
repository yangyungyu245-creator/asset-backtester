/** 세후·원화 계산기 화면용 숫자 서식. */

export function pctText(v: number | null | undefined, digits = 1): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${Math.abs(v * 100).toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

export function toneClass(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v) || v === 0) return "text-primary";
  return v > 0 ? "text-up" : "text-down";
}

/** 원 단위 금액을 "1억 2,345만원"처럼. signed면 앞에 +/−를 붙인다. */
export function krwText(v: number, signed = false): string {
  if (!Number.isFinite(v)) return "—";
  const sign = v < 0 ? "−" : signed && v > 0 ? "+" : "";
  const a = Math.abs(v);
  if (a < 10_000) return `${sign}${Math.round(a).toLocaleString("ko-KR")}원`;
  const man = Math.round(a / 10_000);
  if (man >= 10_000) {
    const eok = Math.floor(man / 10_000);
    const rest = man % 10_000;
    return `${sign}${eok.toLocaleString("ko-KR")}억${rest ? ` ${rest.toLocaleString("ko-KR")}만` : ""}원`;
  }
  return `${sign}${man.toLocaleString("ko-KR")}만원`;
}

export function localText(v: number, currency: string): string {
  if (!Number.isFinite(v)) return "—";
  const n = Math.round(v).toLocaleString("ko-KR");
  if (currency === "USD") return `$${n}`;
  if (currency === "JPY") return `¥${n}`;
  if (currency === "EUR") return `€${n}`;
  if (currency === "KRW") return krwText(v);
  return `${n} ${currency}`;
}

export function currencyName(currency: string): string {
  if (currency === "USD") return "달러";
  if (currency === "JPY") return "엔";
  if (currency === "EUR") return "유로";
  if (currency === "KRW") return "원";
  return currency;
}

export function dotDate(iso: string): string {
  return iso.replace(/-/g, ".");
}
