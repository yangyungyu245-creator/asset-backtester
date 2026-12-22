/**
 * 호재·악재 분류 엔진 (기획서 §3-3). 언어 모델 없이 규칙만 쓴다.
 *
 * 순서: (1) 사건 유형 → 기본 방향  (2) 금융 감성 사전(부정어·반전어·강조어)  (3) 실적 숫자 추출
 *       (4) 사건 점수 S와 딱지  — 주가 반응은 딱지에 쓰지 않는다(§3-3 (5), 순환 방지).
 *
 * 딱지는 소식의 성격이다. 매매 신호가 아니다.
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (name) => JSON.parse(readFileSync(join(HERE, name), "utf8"));
export const EVENT_TYPES = readJson("event_types.json");
export const LEX_KO = readJson("lexicon.ko.json");
export const LEX_EN = readJson("lexicon.en.json");

export const THRESHOLD = { label: 0.3, high: 0.6 };
const EPS = 1e-9;
const clamp = (v) => Math.max(-1, Math.min(1, v));

/** 가장 센 것 하나 + 나머지의 30% (긴 글에서 약한 낱말이 쌓여 1이 되는 것을 막는다) */
function combine(values) {
  const pos = values.filter((v) => v > 0).sort((a, b) => b - a);
  const neg = values.filter((v) => v < 0).sort((a, b) => a - b);
  const side = (xs) => (xs.length ? xs[0] + 0.3 * xs.slice(1).reduce((a, b) => a + b, 0) : 0);
  return clamp(side(pos) + side(neg));
}

/* ───────────── 한국어 사전 ───────────── */

export function normalizeKo(text) {
  return String(text ?? "").replace(/[\sㆍ·・‧]/g, "");
}

const KO_TERMS = Object.entries(LEX_KO.terms).sort((a, b) => b[0].length - a[0].length);

export function lexScoreKo(raw) {
  const text = normalizeKo(raw);
  if (!text) return { score: 0, hits: [] };
  // 반전어: 가장 먼저 나오는 것 하나를 기준으로 앞 절 ×0.5, 뒤 절 ×1.5
  let pivot = -1;
  let pivotLen = 0;
  for (const c of LEX_KO.concessions) {
    const at = text.indexOf(c);
    if (at > 0 && (pivot === -1 || at < pivot)) {
      pivot = at;
      pivotLen = c.length;
    }
  }
  const used = new Array(text.length).fill(false);
  const found = [];
  for (const [term, w] of KO_TERMS) {
    let from = 0;
    for (;;) {
      const at = text.indexOf(term, from);
      if (at === -1) break;
      from = at + term.length;
      let free = true;
      for (let i = at; i < at + term.length; i += 1) if (used[i]) free = false;
      if (!free) continue;
      for (let i = at; i < at + term.length; i += 1) used[i] = true;
      found.push({ term, w, at, end: at + term.length });
    }
  }
  found.sort((a, b) => a.at - b.at);
  const consumed = [];
  const hits = [];
  for (const h of found) {
    if (h.w === 0) continue; // 중립 구(예: 개선기간, 승인신청)는 안쪽 낱말이 잡히지 않게 자리만 차지한다
    if (consumed.some(([a, b]) => h.at < b && h.end > a)) continue; // 앞 낱말의 부정어로 이미 쓰였다
    let w = h.w;
    const notes = [];
    const tail = text.slice(h.end, h.end + 6);
    let negated = false;
    for (const n of LEX_KO.negators) {
      const at = tail.indexOf(n);
      if (at !== -1) {
        negated = true;
        consumed.push([h.end + at, h.end + at + n.length + 1]);
        break;
      }
    }
    if (!negated && h.at > 0 && LEX_KO.negPrefixes.includes(text[h.at - 1]) && Math.abs(h.w) >= 0.4) negated = true;
    if (negated) {
      w = -w;
      notes.push("부정");
    }
    const around = text.slice(Math.max(0, h.at - 4), h.at) + "|" + text.slice(h.end, h.end + 4);
    if (LEX_KO.intensifiers.some((x) => around.includes(x))) {
      w *= 1.3;
      notes.push("강조");
    } else if (LEX_KO.softeners.some((x) => around.includes(x))) {
      w *= 0.7;
      notes.push("완화");
    }
    if (pivot !== -1) {
      w *= h.at < pivot ? 0.5 : 1.5;
      notes.push(h.at < pivot ? "반전어 앞" : "반전어 뒤");
    }
    hits.push({ term: h.term, base: h.w, w: clamp(w), notes });
  }
  void pivotLen;
  const uniq = dedupeHits(hits);
  return { score: combine(uniq.map((h) => h.w)), hits: uniq, dropped: [] };
}

/* ───────────── 영어 사전 ───────────── */

function tokenizeEn(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .match(/[a-z0-9][a-z0-9'-]*|[.,;!?]/g) ?? [];
}

const EN_TERMS = Object.entries(LEX_EN.terms)
  .map(([term, w]) => ({ term, w, toks: term.split(" ") }))
  .sort((a, b) => b.toks.length - a.toks.length || b.term.length - a.term.length);
const EN_NEG = LEX_EN.negators.map((n) => n.split(" "));
const EN_COORD = new Set(["but", "however"]);
const EN_SUBORD = new Set(["although", "though", "despite", "while", "notwithstanding"]);

function matchAt(tokens, i, toks) {
  for (let k = 0; k < toks.length; k += 1) if (tokens[i + k] !== toks[k]) return false;
  return true;
}

/** 같은 낱말이 여러 번 나와도 한 번만 센다(가장 센 것) */
export function dedupeHits(hits) {
  const by = new Map();
  for (const h of hits) {
    const cur = by.get(h.term);
    if (!cur || Math.abs(h.w) > Math.abs(cur.w)) by.set(h.term, h);
  }
  return Array.from(by.values());
}

/**
 * 회사 상태를 가리키는 센 낱말(|가중| ≥ 0.6: 상장폐지·파산·조사·승인 등)은 주어가 공시 회사임이 보일 때만 센다.
 * - 같은 문장에 we/our/the company/the registrant/회사 이름이 있어야 한다
 * - 낱말 바로 뒤가 "of <남>" 이면(예: delisting of CECONOMY) 남의 일이다
 * - 악재 쪽 낱말은 글 전체가 다른 회사를 사들이는 공개매수·인수 맥락이면 세지 않는다
 */
const SUBJECT_MIN = 0.6;
const OWN_ONE = new Set(["we", "our", "ours", "us", "registrant", "registrant's", "issuer", "issuer's"]);
const OWN_AFTER_OF = new Set(["our", "its", "the", "company", "company's", "registrant", "registrant's", "such", "certain", "any", "a", "an", "all", "this", "these", "that", "those"]);
const RE_TAKEOVER = /(tender offer|takeover offer|public takeover|exchange offer|offer document|to acquire|acquisition of|target company|squeeze-?out)/;

function ownSubject(tokens, i, len, nameToks) {
  const after = tokens.slice(i + len, i + len + 3);
  if (after[0] === "of" && after[1] && !OWN_AFTER_OF.has(after[1]) && !nameToks.includes(after[1])) return false;
  if (after[0] === "of" && after[1] === "the" && after[2] && !["company", "company's", "registrant", "registrant's", "issuer"].includes(after[2]) && !nameToks.includes(after[2])) return false;
  for (let k = 0; k < tokens.length; k += 1) {
    const t = tokens[k];
    if (OWN_ONE.has(t) || nameToks.includes(t)) return true;
    if ((t === "company" || t === "company's") && tokens[k - 1] === "the") return true;
  }
  return false;
}

export function lexScoreEn(raw, opts = {}) {
  const all = tokenizeEn(raw);
  if (!all.length) return { score: 0, hits: [], dropped: [] };
  const nameToks = (opts.aliases ?? []).flatMap((a) => tokenizeEn(a)).filter((t) => t.length >= 3 && !["inc", "corp", "corporation", "company", "the", "ltd", "plc", "holdings", "group", "limited", "and"].includes(t));
  const takeover = RE_TAKEOVER.test(all.join(" "));
  const dropped = [];
  // 문장 단위로 나눈다
  const sentences = [];
  let cur = [];
  for (const t of all) {
    if (t === "." || t === ";" || t === "!" || t === "?") {
      if (cur.length) sentences.push(cur);
      cur = [];
    } else cur.push(t);
  }
  if (cur.length) sentences.push(cur);

  const hits = [];
  for (const tokens of sentences) {
    // 절 가중치: but/however 는 앞 ×0.5 뒤 ×1.5, although/despite/while 은 그 절(다음 쉼표까지) ×0.5 나머지 ×1.5
    const mult = new Array(tokens.length).fill(1);
    const coord = tokens.findIndex((t, i) => i > 0 && EN_COORD.has(t));
    const subord = tokens.findIndex((t) => EN_SUBORD.has(t));
    if (coord !== -1) {
      for (let i = 0; i < tokens.length; i += 1) mult[i] = i < coord ? 0.5 : 1.5;
    } else if (subord !== -1) {
      let end = tokens.indexOf(",", subord);
      if (end === -1) end = tokens.length;
      for (let i = 0; i < tokens.length; i += 1) mult[i] = i >= subord && i < end ? 0.5 : 1.5;
    }
    const used = new Array(tokens.length).fill(false);
    for (const { term, w: base, toks } of EN_TERMS) {
      for (let i = 0; i + toks.length <= tokens.length; i += 1) {
        if (!matchAt(tokens, i, toks)) continue;
        let free = true;
        for (let k = 0; k < toks.length; k += 1) if (used[i + k]) free = false;
        if (!free) continue;
        for (let k = 0; k < toks.length; k += 1) used[i + k] = true;
        if (base === 0) continue; // 중립 구는 안쪽 낱말이 잡히지 않게 자리만 차지한다
        if (Math.abs(base) + EPS >= SUBJECT_MIN && ((base < 0 && takeover) || !ownSubject(tokens, i, toks.length, nameToks))) {
          dropped.push(term);
          continue;
        }
        let w = base;
        const notes = [];
        // 부정어: 앞 3토큰 안에서 끝나는 것
        let negated = false;
        for (const neg of EN_NEG) {
          for (let s = Math.max(0, i - 3 - (neg.length - 1)); s + neg.length <= i; s += 1) {
            if (matchAt(tokens, s, neg) && i - (s + neg.length) < 3) negated = true;
          }
        }
        if (negated) {
          w = -w;
          notes.push("부정");
        }
        const near = tokens.slice(Math.max(0, i - 2), i).concat(tokens.slice(i + toks.length, i + toks.length + 2));
        if (near.some((t) => LEX_EN.intensifiers.includes(t))) {
          w *= 1.3;
          notes.push("강조");
        } else if (near.some((t) => LEX_EN.softeners.includes(t))) {
          w *= 0.7;
          notes.push("완화");
        }
        if (mult[i] !== 1) {
          w *= mult[i];
          notes.push(mult[i] < 1 ? "양보절" : "주절");
        }
        hits.push({ term, base, w: clamp(w), notes });
      }
    }
  }
  const uniq = dedupeHits(hits);
  return { score: combine(uniq.map((h) => h.w)), hits: uniq, dropped: Array.from(new Set(dropped)) };
}

/** 주어 확인(§3-3 (2)): 제목에 그 종목의 이름·티커·별칭이 있는가. 공시는 항상 통과, 언론 제목에서만 쓴다. */
export function mentionsSubject(title, aliases) {
  const t = String(title ?? "").toLowerCase();
  const compact = normalizeKo(t);
  return aliases.some((a) => {
    const x = String(a ?? "").toLowerCase().trim();
    if (!x) return false;
    if (/^[a-z0-9.\-]{1,5}$/.test(x)) return new RegExp(`(^|[^a-z0-9])${x.replace(/[.\-]/g, "\\$&")}([^a-z0-9]|$)`).test(t);
    return compact.includes(normalizeKo(x));
  });
}

/* ───────────── 실적 숫자 추출 (8-K 2.02 보도자료 앞부분) ───────────── */

/*
 * 원칙: 회사 전체의 총매출, 순이익(또는 희석 주당순이익)이 전년 대비 몇 % 달라졌는지가 한 문장 안에서 분명할 때만 숫자를 쓴다.
 * 사업부·제품별 매출(예: 구독 매출, 데이터센터 매출), 조정·비GAAP 이익, 환율 조정 증감률, 직전 분기 대비, 전망 문장은 쓰지 않는다.
 * 분명하지 않으면 숫자를 내지 않는다(틀린 숫자보다 빈 칸이 낫다).
 */
const RE_REV = /\b(total net revenues?|total revenues?|total net sales|net revenues?|net sales|revenues?|sales)\b/g;
const RE_NI = /\b(net income|net earnings|net profit)\b/g;
const RE_EPS = /\b(diluted earnings per (?:common )?share|earnings per diluted (?:common )?share|diluted net income per (?:common )?share|net income per diluted share|diluted eps|earnings per share|eps)\b/g;
// 지표 이름 바로 앞에 와도 되는 말(회사 전체를 가리키는 말). 그 밖의 낱말이 앞에 붙으면 사업부·제품 매출로 본다.
const REV_BEFORE_OK = /(?:^|[.:;•·▪■(\-–—]\s*|\b(?:total|quarterly|quarter|annual|full[- ]year|fiscal|consolidated|record|reported|gaap|company|companywide|(?:first|second|third|fourth)[- ]quarter|q[1-4]|year|our|its|\d{4})\s+)$/;
const PROFIT_BEFORE_BAD = /\b(adjusted|non-gaap|non gaap|core|comparable|operating|underlying|normalized|segment|pro forma|ex-items)\W+(?:[\w-]+\W+){0,2}$/;
const AFTER_BAD = /^\s*(?:guidance|outlook|per\b|from\b|retention|backlog|expectations?|forecast|range|less\b|excluding|ex-|mix\b|recognition|by segment|\(non-gaap\))/;
const RE_OTHER_METRIC = /\b(revenues?|sales|income|earnings|margins?|eps|cash flow|bookings|billings|arr|ebitda|profit|volume|deliveries|subscribers|users|backlog|orders)\b/;
const RE_MOVE = /\b(up|increased?|increase of|grew|growth of|rose|higher|down|decreased?|decrease of|declined?|decline of|fell|lower)\b(?: by| of| approximately)?\s{0,2}(\d+(?:\.\d+)?)\s?(%|percent)/g;
const RE_MOVE_REV = /(\d+(?:\.\d+)?)\s?(%|percent)\s(increase|decrease|growth|decline)/g;
const RE_YOY = /year ago|year-ago|year-over-year|year over year|prior[- ]year|previous year|last year|\byoy\b|y\/y|same (?:quarter|period)|compared (?:to|with) (?:the )?(?:first|second|third|fourth) quarter of (?:fiscal )?\d{4}|from (?:the )?(?:first|second|third|fourth) quarter of (?:fiscal )?\d{4}|versus (?:the )?(?:first|second|third|fourth) quarter of (?:fiscal )?\d{4}/;
const RE_SEQ = /sequential|quarter-over-quarter|quarter over quarter|\bqoq\b|q\/q|from (?:q[1-4]\b|the (?:prior|previous|preceding) quarter)|compared (?:to|with) the (?:prior|previous|preceding) quarter/;
const RE_ADJUSTED_PCT = /^[^.;,]{0,30}\b(constant currency|constant-currency|currency[- ]neutral|organic|comparable|adjusted|non-gaap|excluding|ex-|\bcc\b)/;
const RE_FORWARD = /\b(guidance|outlook|expects?|expected|forecast|anticipat\w+|will be|projected|targets?|is expected|estimat\w+)\b/;
const RE_FULL_YEAR = /\b(full[- ]year|fiscal year|twelve months|year ended|for the year|annual)\b/;
const UP_WORDS = /^(up|increase|increased|increase of|grew|growth of|rose|higher)$/;

/** 한 문장에서 지표(re) 바로 뒤에 붙은 전년 대비 증감률 하나. 분명하지 않으면 null */
function metricMove(sentence, re, kind) {
  if (RE_FORWARD.test(sentence)) return null; // 전망 문장
  if (RE_FULL_YEAR.test(sentence) && !/quarter|three months|q[1-4]\b/.test(sentence)) return null; // 연간 숫자만 있는 문장
  if (!RE_YOY.test(sentence)) return null; // 전년 대비라고 적힌 문장만
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(sentence))) {
    const before = sentence.slice(Math.max(0, m.index - 40), m.index);
    const after = sentence.slice(m.index + m[0].length);
    if (kind === "rev") {
      if (m[1] === "revenue" || m[1] === "revenues" || m[1] === "sales") {
        if (!REV_BEFORE_OK.test(before)) continue; // 예: subscription and support revenue, data center revenue, cost of revenue
      } else if (/\b(segment|product|services?|subscription|\w+ and)\s+$/.test(before) && !REV_BEFORE_OK.test(before)) continue;
    } else if (PROFIT_BEFORE_BAD.test(before)) continue;
    if (AFTER_BAD.test(after)) continue;
    const window = after.slice(0, 120);
    const picks = [];
    for (const [rx, rev] of [[RE_MOVE, false], [RE_MOVE_REV, true]]) {
      rx.lastIndex = 0;
      let mv;
      while ((mv = rx.exec(window))) {
        picks.push({ at: mv.index, len: mv[0].length, up: rev ? /increase|growth/.test(mv[3]) : UP_WORDS.test(mv[1]), pct: Number(rev ? mv[1] : mv[2]) });
      }
    }
    picks.sort((x, y) => x.at - y.at);
    const seqInSentence = RE_SEQ.test(sentence);
    for (const pick of picks) {
      // 지표와 숫자 사이에 다른 지표가 끼어 있으면 그 숫자는 다른 지표의 것이다
      if (RE_OTHER_METRIC.test(window.slice(0, pick.at))) break;
      const tail = window.slice(pick.at + pick.len, pick.at + pick.len + 60);
      if (RE_ADJUSTED_PCT.test(tail)) continue; // 환율 조정·조정 기준 증감률
      const near = tail.split(/,| and (?=up|down|an? )/)[0].slice(0, 45);
      if (RE_SEQ.test(near)) continue; // 직전 분기 대비
      // 한 문장에 직전 분기 대비가 섞여 있으면, 이 숫자 바로 뒤에 전년 대비라고 적힌 경우만 쓴다
      if (seqInSentence && !RE_YOY.test(near)) continue;
      return kind === "rev" ? { up: pick.up, pct: pick.pct, term: m[1] } : { up: pick.up, pct: pick.pct };
    }
  }
  return null;
}

/**
 * 반환: { rev, profit, guidance } — rev 는 { up, pct }, profit 은 { up, pct, kind: "ni"|"eps" } 또는 null, guidance 는 1/−1/0.
 * 시장 예상 대비(상회/하회)는 다루지 않는다.
 */
export function extractEarnings(raw) {
  const text = String(raw ?? "").toLowerCase().replace(/\*+/g, "").replace(/[’‘]/g, "'").replace(/[ \t]+/g, " ");
  const sentences = text.split(/(?<=[.!?])\s+|\s[•·▪■]\s|\n|;\s/).map((x) => x.trim()).filter(Boolean);
  let rev = null;
  let profit = null;
  for (const s of sentences) {
    if (!rev) rev = metricMove(s, RE_REV, "rev");
    if (!profit) {
      const ni = metricMove(s, RE_NI, "ni");
      if (ni) profit = { ...ni, kind: "ni" };
      else {
        const eps = metricMove(s, RE_EPS, "eps");
        if (eps) profit = { ...eps, kind: "eps" };
      }
    }
  }
  const flat = text.replace(/\s+/g, " ");
  let guidance = 0;
  const g = /(guidance|outlook|forecast)/;
  if (g.test(flat)) {
    if (/\b(rais\w+|increas\w+|lift\w+|boost\w+)\b[^.]{0,60}\b(guidance|outlook|forecast)|\b(guidance|outlook|forecast)\b[^.]{0,30}\b(raised|increased|lifted)\b/.test(flat)) guidance = 1;
    if (/\b(lower\w*|cut\w*|reduc\w+|withdr\w+|suspend\w*)\b[^.]{0,60}\b(guidance|outlook|forecast)|\b(guidance|outlook|forecast)\b[^.]{0,30}\b(lowered|reduced|cut|withdrawn|suspended)\b/.test(flat)) guidance = guidance === 1 ? 0 : -1;
  }
  return { rev, profit, guidance };
}

export const PROFIT_KO = { ni: "순이익", eps: "주당순이익" };
/** 매출 지표 이름: 원문이 쓴 낱말을 그대로 옮긴다(net sales 를 총매출이라고 부르지 않는다) */
export function revKo(rev) {
  const t = String(rev?.term ?? "");
  if (/net sales/.test(t)) return "순매출";
  if (/net revenue/.test(t)) return "매출(net revenue)";
  if (/^total/.test(t)) return "총매출";
  return "매출";
}
const signed = (p) => `${p.up ? "+" : "−"}${p.pct}%`;

const EARN_SIGNALS = [
  { re: /exceed\w*\s(?:the\s)?(?:high end of\s)?(?:our\s|its\s|the\s)?(?:[\w-]+\s){0,4}(?:guidance|expectations|outlook)/, w: 0.5, ko: "회사 전망·예상을 넘었다는 문장" },
  { re: /(?:above|ahead of)\s(?:the\s)?(?:high end of\s)?(?:our\s|its\s)?(?:[\w-]+\s){0,3}(?:guidance|expectations|plan)/, w: 0.4, ko: "회사 전망을 웃돌았다는 문장" },
  { re: /record\s(?:[\w-]+\s){0,3}(?:revenues?|sales|earnings|profit\w*|net income|eps|margins?|free cash flow)/, w: 0.4, ko: "역대 최고 실적이라는 문장" },
  { re: /(?:below|short of)\s(?:the\s)?(?:low end of\s)?(?:our\s|its\s)?(?:[\w-]+\s){0,3}(?:guidance|expectations)/, w: -0.5, ko: "회사 전망에 못 미쳤다는 문장" },
  { re: /\bnet loss\b/, w: -0.4, ko: "순손실 문장" },
];

/** 증감률을 못 찾았을 때만 쓰는 실적 전용 신호. 일반 감성 사전은 보도자료의 홍보 문구에 끌려가므로 쓰지 않는다. */
function earningsSignals(text) {
  const t = String(text ?? "").toLowerCase().replace(/\s+/g, " ");
  const hit = EARN_SIGNALS.filter((s) => s.re.test(t));
  const score = combine(hit.map((s) => s.w));
  return { score, why: hit.map((s) => s.ko).join(", ") };
}

function earningsPart(text) {
  if (!text) return { dir: 0, k: 0, hold: true, reason: "실적 공시 자체는 방향이 없습니다. 보도자료를 읽지 못해 숫자를 확인하지 못했습니다." };
  const e = extractEarnings(text);
  const nums = [e.rev ? `${revKo(e.rev)} ${signed(e.rev)}` : null, e.profit ? `${PROFIT_KO[e.profit.kind]} ${signed(e.profit)}` : null].filter(Boolean).join(", ");
  const basis = "(회사 보도자료의 전년 대비 숫자 기준, 시장 예상 대비 아님)";
  if (e.guidance !== 0) {
    return { dir: e.guidance, k: 0.8, numbers: e, reason: `보도자료에 실적 전망을 ${e.guidance > 0 ? "올렸다" : "낮췄다"}는 문장이 있습니다${nums ? `. ${nums}` : ""} ${basis}.` };
  }
  if (e.rev && e.profit) {
    if (e.rev.up && e.profit.up) return { dir: 1, k: 0.5, numbers: e, reason: `${nums}로 둘 다 늘었습니다 ${basis}.` };
    if (!e.rev.up && !e.profit.up) return { dir: -1, k: 0.5, numbers: e, reason: `${nums}로 둘 다 줄었습니다 ${basis}.` };
    return { dir: 0, k: 0, numbers: e, reason: `${nums}로 방향이 엇갈립니다 ${basis}.` };
  }
  const sig = earningsSignals(text);
  const one = e.profit ?? e.rev;
  // 한쪽 숫자만 있을 때: 실적 전용 신호가 같은 방향이면 그 방향, 반대면 중립, 신호가 없으면 이익 숫자만 약하게 쓴다
  if (Math.abs(sig.score) + EPS >= THRESHOLD.label) {
    const dir = sig.score > 0 ? 1 : -1;
    if (one && one.up !== dir > 0) return { dir: 0, k: 0, numbers: e, reason: `${nums}인데 보도자료에는 ${sig.why}이 있어 방향이 엇갈립니다 ${basis}.` };
    return { dir, k: Math.min(0.5, Math.abs(sig.score)), numbers: e, reason: `보도자료 앞부분에 ${sig.why}이 있습니다${nums ? `. ${nums}` : ""} ${basis}.` };
  }
  if (e.profit) return { dir: e.profit.up ? 1 : -1, k: 0.3, numbers: e, reason: `${nums}. 매출의 전년 대비 증감은 분명한 문장을 찾지 못했습니다 ${basis}.` };
  if (e.rev) return { dir: 0, k: 0, hold: true, numbers: e, reason: `${nums}만 찾았고 순이익의 전년 대비 증감은 분명한 문장을 찾지 못했습니다 ${basis}.` };
  return { dir: 0, k: 0, hold: true, numbers: e, reason: "실적 공시 자체는 방향이 없습니다. 보도자료 앞부분에서 매출·순이익의 전년 대비 증감이 분명한 문장을 찾지 못했습니다." };
}

function hitText(hits) {
  return hits
    .slice()
    .sort((a, b) => Math.abs(b.w) - Math.abs(a.w))
    .slice(0, 2)
    .map((h) => `'${h.term}'(${h.w > 0 ? "+" : "−"}${Math.abs(h.w).toFixed(1)}${h.notes.length ? `, ${h.notes.join("·")}` : ""})`)
    .join(", ");
}

function textPart(title, head, lang, what, aliases) {
  const score = lang === "ko" ? lexScoreKo : (x) => lexScoreEn(x, { aliases });
  const t = score(title);
  const h0 = head ? score(String(head).slice(0, 600)) : { score: 0, hits: [], dropped: [] };
  // 제목은 대개 첫 문단의 첫 줄이다 — 제목에서 센 낱말은 첫 문단에서 다시 세지 않는다
  const seen = new Set(t.hits.map((x) => x.term));
  const hHits = h0.hits.filter((x) => !seen.has(x.term));
  const h = { score: combine(hHits.map((x) => x.w)), hits: hHits };
  if (!title && !head) return { dir: 0, k: 0, hold: true, reason: `${what}은 유형만으로 방향을 알 수 없습니다. 원문 제목을 읽지 못했습니다.` };
  const L = clamp(t.score + 0.6 * h.score);
  const hits = t.hits.concat(h.hits);
  const dropped = Array.from(new Set((t.dropped ?? []).concat(h0.dropped ?? [])));
  const dropNote = dropped.length ? ` 주어가 이 회사인지 확인하지 못한 표현(${dropped.slice(0, 2).map((x) => `'${x}'`).join(", ")})은 세지 않았습니다.` : "";
  if (Math.abs(L) + EPS < THRESHOLD.label) {
    return { dir: 0, k: 0, hold: true, lex: L, reason: (hits.length ? `${what}의 제목·첫 문단에서 찾은 표현(${hitText(hits)})이 약하거나 엇갈립니다.` : `${what}의 제목·첫 문단에서 방향을 가리키는 표현을 찾지 못했습니다.`) + dropNote };
  }
  return { dir: L > 0 ? 1 : -1, k: Math.abs(L), lex: L, reason: `${what}의 제목·첫 문단에서 ${hitText(hits)} 표현을 찾았습니다.${dropNote}` };
}

/* ───────────── 정기 공시(딱지 대상 아님) ───────────── */

const RE_ROUTINE = [
  [/(transactions? in (?:own|connection with)[^.]{0,60}(?:share|buy-?back|repurchase)|(?:share|stock) (?:buy-?back|repurchase) program(?:me)?[^.]{0,80}(?:transactions|weekly|status|update|week \d|during the (?:period|week))|transactions? (?:under|in connection with|related to) (?:the |its |our )?(?:share|stock) (?:buy-?back|repurchase)|purchase of own shares|(?:share|stock) (?:buy-?back|repurchase) program(?:me)?[\s\S]{0,900}following transactions (?:have been|were) (?:made|executed|carried out)|repurchased? [\d,.]+ (?:b |a |ordinary |common )?shares[^.]{0,80}(?:during the (?:period|week)|since the (?:announcement|launch|initiation)))/, "자사주 매입 집행 내역 보고"],
  [/(total (?:number of )?voting rights|trading in [^.]{0,60}shares by (?:board members|executives|management|persons)|persons? discharging managerial responsibilit|director\/pdmr|managers'? transactions|holding\(s\) in company|major shareholder announcement|notification of (?:major )?(?:holdings|interests))/, "지분·내부자 거래 신고"],
  [/((?:results|resolutions|outcome|minutes) of (?:the )?(?:annual|extraordinary|ordinary) general (?:meeting|shareholders)|annual general meeting[^.]{0,80}(?:resolutions|results|approved|adopted|was held|held on)|notice (?:of|to convene) (?:the )?(?:annual|extraordinary) general meeting|voting results)/, "주주총회 결과·소집 보고"],
];

/** 매주 내는 자사주 매입 집행 보고, 주총 결과 같은 일상 보고인지 본다. 맞으면 그 이름, 아니면 null */
export function routineKind(text) {
  const t = String(text ?? "").toLowerCase().replace(/\s+/g, " ").slice(0, 1500);
  for (const [re, ko] of RE_ROUTINE) if (re.test(t)) return ko;
  return null;
}

const TOP_TITLE = "(?:chief executive officer|chief financial officer|ceo|cfo)";
const RE_TOP = new RegExp(`\\b${TOP_TITLE}\\b`);
const RE_LEAVE_WORD = /\b(resign\w*|retir\w*|step(?:s|ped|ping)? down|depart\w*|terminat\w*|removed|separat\w*)\b/;
// 회사 전체의 CEO·CFO 가 물러난다는 문장만 잡는다: "<떠남> … as/from … (the Company's) Chief Executive Officer" 뒤에 지역·사업부 한정어가 없을 것
const RE_TOP_LEAVES = new RegExp(`\\b(?:resign\\w*|retir\\w*|step(?:s|ped|ping)? down|depart\\w*|removed|terminat\\w*)\\b[^.;]{0,90}?\\b(?:as|from (?:his|her|their|the) (?:position|role|positions|roles) (?:as|of))\\s(?:the |our |its |the company's |the registrant's )?(?:president and |chairman and |chair and )?(${TOP_TITLE})\\b(.{0,40})`);
const RE_SCOPE = /^\s*(?:[,–—-]\s*|of\s+(?!the company|the registrant|the corporation)|for\s+)|\b(americas?|emea|apac|asia|europe|international|north america|latin america|region\w*|division|segment|business unit|subsidiar\w+|bank|unit)\b/;
const RE_SCOPE_BEFORE = /\b(americas?|emea|apac|asia|europe\w*|international|regional|division\w*|segment|business|subsidiar\w+|group|unit|interim|acting|deputy|former|co-)\W+(?:\w+\W+){0,2}$/;

function officerPart(text) {
  const plain = "임원 변동 공시(8-K 5.02)입니다.";
  const sentences = String(text ?? "").toLowerCase().replace(/\s+/g, " ").split(/(?<=[.!?])\s+/);
  let sure = false;
  let maybe = false;
  for (const sen of sentences) {
    const m = RE_TOP_LEAVES.exec(sen);
    if (m) {
      const before = sen.slice(0, m.index + m[0].length - m[2].length - m[1].length);
      const scoped = RE_SCOPE.test(m[2]) || RE_SCOPE_BEFORE.test(before);
      const comp = /(compensation|severance plan|change in control|in the event of|if (?:his|her|the executive's) employment|bonus|salary|award)/.test(sen);
      // 은퇴·후임 지명이 같이 나온 예정된 승계는 악재로 단정하지 않는다
      const planned = /\bretir\w*/.test(m[0]) || /(succe\w+|has (?:elected|appointed|named)|will be succeeded|transition)/.test(sen);
      if (!scoped && !comp && !planned) sure = true;
      else maybe = true;
    } else if (RE_TOP.test(sen) && RE_LEAVE_WORD.test(sen)) maybe = true;
  }
  if (sure) return { dir: -1, k: 0.3, typed: true, reason: "임원 변동 공시(8-K 5.02)에 회사의 최고경영자 또는 최고재무책임자가 사임·해임으로 물러난다는 문장이 있습니다(후임·은퇴 언급 없음)." };
  if (maybe) return { dir: 0, k: 0, typed: false, hold: true, reason: `${plain} 누가 어떤 사유로 바뀌는지 규칙으로 가리지 못해 방향을 정하지 않았습니다.` };
  return { dir: 0, k: 0, typed: true, reason: "임원 선임·사임 공시(8-K 5.02) 항목은 유형 자체가 중립입니다." };
}

const RE_EQUITY = /(shares of (?:its |the company's )?(?:class a )?common stock|convertible (?:senior |preferred )?(?:notes|preferred|debentures)|mandatory convertible|preferred stock|depositary shares|at-the-market|at the market|sales agents?|equity distribution agreement)/;
const RE_DEBT = /(senior notes|notes due|credit agreement|credit facility|revolving|term loan|debentures|commercial paper|indenture|floating rate notes)/;
const RE_RAISE = /(underwrit|offering|issued and sold|agreed to (?:issue and )?sell|sales agreement|purchase agreement|pricing of|credit agreement|credit facility|indenture)/;

/** 자금 조달 공시인지 본다. 아니면 null */
function financingPart(text, what) {
  const t = String(text ?? "").toLowerCase().slice(0, 2500);
  if (!RE_RAISE.test(t)) return null;
  const equity = RE_EQUITY.test(t);
  const debt = RE_DEBT.test(t);
  if (equity && debt && !/(convertible|at-the-market|at the market|sales agents?|equity distribution|depositary shares)/.test(t)) return { typed: true, dir: 0, k: 0, reason: `${what} 본문은 차입·채권 발행 계약입니다. 주식 수가 늘지 않아 중립으로 둡니다.` };
  if (equity) return { typed: true, dir: -1, k: 0.4, reason: `${what} 본문에 주식·전환 증권을 파는 계약이 적혀 있습니다. 주식 수가 늘 수 있어 악재 쪽으로 분류됩니다.` };
  if (debt) return { typed: true, dir: 0, k: 0, reason: `${what} 본문은 차입·채권 발행 계약입니다. 주식 수가 늘지 않아 중립으로 둡니다.` };
  return null;
}

/** 8-K 3.01: 상장 기준 미달 통보와 자발적인 거래소 이전이 같은 항목을 쓴다. 본문으로 가른다. */
function listingPart(text) {
  const t = String(text ?? "").toLowerCase();
  if (/(deficien|non-?compliance|not in compliance|fail(ed|ure|s)? to (satisfy|comply|meet|regain)|delist|minimum bid)/.test(t)) return { typed: true, dir: -1, k: 0.9, reason: "상장 유지 기준 미달 통보(8-K 3.01) 항목은 유형 자체가 악재 쪽으로 분류됩니다." };
  if (/(transfer|voluntar)/.test(t)) return { typed: true, dir: 0, k: 0, reason: "상장 관련 공시(8-K 3.01)지만 본문은 거래소를 옮기는 내용입니다. 중립으로 둡니다." };
  return { typed: false, dir: 0, k: 0, hold: true, reason: "상장 관련 공시(8-K 3.01)입니다. 기준 미달 통보인지 거래소 이전인지 본문에서 가리지 못했습니다." };
}

/** S-3·424B: 주식(희석 가능)인지 채권인지 표지로 가른다. */
function offeringPart(form, head) {
  const t = String(head ?? "").toLowerCase();
  const equity = /(common stock|ordinary shares|american depositary|depositary shares|preferred stock|convertible|warrants)/.test(t);
  const debt = /(senior notes|notes due|debentures|subordinated notes|\bbonds\b)/.test(t);
  if (t && debt && !equity) return { typed: true, dir: 0, k: 0, reason: `증권 발행 서류(${form})지만 표지에 적힌 것은 채권입니다. 주식 수가 늘지 않아 중립으로 둡니다.` };
  if (t && equity) return { typed: true, dir: -1, k: 0.3, reason: `증권 발행 서류(${form})의 표지에 주식·전환 증권이 적혀 있습니다. 주식 수가 늘 수 있어 악재 쪽으로 분류됩니다.` };
  if (/^S-3ASR/.test(form)) return { typed: true, dir: 0, k: 0, reason: "자동 일괄 등록(S-3ASR)은 대형 발행사가 주기적으로 내는 등록입니다. 실제 발행이 아니라 중립으로 둡니다." };
  if (/^S-3/.test(form)) return { typed: true, dir: -1, k: 0.3, reason: `증권 발행 등록(${form})은 주식 수가 늘 수 있어 악재 쪽으로 분류됩니다.` };
  return { typed: false, dir: 0, k: 0, hold: true, reason: `증권 발행 설명서(${form})입니다. 주식인지 채권인지 표지에서 가리지 못했습니다.` };
}

/**
 * 공시 한 건 분류.
 * input: { source: "SEC"|"DART"|"PRESS", form, items: ["2.02", ...], title, head, lang, aliases }
 * 반환: { type, typeKo, short, score, dir, k, typed, hold, skip, reason, parts, corrected }
 */
export function classifyFiling(input) {
  if (input.source === "DART") return classifyDart(input);
  if (input.source === "PRESS") return classifyPress(input);
  const form = String(input.form ?? "");
  const text = [input.title, input.head].filter(Boolean).join(". ");
  const aliases = input.aliases ?? [];
  const parts = [];
  // 정기 보고(자사주 집행 내역·주총 결과 등)는 딱지 대상이 아니다. 실적(2.02)·상장(3.01) 항목이 있으면 그쪽이 먼저다.
  const routine = /^(8-K|6-K)/.test(form) && !(input.items ?? []).some((i) => ["2.02", "3.01", "1.03", "4.02"].includes(String(i))) ? routineKind(text) : null;
  if (routine) return { type: "routine", typeKo: routine, short: "정기 공시", item: form, score: 0, dir: 0, k: 0, typed: true, hold: false, skip: false, routine: true, reason: `${routine}입니다. 정기적으로 내는 공시라 호재·악재 딱지를 붙이지 않습니다.`, numbers: null, parts: [] };
  if (/^8-K/.test(form)) {
    const items = (input.items ?? []).map((x) => String(x).trim()).filter(Boolean);
    for (const item of items) {
      const def = EVENT_TYPES.sec8k[item];
      if (!def || def.skip) continue;
      const base = { item, type: def.type, typeKo: def.ko, short: def.short, rank: def.rank };
      if (def.numbers) parts.push({ ...base, typed: false, ...earningsPart(text) });
      else if (def.officer) parts.push({ ...base, ...officerPart(text) });
      else if (item === "1.02" && (items.includes("1.01") || items.includes("2.03"))) parts.push({ ...base, typed: true, dir: 0, k: 0, reason: "계약 해지(8-K 1.02) 항목이 새 계약 체결·차입 항목과 같이 나왔습니다. 기존 계약을 새 계약으로 바꾼 경우로 보고 중립으로 둡니다." });
      else if (item === "3.01") parts.push({ ...base, ...listingPart(text) });
      else if (def.text) parts.push({ ...base, typed: false, ...(financingPart(text, `${def.ko}(8-K ${item})`) ?? textPart(input.title, input.head, "en", `${def.ko}(8-K ${item})`, aliases)) });
      else if (def.dir !== 0) parts.push({ ...base, typed: true, dir: def.dir, k: def.k, reason: `${def.ko}(8-K ${item}) 항목은 유형 자체가 ${def.dir > 0 ? "호재" : "악재"} 쪽으로 분류됩니다.` });
      else parts.push({ ...base, typed: true, dir: 0, k: 0, reason: `${def.ko}(8-K ${item}) 항목은 유형 자체가 중립입니다.` });
    }
    if (!parts.length) return { type: "exhibits", typeKo: "첨부 문서", short: "첨부", score: 0, dir: 0, k: 0, typed: true, hold: false, skip: true, reason: "첨부 문서만 있는 공시입니다.", parts: [] };
  } else {
    const def = EVENT_TYPES.secForms.find((d) => new RegExp(d.re).test(form));
    if (!def) return { type: "unknown", typeKo: form, short: form, score: 0, dir: 0, k: 0, typed: false, hold: true, skip: true, reason: "분류 대상이 아닌 양식입니다.", parts: [] };
    const base = { item: form, type: def.type, typeKo: def.ko, short: def.short, rank: 5 };
    if (def.type === "shelf" || def.type === "offering") parts.push({ ...base, ...offeringPart(form, input.head) });
    else if (def.text) parts.push({ ...base, typed: false, ...textPart(input.title, input.head, "en", `${def.ko}(${form})`, aliases) });
    else if (def.dir !== 0) parts.push({ ...base, typed: true, dir: def.dir, k: def.k, reason: `${def.ko}(${form}) 항목은 유형 자체가 ${def.dir > 0 ? "호재" : "악재"} 쪽으로 분류됩니다.` });
    else parts.push({ ...base, typed: true, dir: 0, k: 0, reason: `${def.ko}(${form}) 항목은 유형 자체가 중립입니다.` });
  }
  return mergeParts(parts);
}

/** 한 공시 안의 여러 항목: 호재 쪽 최댓값 − 악재 쪽 최댓값. 대표 유형은 방향이 있는 가장 센 항목, 없으면 순위가 앞선 항목. */
function mergeParts(parts) {
  const pos = Math.max(0, ...parts.filter((p) => p.dir > 0).map((p) => p.k));
  const neg = Math.max(0, ...parts.filter((p) => p.dir < 0).map((p) => p.k));
  const score = clamp(pos - neg);
  const directional = parts.filter((p) => p.dir !== 0).sort((a, b) => b.k - a.k);
  const lead = directional[0] ?? parts.slice().sort((a, b) => a.rank - b.rank)[0];
  // 제목·설명에 쓰는 대표 항목은 판정과 따로, 항목 번호만으로 정한다(같은 조합이면 언제나 같은 이름).
  // 임원 변동(5.02)은 공정공시(7.01)·기타(8.01)보다 앞에 둔다.
  const showRank = (p) => (p.type === "officer" ? 6.5 : p.rank);
  const show = parts.slice().sort((a, b) => showRank(a) - showRank(b))[0];
  const mixed = pos > 0 && neg > 0;
  const dir = Math.abs(score) < EPS ? 0 : score > 0 ? 1 : -1;
  // 판단 보류: 방향을 정하지 못한 항목만 있을 때(유형 자체가 중립인 항목은 보류가 아니다)
  const hold = dir === 0 && !mixed && parts.some((p) => p.hold) && !directional.length;
  const reason = mixed ? `${parts.filter((p) => p.dir !== 0).map((p) => p.reason).join(" ")} 방향이 엇갈려 중립으로 둡니다.` : lead.reason;
  return {
    type: lead.type,
    typeKo: show.typeKo,
    short: show.short,
    item: show.item,
    score,
    dir,
    k: Math.abs(score),
    typed: Boolean(lead.typed) && !mixed,
    hold,
    skip: false,
    reason,
    numbers: parts.find((p) => p.numbers)?.numbers ?? null,
    parts: parts.map((p) => ({ item: p.item, type: p.type, dir: p.dir, k: p.k })),
  };
}

export function stripDartTitle(title) {
  const raw = String(title ?? "");
  const corrected = /\[(기재정정|첨부정정|첨부추가|정정)\]|^\s*정정/.test(raw);
  const clean = raw.replace(/\[[^\]]*\]/g, " ").replace(/\((유가증권시장|코스닥시장|코넥스시장|유|코|넥|기)\)/g, " ").replace(/\s+/g, " ").trim();
  return { clean, corrected };
}

function classifyDart(input) {
  const { clean, corrected } = stripDartTitle(input.title);
  const norm = normalizeKo(clean);
  const def = EVENT_TYPES.dart.find((d) => new RegExp(d.re).test(norm));
  const out = (o) => ({ score: o.dir * o.k, parts: [], skip: false, hold: false, typed: true, corrected, numbers: null, ...o });
  if (def && def.resolved && new RegExp(def.resolved.re).test(norm)) {
    const r = def.resolved;
    if (r.hold) return out({ type: `${def.type}_resolved`, typeKo: r.ko, short: r.ko, dir: 0, k: 0, hold: true, typed: false, reason: `${def.ko}와 관련된 공시지만 제목에 유예·해제·변경이 적혀 있어 방향을 정하지 않았습니다.` });
    return out({ type: `${def.type}_resolved`, typeKo: r.ko, short: r.ko, dir: r.dir, k: r.k, typed: false, reason: `${r.ko} 공시입니다. 회사에 불리한 절차가 받아들여지지 않은 경우라 ${r.dir > 0 ? "호재" : "악재"} 쪽으로 분류됩니다.` });
  }
  if (!def) return out({ type: "unknown", typeKo: "기타 공시", short: "공시", dir: 0, k: 0, hold: true, typed: false, reason: "유형 표에 없는 공시입니다. 제목만으로 방향을 정하지 않았습니다." });
  if (def && def.skip) return out({ type: def.type, typeKo: def.ko, short: def.ko, dir: 0, k: 0, skip: true, reason: `${def.ko}입니다.` });
  if (def && def.hold) return out({ type: def.type, typeKo: def.ko, short: def.ko, dir: 0, k: 0, hold: true, typed: false, reason: `${def.ko} 공시는 제목만으로 방향을 알 수 없습니다.` });
  if (def && !def.text) {
    const side = def.dir > 0 ? "호재" : def.dir < 0 ? "악재" : "중립";
    const strong = def.k + EPS >= THRESHOLD.label;
    return out({ type: def.type, typeKo: def.ko, short: def.ko, dir: strong ? def.dir : 0, k: strong ? def.k : 0, reason: strong ? `${def.ko} 공시는 유형 자체가 ${side} 쪽으로 분류됩니다.` : `${def.ko} 공시는 유형 자체가 중립입니다.` });
  }
  const what = def ? `${def.ko} 공시` : "이 공시";
  const part = textPart(clean, input.head, "ko", what);
  return out({ type: def ? def.type : "unknown", typeKo: def ? def.ko : "기타 공시", short: def ? def.ko : "공시", dir: part.dir, k: part.k, hold: Boolean(part.hold), typed: false, reason: part.reason });
}

function classifyPress(input) {
  const lang = input.lang ?? (/[가-힣]/.test(input.title ?? "") ? "ko" : "en");
  if (!mentionsSubject(input.title, input.aliases ?? [])) {
    return { type: "press", typeKo: "보도", short: "보도", score: 0, dir: 0, k: 0, typed: false, hold: true, skip: false, reason: "제목에 이 종목 이름이 없어 점수를 매기지 않았습니다.", parts: [], numbers: null };
  }
  const part = textPart(input.title, null, lang, "보도 제목");
  return { type: "press", typeKo: "보도", short: "보도", score: part.dir * part.k, dir: part.dir, k: part.k, typed: false, hold: Boolean(part.hold), skip: false, reason: part.reason, parts: [], numbers: null };
}

/**
 * 사건 점수와 딱지 (§3-3 (4)).
 * items: [{ result: classifyFiling 결과, weight(출처 가중: 공시 1.0, 언론 0.6~0.8), at(시각, ms) }]
 * S = Σ(p·k·w·d) / Σ(w·d),  d = 0.5^(가장 최근 항목과의 시간 차 / 24h)
 */
export function scoreEvent(items) {
  const live = items.filter((x) => !x.result.skip);
  if (!live.length) return { score: 0, label: "neutral", hold: false, confidence: "low", lead: null, count: 0 };
  const newest = Math.max(...live.map((x) => x.at ?? 0));
  let num = 0;
  let den = 0;
  for (const x of live) {
    const d = 0.5 ** (Math.max(0, newest - (x.at ?? newest)) / 86_400_000);
    const w = x.weight ?? 1;
    num += x.result.score * w * d;
    den += w * d;
  }
  const score = den ? clamp(num / den) : 0;
  const lead = live.slice().sort((a, b) => Math.abs(b.result.score) - Math.abs(a.result.score) || (b.at ?? 0) - (a.at ?? 0))[0].result;
  const abs = Math.abs(score);
  const label = abs + EPS < THRESHOLD.label ? "neutral" : score > 0 ? "good" : "bad";
  const typed = live.every((x) => x.result.typed || x.result.dir === 0) && lead.typed;
  const confidence = abs + EPS >= THRESHOLD.high && typed ? "high" : abs + EPS >= THRESHOLD.label ? "mid" : "low";
  const hold = label === "neutral" && live.some((x) => x.result.hold) && !live.some((x) => x.result.dir !== 0);
  return { score: Number(score.toFixed(3)), label, hold, confidence, lead, count: live.length };
}

export const LABEL_KO = { good: "호재", bad: "악재", neutral: "중립" };
