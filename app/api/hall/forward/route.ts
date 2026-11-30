import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { thinCurve } from "@/lib/hall/forward";
import { forwardFor } from "@/lib/hall/forwardData";
import { parseMarker } from "@/lib/hall/portfolio";

/**
 * GET /api/hall/forward?id=<글 id> → 그 출품작의 "등록 이후" 성과와 자산 곡선(SPY 포함).
 * 등록일과 구성은 요청이 아니라 DB의 글(created_at, 본문 표식)에서 읽는다 — 날짜를 바꿔 넣을 수 없게.
 * 가격은 주 1회 바뀌므로 한 시간 캐시.
 */
export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return NextResponse.json({ error: "글 번호가 올바르지 않아요." }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ error: "지금은 불러올 수 없어요." }, { status: 503 });

  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false },
      global: { fetch: (input, init) => fetch(input, { ...init, next: { revalidate: 300 } }) },
    });
    const { data, error } = await supabase.from("free_posts").select("content,created_at").eq("id", id).maybeSingle();
    if (error) return NextResponse.json({ error: "지금은 불러올 수 없어요." }, { status: 503 });
    const holdings = data ? parseMarker(data.content) : null;
    if (!data || !holdings) return NextResponse.json({ error: "출품작을 찾지 못했어요." }, { status: 404 });

    const result = await forwardFor(holdings, data.created_at);
    return NextResponse.json(
      { ...result, curve: thinCurve(result.curve) },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
    );
  } catch {
    return NextResponse.json({ error: "지금은 불러올 수 없어요." }, { status: 503 });
  }
}
