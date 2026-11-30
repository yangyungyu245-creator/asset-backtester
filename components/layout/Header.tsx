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

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-black/65 backdrop-blur-xl backdrop-saturate-150 [html.light_&]:border-black/[0.06] [html.light_&]:bg-white/75">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="rounded-lg"
          onClick={() => setIsOpen(false)}
          aria-label="파이어족 홈"
        >
          <Wordmark />
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          <nav className="mr-3 flex items-center gap-0.5" aria-label="주요 메뉴">
            {navItems.map((item) => {
              const active =
                pathname === item.href ||
                (item.match ? item.match.split("|").some((prefix) => pathname.startsWith(prefix)) : false);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative rounded-full px-3.5 py-2 text-[14px] font-medium transition duration-200 ${
                    active ? "text-primary" : "text-secondary hover:text-primary"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {user ? (
            <>
              <Link
                href="/portfolio"
                className={`rounded-full px-3.5 py-2 text-[14px] font-medium transition ${
                  pathname.startsWith("/portfolio") ? "text-primary" : "text-secondary hover:text-primary"
                }`}
              >
                포트폴리오
              </Link>
              <Link
                href="/mypage"
                className="max-w-[150px] truncate rounded-full px-3.5 py-2 text-[14px] font-medium text-secondary transition hover:text-primary"
              >
                {userLabel}
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="rounded-full px-3.5 py-2 text-[14px] font-medium text-secondary transition hover:text-primary"
              >
                로그아웃
              </button>
            </>
          ) : (
            <Link
              href={loginHref}
              className="rounded-full border border-border-strong px-4 py-1.5 text-[13px] font-medium text-primary transition hover:bg-white/5 [html.light_&]:hover:bg-black/5"
            >
              로그인
            </Link>
          )}
          <ThemeToggle />
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            aria-label={isOpen ? "메뉴 닫기" : "메뉴 열기"}
            aria-expanded={isOpen}
            onClick={() => setIsOpen((value) => !value)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-primary transition hover:bg-white/5"
          >
            <span className="grid gap-1.5" aria-hidden="true">
              <span
                className={`h-0.5 w-5 rounded bg-current transition ${
                  isOpen ? "translate-y-2 rotate-45" : ""
                }`}
              />
              <span
                className={`h-0.5 w-5 rounded bg-current transition ${
                  isOpen ? "opacity-0" : ""
                }`}
              />
              <span
                className={`h-0.5 w-5 rounded bg-current transition ${
                  isOpen ? "-translate-y-2 -rotate-45" : ""
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {isOpen ? (
        <nav
          className="h-[calc(100vh-64px)] overflow-y-auto border-t border-white/[0.06] bg-page px-4 py-6 md:hidden"
          aria-label="주요 메뉴"
        >
          <div className="mx-auto grid w-full max-w-5xl gap-2">
            {navItems.map((item) => {
              const active =
                pathname === item.href ||
                (item.match ? item.match.split("|").some((prefix) => pathname.startsWith(prefix)) : false);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className={`rounded-xl px-2 py-3 text-[26px] font-medium tracking-[-0.03em] transition ${
                    active ? "text-primary" : "text-secondary hover:text-primary"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {user ? (
              <>
                <Link
                  href="/mypage"
                  onClick={() => setIsOpen(false)}
                  className="rounded-xl px-4 py-4 text-base font-bold text-primary hover:bg-card-subtle"
                >
                  마이페이지
                </Link>
                <Link
                  href="/portfolio"
                  onClick={() => setIsOpen(false)}
                  className={`rounded-xl px-4 py-4 text-base font-bold transition ${
                    pathname.startsWith("/portfolio")
                      ? "bg-card-subtle text-primary"
                      : "text-primary hover:bg-card-subtle"
                  }`}
                >
                  포트폴리오
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="rounded-xl px-4 py-4 text-left text-base font-bold text-primary hover:bg-card-subtle"
                >
                  로그아웃
                </button>
              </>
            ) : (
              <Link
                href={loginHref}
                onClick={() => setIsOpen(false)}
                className="rounded-xl px-4 py-4 text-base font-bold text-primary hover:bg-card-subtle"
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
