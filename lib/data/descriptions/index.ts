/**
 * 종목 한 줄 한글 설명. 종목 상세 > 종목정보 탭 맨 위에 쓴다.
 * 사람이 읽고 고칠 수 있게 묶음별 JSON으로 둔다(티커 → 문장). 새 종목을 추가하면 여기에도 한 줄 넣는다.
 * 목록에 없는 종목은 getFallbackDescription()이 업종 정보로 한 문장을 만든다.
 */
import { josa } from "@/lib/text/josa";
import etc from "./etc.json";
import kr from "./kr.json";
import us1 from "./us1.json";
import us2 from "./us2.json";

const DESCRIPTIONS: Record<string, string> = { ...us1, ...us2, ...kr, ...etc };

export function getKoreanDescription(symbol: string): string | null {
  return DESCRIPTIONS[symbol] ?? DESCRIPTIONS[symbol.toUpperCase()] ?? null;
}

const SECTOR_KO: Record<string, string> = {
  Technology: "기술",
  "Financial Services": "금융",
  Healthcare: "헬스케어",
  "Consumer Cyclical": "경기소비재",
  "Consumer Defensive": "필수소비재",
  "Communication Services": "커뮤니케이션 서비스",
  Industrials: "산업재",
  Energy: "에너지",
  Utilities: "유틸리티",
  "Real Estate": "부동산",
  "Basic Materials": "소재",
};

/** 한글 설명이 준비되지 않은 종목: 확실히 아는 것(업종, 운용사)만으로 한 문장 */
export function getFallbackDescription(input: {
  kind: string;
  sector?: string | null;
  industry?: string | null;
  issuer?: string | null;
  category?: string | null;
}): string | null {
  if (input.kind === "etf") {
    if (!input.issuer && !input.category) return null;
    const issuer = input.issuer ? `${josa(input.issuer, "이", "가")} 운용하는 ETF입니다.` : "상장지수펀드(ETF)입니다.";
    return input.category ? `${issuer} 분류: ${input.category}.` : issuer;
  }
  if (input.kind === "stock" && input.sector) {
    const sector = SECTOR_KO[input.sector] ?? input.sector;
    return input.industry ? `${sector} 업종(${input.industry})에 속한 기업입니다.` : `${sector} 업종에 속한 기업입니다.`;
  }
  return null;
}
