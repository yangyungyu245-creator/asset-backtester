/**
 * 인스타그램 릴스 댓글 → DM 링크. 메타 공식 API(비공개 답장)만 쓴다. 켜는 방법은 docs/INSTAGRAM_DM.md.
 * 저장소(DB)가 없다. 어떤 자료를 보낼지는 릴스 글에 적힌 안내 문구와 firezok.kr 주소에서 읽는다.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

/** 릴스 글에 이 말이 있을 때만 댓글에 DM을 보낸다. 안내하지 않은 글에 댓글을 단 사람에게는 보내지 않는다. */
export const OFFER_MARK = "댓글을 남기면 DM으로";
const SITE = "https://firezok.kr";
const PAYLOAD = "FIREZOK_LINK:";
const NOTICE = "\n\n(자동으로 보내는 메시지입니다. 과거 데이터 계산이며 투자 권유가 아닙니다.)";

export type DmConfig = { userId: string; token: string; requireFollow: boolean; apiBase: string };
export type DmEvent =
  | { type: "comment"; commentId: string; mediaId: string }
  | { type: "request"; senderId: string; path: string | null };

export function verifySignature(body: string, header: string | null, secret: string) {
  const want = Buffer.from(`sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`);
  const got = Buffer.from(header ?? "");
  return got.length === want.length && timingSafeEqual(got, want);
}

/** 글에 적힌 우리 사이트 주소의 경로. 안내 문구가 없으면 null, 안내만 있고 주소가 없으면 홈. */
export function offerPath(caption: string | undefined): string | null {
  if (!caption || !caption.includes(OFFER_MARK)) return null;
  const after = caption.slice(caption.indexOf(OFFER_MARK));
  return after.match(/(?:^|[\s/])firezok\.kr(\/[a-z0-9/_-]+)/i)?.[1] ?? "/";
}

/** 경로는 우리 사이트 안쪽만 허용한다. */
const safePath = (value: string) => (/^\/[a-z0-9/_-]*$/i.test(value) && !value.startsWith("//") ? value : "/");
export const linkFor = (path: string) => `${SITE}${safePath(path)}?utm_source=instagram&utm_medium=dm`;

type Json = Record<string, any>;

/** 웹훅 본문에서 할 일만 뽑는다. 우리 계정이 쓴 댓글, 대댓글, 보낸 메시지의 메아리, 평범한 DM은 버린다. */
export function readEvents(body: Json, userId: string): DmEvent[] {
  const events: DmEvent[] = [];
  if (body?.object !== "instagram") return events;
  for (const entry of body.entry ?? []) {
    if (String(entry.id) !== userId) continue;
    for (const change of entry.changes ?? []) {
      const value = change.value ?? {};
      if (change.field !== "comments" || !value.id || !value.media?.id || value.parent_id) continue;
      if (String(value.from?.id) === userId) continue;
      events.push({ type: "comment", commentId: String(value.id), mediaId: String(value.media.id) });
    }
    for (const item of entry.messaging ?? []) {
      const message = item.message, senderId = String(item.sender?.id ?? "");
      if (!message || message.is_echo || !senderId || senderId === userId) continue;
      const payload: string = message.quick_reply?.payload ?? "";
      if (payload.startsWith(PAYLOAD)) events.push({ type: "request", senderId, path: safePath(payload.slice(PAYLOAD.length)) });
      // 사람에게 온 다른 문의에는 끼어들지 않는다. "받기"라고만 답한 경우만 처리한다.
      else if (/^\s*(받기|링크)\s*[.!~]*\s*$/.test(message.text ?? "")) events.push({ type: "request", senderId, path: null });
    }
  }
  return events;
}

async function call(config: DmConfig, path: string, body?: Json): Promise<Json> {
  const response = await fetch(`${config.apiBase}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${config.token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  const json = (await response.json().catch(() => null)) as Json | null;
  // 오류 문구에 토큰이 섞이지 않게 메시지만 남긴다.
  if (!response.ok || !json || json.error) throw new Error(`${path.split("?")[0]} ${response.status} ${json?.error?.message ?? ""}`);
  return json;
}

/** 버튼을 붙여 보내고, 버튼을 받아 주지 않으면(메타 문서에 비공개 답장의 버튼 지원이 적혀 있지 않다) 글만 보낸다. */
async function send(config: DmConfig, recipient: Json, text: string, path?: string) {
  const url = `/${config.userId}/messages`;
  if (!path) return call(config, url, { recipient, message: { text } });
  const quick_replies = [{ content_type: "text", title: "받기", payload: `${PAYLOAD}${path}` }];
  try {
    return await call(config, url, { recipient, message: { text, quick_replies } });
  } catch (error) {
    // 시간 초과는 이미 보내졌을 수 있으므로 다시 보내지 않는다. 메타가 400으로 거절한 경우만 글로 바꿔 보낸다.
    if (!/ 400 /.test(String(error))) throw error;
    return call(config, url, { recipient, message: { text } });
  }
}

async function latestOffer(config: DmConfig) {
  const media = await call(config, `/${config.userId}/media?fields=caption&limit=10`);
  for (const item of media.data ?? []) {
    const path = offerPath(item.caption);
    if (path) return path;
  }
  return "/";
}

export async function handleEvent(event: DmEvent, config: DmConfig): Promise<string> {
  if (event.type === "comment") {
    const media = await call(config, `/${event.mediaId}?fields=caption`);
    const path = offerPath(media.caption);
    if (!path) return "skip";
    const recipient = { comment_id: event.commentId };
    if (!config.requireFollow) {
      await send(config, recipient, `댓글 고맙습니다! 영상에 나온 자료입니다.\n${linkFor(path)}\n\n매일 저녁 새 영상을 올립니다.${NOTICE}`);
      return "link";
    }
    await send(config, recipient, `댓글 고맙습니다! 파이어족을 팔로우하고 "받기"라고 답장해 주시면 영상에 나온 자료 링크를 보내 드립니다.${NOTICE}`, path);
    return "asked";
  }
  const recipient = { id: event.senderId };
  const path = event.path ?? (await latestOffer(config));
  if (config.requireFollow) {
    // 확인에 실패하면 막지 않고 보내 준다. 우리 쪽 오류로 약속한 자료를 못 받는 일이 없어야 한다.
    const profile: Json = await call(config, `/${event.senderId}?fields=is_user_follow_business`).catch(() => ({}));
    if (profile.is_user_follow_business === false) {
      await send(config, recipient, `아직 팔로우가 확인되지 않았습니다. @firezok.kr 을 팔로우한 뒤 다시 "받기"라고 답장해 주세요.${NOTICE}`, path);
      return "not-following";
    }
  }
  await send(config, recipient, `고맙습니다! 요청하신 자료입니다.\n${linkFor(path)}${NOTICE}`);
  return "link";
}
