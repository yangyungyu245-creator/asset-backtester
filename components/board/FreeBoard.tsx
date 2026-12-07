"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TickerChips } from "@/components/community/PostText";
import { stripMarker } from "@/lib/hall/portfolio";
import { getHotPosts, getPosts } from "@/lib/free-board/actions";
import type { FreeBoardSort, FreePost } from "@/lib/types/free-board";

function timeAgo(value: string) {
  const diff = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (diff < 60) return "방금 전";
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}일 전`;
  return new Intl.DateTimeFormat("ko-KR", { month: "2-digit", day: "2-digit" }).format(new Date(value));
}

const SORTS: { label: string; value: FreeBoardSort }[] = [
  { label: "최신", value: "latest" },
  { label: "인기", value: "popular" },
  { label: "댓글 많은", value: "comments" },
];

function Meta({ post }: { post: FreePost }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tabular-nums text-secondary">
      <span>익명</span>
      <span>{timeAgo(post.created_at)}</span>
      <span>조회 {post.view_count}</span>
      <span>♥ {post.like_count}</span>
      <span>💬 {post.comment_count}</span>
    </span>
  );
}

function PostRow({ post }: { post: FreePost }) {
  return (
    <Link href={`/board/free/${post.id}`} className="group block px-1 py-5 transition sm:px-2">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-[17px] font-medium leading-snug text-primary transition group-hover:opacity-80">
            {post.title}
          </h3>
          <p className="mt-1.5 line-clamp-2 whitespace-pre-wrap break-words text-[14px] leading-6 text-secondary">
            {stripMarker(post.content)}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Meta post={post} />
            <TickerChips text={`${post.title} ${post.content}`} />
          </div>
        </div>
        {post.comment_count > 0 ? (
          <span className="mt-0.5 grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-card-subtle text-center">
            <span className="text-[15px] font-semibold tabular-nums leading-none text-primary">{post.comment_count}</span>
            <span className="-mt-2 text-[10px] text-secondary">댓글</span>
          </span>
        ) : null}
      </div>
    </Link>
  );
}

function Skeleton() {
  return (
    <div className="divide-y divide-border">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="grid gap-2 px-2 py-5">
          <div className="h-4 w-2/3 animate-pulse rounded bg-card-subtle" />
          <div className="h-3 w-full animate-pulse rounded bg-card-subtle" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-card-subtle" />
        </div>
      ))}
    </div>
  );
}

export function FreeBoard() {
  const [posts, setPosts] = useState<FreePost[]>([]);
  const [hotPosts, setHotPosts] = useState<FreePost[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<FreeBoardSort>("latest");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const [nextPosts, nextHotPosts] = await Promise.all([getPosts(search, sort), getHotPosts(5)]);
        if (!ignore) {
          setPosts(nextPosts);
          setHotPosts(nextHotPosts);
        }
      } catch {
        if (!ignore) setError("글을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    const timer = window.setTimeout(load, 180);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [search, sort]);

  return (
    <section className="mx-auto grid max-w-3xl gap-8 py-4 sm:py-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link href="/board" className="text-[13px] text-secondary transition hover:text-primary">
            ← 커뮤니티
          </Link>
          <p className="mt-6 text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Lounge</p>
          <h1 className="mt-3 text-[34px] font-medium tracking-[-0.035em] text-primary sm:text-[44px]">라운지</h1>
          <p className="mt-2 text-[15px] leading-7 text-secondary">
            투자 이야기, 질문, 백테스트 결과를 나누는 곳. <span className="text-primary">$NVDA</span>처럼 쓰면 종목이 연결돼요.
          </p>
        </div>
        <Link
          href="/board/free/write"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-primary px-6 text-[14px] font-semibold text-page transition hover:opacity-85"
        >
          글쓰기
        </Link>
      </header>

      {hotPosts.length > 0 ? (
        <section aria-label="지금 뜨는 글">
          <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">Trending</p>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0">
            {hotPosts.slice(0, 4).map((post, i) => (
              <Link
                key={post.id}
                href={`/board/free/${post.id}`}
                className="group flex min-w-[240px] snap-start gap-3 rounded-2xl border border-border-strong bg-card p-4 transition hover:border-border-strong sm:min-w-0"
              >
                <span className="text-[20px] font-semibold tabular-nums text-brand">{i + 1}</span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-[14px] font-medium leading-snug text-primary">{post.title}</span>
                  <span className="mt-1.5 block text-[12px] tabular-nums text-secondary">
                    ♥ {post.like_count} · 💬 {post.comment_count}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="grid gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-fit gap-1 rounded-full bg-card-subtle p-1">
            {SORTS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setSort(item.value)}
                className={`h-8 rounded-full px-4 text-[13px] font-medium transition ${
                  sort === item.value ? "bg-primary text-page" : "text-secondary hover:text-primary"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <label className="relative block sm:w-64">
            <span className="sr-only">검색</span>
            <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-secondary">
              ⌕
            </span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="제목·내용·$종목 검색"
              className="h-10 w-full rounded-full border border-border-strong bg-card pl-10 pr-4 text-[14px] text-primary outline-none transition placeholder:text-secondary focus:border-shape-orange focus:bg-card focus-visible:outline-none"
            />
          </label>
        </div>

        {error ? <p className="rounded-2xl border border-border-strong bg-card px-4 py-3 text-[14px] text-secondary">{error}</p> : null}

        <div className="rounded-none border border-border-strong bg-card px-4 sm:px-5">
          {loading ? (
            <Skeleton />
          ) : error ? (
            <div className="px-4 py-12 text-center text-[14px] text-secondary">잠시 후 새로고침해 주세요.</div>
          ) : posts.length > 0 ? (
            <div className="divide-y divide-border">
              {posts.map((post) => (
                <PostRow key={post.id} post={post} />
              ))}
            </div>
          ) : (
            <div className="grid justify-items-center gap-3 px-4 py-16 text-center">
              <p className="text-[17px] font-medium text-primary">{search ? `"${search}" 검색 결과가 없어요` : "아직 첫 글이 없어요"}</p>
              <p className="text-[14px] text-secondary">
                {search ? "다른 단어나 $종목으로 찾아보세요." : "내 포트폴리오나 백테스트 결과로 첫 이야기를 시작해 보세요."}
              </p>
              {!search ? (
                <Link href="/board/free/write" className="mt-2 rounded-full bg-primary px-5 py-2.5 text-[14px] font-semibold text-page">
                  첫 글 쓰기
                </Link>
              ) : null}
            </div>
          )}
        </div>
      </section>
    </section>
  );
}
