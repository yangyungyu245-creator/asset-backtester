import type { FactorRegressionOk } from "@/lib/lab/factor";
import { T_THRESHOLD } from "@/lib/lab/factor";
import { FACTOR_INFO } from "@/components/lab/factors/factorInfo";

const num = (v: number, d = 2) => (Number.isFinite(v) ? `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}` : "–");

/** 요인별 베타 표. |t| < 2 인 행은 흐리게 하고 "통계적으로 구분 안 됨"이라고 적는다. */
export function BetaTable({ result }: { result: FactorRegressionOk }) {
  return (
    <div className="min-w-0">
      <ul className="grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong">
        <li className="hidden grid-cols-[minmax(0,1fr)_72px_72px_72px] gap-3 bg-card-subtle px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.14em] text-secondary sm:grid">
          <span>요인</span>
          <span className="text-right">베타</span>
          <span className="text-right">표준오차</span>
          <span className="text-right">t값</span>
        </li>
        {result.factors.map((f) => {
          const info = FACTOR_INFO[f.key];
          const lean = f.significant ? (f.beta > 0 ? info.plus : info.minus) : "통계적으로 구분 안 됨";
          return (
            <li key={f.key} className="bg-card px-4 py-3.5">
              <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:grid-cols-[minmax(0,1fr)_72px_72px_72px] ${f.significant ? "" : "opacity-45"}`}>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-[14px] font-medium text-primary">
                    {info.name}
                    <span className="text-[11px] font-normal tracking-[0.06em] text-secondary">{info.en}</span>
                  </p>
                  <p className="mt-0.5 text-[12px] text-secondary">{lean}</p>
                </div>
                <p className="text-right text-[15px] font-semibold tabular-nums text-primary">
                  {num(f.beta)}
                  <span className="block text-[11px] font-normal text-secondary sm:hidden">
                    t {num(f.t, 1)} · 오차 {num(f.se)}
                  </span>
                </p>
                <p className="hidden text-right text-[13px] tabular-nums text-secondary sm:block">{num(f.se)}</p>
                <p className="hidden text-right text-[13px] tabular-nums text-secondary sm:block">{num(f.t, 1)}</p>
              </div>
              <p className="mt-2 text-[12px] leading-5 text-secondary">{info.what}</p>
            </li>
          );
        })}
        <li className="bg-card px-4 py-3.5">
          <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:grid-cols-[minmax(0,1fr)_72px_72px_72px] ${result.alpha.significant ? "" : "opacity-45"}`}>
            <div className="min-w-0">
              <p className="flex flex-wrap items-baseline gap-x-2 text-[14px] font-medium text-primary">
                알파
                <span className="text-[11px] font-normal tracking-[0.06em] text-secondary">월 %, 절편</span>
              </p>
              <p className="mt-0.5 text-[12px] text-secondary">{result.alpha.significant ? (result.alpha.monthly > 0 ? "요인으로 설명 안 되는 초과 수익" : "요인으로 설명 안 되는 부족분") : "통계적으로 구분 안 됨 (0과 다르다고 말하기 어려움)"}</p>
            </div>
            <p className="text-right text-[15px] font-semibold tabular-nums text-primary">
              {num(result.alpha.monthly, 3)}
              <span className="block text-[11px] font-normal text-secondary sm:hidden">
                t {num(result.alpha.t, 1)} · 오차 {num(result.alpha.se, 3)}
              </span>
            </p>
            <p className="hidden text-right text-[13px] tabular-nums text-secondary sm:block">{num(result.alpha.se, 3)}</p>
            <p className="hidden text-right text-[13px] tabular-nums text-secondary sm:block">{num(result.alpha.t, 1)}</p>
          </div>
          <p className="mt-2 text-[12px] leading-5 text-secondary">
            위 요인들로 설명하고 남은 월평균 수익. 양수여도 실력의 증거가 아닙니다 — 이 기간에 우연히 좋았거나, 결과를 알고 고른 종목이라 그럴 수 있습니다.
          </p>
        </li>
      </ul>
      <p className="mt-3 text-[11px] leading-5 text-secondary">
        베타는 그 요인이 1% 움직일 때 이 자산이 함께 움직인 정도입니다. t값은 베타를 표준오차로 나눈 값으로, 절댓값이 {T_THRESHOLD} 미만이면 우연히 나온 숫자일
        수 있어 흐리게 표시했습니다. 표준오차는 고전적 OLS 방식이며 변동성 쏠림·자기상관 보정은 하지 않았습니다.
      </p>
    </div>
  );
}
