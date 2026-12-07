import Link from "next/link";
import { HallEmbed } from "@/components/hall/HallEmbed";
import { extractTickers, splitByTags } from "@/lib/community/tickers";
import { parseMarker, stripMarker } from "@/lib/hall/portfolio";

/** 본문 속 `$티커`를 종목 페이지 링크로 바꿔 그린다. 명예의 전당 출품 표기는 성적 카드로 바꾼다. */
export function PostText({ text, className }: { text: string; className?: string }) {
  const holdings = parseMarker(text);
  const body = holdings ? stripMarker(text) : text;
  return (
    <div className={className}>
      {holdings ? <HallEmbed holdings={holdings} /> : null}
      {splitByTags(body).map((part, i) =>
        typeof part === "string" ? (
          <span key={i}>{part}</span>
        ) : (
          <Link
            key={i}
            href={`/stocks/${part.slug}`}
            className="mx-0.5 inline-flex items-baseline rounded-md bg-brand-bg px-1.5 font-semibold text-brand transition hover:opacity-80"
            title={`${part.nameKo} 수익률 보기`}
          >
            {part.raw}
          </Link>
        ),
      )}
    </div>
  );
}

/** 목록·상세 하단의 종목 칩 */
export function TickerChips({ text, limit = 4 }: { text: string; limit?: number }) {
  const tickers = extractTickers(text).slice(0, limit);
  if (tickers.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {tickers.map((t) => (
        <span key={t.ticker} className="rounded-full border border-border-strong px-2 py-0.5 text-[11px] font-medium text-secondary">
          {t.nameKo}
        </span>
      ))}
    </span>
  );
}
