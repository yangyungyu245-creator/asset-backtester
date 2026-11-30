"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { authUnavailableMessage, isAuthConfigured } from "@/lib/auth/status";
import { extractTickers } from "@/lib/community/tickers";
import { createPost } from "@/lib/free-board/actions";
import { createClient } from "@/lib/supabase/client";

const TITLE_MAX = 120;
const CONTENT_MAX = 5000;

/** 글쓰기 전에 걸러낼 표현 — 서버 규칙이 생기기 전까지 클라이언트에서 1차로 막는다 */
const BLOCKED = [/open\.kakao\.com/i, /오픈\s?채팅/, /리딩\s?방/, /t\.me\//i, /텔레그램\s?방/];

export function FreeWriteForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const supabase = useMemo(() => (isAuthConfigured() ? createClient() : null), []);
  const tagged = useMemo(() => extractTickers(`${title} ${content}`), [title, content]);

  useEffect(() => {
    // 종목 페이지의 "이 종목 이야기 쓰기"에서 오면 ?tag=$NVDA 로 태그를 미리 넣어준다
    const tag = new URLSearchParams(window.location.search).get("tag");
    if (tag && /^\$[A-Za-z0-9.\-가-힣&]{1,20}$/.test(tag)) setContent(`${tag} `);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setError(authUnavailableMessage);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        const next = `/board/free/write${window.location.search}`;
        router.replace(`/login?next=${encodeURIComponent(next)}`);
      }
    });
  }, [router, supabase]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!title.trim() || !content.trim()) {
      setError("제목과 내용을 입력해 주세요.");
      return;
    }
    if (BLOCKED.some((re) => re.test(`${title} ${content}`))) {
      setError("오픈채팅·리딩방·텔레그램 등 외부 홍보 링크는 올릴 수 없어요.");
      return;
    }

    try {
      setSaving(true);
      const post = await createPost(title.trim(), content.trim());
      router.push(`/board/free/${post.id}`);
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "글을 등록하지 못했어요.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto grid max-w-3xl gap-8 py-4 sm:py-8">
      <header>
        <Link href="/board/free" className="text-[13px] text-secondary transition hover:text-primary">
          ← 라운지
        </Link>
        <p className="mt-6 text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">New post</p>
        <h1 className="mt-3 text-[34px] font-medium tracking-[-0.035em] text-primary">글쓰기</h1>
      </header>

      <form onSubmit={submit} className="grid gap-5 rounded-[24px] border border-border bg-card p-5 sm:p-7">
        <label className="grid gap-2">
          <span className="flex items-baseline justify-between text-[13px] font-medium text-secondary">
            제목
            <span className="tabular-nums">
              {title.length}/{TITLE_MAX}
            </span>
          </span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={TITLE_MAX}
            placeholder="예: SCHD 10년 적립 vs QQQ, 백테스트 돌려봤어요"
            className="h-12 rounded-xl border border-transparent bg-card-subtle px-4 text-[16px] font-medium text-primary outline-none transition placeholder:text-secondary/70 focus:border-border-strong focus:bg-card focus-visible:outline-none"
          />
        </label>

        <label className="grid gap-2">
          <span className="flex items-baseline justify-between text-[13px] font-medium text-secondary">
            내용
            <span className="tabular-nums">
              {content.length}/{CONTENT_MAX}
            </span>
          </span>
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={CONTENT_MAX}
            rows={12}
            placeholder={"근거가 있는 이야기일수록 좋아요.\n$NVDA, $삼성전자처럼 쓰면 종목 페이지와 연결됩니다."}
            className="min-h-[280px] rounded-xl border border-transparent bg-card-subtle px-4 py-3 text-[16px] leading-7 text-primary outline-none transition placeholder:text-secondary/70 focus:border-border-strong focus:bg-card focus-visible:outline-none"
          />
        </label>

        <div className="flex min-h-[28px] flex-wrap items-center gap-1.5 text-[12px] text-secondary">
          {tagged.length ? (
            <>
              <span>연결될 종목</span>
              {tagged.map((t) => (
                <span key={t.ticker} className="rounded-full bg-brand-bg px-2 py-0.5 font-semibold text-brand">
                  {t.nameKo}
                </span>
              ))}
            </>
          ) : (
            <span>팁: 본문에 $티커(예: $SCHD)를 쓰면 그 종목 페이지에도 이 글이 소개돼요.</span>
          )}
        </div>

        <p className="rounded-xl bg-card-subtle px-4 py-3 text-[12px] leading-6 text-secondary">
          매수·매도 권유, 리딩방·유료 시그널·오픈채팅 홍보, 욕설·비방은 삭제됩니다. 모든 글은 개인 의견이며 투자 권유가 아닙니다.
        </p>

        {error ? <p className="text-[13px] text-up">{error}</p> : null}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => router.push("/board/free")}
            className="h-11 rounded-full px-5 text-[14px] font-medium text-secondary transition hover:text-primary"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-11 rounded-full bg-primary px-6 text-[14px] font-semibold text-page transition hover:opacity-85 disabled:opacity-40"
          >
            {saving ? "등록 중…" : "등록"}
          </button>
        </div>
      </form>
    </section>
  );
}
