/**
 * SEC EDGAR 제출 목록과 공시 원문 앞부분 (기획서 §3-2). 키 없음.
 *
 * - User-Agent 는 scripts/fetch_fundamentals.mjs 와 같다(서비스명 + 연락 창구, 개인 이메일 없음).
 * - 초당 6회 이하로 천천히. 요청 수를 센다.
 * - 보도자료(EX-99.x)·본문은 제목과 앞부분만 읽어 분류에 쓰고, 화면에 본문을 옮기지 않는다.
 */
export const SEC_UA = process.env.SEC_USER_AGENT || "firezok.kr data pipeline (https://firezok.kr/board/feedback)";
const GAP_MS = 170;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const secStats = { requests: 0, failures: 0 };
let lastAt = 0;

export async function secGet(url, kind = "json") {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const wait = lastAt + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastAt = Date.now();
    secStats.requests += 1;
    try {
      const res = await fetch(url, { headers: { "User-Agent": SEC_UA, Accept: kind === "json" ? "application/json" : "text/html,*/*" } });
      if (res.ok) return kind === "json" ? await res.json() : await res.text();
      if (res.status === 404) return null;
    } catch {
      /* 다시 시도 */
    }
    await sleep(1500 * (attempt + 1));
  }
  secStats.failures += 1;
  return null;
}

/** 티커 → 10자리 CIK. 실적 파일에 이미 있는 값은 그대로 쓰고, 없는 종목만 SEC 목록에서 찾는다. */
export async function loadCikMap(tickers, known = {}) {
  const map = new Map();
  for (const t of tickers) if (known[t]?.cik) map.set(t, String(known[t].cik).padStart(10, "0"));
  if (tickers.some((t) => !map.has(t))) {
    const list = await secGet("https://www.sec.gov/files/company_tickers.json");
    if (list) {
      const by = new Map(Object.values(list).map((r) => [String(r.ticker).toUpperCase(), String(r.cik_str).padStart(10, "0")]));
      for (const t of tickers) {
        if (map.has(t)) continue;
        const cik = by.get(t.toUpperCase()) ?? by.get(t.toUpperCase().replace("-", "."));
        if (cik) map.set(t, cik);
      }
    }
  }
  return map;
}

export const FORMS_OF_INTEREST = /^(8-K|8-K\/A|6-K|6-K\/A|S-3|S-3ASR|S-3\/A|424B\d|SC 13D|SC 13D\/A|SCHEDULE 13D|SCHEDULE 13D\/A)$/;

function rowsOf(block) {
  const out = [];
  const n = block?.form?.length ?? 0;
  for (let i = 0; i < n; i += 1) {
    out.push({
      form: block.form[i],
      items: String(block.items?.[i] ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      acceptedAt: block.acceptanceDateTime[i],
      filingDate: block.filingDate[i],
      reportDate: block.reportDate?.[i] ?? "",
      accession: block.accessionNumber[i],
      primaryDocument: block.primaryDocument?.[i] ?? "",
    });
  }
  return out;
}

/**
 * 한 회사의 제출 목록. since(YYYY-MM-DD)까지 거슬러 필요한 만큼만 추가 파일을 읽는다(최대 maxExtra개).
 * 채권을 매일 내는 은행 같은 회사는 최근 1,000건이 몇 주치뿐이라 추가 파일이 필요하다.
 */
export async function fetchFilings(cik, { since, maxExtra = 3 } = {}) {
  const sub = await secGet(`https://data.sec.gov/submissions/CIK${cik}.json`);
  if (!sub) return null;
  let rows = rowsOf(sub.filings?.recent);
  const oldest = () => (rows.length ? rows[rows.length - 1].filingDate : "9999");
  let extra = 0;
  for (const f of sub.filings?.files ?? []) {
    if (!since || oldest() <= since || extra >= maxExtra) break;
    if (f.filingTo < since) break;
    const more = await secGet(`https://data.sec.gov/submissions/${f.name}`);
    extra += 1;
    if (more) rows = rows.concat(rowsOf(more));
  }
  return { name: sub.name, sic: sub.sicDescription ?? null, rows, covered: oldest() };
}

export function filingUrl(cik, accession, doc) {
  const dir = `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession.replace(/-/g, "")}`;
  return doc ? `${dir}/${doc}` : `${dir}/${accession}-index.html`;
}

/* ───────── 시각 맞추기 ───────── */

const ET = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** UTC ISO → 미국 동부 날짜·시각 */
export function toEastern(iso) {
  const parts = Object.fromEntries(ET.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute), hhmm: `${parts.hour}:${parts.minute}` };
}

function nextWeekday(date) {
  const d = new Date(`${date}T00:00:00Z`);
  do d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d.toISOString().slice(0, 10);
}

/**
 * 공시 접수 시각 → 그 소식이 반영되는 거래일.
 * 직전 정규장 마감(동부 16:00) 뒤 ~ 당일 마감 전에 접수되면 그 거래일 소식이다.
 * tradingDates: 오름차순 거래일 목록(SPY 가격 날짜). 목록 밖 미래는 다음 평일로 어림한다(휴장 미반영).
 * 반환: { tradingDay, session: "pre"|"regular"|"after"|"closed", eastern }
 */
export function tradingDayOf(acceptedAt, tradingDates) {
  const e = toEastern(acceptedAt);
  const set = tradingDates instanceof Set ? tradingDates : new Set(tradingDates);
  const list = tradingDates instanceof Set ? Array.from(tradingDates) : tradingDates;
  const last = list[list.length - 1];
  const isOpenDay = (d) => (d <= last ? set.has(d) : ![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay()));
  const nextOpen = (d) => {
    if (d < last) {
      const hit = list.find((x) => x > d);
      if (hit) return hit;
    }
    return nextWeekday(d);
  };
  if (!isOpenDay(e.date)) return { tradingDay: nextOpen(e.date), session: "closed", eastern: e };
  if (e.minutes >= 16 * 60) return { tradingDay: nextOpen(e.date), session: "after", eastern: e };
  return { tradingDay: e.date, session: e.minutes < 9 * 60 + 30 ? "pre" : "regular", eastern: e };
}

/* ───────── 원문 앞부분 ───────── */

export function htmlToLines(html) {
  const text = String(html ?? "")
    .replace(/<(script|style|ix:header)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|tr|h\d|li|table|td)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;|&#xa0;/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;|&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
    .replace(/&#8217;|&rsquo;|&#39;|&apos;/g, "'")
    .replace(/&#8212;|&mdash;|&#8211;|&ndash;/g, "—")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/[ \t\r]+/g, " ");
  return text.split("\n").map((s) => s.trim()).filter(Boolean);
}

const NOISE = /^(ex(hibit)?[- ]?99|document|\d+|.*\.html?$|investor(s)? (relations )?contact|media contact|contacts?:?$|for immediate release|news release|press release|source:|page \d+)/i;
const HEADLINE_VERB = /\b(reports?|announces?|declares?|completes?|provides?|appoints?|names?|launch(es)?|acquires?|to acquire|signs?|enters?|receives?|prices?|updates?|results|agreement|approv\w+|expands?|issues?|schedules?|elects?|authoriz\w+|raises?|lowers?|reaffirms?|delivers?|posts?|unveils?|introduces?)\b/i;

/** 보도자료 줄 목록에서 제목 줄과 그 뒤 앞부분(최대 2,000자) */
export function pressHead(lines) {
  let at = -1;
  for (let i = 0; i < Math.min(lines.length, 40); i += 1) {
    const s = lines[i];
    if (s.length < 20 || s.length > 260 || NOISE.test(s) || /@|\(\d{3}\)|\d{3}-\d{3}-\d{4}/.test(s)) continue;
    const letters = s.replace(/[^A-Za-z]/g, "");
    const upper = letters.replace(/[^A-Z]/g, "").length / Math.max(1, letters.length);
    if (HEADLINE_VERB.test(s) || upper > 0.7) {
      at = i;
      break;
    }
  }
  if (at === -1) return { title: null, head: lines.slice(0, 12).join("\n").slice(0, 2000) };
  return { title: lines[at].replace(/\s+/g, " "), head: lines.slice(at + 1, at + 60).join("\n").slice(0, 3500) };
}

/** 8-K 본문에서 "Item X.XX" 뒤의 글(최대 1,500자) */
export function itemSection(lines, item) {
  const re = new RegExp(`^item\\s*${item.replace(".", "\\.")}`, "i");
  const at = lines.findIndex((s) => re.test(s));
  if (at === -1) return null;
  const out = [];
  for (let i = at; i < lines.length && out.join(" ").length < 1500; i += 1) {
    if (i > at && /^item\s*\d\.\d\d/i.test(lines[i])) break;
    if (/^signature/i.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join(" ").replace(/^item\s*\d\.\d\d\.?\s*/i, "").slice(0, 1500);
}

/** 공시 폴더의 문서 목록: [{ type, file, desc }] */
export function parseDocList(headersHtml) {
  const docs = [];
  const re = /&lt;TYPE&gt;([^\s&]+)\s*&lt;SEQUENCE&gt;\d+\s*&lt;FILENAME&gt;([^\s&]+)(?:\s*&lt;DESCRIPTION&gt;([^\n&]*))?/g;
  let m;
  while ((m = re.exec(String(headersHtml ?? "")))) docs.push({ type: m[1], file: m[2], desc: (m[3] ?? "").trim() });
  return docs;
}

/** 6-K 본문에서 표지(주소·체크 표시)를 건너뛴 뒤의 글 */
function afterCover(lines) {
  let at = 0;
  for (let i = 0; i < Math.min(lines.length, 80); i += 1) if (/40-F|101\(b\)\(\d\)/i.test(lines[i])) at = i + 1;
  return lines.slice(at, at + 40).join("\n").slice(0, 2500);
}

/**
 * 공시 한 건의 분류용 글 (요청 2회: 문서 목록 + 문서 하나).
 *  - 8-K·6-K: EX-99.x 보도자료가 있으면 그 제목·앞부분, 없으면 본문의 해당 항목 글(6-K는 표지 뒤).
 *  - 424B·S-3: 표지 앞부분(주식인지 채권인지 가리는 데만 쓴다).
 * 반환: { title, head, from: "ex99"|"body"|"cover"|null, doc }
 */
export async function fetchFilingText(cik, filing) {
  const dir = `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${filing.accession.replace(/-/g, "")}`;
  const docs = parseDocList(await secGet(`${dir}/${filing.accession}-index-headers.html`, "text"));
  const isHtml = (d) => /\.html?$/i.test(d.file);
  const primary = docs.find(isHtml) ?? (filing.primaryDocument ? { file: filing.primaryDocument, desc: "" } : null);
  const grab = async (file) => {
    const html = await secGet(`${dir}/${file}`, "text");
    return html ? htmlToLines(html.slice(0, 400_000)) : null;
  };
  if (/^(424B|S-3)/.test(filing.form)) {
    const lines = primary ? await grab(primary.file) : null;
    return lines ? { title: null, head: lines.slice(0, 60).join("\n").slice(0, 3000), from: "cover", doc: primary.file } : { title: null, head: null, from: null, doc: null };
  }
  const exhibit = docs.find((d) => /^EX-99/.test(d.type) && isHtml(d));
  if (exhibit) {
    const lines = await grab(exhibit.file);
    if (lines) return { ...pressHead(lines), from: "ex99", doc: exhibit.file };
  }
  if (primary) {
    const lines = await grab(primary.file);
    if (lines) {
      if (/^6-K/.test(filing.form)) {
        const desc = /^(form )?6-k/i.test(primary.desc) ? null : primary.desc || null;
        return { title: desc, head: afterCover(lines), from: "body", doc: primary.file };
      }
      const texts = filing.items.filter((i) => i !== "9.01").map((i) => itemSection(lines, i)).filter(Boolean);
      if (texts.length) return { title: null, head: texts.join(" ").slice(0, 2500), from: "body", doc: primary.file };
    }
  }
  return { title: null, head: null, from: null, doc: null };
}
