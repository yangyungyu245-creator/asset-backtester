import type { CatalystCard } from "./types";

/**
 * 딱지 표시를 껐을 때 카드에서 판정에 관한 것을 전부 지운다:
 * 호재·악재·중립 딱지, 판단 보류, 근거 문장, "시장 반응은 반대", 판정을 언급하는 단서 문장.
 * 남는 것은 숫자와 공시 사실(접수 시각·양식·항목, 공시 없음/미연결/정기 공시)뿐이다.
 */
export function hideLabels<T extends CatalystCard>(card: T): T {
  const judged = card.status === "labeled" || card.status === "hold";
  return {
    ...card,
    status: judged ? "filed" : card.status,
    label: null,
    hold: false,
    confidence: null,
    score: null,
    reason: null,
    contrary: null,
    caveat: card.plain?.caveat ?? (card.sources.length ? "공시 원문을 직접 확인해 주세요." : card.caveat),
  };
}
