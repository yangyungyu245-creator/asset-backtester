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
    pathname === item.href ||
    (item.match ? item.match.split("|").some((prefix) => pathname.startsWith(prefix)) : false);
  const linkClass = (active: boolean) =>
    `whitespace-nowrap rounded-full px-3 py-2 text-[14px] font-medium transition duration-200 ${
      active ? "bg-card-subtle text-primary" : "text-secondary hover:bg-card-subtle hover:text-primary"
    }`;
  const sheetClass = (active: boolean) =>
    `rounded-xl px-3 py-2.5 text-[15px] font-medium transition ${
      active ? "bg-card-subtle text-primary" : "text-primary hover:bg-card-subtle"
    }`;

  return (
    <header className="sticky top-3 z-40 mt-3">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        {/* 떠 있는 유리 알약 — 이 화면에서 backdrop-filter 를 쓰는 고정 층은 이것 하나 */}
        <div className="glass-nav" data-open={isOpen}>
          <div className="flex h-14 items-center justify-between gap-3 pl-4 pr-2 sm:pl-5">
            <Link href="/" className="rounded-lg" onClick={() => setIsOpen(false)} aria-label="파이어족 홈">
              <Wordmark />
            </Link>

            <nav className="hidden min-w-0 items-center lg:flex" aria-label="주요 메뉴">
              {navItems.map((item) => (
                <Link key={item.href} href={item.href} className={linkClass(isActive(item))}>
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-1">
              {user ? (
                <div className="hidden items-center lg:flex">
                  <Link href="/portfolio" className={linkClass(pathname.startsWith("/portfolio"))}>
                    포트폴리오
                  </Link>
                  <Link href="/mypage" className={`max-w-[120px] truncate ${linkClass(pathname.startsWith("/mypage"))}`}>
                    {userLabel}
                  </Link>
                  <button type="button" onClick={signOut} className={linkClass(false)}>
                    로그아웃
                  </button>
                </div>
              ) : (
                <Link
                  href={loginHref}
                  className="btn-ink inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full bg-primary px-4 text-[13px] font-semibold text-page transition hover:opacity-85"
                >
                  로그인
                </Link>
              )}
              <ThemeToggle />
              <button
                type="button"
                aria-label={isOpen ? "메뉴 닫기" : "메뉴 열기"}
                aria-expanded={isOpen}
                onClick={() => setIsOpen((value) => !value)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-primary transition hover:bg-card-subtle lg:hidden"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                  {isOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
                </svg>
              </button>
            </div>
          </div>

          {isOpen ? (
            <nav
              className="grid max-h-[calc(100vh-110px)] gap-0.5 overflow-y-auto border-t border-border px-2.5 pb-3 pt-2 lg:hidden"
              aria-label="주요 메뉴"
            >
              {navItems.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setIsOpen(false)} className={sheetClass(isActive(item))}>
                  {item.label}
                </Link>
              ))}
              {user ? (
                <>
                  <Link href="/mypage" onClick={() => setIsOpen(false)} className={sheetClass(pathname.startsWith("/mypage"))}>
                    마이페이지
                  </Link>
                  <Link href="/portfolio" onClick={() => setIsOpen(false)} className={sheetClass(pathname.startsWith("/portfolio"))}>
                    포트폴리오
                  </Link>
                  <button type="button" onClick={signOut} className={`text-left ${sheetClass(false)}`}>
                    로그아웃
                  </button>
                </>
              ) : null}
            </nav>
          ) : null}
        </div>
      </div>
    </header>
  );
}
