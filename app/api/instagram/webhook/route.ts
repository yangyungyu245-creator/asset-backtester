import { handleEvent, readEvents, verifySignature } from "../../../../lib/instagram/commentDm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 메타가 웹훅 주소를 등록할 때 한 번 부른다. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const expected = process.env.IG_WEBHOOK_VERIFY_TOKEN;
  if (!expected || params.get("hub.mode") !== "subscribe" || params.get("hub.verify_token") !== expected) {
    return new Response("forbidden", { status: 403 });
  }
  return new Response(params.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
}

export async function POST(request: Request) {
  const { IG_APP_SECRET: secret, IG_USER_ID: userId, IG_ACCESS_TOKEN: token } = process.env;
  if (!secret) return new Response("not configured", { status: 503 });
  const body = await request.text();
  if (!verifySignature(body, request.headers.get("x-hub-signature-256"), secret)) return new Response("forbidden", { status: 403 });
  // 스위치가 꺼져 있으면 받기만 하고 아무것도 보내지 않는다.
  if (process.env.IG_DM_ENABLED !== "true" || !userId || !token) return Response.json({ ok: true, enabled: false });

  let events;
  try {
    events = readEvents(JSON.parse(body), userId);
  } catch {
    return new Response("bad request", { status: 400 });
  }
  const config = {
    userId,
    token,
    requireFollow: process.env.IG_DM_REQUIRE_FOLLOW !== "false",
    apiBase: process.env.IG_API_BASE || "https://graph.instagram.com/v27.0",
  };
  const results = await Promise.allSettled(events.map((event) => handleEvent(event, config)));
  // 실패해도 200으로 답한다. 실패 응답이면 메타가 같은 일을 다시 보내 DM이 두 번 갈 수 있다. 댓글·메시지 내용은 기록하지 않는다.
  for (const result of results) if (result.status === "rejected") console.error("[ig-dm]", String(result.reason?.message ?? result.reason));
  return Response.json({ ok: true, handled: results.length });
}
