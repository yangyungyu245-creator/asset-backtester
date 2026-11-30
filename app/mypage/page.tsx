import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MyPageView, type SavedSimulation, type WatchlistRow } from "@/components/account/MyPageView";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "마이페이지",
  description: "관심종목과 저장된 파이어족 시뮬레이션을 확인합니다.",
};

export default async function MyPage() {
  if (!isSupabaseConfigured()) {
    redirect("/login?next=/mypage");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/mypage");
  }

  const [{ data: watchlistData }, { data: savedData }] = await Promise.all([
    supabase
      .from("watchlist")
      .select("id, symbol, added_at")
      .eq("user_id", user.id)
      .order("added_at", { ascending: false }),
    supabase
      .from("saved_simulations")
      .select("id, name, mode, config, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);
  const displayName =
    user.user_metadata?.name ||
    user.user_metadata?.full_name ||
    user.email ||
    "내 계정";

  return (
    <MyPageView
      displayName={displayName}
      email={user.email}
      joinedAt={user.created_at}
      watchlist={(watchlistData ?? []) as WatchlistRow[]}
      savedSimulations={(savedData ?? []) as SavedSimulation[]}
    />
  );
}
