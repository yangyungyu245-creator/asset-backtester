"use client";

import { useEffect, useState } from "react";
import { AdSlot } from "@/components/seo/AdSlot";

/**
 * 계산 대기 화면. 광고가 켜져 있으면 광고 노출 시간을 위해 5초, 아니면 1.8초만 기다린다
 * (보여줄 광고도 없는데 사용자를 세워두는 건 손해).
 */
export const ANALYZING_MS = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ? 5000 : 1800;

const STAGES = ["가격 데이터를 불러오는 중", "배당 재투자를 반영하는 중", "환율을 적용하는 중", "시장 지수와 비교하는 중", "결과를 정리하는 중"];

export function AnalyzingScreen({ slow = false }: { slow?: boolean }) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const step = Math.max(300, ANALYZING_MS / STAGES.length);
    const t = window.setInterval(() => setStage((s) => Math.min(STAGES.length - 1, s + 1)), step);
    return () => window.clearInterval(t);
  }, []);

  return (
    <section className="mx-auto grid min-h-[60vh] max-w-xl content-center gap-10 py-16 text-center">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Backtesting</p>
        <h1 className="mt-4 text-[30px] font-medium tracking-[-0.035em] text-primary sm:text-[38px]">
          과거 데이터로 돌려보는 중
        </h1>
        <div className="mx-auto mt-8 h-[3px] w-full max-w-xs overflow-hidden rounded-full bg-border-strong">
          <div
            className="h-full rounded-full bg-primary"
            style={{ animation: `fl-progress ${ANALYZING_MS}ms cubic-bezier(0.3, 0.6, 0.2, 1) forwards` }}
          />
        </div>
        <p key={stage} className="rise mt-5 text-[14px] text-secondary" aria-live="polite">
          {slow ? "계산이 조금 더 걸리고 있어요" : STAGES[stage]}
        </p>
      </div>
      <AdSlot />
      <style>{`@keyframes fl-progress { from { width: 4%; } to { width: 100%; } }`}</style>
    </section>
  );
}
