// 홍보 게시 날짜 안전장치 검증 — 손으로 답을 아는 경우. 실행: node scripts/check_promo_schedule.mjs
// 실제로 있었던 지연 두 건(수요일 슬롯 26.7시간, 금요일 슬롯 8.6시간), 정시 실행, 자정 넘김, 중복 판단을 확인한다.
import "./_ts_hook.mjs";

const S = await import("../lib/promo/schedule.ts");

let fail = 0;
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}: ${JSON.stringify(got)}${ok ? "" : ` (기대 ${JSON.stringify(want)})`}`);
}
const hours = (value) => Number(value.toFixed(2));
/** 날짜를 지정하지 않은 예약 실행이 그 시각에 돌았을 때: [글을 만드는 날짜, 지연 시간, 게시 여부] */
function scheduled(iso, maxDelayHours) {
  const now = new Date(iso);
  const slot = S.resolveSlot(now);
  const decision = S.publishDecision({ date: slot.date, now, maxDelayHours });
  return [slot.date, hours(slot.delayHours), decision.publish];
}

console.log("— 슬롯 정의");
check("2026-12-04(금) 슬롯 시각 = 12:30 UTC", new Date(S.slotTime("2026-12-04")).toISOString(), "2026-12-04T12:30:00.000Z");
check("게시 요일 12-07(월)·09(수)·11(금)·12(토)", ["2026-12-07", "2026-12-09", "2026-12-11", "2026-12-12"].map(S.isSlotDate), [true, true, true, true]);
check("비게시 요일 12-06(일)·08(화)·10(목)", ["2026-12-06", "2026-12-08", "2026-12-10"].map(S.isSlotDate), [false, false, false]);
check("없는 날짜·형식 오류", ["2026-02-30", "2026-12-7", "오늘", ""].map(S.isDate), [false, false, false, false]);

console.log("\n— 날짜를 지정하지 않은 예약 실행: [글 날짜, 지연 시간, 게시]");
// 정시: 금요일 21:30 KST 정각과 5분 뒤
check("정시(금 21:30:00 KST)", scheduled("2026-12-04T12:30:00Z"), ["2026-12-04", 0, true]);
check("5분 지연(금 21:35 KST)", scheduled("2026-12-04T12:35:00Z"), ["2026-12-04", 0.08, true]);
// 자정 넘김: 월요일 슬롯이 화요일 00:10 KST에 돌아도 월요일 글이어야 한다(예전 방식은 화요일 날짜 → 월요일과 같은 '종목 해부'를 한 번 더 만들었다).
check("자정 넘김(월 슬롯이 화 00:10 KST에)", scheduled("2026-12-07T15:10:00Z"), ["2026-12-07", 2.67, true]);
// 실제 사례 1: 금요일 슬롯(12-04)이 21:05 UTC = 토 06:05 KST에 돌았다. 예전 방식은 12-05(토) 순위 글을 만들었다.
check("실제 사례: 금 슬롯이 토 06:05 KST에(8.6시간)", scheduled("2026-12-04T21:05:17Z"), ["2026-12-04", 8.59, true]);
// 실제 사례 2: 수요일 슬롯(12-02)이 12-03 15:13 UTC = 금 00:13 KST에 돌았다. 수요일 글로 초안은 만들되 게시는 건너뛴다.
check("실제 사례: 수 슬롯이 금 00:13 KST에(26.7시간)", scheduled("2026-12-03T15:13:49Z"), ["2026-12-02", 26.73, false]);
// 한도 경계
check("한도 직전(슬롯 + 11시간 59분)", scheduled("2026-12-05T00:29:00Z"), ["2026-12-04", 11.98, true]);
check("한도 직후(슬롯 + 12시간 1분)", scheduled("2026-12-05T00:31:00Z"), ["2026-12-04", 12.02, false]);
// 금요일 슬롯이 토요일 슬롯 시각을 넘겨 돌면 토요일 슬롯의 실행으로 본다(금요일 글은 버린다). 뒤이어 도는 진짜 토요일 실행은 중복 확인에서 막힌다.
check("금 슬롯이 토 21:40 KST에(다음 슬롯을 넘김)", scheduled("2026-12-05T12:40:00Z"), ["2026-12-05", 0.17, true]);
// 슬롯 직전: 토 21:29 KST는 아직 금요일 슬롯
check("토 슬롯 1분 전", scheduled("2026-12-05T12:29:00Z"), ["2026-12-04", 23.98, false]);
// 가장 긴 공백(토 → 월)
check("일요일 낮 실행은 토 슬롯, 게시 안 함", scheduled("2026-12-06T03:00:00Z"), ["2026-12-05", 14.5, false]);
check("월요일 아침(슬롯 전) 실행은 토 슬롯, 게시 안 함", scheduled("2026-12-07T00:00:00Z"), ["2026-12-05", 35.5, false]);
check("한도를 6시간으로 줄이면 8.6시간 지연도 건너뜀", scheduled("2026-12-04T21:05:17Z", 6), ["2026-12-04", 8.59, false]);
check("연말(2026-12-31 목 23:00 KST)은 수요일 12-30 슬롯", scheduled("2026-12-31T14:00:00Z"), ["2026-12-30", 25.5, false]);
check("연초(2027-01-01 금 21:31 KST)", scheduled("2027-01-01T12:31:00Z"), ["2027-01-01", 0.02, true]);

console.log("\n— 날짜를 직접 지정한 수동 실행: 게시 여부");
const manual = (date, iso) => S.publishDecision({ date, now: new Date(iso), explicit: true }).publish;
check("지난 게시일(12-04)을 12-05 낮에", manual("2026-12-04", "2026-12-05T05:00:00Z"), true);
check("오늘 날짜(12-07 월)를 슬롯 전 오후에", manual("2026-12-07", "2026-12-07T06:00:00Z"), true);
check("미래 날짜(12-09)를 12-07에", manual("2026-12-09", "2026-12-07T06:00:00Z"), false);
check("비게시 요일(12-08 화)", manual("2026-12-08", "2026-12-08T13:00:00Z"), false);
check("잘못된 날짜", manual("2026-13-01", "2026-12-08T13:00:00Z"), false);
check("지정하지 않은 실행인데 슬롯 전 날짜가 들어오면 막음", S.publishDecision({ date: "2026-12-07", now: new Date("2026-12-07T06:00:00Z") }).publish, false);

console.log("\n— 중복 판단: 같은 글은 슬롯 날짜 00:00 KST부터, 다른 글은 슬롯 시각(21:30 KST)부터 본다");
const mine = "QQQ 10년, 한 번에 넣기 vs 매달 나눠 넣기 돌려봄\n거치식 +400% / 적립식 +150%";
const dup = (posts, date = "2026-12-04") => {
  const found = S.findDuplicate(posts, { date, text: mine });
  return found ? [found.post.id, found.sameText] : null;
};
check("12-04 00:00 KST = 12-03 15:00 UTC", new Date(S.dayStartKst("2026-12-04")).toISOString(), "2026-12-03T15:00:00.000Z");
check("게시물 없음 → 게시", dup([]), null);
check("이전 슬롯(수요일) 글만 있음 → 게시", dup([{ id: "old", text: "삼성전자 vs SK하이닉스 10년치 돌려봄", timestamp: "2026-12-02T12:31:00+0000" }]), null);
check("같은 슬롯에 같은 글이 이미 있음(재실행) → 막음", dup([{ id: "same", text: mine, timestamp: "2026-12-04T12:31:00+0000" }]), ["same", true]);
check("같은 날 낮에 손으로 먼저 올린 같은 글 → 막음", dup([{ id: "hand", text: mine, timestamp: "2026-12-04T03:00:00+0000" }]), ["hand", true]);
check("슬롯 시각 뒤에 문구를 고쳐 올린 글 → 막음(내용 다름으로 기록)", dup([{ id: "edited", text: "QQQ 10년 돌려봤다", timestamp: "2026-12-04T12:40:00+0000" }]), ["edited", false]);
check("슬롯 시각 전의 다른 글 → 게시(한계: 낮에 문구를 고쳐 손으로 올린 글은 못 잡는다)", dup([{ id: "noon", text: "QQQ 10년 돌려봤다", timestamp: "2026-12-04T03:00:00+0000" }]), null);
check("같은 글, 구간 시작 1초 전 → 게시", dup([{ id: "edge", text: mine, timestamp: "2026-12-03T14:59:59+0000" }]), null);
check("같은 글, 구간 시작 정각 → 막음", dup([{ id: "edge", text: mine, timestamp: "2026-12-03T15:00:00+0000" }]), ["edge", true]);
check("8주 전 같은 종목 글(첫 줄 같음)은 구간 밖 → 게시", dup([{ id: "8w", text: mine, timestamp: "2026-10-09T12:31:00+0000" }]), null);
check("시각을 읽을 수 없는 글 → 막음", dup([{ id: "nostamp", text: "다른 글" }]), ["nostamp", false]);
check("표준 오프셋 표기(+00:00)와 Z도 읽음", [dup([{ id: "a", text: mine, timestamp: "2026-12-04T12:31:00+00:00" }]), dup([{ id: "b", text: mine, timestamp: "2026-12-02T12:31:00Z" }])], [["a", true], null]);
// 금요일 글이 8.6시간 늦어 토 06:05 KST에 나갔다. 그날 밤 토요일 슬롯(12-05)은 막히지 않아야 하고, 토요일 슬롯이 한 번 더 돌면 막혀야 한다.
const friLate = { id: "fri-late", text: "삼성전자 10년, 한 번에 넣기 vs 매달 나눠 넣기 돌려봄", timestamp: "2026-12-04T21:06:00+0000" };
check("금 글이 토 06:05 KST에 나간 뒤 토 슬롯 첫 실행 → 게시", dup([friLate], "2026-12-05"), null);
check("토 슬롯이 한 번 더 돌면 → 막음", dup([{ id: "sat", text: mine, timestamp: "2026-12-05T12:33:00+0000" }, friLate], "2026-12-05"), ["sat", true]);
// 금 슬롯이 토 슬롯 시각을 넘겨 돌아 토요일 글을 올렸다(위 '다음 슬롯을 넘김'). 뒤이어 도는 진짜 토요일 실행은 막혀야 한다.
check("늦은 금 실행이 토 글을 올린 뒤 진짜 토 실행 → 막음", dup([{ id: "sat-by-fri", text: mine, timestamp: "2026-12-05T12:41:00+0000" }], "2026-12-05"), ["sat-by-fri", true]);

console.log(fail === 0 ? "\n홍보 일정 검증 전부 통과" : `\n실패 ${fail}건`);
process.exit(fail === 0 ? 0 : 1);
