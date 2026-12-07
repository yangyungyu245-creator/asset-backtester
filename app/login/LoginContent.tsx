"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Provider } from "@supabase/supabase-js";
import { authUnavailableMessage, isAuthConfigured } from "@/lib/auth/status";
import { createClient } from "@/lib/supabase/client";

const BENEFITS = [
  { no: "01", title: "내 포트폴리오", desc: "보유 종목의 평가금액과 예상 배당금을 한 화면에서 봅니다." },
  { no: "02", title: "시뮬레이션 저장", desc: "백테스트 설정을 저장해 두고 언제든 다시 불러옵니다." },
  { no: "03", title: "관심종목", desc: "지켜보는 종목을 모아 두고 바로 시세를 확인합니다." },
  { no: "04", title: "커뮤니티 · 명예의 전당", desc: "글을 쓰고, 내 10년 포트폴리오로 순위에 도전합니다." },
];

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}

export function LoginContent() {
  const searchParams = useSearchParams();
  const [isPending, setIsPending] = useState<Provider | null>(null);
  const [message, setMessage] = useState("");
  const next = searchParams.get("next") ?? "/";
  const authFailed = searchParams.get("error") === "auth_failed";
  const supabase = useMemo(() => (isAuthConfigured() ? createClient() : null), []);

  async function signInWith(provider: Provider) {
    if (!supabase) {
      setMessage(authUnavailableMessage);
      return;
    }

    setIsPending(provider);
    setMessage("");
    const redirectTo = new URL("/auth/callback", window.location.origin);
    redirectTo.searchParams.set("next", next);

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: redirectTo.toString(),
      },
    });

    if (error) {
      setIsPending(null);
      setMessage("로그인을 시작하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }
  }

  const notice = message || (authFailed ? "로그인 처리 중 문제가 발생했습니다. 다시 시도해 주세요." : "");

  return (
    <div className="grid grid-cols-1 items-center gap-12 py-8 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-20">
      <div className="min-w-0">
        <p className="rise text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Sign in</p>
        <h1 className="rise mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]" style={{ ["--delay" as string]: "0.08s" }}>
          계산한 것을
          <br />
          <span className="text-ember">내 것</span>으로 남기세요
        </h1>
        <p className="rise mt-5 max-w-md text-[15px] leading-7 text-secondary" style={{ ["--delay" as string]: "0.16s" }}>
          백테스트는 로그인 없이도 쓸 수 있습니다. 로그인하면 결과와 보유 종목이 계정에 저장되어 어느 기기에서든 이어집니다.
        </p>

        <div className="rise mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong sm:grid-cols-2" style={{ ["--delay" as string]: "0.24s" }}>
          {BENEFITS.map((b) => (
            <div key={b.no} className="bg-page p-5 sm:p-6">
              <span className="text-[12px] font-medium tabular-nums tracking-[0.2em] text-secondary">{b.no}</span>
              <h2 className="mt-4 text-[16px] font-medium text-primary">{b.title}</h2>
              <p className="mt-1.5 text-[13px] leading-6 text-secondary">{b.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rise min-w-0" style={{ ["--delay" as string]: "0.2s" }}>
        <div className="surface rounded-none border border-border-strong p-6 shadow-medium sm:p-8">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">시작하기</p>
          <p className="mt-3 text-[22px] font-medium tracking-[-0.02em] text-primary">구글 계정으로 3초 만에</p>
          <p className="mt-2 text-[13px] leading-6 text-secondary">별도 가입 절차나 비밀번호가 없습니다.</p>

          {notice ? (
            <p role="alert" className="mt-5 rounded-xl border border-up/30 bg-up-bg px-4 py-3 text-[13px] leading-6 text-up">
              {notice}
            </p>
          ) : null}

          <button
            type="button"
            disabled={Boolean(isPending)}
            onClick={() => signInWith("google")}
            className="mt-6 flex h-[52px] w-full items-center justify-center gap-3 rounded-full bg-white text-[15px] font-semibold text-[#1f1f1f] ring-1 ring-black/10 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <GoogleMark />
            {isPending === "google" ? "구글로 이동하는 중…" : "구글로 계속하기"}
          </button>
          {/* 카카오 로그인은 동의항목 검수 완료 후 다시 활성화 예정입니다. */}

          <p className="mt-6 text-[12px] leading-6 text-secondary">
            로그인에는 이름과 이메일만 사용합니다. 자세한 내용은{" "}
            <Link href="/terms" className="text-primary underline underline-offset-4">
              이용약관
            </Link>
            과{" "}
            <Link href="/privacy" className="text-primary underline underline-offset-4">
              개인정보처리방침
            </Link>
            에서 확인할 수 있습니다.
          </p>
        </div>
        <p className="mt-4 text-center text-[13px] text-secondary">
          먼저 둘러볼까요?{" "}
          <Link href="/simple" className="text-primary underline-offset-4 hover:underline">
            로그인 없이 백테스트 →
          </Link>
        </p>
      </div>
    </div>
  );
}
