// Kenneth R. French Data Library에서 월별 Fama/French 5요인(2x3)과 모멘텀 요인을 받아
// public/data/_factors.json 으로 저장한다.
//
//   node scripts/fetch_factors.mjs
//
// 출처: https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html
//   (페이지 표기: "Copyright Eugene F. Fama and Kenneth R. French" — 별도 이용 약관·라이선스 문구는 없음. 2026-12-01 확인)
// 단위: 원본 그대로 "월 수익률, 퍼센트(%)". 예) 1.23 = 한 달에 +1.23%.
// zip 해제는 Node 내장 zlib 만 쓴다(중앙 디렉터리 → 로컬 헤더 → raw deflate).

import { writeFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import path from "node:path";

const BASE = "https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/";
const FF5_ZIP = "F-F_Research_Data_5_Factors_2x3_CSV.zip";
const MOM_ZIP = "F-F_Momentum_Factor_CSV.zip";
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "data", "_factors.json");

async function download(name) {
  const res = await fetch(BASE + name, { headers: { "User-Agent": "Mozilla/5.0 (data fetch script)" } });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** zip 안의 첫 번째 파일을 문자열로 푼다 (저장(0) 또는 deflate(8)만 지원) */
function unzipFirst(buf) {
  // End of Central Directory: 서명 0x06054b50, 파일 끝에서부터 찾는다
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("zip: 중앙 디렉터리 끝(EOCD)을 찾지 못했습니다");
  const cdOffset = buf.readUInt32LE(eocd + 16);
  if (buf.readUInt32LE(cdOffset) !== 0x02014b50) throw new Error("zip: 중앙 디렉터리 서명이 다릅니다");
  const method = buf.readUInt16LE(cdOffset + 10);
  const compSize = buf.readUInt32LE(cdOffset + 20);
  const uncompSize = buf.readUInt32LE(cdOffset + 24);
  const nameLen = buf.readUInt16LE(cdOffset + 28);
  const fileName = buf.toString("utf8", cdOffset + 46, cdOffset + 46 + nameLen);
  const localOffset = buf.readUInt32LE(cdOffset + 42);
  if (buf.readUInt32LE(localOffset) !== 0x04034b50) throw new Error("zip: 로컬 헤더 서명이 다릅니다");
  const lNameLen = buf.readUInt16LE(localOffset + 26);
  const lExtraLen = buf.readUInt16LE(localOffset + 28);
  const dataStart = localOffset + 30 + lNameLen + lExtraLen;
  const raw = buf.subarray(dataStart, dataStart + compSize);
  let out;
  if (method === 0) out = raw;
  else if (method === 8) out = inflateRawSync(raw);
  else throw new Error(`zip: 지원하지 않는 압축 방식 ${method}`);
  if (out.length !== uncompSize) throw new Error(`zip: 풀린 크기 불일치 ${out.length} != ${uncompSize}`);
  return { fileName, text: out.toString("latin1") };
}

/**
 * French CSV의 "월별" 구간만 읽는다. 파일은 설명문 → 헤더 줄 → YYYYMM 행들 → 빈 줄 → 연간 표 순서다.
 * 첫 YYYYMM(6자리) 행 블록만 취하고, 그 바로 앞 줄을 헤더로 본다.
 */
function parseMonthly(text) {
  const lines = text.split(/\r?\n/);
  let header = null;
  const rows = [];
  let started = false;
  for (let i = 0; i < lines.length; i += 1) {
    const m = /^\s*(\d{6})\s*,(.*)$/.exec(lines[i]);
    if (m) {
      if (!started) {
        started = true;
        header = lines[i - 1].split(",").map((s) => s.trim());
      }
      const month = `${m[1].slice(0, 4)}-${m[1].slice(4, 6)}`;
      const values = m[2].split(",").map((s) => Number(s.trim()));
      rows.push({ month, values });
    } else if (started) {
      break; // 월별 블록 끝 (뒤는 연간 표)
    }
  }
  if (!header || rows.length === 0) throw new Error("CSV: 월별 구간을 찾지 못했습니다");
  return { header: header.slice(1), rows, preamble: lines.slice(0, 4).join(" ").replace(/\s+/g, " ").trim() };
}

const isMissing = (v) => !Number.isFinite(v) || v <= -99; // French 파일의 결측 표시는 -99.99 / -999

const [ff5Zip, momZip] = await Promise.all([download(FF5_ZIP), download(MOM_ZIP)]);
const ff5File = unzipFirst(ff5Zip);
const momFile = unzipFirst(momZip);
const ff5 = parseMonthly(ff5File.text);
const mom = parseMonthly(momFile.text);

const want = ["Mkt-RF", "SMB", "HML", "RMW", "CMA", "RF"];
const idx = want.map((name) => {
  const k = ff5.header.indexOf(name);
  if (k < 0) throw new Error(`5요인 파일에 ${name} 열이 없습니다: ${ff5.header.join("|")}`);
  return k;
});
if (!/^mom/i.test(mom.header[0] || "")) throw new Error(`모멘텀 파일 헤더가 예상과 다릅니다: ${mom.header.join("|")}`);

const momByMonth = new Map(mom.rows.map((r) => [r.month, r.values[0]]));
const rows = [];
for (const r of ff5.rows) {
  const v = idx.map((k) => r.values[k]);
  if (v.some(isMissing)) continue;
  const mm = momByMonth.get(r.month);
  // 열 순서: month, Mkt-RF, SMB, HML, RMW, CMA, MOM, RF
  rows.push([r.month, v[0], v[1], v[2], v[3], v[4], mm === undefined || isMissing(mm) ? null : mm, v[5]]);
}

// 월이 한 달씩 빠짐없이 이어지는지 확인
for (let i = 1; i < rows.length; i += 1) {
  const [y0, m0] = rows[i - 1][0].split("-").map(Number);
  const [y1, m1] = rows[i][0].split("-").map(Number);
  if (y1 * 12 + m1 !== y0 * 12 + m0 + 1) throw new Error(`월이 이어지지 않습니다: ${rows[i - 1][0]} → ${rows[i][0]}`);
}

const out = {
  source: "Kenneth R. French Data Library",
  source_url: "https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html",
  copyright: "Copyright Eugene F. Fama and Kenneth R. French",
  files: [
    { name: FF5_ZIP, inner: ff5File.fileName, note: ff5.preamble },
    { name: MOM_ZIP, inner: momFile.fileName, note: mom.preamble },
  ],
  market: "미국 (NYSE·AMEX·NASDAQ 상장 주식, 달러 수익률)",
  frequency: "monthly",
  unit: "percent", // 1.23 = 한 달 +1.23%. 소수(0.0123)가 아니다.
  columns: ["month", "MKT_RF", "SMB", "HML", "RMW", "CMA", "MOM", "RF"],
  start_month: rows[0][0],
  end_month: rows[rows.length - 1][0],
  fetched_at: new Date().toISOString().slice(0, 10),
  rows,
};
writeFileSync(OUT, JSON.stringify(out));
console.log(`저장: ${OUT}`);
console.log(`  5요인 파일 ${ff5File.fileName} (${ff5.rows.length}개월), 모멘텀 파일 ${momFile.fileName} (${mom.rows.length}개월)`);
console.log(`  기간 ${out.start_month} ~ ${out.end_month}, ${rows.length}개월, 모멘텀 결측 ${rows.filter((r) => r[6] === null).length}개월`);
console.log(`  첫 행 ${JSON.stringify(rows[0])}`);
console.log(`  끝 행 ${JSON.stringify(rows[rows.length - 1])}`);
console.log(`  설명: ${ff5.preamble}`);
