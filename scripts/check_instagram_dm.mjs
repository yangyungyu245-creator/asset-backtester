// 댓글 → DM 검증. 가짜 메타 서버로 확인한다. 실제 인스타그램에는 접속하지 않는다. 실행: node scripts/check_instagram_dm.mjs
import "./_ts_hook.mjs";
import { createHmac } from "node:crypto";
import { createServer } from "node:http";

const D = await import("../lib/instagram/commentDm.ts");
let fail = 0;
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${ok ? "" : `: ${JSON.stringify(got)} (기대 ${JSON.stringify(want)})`}`);
}
const ME = "100", caption = "글\n📩 팔로우하고 댓글을 남기면 DM으로 보내 드립니다: firezok.kr/compare/035420-ks-vs-035720-ks\n#주식";
const PATH = "/compare/035420-ks-vs-035720-ks", LINK = `https://firezok.kr${PATH}?utm_source=instagram&utm_medium=dm`;

console.log("— 글에서 자료 주소 읽기");
check("안내 문구 + 주소", D.offerPath(caption), PATH);
check("안내 문구 없음 → 안 보냄", D.offerPath("비교표 firezok.kr/compare/a-vs-b"), null);
check("안내만 있음 → 홈", D.offerPath("댓글을 남기면 DM으로 보내 드려요"), "/");
check("다른 사이트 주소는 무시", D.offerPath("댓글을 남기면 DM으로 notfirezok.kr/evil"), "/");
check("경로 밖으로 나가지 못함", D.linkFor("//evil.com"), "https://firezok.kr/?utm_source=instagram&utm_medium=dm");

console.log("— 서명");
const sign = (body, secret) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
check("맞는 서명", D.verifySignature("가나", sign("가나", "s"), "s"), true);
check("틀린 서명·없는 서명", [D.verifySignature("가나", sign("가나", "x"), "s"), D.verifySignature("가나", null, "s")], [false, false]);

console.log("— 웹훅에서 할 일 고르기");
const comment = (extra = {}) => ({ object: "instagram", entry: [{ id: ME, changes: [{ field: "comments", value: { id: "c1", from: { id: "7" }, media: { id: "m1" }, text: "저요", ...extra } }] }] });
const dm = (message, sender = "7") => ({ object: "instagram", entry: [{ id: ME, messaging: [{ sender: { id: sender }, message }] }] });
check("댓글", D.readEvents(comment(), ME), [{ type: "comment", commentId: "c1", mediaId: "m1" }]);
check("내 댓글·대댓글은 무시", [D.readEvents(comment({ from: { id: ME } }), ME), D.readEvents(comment({ parent_id: "c0" }), ME)], [[], []]);
check("다른 계정 앞으로 온 것은 무시", D.readEvents(comment(), "999"), []);
check("버튼", D.readEvents(dm({ text: "받기", quick_reply: { payload: `FIREZOK_LINK:${PATH}` } }), ME), [{ type: "request", senderId: "7", path: PATH }]);
check("글로 '받기'", D.readEvents(dm({ text: " 받기! " }), ME), [{ type: "request", senderId: "7", path: null }]);
check("평범한 문의·메아리는 무시", [D.readEvents(dm({ text: "광고 문의 링크 받기 되나요?" }), ME), D.readEvents(dm({ text: "받기", is_echo: true }), ME)], [[], []]);

console.log("— 가짜 메타 서버로 전체 흐름");
let state = {};
const sent = [];
const server = createServer((request, response) => {
  let body = "";
  request.on("data", (chunk) => (body += chunk)).on("end", () => {
    const url = new URL(request.url, "http://x"), reply = (code, json) => { response.writeHead(code, { "Content-Type": "application/json" }); response.end(JSON.stringify(json)); };
    if (request.headers.authorization !== "Bearer T") return reply(401, { error: { message: "token" } });
    if (url.pathname === `/${ME}/messages`) {
      const message = JSON.parse(body);
      if (state.noButtons && message.message.quick_replies) return reply(400, { error: { message: "unsupported" } });
      if (state.down) return reply(500, { error: { message: "down" } });
      sent.push(message);
      return reply(200, { message_id: "x" });
    }
    if (url.pathname === `/${ME}/media`) return reply(200, { data: [{ caption: "안내 없는 글" }, { caption }] });
    if (url.pathname === "/m1") return reply(200, { caption: state.caption ?? caption });
    if (url.pathname === "/7") return state.follow === undefined ? reply(403, { error: { message: "consent" } }) : reply(200, { is_user_follow_business: state.follow });
    reply(404, { error: { message: "none" } });
  });
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const config = { userId: ME, token: "T", requireFollow: true, apiBase: `http://127.0.0.1:${server.address().port}` };
const COMMENT = { type: "comment", commentId: "c1", mediaId: "m1" }, ASK = { type: "request", senderId: "7", path: PATH };
async function run(event, next = {}, options = {}) {
  state = next; sent.length = 0;
  const result = await D.handleEvent(event, { ...config, ...options }).catch((error) => `오류 ${error.message}`);
  return [result, sent.length, sent.some((item) => item.message.text.includes(LINK))];
}
check("댓글 → 첫 DM(링크는 아직 없음)", await run(COMMENT), ["asked", 1, false]);
check("  받는 사람은 댓글, 버튼 1개", [sent[0].recipient, sent[0].message.quick_replies.length], [{ comment_id: "c1" }, 1]);
check("버튼이 거절되면 글만 한 번", [await run(COMMENT, { noButtons: true }), "quick_replies" in sent[0].message], [["asked", 1, false], false]);
check("메타 장애면 다시 보내지 않음", (await run(COMMENT, { down: true })).slice(1), [0, false]);
check("안내 없는 릴스 → 안 보냄", await run(COMMENT, { caption: "그냥 글" }), ["skip", 0, false]);
check("팔로우함 → 링크", await run(ASK, { follow: true }), ["link", 1, true]);
check("팔로우 안 함 → 안내", await run(ASK, { follow: false }), ["not-following", 1, false]);
check("확인 실패 → 링크를 줌", await run(ASK, {}), ["link", 1, true]);
check("글로 '받기' → 최근 안내한 글의 자료", await run({ ...ASK, path: null }, { follow: true }), ["link", 1, true]);
check("팔로우 조건을 끄면 첫 DM에 바로 링크", await run(COMMENT, {}, { requireFollow: false }), ["link", 1, true]);
check("모든 문구에 자동 발송·권유 아님 표시", sent.every((item) => item.message.text.includes("자동으로 보내는") && item.message.text.includes("투자 권유가 아닙니다")), true);

console.log("— 웹훅 입구(route.ts)");
const R = await import("../app/api/instagram/webhook/route.ts");
Object.assign(process.env, { IG_WEBHOOK_VERIFY_TOKEN: "v", IG_APP_SECRET: "s", IG_USER_ID: ME, IG_ACCESS_TOKEN: "T", IG_API_BASE: config.apiBase, IG_DM_ENABLED: "true" });
const get = async (token) => { const r = await R.GET(new Request(`http://x/?hub.mode=subscribe&hub.verify_token=${token}&hub.challenge=77`)); return [r.status, await r.text()]; };
check("주소 등록 확인", [await get("v"), await get("틀림")], [[200, "77"], [403, "forbidden"]]);
async function post(body, secret = "s") {
  state = {}; sent.length = 0;
  const text = JSON.stringify(body);
  const r = await R.POST(new Request("http://x/", { method: "POST", body: text, headers: { "x-hub-signature-256": sign(text, secret) } }));
  return [r.status, sent.length];
}
check("서명이 맞으면 DM 1건", await post(comment()), [200, 1]);
check("서명이 틀리면 거절", await post(comment(), "x"), [403, 0]);
process.env.IG_DM_ENABLED = "";
check("스위치가 꺼져 있으면 안 보냄", await post(comment()), [200, 0]);
delete process.env.IG_APP_SECRET;
check("설정 전이면 503", await post(comment()), [503, 0]);
server.close();
server.closeAllConnections();
console.log(fail ? `\n실패 ${fail}건` : "\n모두 통과");
process.exitCode = fail ? 1 : 0;
