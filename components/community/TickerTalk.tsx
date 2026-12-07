"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { isAuthConfigured } from "@/lib/auth/status";
import { preferredTag, searchTagsFor } from "@/lib/community/tickers";
import { getPostsByTags } from "@/lib/free-board/actions";
import type { FreePost } from "@/lib/types/free-board";

/**
 * 종목 페이지 하단: 이 종목을 $태그한 라운지 글.
 * 페이지 자체는 정적(SEO)이고 이 섹션만 브라우저에서 불러온다.
 */
export function TickerTalk({ ticker, name }: { ticker: string; name: string }) {
  const [posts, setPosts] = useState<FreePost[] | null>(null);
  const tag = preferredTag(ticker);

  useEffect(() => {
    if (!isAuthConfigured()) {
      setPosts([]);
      return;
    }
    let ignore = false;
    getPostsByTags(searchTagsFor(ticker), 5)
      .then((rows) => !ignore && setPosts(rows))
      .catch(() => !ignore && setPosts([]));
    return () => {
      ignore = true;
    };
  }, [ticker]);

  const writeHref = `/board/free/write?tag=${encodeURIComponent(tag)}`;

  return (
    <section className="min-w-0 rounded-2xl border border-border-strong bg-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-primary">커뮤니티에서 {name} 이야기</h2>
        <Link href={writeHref} className="text-[13px] font-medium text-brand transition hover:opacity-80">
          이야기 쓰기 →
        </Link>
      </div>
      {posts === null ? (
        <div className="grid gap-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-card-subtle" />
          ))}
        </div>
      ) : posts.length ? (
        <ul className="divide-y divide-border">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/board/free/${p.id}`} className="flex items-center justify-between gap-3 py-3 transition hover:opacity-80">
                <span className="min-w-0 truncate text-[15px] text-primary">{p.title}</span>
                <span className="shrink-0 text-[12px] tabular-nums text-secondary">
                  ♥ {p.like_count} · 💬 {p.comment_count}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl bg-card-subtle p-4 sm:flex-row sm:items-center">
          <p className="text-[14px] text-secondary">
            아직 {name} 이야기가 없어요. 첫 의견을 숫자와 함께 남겨 보세요.
          </p>
          <Link href={writeHref} className="shrink-0 rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-page transition hover:opacity-85">
            첫 글 쓰기
          </Link>
        </div>
      )}
    </section>
  );
}
