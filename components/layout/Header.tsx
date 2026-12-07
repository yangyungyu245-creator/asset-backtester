"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Wordmark } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { isAuthConfigured } from "@/lib/auth/status";
import { createClient } from "@/lib/supabase/client";

const navItems = [
  { href: "/simple", label: "간단 모드" },
  { href: "/advanced/dates", label: "고급 모드", match: "/advanced" },
  { href: "/search", label: "종목 검색" },
  { href: "/stocks", label: "수익률 순위", match: "/stocks" },
  { href: "/board", label: "커뮤니티", match: "/board" },
  { href: "/strategies", label: "전략", match: "/strategies" },
  { href: "/lab", label: "실험실", match: "/lab|/tools|/methodology" },
];

/** 지오메트릭 판: 흐림·반투명 없이 바탕색 면 + 먹색 선 하나. 메뉴의 현재 위치는 주황 밑줄. */
const linkBase = "border-b-2 py-1.5 text-[14px] font-semibold text-primary transition-colors duration-200";

export function Header() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const authConfigured = isAuthConfigured();
  const supabase = useMemo(
    () => (authConfigured ? createClient() : null),
    [authConfigured],
  );
  const loginHref = `/login?next=${encodeURIComponent(pathname || "/")}`;
  const userLabel =
    user?.user_metadata?.name ||
    user?.user_metadata?.full_name ||
    user?.email ||
    "내 계정";

  useEffect(() => {
    if (!supabase) return undefined;

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => data.subscription.unsubscribe();
  }, [supabase]);

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setIsOpen(false);
  }

  const isActive = (item: { href: string; match?: string }) =>
    pathname === item.href || (item.match ? item.match.split("|").some((prefix) => pathname.startsWith(prefix)) : false);

  return (
    <header className="sticky top-0 z-40 border-b border-border-strong bg-page">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" onClick={() => setIsOpen(false)} aria-label="파이어족 홈">
          <Wordmark />
        </Link>

        <div className="hidden items-center gap-4 lg:flex">
          <nav className="flex items-center gap-4" aria-label="주요 메뉴">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`${linkBase} ${isActive(item) ? "border-shape-orange" : "border-transparent hover:border-border-strong"}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          {user ? (
            <>
              <Link
                href="/portfolio"
                className={`${linkBase} ${pathname.startsWith("/portfolio") ? "border-shape-orange" : "border-transparent hover:border-border-strong"}`}
              >
                포트폴리오
              </Link>
              <Link href="/mypage" className={`${linkBase} max-w-[88px] truncate border-transparent hover:border-border-strong`}>
                {userLabel}
              </Link>
              <button type="button" onClick={signOut} className={`${linkBase} border-transparent hover:border-border-strong`}>
                로그아웃
              </button>
            </>
          ) : (
            <Link
              href={loginHref}
              className="inline-flex h-10 items-center border border-border-strong px-4 text-[13px] font-bold text-primary transition hover:bg-primary hover:text-page"
            >
              로그인
            </Link>
          )}
          <ThemeToggle />
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            aria-label={isOpen ? "메뉴 닫기" : "메뉴 열기"}
            aria-expanded={isOpen}
            onClick={() => setIsOpen((value) => !value)}
            className="inline-flex h-10 w-10 items-center justify-center border border-border-strong text-primary"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden>
              {isOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </div>

      {isOpen ? (
        <nav className="h-[calc(100vh-64px)] overflow-y-auto border-t border-border-strong bg-page px-4 pb-10 lg:hidden" aria-label="주요 메뉴">
          <div className="mx-auto grid w-full max-w-5xl">
            {navItems.map((item, i) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className="flex items-baseline gap-4 border-b border-border py-4 text-[26px] font-extrabold tracking-[-0.04em] text-primary"
              >
                <span className="w-6 text-[12px] font-bold tabular-nums tracking-[0.1em] text-secondary">{String(i + 1).padStart(2, "0")}</span>
                <span className={isActive(item) ? "geo-mark" : ""}>{item.label}</span>
              </Link>
            ))}
            {user ? (
              <>
                <Link href="/mypage" onClick={() => setIsOpen(false)} className="border-b border-border py-4 text-base font-bold text-primary">
                  마이페이지
                </Link>
                <Link href="/portfolio" onClick={() => setIsOpen(false)} className="border-b border-border py-4 text-base font-bold text-primary">
                  <span className={pathname.startsWith("/portfolio") ? "geo-mark" : ""}>포트폴리오</span>
                </Link>
                <button type="button" onClick={signOut} className="border-b border-border py-4 text-left text-base font-bold text-primary">
                  로그아웃
                </button>
              </>
            ) : (
              <Link
                href={loginHref}
                onClick={() => setIsOpen(false)}
                className="mt-6 inline-flex h-12 items-center justify-center bg-primary text-base font-bold text-page"
              >
                로그인
              </Link>
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
