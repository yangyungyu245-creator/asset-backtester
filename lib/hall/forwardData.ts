/**
 * 등록 이후 성과에 쓰는 일별 가격 읽기 (서버 전용).
 * 월말 지표(seo-data.json)로는 "등록일 다음 거래일 종가"를 알 수 없어 public/data/<티커>.json 의 일별 수정종가를 쓴다.
 * 읽는 방식은 app/api/asset/[symbol]/route.ts 와 같다(배포 파일을 fs로). 서버리스 번들에 파일이 빠진 경우에만
 * 같은 파일을 사이트 주소(/data/…)에서 받는다. 데이터는 주 1회 배포로만 바뀌므로 프로세스가 사는 동안 기억해 둔다.
 */
import { promises as fs } from "fs";
import path from "path";
import { BENCHMARK, computeForward, type ForwardResult, type PriceRow } from "@/lib/hall/forward";
import type { Holding } from "@/lib/hall/portfolio";
import { getTicker } from "@/lib/seo/data";
import { SITE_URL } from "@/lib/site";

const cache = new Map<string, Promise<PriceRow[] | undefined>>();

async function read(ticker: string): Promise<PriceRow[] | undefined> {
  // 파일 이름으로 쓰이므로, 사이트가 아는 종목만 읽는다
  if (!getTicker(ticker)) return undefined;
  try {
    const raw = await fs.readFile(path.join(process.cwd(), "public", "data", `${ticker}.json`), "utf8");
    return (JSON.parse(raw) as { prices: PriceRow[] }).prices;
  } catch {
    try {
      const res = await fetch(`${SITE_URL}/data/${encodeURIComponent(ticker)}.json`, { next: { revalidate: 86400 } });
      if (!res.ok) return undefined;
      return ((await res.json()) as { prices: PriceRow[] }).prices;
    } catch {
      return undefined;
    }
  }
}

export async function loadDailyPrices(tickers: string[]): Promise<Record<string, PriceRow[] | undefined>> {
  const unique = Array.from(new Set(tickers.concat(BENCHMARK)));
  const rows = await Promise.all(
    unique.map((t) => {
      let p = cache.get(t);
      if (!p) {
        p = read(t);
        cache.set(t, p);
        // 실패는 기억하지 않는다 (다음 요청에서 다시 시도)
        p.then((v) => {
          if (!v) cache.delete(t);
        });
      }
      return p;
    }),
  );
  const out: Record<string, PriceRow[] | undefined> = {};
  unique.forEach((t, i) => {
    out[t] = rows[i];
  });
  return out;
}

/** 출품 하나의 등록 이후 성과. registeredAt = 글 작성 시각(created_at) */
export async function forwardFor(holdings: Holding[], registeredAt: string): Promise<ForwardResult> {
  const prices = await loadDailyPrices(holdings.map((h) => h.ticker));
  return computeForward(holdings, registeredAt, prices);
}

/** 벤치마크(SPY)의 마지막 종가 날짜 — 화면의 "데이터 기준일" */
export async function dailyDataEnd(): Promise<string | null> {
  const rows = (await loadDailyPrices([]))[BENCHMARK];
  return rows && rows.length ? rows[rows.length - 1][0] : null;
}
