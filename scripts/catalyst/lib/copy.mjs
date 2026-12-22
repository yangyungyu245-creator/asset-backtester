/**
 * 카드 문장 틀 (§3-7). 언어 모델 없이 숫자와 공시 사실만으로 문장을 만든다.
 * 준법 검수 대상: 이 파일의 문장 틀 전부 + lib/catalyst/wording.ts(화면 고정 문구).
 *
 * 지키는 선: 행동 지시·전망 단정 없음. 딱지 옆에 근거와 시장 반응, 단서 한 줄을 반드시 둔다.
 */
export const FORBIDDEN = /사라|팔아라|매수|매도|오를|내릴|유망|추천|기회|반드시|무조건|역대급/;

/**
 * 숫자 표기는 전부 여기서 한 번만 반올림한다. 화면은 이 글자를 그대로 쓴다
 * (반올림한 값을 다시 반올림하면 같은 카드 안에서 −6.6%와 −6.7%가 같이 찍힌다).
 * 반올림해서 0이면 부호를 붙이지 않는다.
 */
function signedText(v, d, unit) {
  const body = Math.abs(v * 100).toFixed(d);
  const sign = Number(body) === 0 ? "" : v > 0 ? "+" : "−";
  return `${sign}${body}${unit}`;
}
export const pctText = (v, d = 1) => signedText(v, d, "%");
export const ppText = (v, d = 1) => signedText(v, d, "%p");
export const timesText = (z) => `${Math.abs(z).toFixed(1)}배`;

/** 카드에 찍는 숫자 글자 묶음(원값에서 한 번만 만든다) */
export function displayNumbers({ r, z, excess, sigma, benchR }) {
  return { r: pctText(r), z: timesText(z), excess: excess == null ? null : ppText(excess), sigma: `${(sigma * 100).toFixed(2)}%`, bench: benchR == null ? null : pctText(benchR, 2) };
}

export function koMonthDay(iso) {
  const [, m, d] = iso.split("-").map(Number);
  return `${m}월 ${d}일`;
}

const SESSION_KO = { pre: "개장 전", regular: "장중", after: "장 마감 뒤", closed: "휴장일에" };

/** 제목: {이름} {사건유형 짧은말} {당일/다음 거래일} {±r%} / 공시 없음: {이름} {±r%}, 평소의 {|Z|}배 */
export function titleLine({ name, r, z, filing }) {
  if (filing) {
    const when = filing.session === "after" || filing.session === "closed" ? "다음 거래일" : "당일";
    return `${name} ${filing.short} ${when} ${pctText(r)}`;
  }
  return `${name} ${pctText(r)}, 평소의 ${timesText(z)}`;
}

/** 설명 1: 평소 하루 변동({σ}%)의 {|Z|}배. 같은 날 {기준지수}는 {r_b}%. */
export function numbersLine({ sigma, z, benchName, benchR }) {
  const head = `평소 하루 변동(${(sigma * 100).toFixed(2)}%)의 ${timesText(z)}.`;
  return benchName && benchR != null ? `${head} 같은 날 ${benchName} ${pctText(benchR, 2)}.` : head;
}

/** 설명 2: 공시가 있을 때 / 없을 때 / 공시 연결이 안 되는 시장 */
export function filingLine({ filing, market, dartEnabled }) {
  if (filing) {
    const src = filing.source === "DART" ? "DART" : "SEC";
    const when = filing.source === "DART" ? `${koMonthDay(filing.localDate)}` : `${koMonthDay(filing.localDate)} ${SESSION_KO[filing.session] ?? ""}`.trim();
    const more = filing.count > 1 ? ` 같은 날 반영되는 공시가 ${filing.count}건입니다.` : "";
    const nums = filing.numbers ? numbersNote(filing.numbers) : "";
    const routine = filing.routine ? " 정기적으로 내는 공시입니다." : "";
    return `${when} ${src}에 접수된 공시: ${filing.typeKo}(${filing.formText}).${routine}${nums}${more}`;
  }
  if (market === "us") return "이 날에 반영되는 SEC 공시를 찾지 못했습니다. 이유는 적지 않습니다.";
  if (market === "kr" && dartEnabled) return "이 시간대의 DART 공시 목록에서 이 회사 공시를 찾지 못했습니다. 이유는 적지 않습니다.";
  if (market === "kr") return "국내 공시 연결은 아직 켜지 않았습니다. 가격 기록만 보여 드립니다.";
  return "이 시장은 공시 연결 대상이 아닙니다. 가격 기록만 보여 드립니다.";
}

function numbersNote(n) {
  const bits = [];
  if (n.rev) bits.push(`${n.rev.name ?? "매출"} ${n.rev.up ? "+" : "−"}${n.rev.pct}%`);
  if (n.profit) bits.push(`${n.profit.kind === "eps" ? "주당순이익" : "순이익"} ${n.profit.up ? "+" : "−"}${n.profit.pct}%`);
  return bits.length ? ` 보도자료 기준 전년 대비 ${bits.join(", ")}.` : "";
}

/** 시장 반응 문구. 딱지와 반응이 어긋나면 "시장 반응은 반대"라고 쓴다(§3-3 (5)). */
export function reactionLine({ r, excess, ze, label, hold }) {
  const shown = pctText(r);
  const dir = shown.startsWith("+") ? "▲ 상승" : shown.startsWith("−") ? "▼ 하락" : "변동 없음";
  const rel = excess == null ? "" : ` (시장 대비·베타 조정 ${ppText(excess)})`;
  let contrary = null;
  if (!hold && ze != null) {
    if (label === "good" && ze <= -1.5) contrary = "시장 반응은 반대(하락)";
    if (label === "bad" && ze >= 1.5) contrary = "시장 반응은 반대(상승)";
  }
  return { text: `시장 반응 ${dir}${rel}`, contrary };
}

/** 단서 문장(균형, 반드시 하나) */
export function caveatLine({ label, hold, contrary, marketDay, coMovers, filing, dilutive, market, dartEnabled, routine, plain = false }) {
  // plain: 딱지 표시를 껐을 때 쓰는 단서 문장. 판정(호재·악재·보류)에 관한 말을 하지 않는다.
  if (plain) {
    if (marketDay) return `시장 전체가 크게 ${marketDay === "down" ? "떨어진" : marketDay === "up" ? "오른" : "움직인"} 날이라, 이 종목만의 소식으로 보기 어렵습니다.`;
    if (coMovers && coMovers.length >= 2) return `같은 날 같은 방향으로 크게 움직인 연관 종목이 ${coMovers.length}개 있습니다(${coMovers.slice(0, 3).map((c) => c.name).join(", ")}).`;
    if (filing) return routine ? "정기적으로 내는 공시입니다. 공시 원문을 직접 확인해 주세요." : "공시 원문을 직접 확인해 주세요.";
  }
  if (contrary) return `${contrary}였습니다. 딱지는 공시 내용만 보고 붙인 것입니다.`;
  if (marketDay) return `시장 전체가 크게 ${marketDay === "down" ? "떨어진" : marketDay === "up" ? "오른" : "움직인"} 날이라, 이 종목만의 소식으로 보기 어렵습니다.`;
  if (label === "good" && !hold && dilutive) return "같은 날 주식 수가 늘 수 있는 공시도 함께 나왔습니다.";
  if (coMovers && coMovers.length >= 2) return `같은 날 같은 방향으로 크게 움직인 연관 종목이 ${coMovers.length}개 있습니다(${coMovers.slice(0, 3).map((c) => c.name).join(", ")}).`;
  if (!filing) {
    // 공시를 찾아봤는데 없는 것(미국)과 아예 찾아보지 않은 것(국내·일본)은 다르다
    if (market === "kr" && !dartEnabled) return "국내 공시는 아직 연결 전이라, 이 날 공시가 있었는지 확인하지 않았습니다. 아래 보도 찾아보기 링크로 직접 확인해 주세요.";
    if (market === "jp") return "일본 종목은 공시 연결 대상이 아니라, 이 날 공시가 있었는지 확인하지 않았습니다. 아래 보도 찾아보기 링크로 직접 확인해 주세요.";
    return "공시가 없는 움직임은 이유를 적지 않습니다. 아래 보도 찾아보기 링크로 직접 확인해 주세요.";
  }
  if (routine) return "정기 공시는 호재·악재를 고르지 않습니다. 공시 원문을 직접 확인해 주세요.";
  if (hold) return "근거가 약해 호재·악재를 고르지 않았습니다. 공시 원문을 직접 확인해 주세요.";
  return "공시 한 건만으로 정리한 것입니다.";
}

export function searchLinks(name, date) {
  const q = encodeURIComponent(name);
  const d = date.replace(/-/g, ".");
  return {
    naver: `https://search.naver.com/search.naver?where=news&query=${q}&ds=${d}&de=${d}&nso=so%3Ar%2Cp%3Afrom${date.replace(/-/g, "")}to${date.replace(/-/g, "")}`,
    google: `https://news.google.com/search?q=${q}`,
  };
}

/** 생성 문장에 금지어가 있으면 그 낱말을, 없으면 null */
export function forbiddenIn(text) {
  const m = String(text ?? "").match(FORBIDDEN);
  return m ? m[0] : null;
}
