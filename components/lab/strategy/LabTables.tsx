import type { ReactNode } from "react";
import type { RobustnessReport, Warning } from "@/lib/lab/robustness";
import type { Summary } from "@/lib/lab/strategy";

/* ───────── 표기 ───────── */

export function pct(v: number, digits = 1): string {
  return `${(v * 100).toFixed(digits)}%`;
}

export function signedPct(v: number, digits = 1): string {
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(digits)}%`;
}

function signedPp(v: number): string {
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(1)}%p`;
}

function signedNum(v: number): string {
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)}`;
}

function tone(v: number): string {
  if (Math.abs(v) < 1e-9) return "text-primary";
  return v > 0 ? "text-up" : "text-down";
}

function duration(days: number): string {
  if (days < 60) return `${days}일`;
  const months = Math.round(days / 30.44);
  if (months < 24) return `${months}개월`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y}년 ${m}개월` : `${y}년`;
}

const TH = "px-3 py-2.5 text-right text-[11px] font-medium text-secondary whitespace-nowrap";
const TD = "px-3 py-2.5 text-right text-[13px] tabular-nums whitespace-nowrap";

function Scroll({ children, minWidth }: { children: ReactNode; minWidth: number }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full border-collapse" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

/* ───────── 경고 상자 ───────── */

export function WarningBox({ warnings }: { warnings: Warning[] }) {
  const warns = warnings.filter((w) => w.level === "warn");
  const notes = warnings.filter((w) => w.level === "note");
  return (
    <section className="grid gap-3" aria-live="polite">
      {warns.length > 0 ? (
        <div className="rounded-none border border-brand/40 bg-brand-bg p-5 sm:p-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-brand">Check · 경고 {warns.length}건</p>
          <ul className="mt-4 grid gap-4">
            {warns.map((w) => (
              <li key={w.id} className="min-w-0">
                <p className="text-[15px] font-semibold text-primary">{w.title}</p>
                <p className="mt-1 text-[13px] leading-6 text-secondary">{w.body}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {notes.length > 0 ? (
        <div className="rounded-none border border-border-strong bg-card p-5 sm:p-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">Note · 읽을 때 알아 둘 점</p>
          <ul className="mt-4 grid gap-4">
            {notes.map((w) => (
              <li key={w.id} className="min-w-0">
                <p className="text-[15px] font-medium text-primary">{w.title}</p>
                <p className="mt-1 text-[13px] leading-6 text-secondary">{w.body}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

/* ───────── 지표 표 ───────── */

type MetricRow = {
  label: string;
  hint: string;
  cell: (s: Summary) => ReactNode;
  diff?: (s: Summary, b: Summary) => ReactNode;
};

const METRIC_ROWS: MetricRow[] = [
  {
    label: "연환산 수익률",
    hint: "해마다 같은 비율로 불었다고 볼 때의 연 수익률(CAGR)",
    cell: (s) => <span className={tone(s.cagr)}>{signedPct(s.cagr, 2)}</span>,
    diff: (s, b) => <span className={tone(s.cagr - b.cagr)}>{signedPp(s.cagr - b.cagr)}</span>,
  },
  {
    label: "총 수익",
    hint: "시작 1이 끝에 몇 배가 되었는지",
    cell: (s) => <span className="text-primary">{(1 + s.totalReturn).toFixed(2)}배</span>,
  },
  {
    label: "변동성",
    hint: "하루 수익률이 흔들린 정도를 1년 단위로 환산한 값",
    cell: (s) => <span className="text-primary">{pct(s.volatility)}</span>,
    diff: (s, b) => <span className="text-primary">{signedPp(s.volatility - b.volatility)}</span>,
  },
  {
    label: "샤프",
    hint: "수익 ÷ 변동성. 흔들림 한 단위당 번 수익. 무위험 수익률은 0으로 가정",
    cell: (s) => <span className="text-primary">{s.sharpe.toFixed(2)}</span>,
    diff: (s, b) => <span className="text-primary">{signedNum(s.sharpe - b.sharpe)}</span>,
  },
  {
    label: "최대 낙폭",
    hint: "고점에서 가장 깊이 떨어진 폭(MDD)",
    cell: (s) => <span className="text-down">{pct(s.maxDrawdown)}</span>,
    diff: (s, b) => <span className="text-primary">{signedPp(s.maxDrawdown - b.maxDrawdown)}</span>,
  },
  {
    label: "최장 손실 기간",
    hint: "전고점을 다시 넘기까지 가장 오래 걸린 기간",
    cell: (s) => (
      <span className="text-primary">
        {duration(s.longestUnderwaterDays)}
        {s.underwaterOngoing ? " (진행 중)" : ""}
      </span>
    ),
  },
  {
    label: "거래 횟수",
    hint: "처음 한 번 사는 것을 뺀 매매 횟수",
    cell: (s) => <span className="text-primary">{s.tradeCount}번</span>,
  },
  {
    label: "회전율 (연)",
    hint: "한 해에 자산의 몇 %를 갈아탔는지. 100% = 전부 한 번",
    cell: (s) => <span className="text-primary">{pct(s.annualTurnover, 0)}</span>,
  },
  {
    label: "현금 보유 비율",
    hint: "전체 기간 중 현금으로 있던 비율(일수 기준)",
    cell: (s) => <span className="text-primary">{pct(Math.max(0, s.cashRatio), 0)}</span>,
  },
];

export function MetricsTable({ strategy, noCost, benchmark, costPct }: { strategy: Summary; noCost: Summary; benchmark: Summary; costPct: number }) {
  return (
    <Scroll minWidth={560}>
      <thead>
        <tr className="border-b border-border">
          <th className={`${TH} text-left`}>지표</th>
          <th className={TH}>전략 (비용 {costPct}%)</th>
          <th className={TH}>전략 (비용 0)</th>
          <th className={TH}>매수 후 보유</th>
          <th className={TH}>전략 − 보유</th>
        </tr>
      </thead>
      <tbody>
        {METRIC_ROWS.map((r) => (
          <tr key={r.label} className="border-b border-border last:border-b-0">
            <td className="px-3 py-2.5 text-left">
              <p className="text-[13px] font-medium text-primary">{r.label}</p>
              <p className="mt-0.5 max-w-[220px] whitespace-normal text-[11px] leading-4 text-secondary">{r.hint}</p>
            </td>
            <td className={`${TD} font-semibold`}>{r.cell(strategy)}</td>
            <td className={TD}>{r.cell(noCost)}</td>
            <td className={TD}>{r.cell(benchmark)}</td>
            <td className={TD}>{r.diff ? r.diff(strategy, benchmark) : <span className="text-secondary">—</span>}</td>
          </tr>
        ))}
      </tbody>
    </Scroll>
  );
}

/* ───────── 표본 내/외 ───────── */

export function SplitTable({ report }: { report: RobustnessReport }) {
  const o = report.oos;
  const rows: { label: string; cells: [ReactNode, ReactNode, ReactNode, ReactNode] }[] = [
    {
      label: "연환산 수익률",
      cells: [
        <span key="a" className={tone(o.inSample.cagr)}>{signedPct(o.inSample.cagr)}</span>,
        <span key="b" className={tone(o.benchmarkIn.cagr)}>{signedPct(o.benchmarkIn.cagr)}</span>,
        <span key="c" className={tone(o.outSample.cagr)}>{signedPct(o.outSample.cagr)}</span>,
        <span key="d" className={tone(o.benchmarkOut.cagr)}>{signedPct(o.benchmarkOut.cagr)}</span>,
      ],
    },
    {
      label: "샤프 (무위험 0 가정)",
      cells: [o.inSample.sharpe.toFixed(2), o.benchmarkIn.sharpe.toFixed(2), o.outSample.sharpe.toFixed(2), o.benchmarkOut.sharpe.toFixed(2)],
    },
    {
      label: "최대 낙폭",
      cells: [
        <span key="a" className="text-down">{pct(o.inSample.maxDrawdown)}</span>,
        <span key="b" className="text-down">{pct(o.benchmarkIn.maxDrawdown)}</span>,
        <span key="c" className="text-down">{pct(o.outSample.maxDrawdown)}</span>,
        <span key="d" className="text-down">{pct(o.benchmarkOut.maxDrawdown)}</span>,
      ],
    },
    {
      label: "거래 횟수",
      cells: [`${o.inSample.tradeCount}번`, "—", `${o.outSample.tradeCount}번`, "—"],
    },
  ];
  return (
    <Scroll minWidth={520}>
      <thead>
        <tr className="border-b border-border">
          <th className={`${TH} text-left`} rowSpan={2}>
            N={o.chosenMonths}개월
          </th>
          <th className={`${TH} text-center`} colSpan={2}>
            표본 내 · {o.inSample.startDate.slice(0, 7)} ~ {o.inSample.endDate.slice(0, 7)}
          </th>
          <th className={`${TH} bg-card-subtle text-center`} colSpan={2}>
            표본 외 · {o.outSample.startDate.slice(0, 7)} ~ {o.outSample.endDate.slice(0, 7)}
          </th>
        </tr>
        <tr className="border-b border-border">
          <th className={TH}>전략</th>
          <th className={TH}>보유</th>
          <th className={`${TH} bg-card-subtle`}>전략</th>
          <th className={`${TH} bg-card-subtle`}>보유</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-b border-border last:border-b-0">
            <td className="px-3 py-2.5 text-left text-[13px] font-medium text-primary">{r.label}</td>
            <td className={`${TD} font-semibold text-primary`}>{r.cells[0]}</td>
            <td className={`${TD} text-primary`}>{r.cells[1]}</td>
            <td className={`${TD} bg-card-subtle font-semibold text-primary`}>{r.cells[2]}</td>
            <td className={`${TD} bg-card-subtle text-primary`}>{r.cells[3]}</td>
          </tr>
        ))}
      </tbody>
    </Scroll>
  );
}

/* ───────── 민감도 표 ───────── */

export function SensitivityTable({ report, userMonths }: { report: RobustnessReport; userMonths: number }) {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < report.rows.length; i += 1) {
    lo = Math.min(lo, report.rows[i].full.sharpe);
    hi = Math.max(hi, report.rows[i].full.sharpe);
  }
  const floor = Math.min(0, lo);
  return (
    <Scroll minWidth={640}>
      <thead>
        <tr className="border-b border-border">
          <th className={`${TH} text-left`}>N (개월)</th>
          <th className={TH}>연환산</th>
          <th className={TH}>최대 낙폭</th>
          <th className={TH}>거래</th>
          <th className={`${TH} text-left`}>샤프 (전체)</th>
          <th className={TH}>표본 내 샤프</th>
          <th className={`${TH} bg-card-subtle`}>표본 외 샤프</th>
        </tr>
      </thead>
      <tbody>
        {report.rows.map((r) => {
          const mine = r.months === userMonths;
          const picked = r.months === report.oos.chosenMonths;
          const width = hi - floor > 1e-9 ? Math.max(3, ((r.full.sharpe - floor) / (hi - floor)) * 100) : 3;
          return (
            <tr key={r.months} className="border-b border-border last:border-b-0">
              <td className="px-3 py-2.5 text-left text-[13px] tabular-nums text-primary">
                <span className={mine ? "font-semibold" : ""}>{r.months}</span>
                {mine ? <span className="ml-2 rounded-full border border-border-strong px-2 py-0.5 text-[10px] text-primary">지금 설정</span> : null}
                {picked ? <span className="ml-2 rounded-full border border-border-strong px-2 py-0.5 text-[10px] text-secondary">표본 내 1등</span> : null}
              </td>
              <td className={`${TD} ${tone(r.full.cagr)}`}>{signedPct(r.full.cagr)}</td>
              <td className={`${TD} text-down`}>{pct(r.full.maxDrawdown)}</td>
              <td className={`${TD} text-primary`}>{r.full.tradeCount}</td>
              <td className="px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-9 shrink-0 text-right text-[13px] tabular-nums text-primary">{r.full.sharpe.toFixed(2)}</span>
                  <span className="h-1.5 min-w-[60px] flex-1 overflow-hidden rounded-full bg-card-subtle">
                    <span className={`block h-full rounded-full ${mine ? "bg-primary" : "bg-border"}`} style={{ width: `${width}%` }} />
                  </span>
                </div>
              </td>
              <td className={`${TD} text-primary`}>{r.inSample.sharpe.toFixed(2)}</td>
              <td className={`${TD} bg-card-subtle text-primary`}>{r.outSample.sharpe.toFixed(2)}</td>
            </tr>
          );
        })}
        <tr>
          <td className="px-3 py-2.5 text-left text-[13px] text-secondary">매수 후 보유</td>
          <td className={`${TD} ${tone(report.benchmark.full.cagr)}`}>{signedPct(report.benchmark.full.cagr)}</td>
          <td className={`${TD} text-down`}>{pct(report.benchmark.full.maxDrawdown)}</td>
          <td className={`${TD} text-secondary`}>0</td>
          <td className="px-3 py-2.5">
            <span className="inline-block w-9 text-right text-[13px] tabular-nums text-secondary">{report.benchmark.full.sharpe.toFixed(2)}</span>
          </td>
          <td className={`${TD} text-secondary`}>{report.benchmark.inSample.sharpe.toFixed(2)}</td>
          <td className={`${TD} bg-card-subtle text-secondary`}>{report.benchmark.outSample.sharpe.toFixed(2)}</td>
        </tr>
      </tbody>
    </Scroll>
  );
}

/* ───────── 시도 횟수 보정 ───────── */

export function LuckCard({ report }: { report: RobustnessReport }) {
  const l = report.luck;
  const edge = l.bestSharpe - l.benchmarkSharpe;
  const max = Math.max(l.bestSharpe, l.benchmarkSharpe, l.nullHurdle, 0.01) * 1.1;
  const bars = [
    { label: `가장 좋았던 N=${report.peak.bestMonths}개월`, v: l.bestSharpe, strong: true },
    { label: "매수 후 보유", v: l.benchmarkSharpe, strong: false },
    { label: `운으로 기대되는 최고값 (${l.trials}번 시도)`, v: l.nullHurdle, strong: false },
  ];
  return (
    <div className="grid gap-5">
      <div className="grid gap-3">
        {bars.map((b) => (
          <div key={b.label} className="grid grid-cols-[minmax(0,1fr)_48px] items-center gap-3">
            <div className="min-w-0">
              <p className="truncate text-[12px] text-secondary">{b.label}</p>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-card-subtle">
                <div className={`h-full rounded-full ${b.strong ? "bg-primary" : "bg-border"}`} style={{ width: `${Math.max(2, (Math.max(0, b.v) / max) * 100)}%` }} />
              </div>
            </div>
            <p className="text-right text-[15px] font-semibold tabular-nums text-primary">{b.v.toFixed(2)}</p>
          </div>
        ))}
      </div>
      <p className="text-[13px] leading-6 text-secondary">
        실력이 전혀 없는(진짜 샤프 0) 전략이라도 {l.trials}가지를 돌려 보고 가장 좋은 것을 고르면, {l.years.toFixed(0)}년 자료에서는 샤프{" "}
        <span className="font-medium tabular-nums text-primary">{l.nullHurdle.toFixed(2)}</span> 정도가 우연히 나옵니다. 주식은 시장이 오른 것만으로 샤프가 0보다
        높으므로, 규칙의 몫은 매수 후 보유와의 차이 <span className="font-medium tabular-nums text-primary">{signedNum(edge)}</span>로 보는 편이 공정합니다.
      </p>
      <dl className="grid gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[12px] sm:grid-cols-2">
        <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
          <dt className="min-w-0 text-secondary">최고값 계수 (표준정규 {l.trials}개의 최대 기대값)</dt>
          <dd className="shrink-0 tabular-nums text-primary">{l.factor.toFixed(3)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
          <dt className="min-w-0 text-secondary">샤프 추정 오차 √(1/연수)</dt>
          <dd className="shrink-0 tabular-nums text-primary">{Math.sqrt(1 / l.years).toFixed(3)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
          <dt className="min-w-0 text-secondary">N끼리의 샤프 표준편차</dt>
          <dd className="shrink-0 tabular-nums text-primary">{l.trialSd.toFixed(3)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
          <dt className="min-w-0 text-secondary">DSR (샤프가 0보다 진짜 높을 확률 근사)</dt>
          <dd className="shrink-0 tabular-nums text-primary">{isFinite(l.dsr) ? pct(l.dsr, 1) : "—"}</dd>
        </div>
      </dl>
      <p className="text-[11px] leading-5 text-secondary">
        수식: Bailey &amp; López de Prado (2014), The Deflated Sharpe Ratio. 단순화한 점 — 시도 횟수를 표의 N 개수로 그대로 썼습니다. 이웃한 N은 거의 같은
        전략이라 실제 독립 시도는 이보다 적고, 반대로 전략 종류나 종목을 바꿔 가며 해 본 횟수는 여기에 들어 있지 않습니다. DSR은 &quot;샤프가 0보다
        높은가&quot;만 묻기 때문에 시장이 오른 기간에는 높게 나옵니다. 정밀한 검정이 아니라 눈금으로 읽어 주세요.
      </p>
    </div>
  );
}

/* ───────── 연도별 수익률 ───────── */

export function YearlyTable({ strategy, benchmark }: { strategy: Summary; benchmark: Summary }) {
  const bench: { [year: number]: number } = {};
  for (let i = 0; i < benchmark.yearly.length; i += 1) bench[benchmark.yearly[i].year] = benchmark.yearly[i].ret;
  let wins = 0;
  for (let i = 0; i < strategy.yearly.length; i += 1) {
    const b = bench[strategy.yearly[i].year];
    if (b !== undefined && strategy.yearly[i].ret > b + 1e-9) wins += 1;
  }
  return (
    <div className="grid gap-3">
      <p className="text-[13px] text-secondary">
        {strategy.yearly.length}개 연도 중 전략이 매수 후 보유보다 높았던 해는 <span className="font-medium tabular-nums text-primary">{wins}번</span>입니다.
      </p>
      <div className="max-h-[420px] overflow-y-auto">
        <Scroll minWidth={360}>
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left`}>연도</th>
              <th className={TH}>전략</th>
              <th className={TH}>매수 후 보유</th>
              <th className={TH}>차이</th>
            </tr>
          </thead>
          <tbody>
            {strategy.yearly
              .slice()
              .reverse()
              .map((y) => {
                const b = bench[y.year];
                return (
                  <tr key={y.year} className="border-b border-border last:border-b-0">
                    <td className="px-3 py-2 text-left text-[13px] tabular-nums text-primary">
                      {y.year}
                      {y.partial ? <span className="ml-1 text-[11px] text-secondary">(일부)</span> : null}
                    </td>
                    <td className={`${TD} ${tone(y.ret)}`}>{signedPct(y.ret)}</td>
                    <td className={`${TD} ${b === undefined ? "text-secondary" : tone(b)}`}>{b === undefined ? "—" : signedPct(b)}</td>
                    <td className={`${TD} text-primary`}>{b === undefined ? "—" : signedPp(y.ret - b)}</td>
                  </tr>
                );
              })}
          </tbody>
        </Scroll>
      </div>
    </div>
  );
}
