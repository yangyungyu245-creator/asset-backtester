/**
 * 데이터에 따라 달라지는 해석 문장.
 * 숫자만 바꾼 복사 페이지로 보이지 않게, 종목마다 다른 사실을 골라 문장으로 만든다.
 * 추천·매수 권유 표현은 쓰지 않는다(정보 제공 범위).
 */
import {
  basisLabel,
  benchmarkFor,
  benchmarkLabel,
  drop,
  durationText,
  isForeign,
  josa,
  koDate,
  longestPeriod,
  pct,
  pp,
  shortName,
  won,
  type Period,
  type SeoTicker,
} from "@/lib/seo/data";

export type Faq = { q: string; a: string };

export function headlineFacts(t: SeoTicker): string[] {
  const out: string[] = [];
  const name = shortName(t);
  const lp = longestPeriod(t);
  if (!lp) return out;
  const m = t.periods[lp]!;

  out.push(
    `${josa(name, "은", "는")} 최근 ${lp}년(${koDate(m.start)}~${koDate(t.dataEnd)}) 동안 ${pct(m.total, 0)}, 연평균 ${pct(m.cagr)} 움직였습니다.`,
  );

  const bench = benchmarkFor(t);
  const bm = bench?.periods[lp];
  if (bench && bm) {
    const diff = m.cagr - bm.cagr;
    if (Math.abs(diff) < 0.005) {
      out.push(`같은 기간 ${josa(benchmarkLabel(bench), "과", "와")} 연평균 수익률이 거의 같았습니다(${pct(bm.cagr)}).`);
    } else if (diff > 0) {
      out.push(`같은 기간 ${benchmarkLabel(bench)}보다 연 ${pp(diff)} 앞섰습니다(시장 ${pct(bm.cagr)}).`);
    } else {
      out.push(`같은 기간 ${benchmarkLabel(bench)}보다 연 ${pp(diff)} 뒤처졌습니다(시장 ${pct(bm.cagr)}).`);
    }
  }

  if (m.mdd <= -0.5) {
    out.push(`이 기간 고점 대비 최대 ${drop(m.mdd)}까지 떨어진 적이 있습니다. 절반 이상 빠지는 구간을 버텨야 했던 셈입니다.`);
  } else if (m.mdd <= -0.3) {
    out.push(`이 기간 최대 낙폭은 ${drop(m.mdd)}였습니다.`);
  } else {
    out.push(`이 기간 최대 낙폭은 ${drop(m.mdd)}로 비교적 얕았습니다.`);
  }

  if (m.dca != null) {
    if (m.dca > m.total) {
      out.push(
        `같은 ${lp}년 동안 매달 나눠 샀다면(적립식) 원금 대비 ${pct(m.dca, 0)}로, 처음에 한 번에 산 경우(${pct(m.total, 0)})보다 나았습니다. 초반에 가격이 내려갔다가 나중에 오른 구간이 있었다는 뜻입니다.`,
      );
    } else {
      out.push(
        `매달 나눠 샀다면(적립식) 원금 대비 ${pct(m.dca, 0)}였습니다. 꾸준히 오른 종목은 처음에 한 번에 산 쪽(${pct(m.total, 0)})이 더 유리합니다.`,
      );
    }
  }

  if (isForeign(t) && m.totalKrw != null) {
    const fxEffect = m.totalKrw - m.total;
    const cur = t.currency === "USD" ? "달러" : "엔화";
    if (Math.abs(fxEffect) > 0.03) {
      out.push(
        `원화로 환산하면 ${pct(m.totalKrw, 0)}입니다. ${cur} 환율 변화가 수익률을 ${fxEffect > 0 ? "끌어올렸습니다" : "깎아먹었습니다"}.`,
      );
    }
  }
  return out;
}

export function yearlyFacts(t: SeoTicker): string[] {
  const full = t.yearly.filter(([y]) => y !== t.ytdYear);
  if (full.length < 3) return [];
  const best = full.reduce((a, b) => (b[1] > a[1] ? b : a));
  const worst = full.reduce((a, b) => (b[1] < a[1] ? b : a));
  const recent = full.slice(-10);
  const up = recent.filter(([, r]) => r > 0).length;
  const out = [
    `가장 좋았던 해는 ${best[0]}년(${pct(best[1], 0)}), 가장 나빴던 해는 ${worst[0]}년(${pct(worst[1], 0)})입니다.`,
    `최근 ${recent.length}개 연도 중 ${up}개 연도에 올랐습니다.`,
  ];
  const ytd = t.yearly.find(([y]) => y === t.ytdYear);
  if (ytd) out.push(`올해(${t.ytdYear}년) 들어 ${koDate(t.dataEnd)}까지는 ${pct(ytd[1])}입니다.`);
  return out;
}

export function drawdownFact(t: SeoTicker): string {
  const a = t.allTime;
  const base = `데이터가 있는 전체 기간(${t.dataStart.slice(0, 4)}년~) 중 최대 낙폭은 ${koDate(a.mddPeak)} 고점에서 ${koDate(a.mddTrough)}까지 ${drop(a.mdd)}입니다.`;
  if (a.recoveryDays == null) return `${base} 아직 그 고점을 회복하지 못했습니다.`;
  return `${base} 바닥에서 이전 고점을 되찾기까지 ${durationText(a.recoveryDays)}이 걸렸습니다.`;
}

export function faqs(t: SeoTicker): Faq[] {
  const name = shortName(t);
  const lp = longestPeriod(t);
  const out: Faq[] = [];
  if (!lp) return out;
  const m = t.periods[lp]!;
  const principal = 10_000_000;

  // 해외 종목은 기준이 둘이다. 위 타일·표·홈 화면은 거래 통화 기준, 여기서는 원화 환산도 함께 적는다.
  // 숫자마다 어느 기준인지 바로 옆에 적어, 서로 다른 숫자로 보이지 않게 한다.
  const basis = basisLabel(t);
  const lumpKrw = isForeign(t) ? m.totalKrw : null;
  out.push({
    q: `${name} ${lp}년 전에 1,000만 원을 넣었다면 지금 얼마일까요?`,
    a:
      lumpKrw != null
        ? `${koDate(m.start)}에 1,000만 원어치를 샀다면 ${koDate(t.dataEnd)} 기준으로, ${basis} 수익률 ${pct(m.total, 0)}를 그대로 적용하면 약 ${won(
            principal * (1 + m.total),
          )}이고 그동안의 환율 변화까지 반영하면(원화 환산 기준 ${pct(lumpKrw, 0)}) 약 ${won(principal * (1 + lumpKrw))}입니다. 배당은 재투자한 것으로 계산했고 세금·수수료는 빼지 않았습니다.`
        : `${koDate(m.start)}에 1,000만 원어치를 샀다면 ${koDate(t.dataEnd)} 기준 약 ${won(principal * (1 + m.total))}입니다(수익률 ${pct(
            m.total,
            0,
          )}, ${basis}). 배당은 재투자한 것으로 계산했고 세금·수수료는 빼지 않았습니다.`,
  });

  if (m.dca != null && m.dcaMonths) {
    const monthly = 500_000;
    const invested = monthly * m.dcaMonths;
    const dcaKrw = isForeign(t) ? m.dcaKrw : null;
    const rule = "매달 마지막 거래일 종가에 샀다고 가정했고, 위 적립식 계산기와 같은 계산입니다.";
    out.push({
      q: `${name}에 매달 50만 원씩 ${lp}년 적립식으로 투자했다면?`,
      a:
        dcaKrw != null
          ? `${m.dcaMonths}번에 걸쳐 원금 ${won(invested)}을 넣은 경우입니다. ${basis} 수익률은 원금 대비 ${pct(m.dca, 0)}이고, 매달 같은 원화 금액을 그날 환율로 바꿔 샀다면 원화 환산 기준 ${pct(
              dcaKrw,
              0,
            )}로 약 ${won(invested * (1 + dcaKrw))}이 됐습니다. ${rule}`
          : `${m.dcaMonths}번에 걸쳐 원금 ${won(invested)}을 넣어 약 ${won(invested * (1 + m.dca))}이 됐습니다(원금 대비 ${pct(m.dca, 0)}, ${basis}). ${rule}`,
    });
  }

  const p1 = t.periods[1];
  out.push({
    q: `${name}의 최대 낙폭(MDD)은 얼마인가요?`,
    a: `${drawdownFact(t)}${p1 ? ` 최근 1년 기준 최대 낙폭은 ${drop(p1.mdd)}입니다.` : ""}`,
  });

  return out;
}

export function compareFacts(a: SeoTicker, b: SeoTicker, p: Period, corr: number | null, aWin: number | null): string[] {
  const ma = a.periods[p];
  const mb = b.periods[p];
  if (!ma || !mb) return [];
  const na = shortName(a);
  const nb = shortName(b);
  const out: string[] = [];
  const [win, lose, mw, ml] = ma.cagr >= mb.cagr ? [na, nb, ma, mb] : [nb, na, mb, ma];
  out.push(
    `최근 ${p}년 연평균 수익률은 ${josa(win, "이", "가")} ${pct(mw.cagr)}로 ${lose}(${pct(ml.cagr)})보다 연 ${pp(mw.cagr - ml.cagr)} 높았습니다.`,
  );
  const [safe, risky] = ma.mdd >= mb.mdd ? [na, nb] : [nb, na];
  out.push(`최대 낙폭은 ${na} ${drop(ma.mdd)}, ${nb} ${drop(mb.mdd)}로 ${josa(safe, "이", "가")} 덜 빠졌습니다. ${risky} 쪽이 더 큰 하락을 견뎌야 했습니다.`);
  if (ma.vol != null && mb.vol != null) {
    const ra = ma.cagr / ma.vol;
    const rb = mb.cagr / mb.vol;
    const better = ra >= rb ? na : nb;
    out.push(`변동성 1단위당 수익(수익률 ÷ 변동성)은 ${josa(better, "이", "가")} 더 좋았습니다(${na} ${ra.toFixed(2)}, ${nb} ${rb.toFixed(2)}).`);
  }
  if (corr != null) {
    const desc = corr > 0.8 ? "거의 같은 방향으로 움직입니다. 둘을 같이 담아도 분산 효과는 작습니다" : corr > 0.5 ? "대체로 같은 방향으로 움직입니다" : corr > 0.2 ? "같이 움직이는 정도가 약합니다. 함께 담으면 분산 효과가 있습니다" : "거의 따로 움직입니다. 분산 효과가 큰 조합입니다";
    out.push(`월간 수익률 상관계수는 ${josa(corr.toFixed(2), "으로", "로")}, ${desc}.`);
  }
  if (aWin != null) {
    out.push(`아무 달에나 사서 1년 들고 있었을 때 ${josa(na, "이", "가")} 이긴 비율은 ${Math.round(aWin * 100)}%, ${josa(nb, "이", "가")} 이긴 비율은 ${Math.round((1 - aWin) * 100)}%입니다.`);
  }
  if (a.currency !== b.currency) {
    out.push(`두 종목은 거래 통화가 다릅니다(${a.currency}, ${b.currency}). 위 수익률은 각자의 통화 기준이며 환율 효과는 빠져 있습니다.`);
  }
  return out;
}
