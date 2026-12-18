/**
 * 한국어 조사 고르기. 끝 글자를 "한국어로 소리 내어 읽었을 때"의 받침으로 판단한다.
 *
 * - 한글: 글자의 받침 그대로.
 * - 숫자: 읽는 소리. 1 일·7 칠·8 팔(ㄹ), 3 삼(ㅁ), 6 육(ㄱ), 2·4·5·9(받침 없음).
 *   0으로 끝나면 자리 이름(십·백·천·만)이나 "영"으로 읽혀 모두 받침이 있다(ㄹ 아님).
 *   소수(0.63)는 마지막 자리를 하나씩 읽으므로(영 점 육삼) 마지막 숫자로 본다.
 * - %: "퍼센트" → 받침 없음.
 * - 영문: 기본은 알파벳 하나씩 읽는 것으로 본다. 티커(QQQ=큐큐큐, SPY=에스피와이, NVDA=엔비디에이)와
 *   약어(SK, KT&G, HMM)를 화면에서 그렇게 읽기 때문이다. 이름이 받침을 가지는 알파벳은
 *   L 엘·R 알(ㄹ), M 엠·N 엔(그 밖의 받침)뿐이다.
 *   단, 한 단어로 굳어 읽히는 이름은 WORD_READING 에 소리를 적어 둔다(NAVER=네이버).
 * - 괄호로 끝나면("엔비디아(NVDA)", "S&P500(SPY)") 괄호 앞 말에 조사를 붙인다는 규범대로 괄호 앞을 본다.
 */

/** 받침 없음 / ㄹ 받침 / 그 밖의 받침. "으로/로"는 ㄹ 받침 뒤에서 "로"가 된다. */
export type FinalSound = "none" | "rieul" | "other";

/**
 * 알파벳 하나씩 읽지 않고 한 단어로 읽는 이름. 끝 단어(대소문자 무시) → 한국어 소리.
 * 사이트 데이터(seo-data.json)의 이름 중 철자 읽기와 결과가 달라지는 것만 둔다.
 * - NAVER: 회사 이름 "네이버"로 읽는다. 철자로 읽으면 R(알) 때문에 "NAVER과"가 된다.
 * - UBER: 티커지만 회사 이름 "우버"로 읽는 사람이 대부분이라 단어로 본다.
 * - ELECTRIC: "LS ELECTRIC" = 엘에스 일렉트릭.
 */
const WORD_READING: Record<string, string> = {
  NAVER: "네이버",
  UBER: "우버",
  ELECTRIC: "일렉트릭",
};

const LETTER_FINAL: Record<string, FinalSound> = { l: "rieul", r: "rieul", m: "other", n: "other" };
const DIGIT_FINAL: Record<string, FinalSound> = {
  "0": "other",
  "1": "rieul",
  "2": "none",
  "3": "other",
  "4": "none",
  "5": "none",
  "6": "other",
  "7": "rieul",
  "8": "rieul",
  "9": "none",
};

function hangulFinal(ch: string): FinalSound | null {
  const code = ch.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return null;
  const jong = (code - 0xac00) % 28;
  if (jong === 0) return "none";
  return jong === 8 ? "rieul" : "other";
}

export function finalSound(word: string): FinalSound {
  // 괄호로 끝나면 괄호 앞 말로 판단. 끝의 마침표·공백도 뺀다("Inc.")
  let base = word.trim().replace(/\s*\([^)]*\)$/, "").trim() || word.trim();
  base = base.replace(/[.\s]+$/, "");
  const last = base.slice(-1);
  if (!last) return "none";

  const h = hangulFinal(last);
  if (h) return h;
  if (last in DIGIT_FINAL) return DIGIT_FINAL[last];
  if (last === "%") return "none";

  if (/[a-z]/i.test(last)) {
    const lastWord = (base.match(/[a-z]+$/i)?.[0] ?? "").toUpperCase();
    const reading = WORD_READING[lastWord];
    if (reading) return hangulFinal(reading.slice(-1)) ?? "none";
    return LETTER_FINAL[last.toLowerCase()] ?? "none";
  }
  return "none";
}

/**
 * word 뒤에 맞는 조사를 붙여 돌려준다. withBatchim 은 받침 있을 때(은·이·을·과·으로·이랑),
 * without 은 받침 없을 때(는·가·를·와·로·랑). "으로/로"는 ㄹ 받침 뒤에서 "로"를 쓴다.
 */
export function josa(word: string, withBatchim: string, without: string) {
  return word + particle(word, withBatchim, without);
}

/** 조사만 돌려준다. 단어를 따로 꾸밀 때(굵게 등) 쓴다. */
export function particle(word: string, withBatchim: string, without: string) {
  const f = finalSound(word);
  if (f === "none") return without;
  if (f === "rieul" && withBatchim === "으로") return without;
  return withBatchim;
}
