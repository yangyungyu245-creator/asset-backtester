"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * 내 데이터 전부 삭제. 개인정보처리방침의 "요청 시 삭제"를 화면에서 바로 할 수 있게 한다.
 * 각 테이블은 본인 행만 지울 수 있게 접근 제어(RLS)가 걸려 있어 클라이언트에서 지워도 안전하다.
 * 로그인 계정 자체(이메일 기록)는 관리자 권한이 필요해 여기서 지우지 못한다 → 안내 문구로 알린다.
 */
const TABLES = ["free_likes", "free_comments", "free_posts", "board_posts", "watchlist", "saved_simulations", "portfolios"] as const;
const CONFIRM = "삭제";

export function DeleteMyData() {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run() {
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      const uid = data.user?.id;
      if (!uid) throw new Error("로그인이 필요합니다.");
      const failed: string[] = [];
      for (const table of TABLES) {
        const { error } = await supabase.from(table).delete().eq("user_id", uid);
        if (error) failed.push(table);
      }
      if (failed.length) throw new Error(`일부 데이터를 지우지 못했어요(${failed.join(", ")}). 건의·문의 게시판으로 알려 주세요.`);
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith("firelife.") || key === "investment-simulation-store") window.localStorage.removeItem(key);
      }
      await supabase.auth.signOut();
      window.location.href = "/?deleted=1";
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "삭제하지 못했어요.");
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[20px] border border-border p-5 sm:p-6">
      <h2 className="text-[16px] font-medium text-primary">내 데이터 삭제</h2>
      <p className="mt-2 text-[13px] leading-6 text-secondary">
        포트폴리오, 관심종목, 저장한 시뮬레이션, 내가 쓴 글·댓글·좋아요를 모두 지우고 로그아웃합니다. 되돌릴 수 없습니다. 로그인 계정 기록(이메일)까지
        완전히 지우려면 삭제 후 건의·문의 게시판으로 요청해 주세요.
      </p>
      {open ? (
        <div className="mt-4 grid gap-3 sm:max-w-sm">
          <label className="text-[13px] text-secondary">
            확인을 위해 <span className="font-medium text-primary">{CONFIRM}</span>라고 입력해 주세요
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-transparent bg-card-subtle px-4 text-[15px] text-primary outline-none focus:border-border-strong focus-visible:outline-none"
            />
          </label>
          {message ? <p className="text-[13px] text-up">{message}</p> : null}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={run}
              disabled={busy || typed.trim() !== CONFIRM}
              className="h-10 rounded-full bg-up px-5 text-[13px] font-semibold text-white transition hover:opacity-85 disabled:opacity-40"
            >
              {busy ? "삭제 중…" : "전부 삭제"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-full px-4 text-[13px] text-secondary hover:text-primary">
              취소
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 h-10 rounded-full border border-border-strong px-5 text-[13px] font-medium text-secondary transition hover:text-primary"
        >
          내 데이터 삭제하기
        </button>
      )}
    </section>
  );
}
