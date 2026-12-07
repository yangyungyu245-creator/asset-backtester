"use client";

import Link from "next/link";
import { type TouchEvent, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CurrencyToggle } from "@/components/ui/CurrencyToggle";
import { StockLogo } from "@/components/asset/StockLogo";
import AssetChart, { type Period } from "@/components/charts/AssetChart";
import { AddToPortfolioButton } from "@/components/portfolio/AddToPortfolioButton";
import { WatchlistButton } from "@/components/watchlist/WatchlistButton";
import { formatCompactKRW, formatPercentValue } from "@/components/result/format";
import { useQuotes, type Quote } from "@/hooks/useQuotes";

type ChartPoint = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
};

type AssetDetail = {
  symbol: string;
  kind: "stock" | "etf" | "index" | "fx" | "crypto" | "other";
  displayName?: string;
  name: string;
  nameKo: string;
  assetType: string;
  currency: string | null;
  exchange: string | null;
  latestPrice: number | null;
  previousClose: number | null;
  change: number | null;
  changePercent: number | null;
  chart: ChartPoint[];
  chartSource: "local" | "yahoo" | "none";
  fields: {
    marketCap: number | null;
    dividendYield: number | null;
    dividendRate: number | null;
    forwardPE: number | null;
    forwardEps: number | null;
    beta: number | null;
    dayHigh: number | null;
    dayLow: number | null;
    dividendDate: number | null;
    exDividendDate: number | null;
    aum: number | null;
    nav: number | null;
    premiumDiscount: number | null;
    expenseRatio: number | null;
    underlyingIndex: string | null;
    issuer: string | null;
    peRatio: number | null;
    eps: number | null;
    priceToBook: number | null;
    fiftyTwoWeekLow: number | null;
    fiftyTwoWeekHigh: number | null;
    sector: string | null;
    industry: string | null;
    previousClose: number | null;
    latestTradingDate: string | null;
    volume: number | null;
    averageVolume: number | null;
    description: string | null;
    headquarters: string | null;
    employees: number | null;
    website: string | null;
    usdKrw: number | null;
    descriptionIsOriginal?: boolean;
    descriptionOriginal?: string | null;
    holdings?: { symbol: string | null; name: string; percent: number }[];
    sectorWeights?: { key: string; percent: number }[];
    sharesOutstanding?: number | null;
    listedAt?: string | null;
  };
  warnings: string[];
};

type AssetDetailViewProps = {
  symbol: string;
};

type Tab = "chart" | "info" | "simulate";
type ChartMode = "line" | "candle";
type CurrencyMode = "native" | "krw";
const FALLBACK_USD_KRW = 1380;

const periods: Array<{ value: Period; label: string }> = [
  { value: "1d", label: "1일" },
  { value: "1w", label: "1주" },
  { value: "3m", label: "3달" },
  { value: "1y", label: "1년" },
  { value: "5y", label: "5년" },
  { value: "max", label: "전체" },
];

const periodLabelMap = new Map(periods.map((item) => [item.value, item.label]));

const tabs: Array<{ value: Tab; label: string }> = [
  { value: "chart", label: "차트" },
  { value: "info", label: "종목정보" },
  { value: "simulate", label: "시뮬레이션" },
];

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function getDirection(value: number | null | undefined) {
  if ((value ?? 0) > 0) return "up";
  if ((value ?? 0) < 0) return "down";
  return "flat";
}

function getTrendClassName(value: number | null | undefined) {
  const direction = getDirection(value);
  if (direction === "up") return "text-up";
  if (direction === "down") return "text-down";
  return "text-secondary";
}

function getTrendHex(value: number | null | undefined) {
  const direction = getDirection(value);
  if (direction === "up") return "#F04452";
  if (direction === "down") return "#3182F6";
  return "#8B95A1";
}

function formatDateLabel(value: string) {
  if (value.includes("T")) {
    return new Intl.DateTimeFormat("ko-KR", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(value));
  }

  return value;
}

function formatNumber(value: number | null | undefined, digits = 2) {
  if (!isFiniteNumber(value)) return "";
  return new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits: digits,
  }).format(value);
}

function formatCompact(value: number | null | undefined, currency?: string | null) {
  if (!isFiniteNumber(value)) return "";
  if (currency === "KRW") return formatCompactKRW(value);
  return `${new Intl.NumberFormat("ko-KR", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value)}${currency ? ` ${currency}` : ""}`;
}

function formatVolume(value: number | null | undefined) {
  if (!isFiniteNumber(value)) return "-";
  return new Intl.NumberFormat("ko-KR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatUnixDate(value: number | null | undefined) {
  if (!isFiniteNumber(value)) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value * 1000));
}

function formatClock(value: string | null | undefined) {
  if (!value) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function formatPercent(value: number | null | undefined) {
  if (!isFiniteNumber(value)) return "";
  return formatPercentValue(value, 2);
}

function formatSigned(value: number | null | undefined, digits = 2) {
  if (!isFiniteNumber(value)) return "";
  const prefix = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${prefix}${formatNumber(Math.abs(value), digits)}`;
}

function convertValue(
  value: number | null | undefined,
  asset: AssetDetail | null,
  mode: CurrencyMode,
) {
  if (!isFiniteNumber(value) || !asset) return null;
  if (mode === "krw" && asset.currency !== "KRW") {
    return value * (isFiniteNumber(asset.fields.usdKrw) ? asset.fields.usdKrw : FALLBACK_USD_KRW);
  }
  return value;
}

function getDisplayCurrency(asset: AssetDetail | null, mode: CurrencyMode) {
  if (!asset) return "";
  if (mode === "krw" && asset.currency !== "KRW") return "KRW";
  return asset.currency ?? "";
}

function formatMoney(
  value: number | null | undefined,
  asset: AssetDetail | null,
  mode: CurrencyMode,
  compact = false,
) {
  const converted = convertValue(value, asset, mode);
  const currency = getDisplayCurrency(asset, mode);
  if (!isFiniteNumber(converted)) return "";
  if (currency === "KRW") {
    return compact ? formatCompactKRW(converted) : formatNumber(converted, 0);
  }
  return formatNumber(converted, 2);
}

function getUnit(asset: AssetDetail | null, mode: CurrencyMode) {
  const currency = getDisplayCurrency(asset, mode);
  if (currency === "KRW") return "원";
  if (currency === "USD") return "$";
  return currency;
}

function getPointChange(data: ChartPoint[], index: number) {
  const current = data[index];
  const previous = data[index - 1];
  if (!current || !previous || previous.close <= 0) {
    return { change: null, changePercent: null };
  }

  const change = current.close - previous.close;
  return { change, changePercent: (change / previous.close) * 100 };
}

function getRangeChange(data: ChartPoint[]) {
  const first = data[0];
  const last = data[data.length - 1];
  if (!first || !last || first.close <= 0) {
    return { change: null, changePercent: null };
  }

  const change = last.close - first.close;
  return { change, changePercent: (change / first.close) * 100 };
}

function getDisplayChartData(data: ChartPoint[], period: Period) {
  if (period === "max" || data.length === 0) return data;
  if (period === "1d") return data.slice(-78);
  if (period === "1w") return data.slice(-130);

  const daysByPeriod: Record<Exclude<Period, "1d" | "1w" | "max">, number> = {
    "3m": 92,
    "1y": 366,
    "5y": 365 * 5 + 2,
  };
  const last = data[data.length - 1]?.date;
  if (!last) return data;

  const since = new Date(last.includes("T") ? last : `${last}T00:00:00Z`);
  since.setUTCDate(since.getUTCDate() - daysByPeriod[period]);
  const sinceTime = since.getTime();

  return data.filter((point) => {
    const time = new Date(point.date.includes("T") ? point.date : `${point.date}T00:00:00Z`).getTime();
    return time >= sinceTime;
  });
}

function calculateDomain(data: ChartPoint[]) {
  const values = data.flatMap((point) => [point.high, point.low, point.close]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1] as const;
  const range = max - min || Math.abs(max) * 0.02 || 1;
  const padding = range * 0.1;
  return [min - padding, max + padding] as const;
}

function findHighLow(data: ChartPoint[]) {
  if (data.length === 0) return null;
  let highIndex = 0;
  let lowIndex = 0;
  data.forEach((point, index) => {
    if (point.high > data[highIndex].high) highIndex = index;
    if (point.low < data[lowIndex].low) lowIndex = index;
  });
  return { highIndex, lowIndex };
}

function AssetChartSvg({
  data,
  asset,
  mode,
  currencyMode,
}: {
  data: ChartPoint[];
  asset: AssetDetail;
  mode: ChartMode;
  currencyMode: CurrencyMode;
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const width = 760;
  const height = 390;
  const padding = { top: 28, right: 18, bottom: 42, left: 64 };
  const volumeHeight = 64;
  const gap = 18;
  const plotWidth = width - padding.left - padding.right;
  const priceHeight = height - padding.top - padding.bottom - volumeHeight - gap;
  const [min, max] = calculateDomain(data);
  const maxVolume = Math.max(...data.map((point) => point.volume ?? 0), 1);
  const step = plotWidth / Math.max(data.length - 1, 1);
  const candleStep = plotWidth / Math.max(data.length, 1);
  const candleWidth = Math.max(3, Math.min(12, candleStep * 0.55));
  const extreme = findHighLow(data);
  const lineColor = getTrendHex(data[data.length - 1]?.close - data[0]?.close);

  const x = (index: number) =>
    padding.left + (data.length <= 1 ? plotWidth / 2 : index * step);
  const candleX = (index: number) => padding.left + index * candleStep + candleStep / 2;
  const y = (value: number) =>
    padding.top + ((max - value) / Math.max(max - min, 1)) * priceHeight;
  const volumeY = height - padding.bottom - volumeHeight;
  const volumeBarHeight = (value: number | null) =>
    ((value ?? 0) / maxVolume) * volumeHeight;
  const ticks = Array.from({ length: 4 }, (_, index) => min + ((max - min) * index) / 3);
  const points = data.map((point, index) => `${x(index)},${y(point.close)}`).join(" ");
  const areaPoints = `${padding.left},${padding.top + priceHeight} ${points} ${
    padding.left + plotWidth
  },${padding.top + priceHeight}`;
  const hovered =
    hoverIndex !== null ? data[Math.max(0, Math.min(data.length - 1, hoverIndex))] : null;
  const hoveredChange = hoverIndex !== null ? getPointChange(data, hoverIndex) : null;
  const hoverX = hoverIndex !== null ? x(hoverIndex) : padding.left;
  const tooltipLeft = hoverX > width - 250;

  function getIndexFromClientX(clientX: number, svg: SVGSVGElement) {
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = 0;
    const ctm = svg.getScreenCTM();
    if (!ctm) return hoverIndex ?? 0;

    const svgPoint = point.matrixTransform(ctm.inverse());
    const plotLeft = padding.left;
    const plotRight = padding.left + plotWidth;
    const plotX = Math.max(plotLeft, Math.min(plotRight, svgPoint.x));
    const ratio = (plotX - plotLeft) / Math.max(plotRight - plotLeft, 1);
    const raw = Math.round(ratio * Math.max(data.length - 1, 0));
    return Math.max(0, Math.min(data.length - 1, raw));
  }

  function setHoverFromTouch(event: TouchEvent<SVGSVGElement>) {
    const touch = event.touches[0];
    if (touch) setHoverIndex(getIndexFromClientX(touch.clientX, event.currentTarget));
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-full w-full touch-pan-y"
      onMouseMove={(event) => setHoverIndex(getIndexFromClientX(event.clientX, event.currentTarget))}
      onMouseLeave={() => setHoverIndex(null)}
      onTouchStart={setHoverFromTouch}
      onTouchMove={setHoverFromTouch}
    >
      <defs>
        <linearGradient id="asset-chart-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={lineColor} stopOpacity={0.22} />
          <stop offset="100%" stopColor={lineColor} stopOpacity={0.02} />
        </linearGradient>
      </defs>

      {ticks.map((tick) => {
        const tickY = y(tick);
        return (
          <g key={tick}>
            <line
              x1={padding.left}
              x2={width - padding.right}
              y1={tickY}
              y2={tickY}
              stroke="var(--border)"
              strokeDasharray="3 3"
            />
            <text
              x={padding.left - 10}
              y={tickY + 4}
              textAnchor="end"
              className="fill-secondary text-[11px]"
            >
              {formatMoney(tick, asset, currencyMode, true)}
            </text>
          </g>
        );
      })}

      {mode === "line" ? (
        <>
          <polygon points={areaPoints} fill="url(#asset-chart-fill)" />
          <polyline points={points} fill="none" stroke={lineColor} strokeWidth={3} strokeLinecap="round" />
        </>
      ) : (
        data.map((point, index) => {
          const cx = candleX(index);
          const isUp = point.close >= point.open;
          const color = isUp ? "#F04452" : "#3182F6";
          const top = y(Math.max(point.open, point.close));
          const bottom = y(Math.min(point.open, point.close));
          return (
            <g key={`${point.date}-${index}`}>
              <line x1={cx} x2={cx} y1={y(point.high)} y2={y(point.low)} stroke={color} strokeWidth={1.5} />
              <rect
                x={cx - candleWidth / 2}
                y={top}
                width={candleWidth}
                height={Math.max(2, bottom - top)}
                rx={2}
                fill={color}
              />
            </g>
          );
        })
      )}

      {data.map((point, index) => {
        const barHeight = volumeBarHeight(point.volume);
        const isUp = point.close >= point.open;
        return (
          <rect
            key={`volume-${point.date}-${index}`}
            x={candleX(index) - candleWidth / 2}
            y={volumeY + volumeHeight - barHeight}
            width={candleWidth}
            height={barHeight}
            rx={1}
            fill={isUp ? "rgba(240,68,82,0.28)" : "rgba(49,130,246,0.28)"}
          />
        );
      })}

      {extreme ? (
        <>
          <g>
            <rect
              x={Math.min(width - 132, Math.max(padding.left, x(extreme.highIndex) - 44))}
              y={Math.max(padding.top + 6, y(data[extreme.highIndex].high) - 28)}
              width={132}
              height={24}
              rx={7}
              fill="var(--bg-card)"
              opacity={0.86}
            />
            <text
              x={Math.min(width - 124, Math.max(padding.left + 8, x(extreme.highIndex) - 36))}
              y={Math.max(padding.top + 22, y(data[extreme.highIndex].high) - 12)}
              className="fill-primary text-[11px] font-semibold"
            >
              최고 {formatMoney(data[extreme.highIndex].high, asset, currencyMode, true)}
            </text>
          </g>
          <g>
            <rect
              x={Math.min(width - 132, Math.max(padding.left, x(extreme.lowIndex) - 44))}
              y={Math.min(volumeY - 30, y(data[extreme.lowIndex].low) + 2)}
              width={132}
              height={24}
              rx={7}
              fill="var(--bg-card)"
              opacity={0.86}
            />
            <text
              x={Math.min(width - 124, Math.max(padding.left + 8, x(extreme.lowIndex) - 36))}
              y={Math.min(volumeY - 14, y(data[extreme.lowIndex].low) + 18)}
              className="fill-primary text-[11px] font-semibold"
            >
              최저 {formatMoney(data[extreme.lowIndex].low, asset, currencyMode, true)}
            </text>
          </g>
        </>
      ) : null}

      {data.length > 0 ? (
        <>
          <text x={padding.left} y={height - 12} className="fill-secondary text-[11px]">
            {formatDateLabel(data[0].date)}
          </text>
          <text x={width - padding.right} y={height - 12} textAnchor="end" className="fill-secondary text-[11px]">
            {formatDateLabel(data[data.length - 1].date)}
          </text>
        </>
      ) : null}

      {hovered ? (
        <g>
          <line
            x1={hoverX}
            x2={hoverX}
            y1={padding.top}
            y2={height - padding.bottom}
            stroke="var(--text-secondary)"
            strokeDasharray="3 3"
            opacity={0.55}
          />
          <circle cx={hoverX} cy={y(hovered.close)} r={4} fill={lineColor} />
          <foreignObject
            x={tooltipLeft ? hoverX - 224 : hoverX + 12}
            y={Math.max(8, Math.min(height - 182, y(hovered.high) - 64))}
            width={212}
            height={174}
          >
            <div className="rounded-lg border border-border-strong bg-card p-3 text-xs text-primary shadow-medium">
              <p className="font-semibold">{formatDateLabel(hovered.date)}</p>
              <div className="mt-2 grid gap-1.5 text-secondary">
                {mode === "candle" ? (
                  <>
                    <p>시가 {formatMoney(hovered.open, asset, currencyMode)} {getUnit(asset, currencyMode)}</p>
                    <p>고가 {formatMoney(hovered.high, asset, currencyMode)} {getUnit(asset, currencyMode)}</p>
                    <p>저가 {formatMoney(hovered.low, asset, currencyMode)} {getUnit(asset, currencyMode)}</p>
                  </>
                ) : null}
                <p className="font-bold text-primary">
                  종가 {formatMoney(hovered.close, asset, currencyMode)} {getUnit(asset, currencyMode)}
                </p>
                {hovered.volume ? <p>거래량 {formatCompact(hovered.volume)}</p> : null}
                {isFiniteNumber(hoveredChange?.changePercent) ? (
                  <p className={`font-bold ${getTrendClassName(hoveredChange?.changePercent)}`}>
                    {formatSigned(convertValue(hoveredChange?.change, asset, currencyMode))}{" "}
                    {getUnit(asset, currencyMode)} ({formatPercent(hoveredChange?.changePercent)})
                  </p>
                ) : null}
              </div>
            </div>
          </foreignObject>
        </g>
      ) : null}
    </svg>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 text-[13px]">
      <span className="shrink-0 text-secondary">{label}</span>
      <span className="min-w-0 truncate text-right font-medium tabular-nums text-primary">{value}</span>
    </div>
  );
}

function MetaCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-none border border-border-strong p-5">
      <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.2em] text-secondary">{title}</h3>
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

function AssetMetaCards({
  asset,
  quote,
  currencyMode,
}: {
  asset: AssetDetail;
  quote?: Quote;
  currencyMode: CurrencyMode;
}) {
  const f = asset.fields;
  const marketCap = quote?.marketCap || f.marketCap;
  const fiftyTwoWeekHigh = quote?.fiftyTwoWeekHigh || f.fiftyTwoWeekHigh;
  const fiftyTwoWeekLow = quote?.fiftyTwoWeekLow || f.fiftyTwoWeekLow;
  const volume = quote?.volume || f.volume;
  const averageVolume = quote?.averageDailyVolume3Month || f.averageVolume;
  const peRatio = quote?.trailingPE || f.peRatio;
  const forwardPE = quote?.forwardPE || f.forwardPE;
  const priceToBook = quote?.priceToBook || f.priceToBook;
  const eps = quote?.trailingEps || f.eps;
  const beta = quote?.beta || f.beta;
  const dividendRate = quote?.trailingAnnualDividendRate || f.dividendRate;
  const dividendYield = quote?.trailingAnnualDividendYield || f.dividendYield;
  const exDividendDate = quote?.exDividendDate ?? f.exDividendDate;
  const dividendDate = quote?.dividendDate ?? f.dividendDate;
  const isFund = asset.kind === "etf";

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <MetaCard title="시세">
        <InfoRow label={isFund ? "운용자산" : "시가총액"} value={formatCompact(isFund ? f.aum ?? marketCap : marketCap, quote?.currency ?? asset.currency) || "-"} />
        <InfoRow label="52주 최고" value={isFiniteNumber(fiftyTwoWeekHigh) && fiftyTwoWeekHigh > 0 ? `${formatMoney(fiftyTwoWeekHigh, asset, currencyMode)} ${getUnit(asset, currencyMode)}` : "-"} />
        <InfoRow label="52주 최저" value={isFiniteNumber(fiftyTwoWeekLow) && fiftyTwoWeekLow > 0 ? `${formatMoney(fiftyTwoWeekLow, asset, currencyMode)} ${getUnit(asset, currencyMode)}` : "-"} />
        <InfoRow label="거래량" value={formatVolume(volume)} />
        <InfoRow label="3개월 평균" value={formatVolume(averageVolume)} />
      </MetaCard>

      <MetaCard title={isFund ? "펀드" : "밸류에이션"}>
        {isFund ? (
          <>
            <InfoRow label="운용보수" value={isFiniteNumber(f.expenseRatio) ? `${f.expenseRatio.toFixed(2)}%` : "-"} />
            <InfoRow label="NAV" value={isFiniteNumber(f.nav) ? `${formatMoney(f.nav, asset, currencyMode)} ${getUnit(asset, currencyMode)}` : "-"} />
            <InfoRow label="운용사" value={f.issuer ?? "-"} />
            <InfoRow label="PER" value={isFiniteNumber(peRatio) && peRatio > 0 ? peRatio.toFixed(2) : "-"} />
            <InfoRow label="베타" value={isFiniteNumber(beta) && beta > 0 ? beta.toFixed(2) : "-"} />
          </>
        ) : (
          <>
            <InfoRow label="PER" value={isFiniteNumber(peRatio) && peRatio > 0 ? peRatio.toFixed(2) : "-"} />
            <InfoRow label="추정 PER" value={isFiniteNumber(forwardPE) && forwardPE > 0 ? forwardPE.toFixed(2) : "-"} />
            <InfoRow label="PBR" value={isFiniteNumber(priceToBook) && priceToBook > 0 ? priceToBook.toFixed(2) : "-"} />
            <InfoRow label="EPS" value={isFiniteNumber(eps) && eps !== 0 ? `${formatNumber(eps, 2)} ${quote?.currency ?? asset.currency ?? ""}`.trim() : "-"} />
            <InfoRow label="베타" value={isFiniteNumber(beta) && beta > 0 ? beta.toFixed(2) : "-"} />
          </>
        )}
      </MetaCard>

      <MetaCard title="배당">
        <InfoRow label="연 배당금" value={isFiniteNumber(dividendRate) && dividendRate > 0 ? `${formatMoney(dividendRate, asset, currencyMode)} ${getUnit(asset, currencyMode)}` : "없음"} />
        <InfoRow label="배당수익률" value={isFiniteNumber(dividendYield) && dividendYield > 0 ? `${dividendYield.toFixed(2)}%` : "-"} />
        <InfoRow label="배당락일" value={formatUnixDate(exDividendDate)} />
        <InfoRow label="지급일" value={formatUnixDate(dividendDate)} />
      </MetaCard>
    </div>
  );
}

function buildMetricItems(asset: AssetDetail, currencyMode: CurrencyMode) {
  const f = asset.fields;
  const items = [
    ["PER (TTM)", isFiniteNumber(f.peRatio) ? f.peRatio.toFixed(2) : ""],
    ["추정 PER", isFiniteNumber(f.forwardPE) ? f.forwardPE.toFixed(2) : ""],
    ["PBR", isFiniteNumber(f.priceToBook) ? f.priceToBook.toFixed(2) : ""],
    ["EPS (TTM)", isFiniteNumber(f.eps) ? `${formatNumber(f.eps, 2)} ${asset.currency ?? ""}`.trim() : ""],
    ["배당수익률", isFiniteNumber(f.dividendYield) && f.dividendYield > 0 ? `${f.dividendYield.toFixed(2)}%` : ""],
    ["베타", isFiniteNumber(f.beta) && f.beta > 0 ? f.beta.toFixed(2) : ""],
    [
      "52주 최고 / 최저",
      isFiniteNumber(f.fiftyTwoWeekHigh) && isFiniteNumber(f.fiftyTwoWeekLow)
        ? `${formatMoney(f.fiftyTwoWeekHigh, asset, currencyMode)} / ${formatMoney(f.fiftyTwoWeekLow, asset, currencyMode)} ${getUnit(asset, currencyMode)}`
        : "",
    ],
    ["일 거래량", formatCompact(f.volume)],
    ["평균 거래량 (3개월)", formatCompact(f.averageVolume)],
    ["운용보수", isFiniteNumber(f.expenseRatio) ? `${f.expenseRatio.toFixed(2)}%` : ""],
  ];
  return items.filter(([, value]) => value) as Array<[string, string]>;
}

/** 큰 원화 금액을 조·억 단위로 (예: 167.1조원, 3,250억원) */
function formatKrwLarge(value: number) {
  if (value >= 1e12) return `${(value / 1e12).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}조원`;
  if (value >= 1e8) return `${Math.round(value / 1e8).toLocaleString("ko-KR")}억원`;
  return `${Math.round(value / 1e4).toLocaleString("ko-KR")}만원`;
}

const SECTOR_LABELS: Record<string, string> = {
  technology: "기술",
  financial_services: "금융",
  healthcare: "헬스케어",
  consumer_cyclical: "경기소비재",
  consumer_defensive: "필수소비재",
  communication_services: "커뮤니케이션",
  industrials: "산업재",
  energy: "에너지",
  utilities: "유틸리티",
  realestate: "부동산",
  basic_materials: "소재",
};

// 빨강·파랑은 상승·하락 전용이라 범주 색으로는 쓰지 않는다
const SLICE_COLORS = ["#FF8A5B", "#F2C39B", "#7FB8A4", "#B3A4E8", "#E8D27A", "#9AA7B8", "#C98BB0", "#A9C08A", "#6F8FAF", "#D9A679"];
const REST_COLOR = "#2E343D";

function Donut({ slices }: { slices: { percent: number; color: string }[] }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 120 120" className="h-[150px] w-[150px] shrink-0 -rotate-90" role="img" aria-label="보유 비중 도넛 그래프">
      {slices.map((slice, index) => {
        const length = (slice.percent / 100) * c;
        const el = (
          <circle
            key={index}
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke={slice.color}
            strokeWidth="14"
            strokeDasharray={`${Math.max(0, length - 1)} ${c - Math.max(0, length - 1)}`}
            strokeDashoffset={-offset}
          />
        );
        offset += length;
        return el;
      })}
    </svg>
  );
}

function AssetInfoPanel({
  asset,
  symbol,
  displayName,
  currencyMode,
  metricItems,
}: {
  asset: AssetDetail;
  symbol: string;
  displayName: string;
  currencyMode: CurrencyMode;
  metricItems: Array<[string, string]>;
}) {
  const [expanded, setExpanded] = useState(false);
  const f = asset.fields;
  const isFund = asset.kind === "etf";
  const showKrw = currencyMode === "krw" || asset.currency === "KRW";
  const bigMoney = (value: number | null | undefined) => {
    if (!isFiniteNumber(value) || value <= 0) return "";
    const converted = convertValue(value, asset, currencyMode);
    return showKrw && isFiniteNumber(converted) ? formatKrwLarge(converted) : formatCompact(value, asset.currency);
  };
  const price = (value: number | null | undefined) =>
    isFiniteNumber(value) && value > 0 ? `${formatMoney(value, asset, currencyMode)}${getUnit(asset, currencyMode) === "원" ? "원" : ` ${getUnit(asset, currencyMode)}`}` : "";
  const listed = f.listedAt ? `${Number(f.listedAt.slice(0, 4))}년 ${Number(f.listedAt.slice(5, 7))}월 ${Number(f.listedAt.slice(8, 10))}일` : "";

  const facts = (
    isFund
      ? [
          ["운용자산", bigMoney(f.aum)],
          ["운용사", f.issuer ?? ""],
          ["NAV", price(f.nav)],
          ["운용보수", isFiniteNumber(f.expenseRatio) ? `연 ${f.expenseRatio.toFixed(2)}%` : ""],
          ["상장일", listed],
          ["분류", f.underlyingIndex ?? ""],
          ["거래소", asset.exchange ?? ""],
          ["거래 통화", asset.currency ?? ""],
        ]
      : [
          ["시가총액", bigMoney(f.marketCap)],
          ["발행주식수", isFiniteNumber(f.sharesOutstanding) ? `${formatNumber(f.sharesOutstanding, 0)}주` : ""],
          ["섹터", f.sector ?? ""],
          ["산업", f.industry ?? ""],
          ["상장일", listed],
          ["직원 수", isFiniteNumber(f.employees) ? `${formatNumber(f.employees, 0)}명` : ""],
          ["본사", f.headquarters ?? ""],
          ["거래소", asset.exchange ?? ""],
        ]
  ).filter(([, value]) => value) as Array<[string, string]>;

  const holdings = f.holdings ?? [];
  const holdingSum = holdings.reduce((sum, h) => sum + h.percent, 0);
  // 레버리지 상품처럼 합이 100%를 넘으면 도넛은 합계 기준으로 나눈다(목록 숫자는 원래 값 그대로)
  const scale = holdingSum > 100 ? 100 / holdingSum : 1;
  const slices = holdings.map((h, index) => ({ percent: h.percent * scale, color: SLICE_COLORS[index % SLICE_COLORS.length] }));
  if (holdingSum < 100) slices.push({ percent: 100 - holdingSum, color: REST_COLOR });
  const sectors = (f.sectorWeights ?? []).slice(0, 8);
  const maxSector = Math.max(...sectors.map((s) => s.percent), 1);

  return (
    <div className="grid grid-cols-1 gap-5">
      <section className="surface min-w-0 rounded-none border border-border-strong p-5 shadow-medium sm:p-7">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-[22px] font-medium tracking-[-0.02em] text-primary">{displayName}</h2>
          <span className="text-[14px] tabular-nums text-secondary">{symbol}</span>
        </div>
        <p className="mt-1 text-[12px] text-secondary">
          출처: Yahoo Finance{f.latestTradingDate ? ` · ${f.latestTradingDate} 기준` : ""}
        </p>

        {f.description ? (
          <div className="mt-5 rounded-2xl bg-card-subtle px-5 py-4">
            <p className={`text-[15px] leading-7 text-primary ${f.descriptionIsOriginal && !expanded ? "line-clamp-3" : ""}`}>{f.description}</p>
            {f.descriptionIsOriginal ? (
              <div className="mt-2 flex items-center justify-between gap-3 text-[12px] text-secondary">
                <span>영문 원문 · 한글 설명 준비 중</span>
                <button type="button" onClick={() => setExpanded((v) => !v)} className="underline-offset-4 transition hover:text-primary hover:underline">
                  {expanded ? "접기" : "더 보기"}
                </button>
              </div>
            ) : f.descriptionOriginal ? (
              <>
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  aria-expanded={expanded}
                  className="mt-2 text-[12px] text-secondary underline-offset-4 transition hover:text-primary hover:underline"
                >
                  {expanded ? "영문 소개 접기" : "영문 소개 보기"}
                </button>
                {expanded ? <p className="mt-3 border-t border-border pt-3 text-[13px] leading-6 text-secondary">{f.descriptionOriginal}</p> : null}
              </>
            ) : null}
          </div>
        ) : null}

        {facts.length > 0 ? (
          <dl className="mt-6 grid grid-cols-1 gap-x-10 sm:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 border-b border-border py-3 text-[14px]">
                <dt className="shrink-0 text-secondary">{label}</dt>
                <dd className="min-w-0 truncate text-right font-medium tabular-nums text-primary">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {f.website ? (
          <Link href={f.website} target="_blank" rel="noreferrer" className="mt-5 inline-block text-[13px] text-secondary underline-offset-4 transition hover:text-primary hover:underline">
            공식 홈페이지 ↗
          </Link>
        ) : null}
      </section>

      {isFund ? (
        <section className="min-w-0 rounded-none border border-border-strong p-5 sm:p-7">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-[18px] font-medium text-primary">보유 비중 Top 10</h2>
            <span className="text-[12px] text-secondary">출처: Yahoo Finance · 운용사 공시 기준이라 한두 달 늦을 수 있습니다</span>
          </div>
          {holdings.length > 0 ? (
            <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:gap-8">
              <Donut slices={slices} />
              <ul className="w-full min-w-0 divide-y divide-border">
                {holdings.map((h, index) => {
                  const row = (
                    <>
                      <span className="flex min-w-0 items-center gap-3">
                        <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-none" style={{ backgroundColor: SLICE_COLORS[index % SLICE_COLORS.length] }} />
                        <span className="min-w-0 truncate text-[14px] text-primary">{h.name}</span>
                        {h.symbol ? <span className="hidden shrink-0 text-[12px] tabular-nums text-secondary sm:inline">{h.symbol}</span> : null}
                      </span>
                      <span className="shrink-0 text-[14px] font-medium tabular-nums text-primary">{h.percent.toFixed(2)}%</span>
                    </>
                  );
                  return (
                    <li key={`${h.name}-${index}`}>
                      {h.symbol ? (
                        <Link href={`/asset/${encodeURIComponent(h.symbol)}`} className="flex items-center justify-between gap-4 py-3 transition hover:opacity-75">
                          {row}
                        </Link>
                      ) : (
                        <div className="flex items-center justify-between gap-4 py-3">{row}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-border-strong px-5 py-6 text-[13px] leading-6 text-secondary">
              이 상품은 개별 보유 종목 정보가 제공되지 않습니다. 레버리지·인버스처럼 스왑 계약으로 지수를 따라가는 상품에서 흔한 경우입니다.
            </p>
          )}

          {sectors.length > 0 ? (
            <div className="mt-8">
              <h3 className="text-[15px] font-medium text-primary">업종 비중</h3>
              <ul className="mt-4 grid gap-3">
                {sectors.map((s) => (
                  <li key={s.key} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-[13px]">
                    <span className="truncate text-secondary">{SECTOR_LABELS[s.key] ?? s.key}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-border">
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${(s.percent / maxSector) * 100}%` }} />
                    </span>
                    <span className="text-right tabular-nums text-primary">{s.percent.toFixed(1)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {metricItems.length > 0 ? (
        <section className="min-w-0">
          <h2 className="mb-4 text-[18px] font-medium text-primary">주요 지표</h2>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong lg:grid-cols-4">
            {metricItems.map(([label, value]) => (
              <div key={label} className="min-w-0 bg-page px-5 py-4">
                <dt className="truncate text-[12px] text-secondary">{label}</dt>
                <dd className="mt-1.5 break-words text-[15px] font-medium tabular-nums text-primary">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
    </div>
  );
}

function SimulationPanel({ symbol, displayName }: { symbol: string; displayName: string }) {
  const options = [
    {
      no: "01",
      title: "간단 백테스트",
      desc: "가정한 수익률로 복리 결과를 빠르게 확인합니다.",
      href: `/simple?asset=${encodeURIComponent(symbol)}`,
    },
    {
      no: "02",
      title: "고급 백테스트",
      desc: "실제 시장 데이터로 과거부터 현재까지 성과를 점검합니다.",
      href: `/advanced/dates?asset=${encodeURIComponent(symbol)}`,
    },
  ];

  return (
    <section>
      <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Simulate</p>
      <h2 className="mt-3 text-[24px] font-medium leading-tight tracking-[-0.03em] text-primary sm:text-[30px]">
        <span className="text-ember">{displayName}</span>에 투자했다면
      </h2>
      <p className="mt-3 text-[14px] leading-7 text-secondary">두 가지 방법으로 계산해 볼 수 있습니다. 과거 수익률이 미래를 보장하지는 않습니다.</p>

      <div className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong md:grid-cols-2">
        {options.map((o) => (
          <Link key={o.no} href={o.href} className="group relative flex min-h-[170px] flex-col justify-between bg-page p-6 transition duration-300 hover:bg-card sm:min-h-[210px] sm:p-7">
            <span className="flex items-center justify-between">
              <span className="text-[12px] font-medium tabular-nums tracking-[0.2em] text-secondary">{o.no}</span>
              <span aria-hidden className="text-lg text-secondary transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary">
                ↗
              </span>
            </span>
            <span>
              <span className="block text-[20px] font-medium text-primary">{o.title}</span>
              <span className="mt-2 block text-[14px] leading-relaxed text-secondary">{o.desc}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function AssetDetailView({ symbol }: AssetDetailViewProps) {
  const [period, setPeriod] = useState<Period>("1y");
  const [tab, setTab] = useState<Tab>("chart");
  const [chartMode, setChartMode] = useState<ChartMode>("line");
  const [currencyMode, setCurrencyMode] = useState<CurrencyMode>("native");
  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPriceUpdating, setIsPriceUpdating] = useState(false);
  const previousRealtimePriceRef = useRef<number | null>(null);
  const { quotes, updatedAt: quoteUpdatedAt } = useQuotes(asset ? [symbol] : [], 60_000);
  const realtimeQuote = quotes.get(symbol.toUpperCase());

  useEffect(() => {
    let cancelled = false;

    async function loadAsset() {
      setIsLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/asset/${encodeURIComponent(symbol)}?period=${period}`,
          { cache: "no-store" },
        );
        const payload = (await response.json()) as AssetDetail;
        if (!response.ok) throw new Error("자산 정보를 불러오지 못했습니다.");
        if (!cancelled) setAsset(payload);
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "자산 정보를 불러오지 못했습니다.",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    loadAsset();
    return () => {
      cancelled = true;
    };
  }, [period, symbol]);

  useEffect(() => {
    if (asset?.currency !== "KRW") {
      setCurrencyMode("krw");
    } else {
      setCurrencyMode("native");
    }
  }, [asset?.currency, asset?.fields.usdKrw]);

  useEffect(() => {
    if (!realtimeQuote) return;

    const previous = previousRealtimePriceRef.current;
    if (previous !== null && previous !== realtimeQuote.price) {
      setIsPriceUpdating(true);
      const timer = window.setTimeout(() => setIsPriceUpdating(false), 500);
      previousRealtimePriceRef.current = realtimeQuote.price;
      return () => window.clearTimeout(timer);
    }

    previousRealtimePriceRef.current = realtimeQuote.price;
    return undefined;
  }, [realtimeQuote?.price, realtimeQuote]);

  const displayName = asset?.displayName || asset?.nameKo || asset?.name || symbol;
  const canConvert = Boolean(asset && asset.currency !== "KRW");
  const realtimePrice = realtimeQuote?.price ?? asset?.latestPrice ?? null;
  const latest = formatMoney(realtimePrice, asset, currencyMode);
  const unit = getUnit(asset, currencyMode);
  const alternateMode: CurrencyMode = currencyMode === "krw" ? "native" : "krw";
  const alternatePrice =
    canConvert && asset
      ? `${getUnit(asset, alternateMode)}${formatMoney(realtimeQuote?.price ?? asset.latestPrice, asset, alternateMode)}`
      : "";
  const effectiveChange = realtimeQuote?.change ?? asset?.change ?? null;
  const effectiveChangePercent = realtimeQuote?.changePercent ?? asset?.changePercent ?? null;
  const convertedChange = convertValue(effectiveChange, asset, currencyMode);
  const periodChange = useMemo(
    () => (asset ? getRangeChange(getDisplayChartData(asset.chart, period)) : { change: null, changePercent: null }),
    [asset, period],
  );
  const convertedPeriodChange = convertValue(periodChange.change, asset, currencyMode);
  const periodLabel = periodLabelMap.get(period) ?? period;
  const metricItems = asset ? buildMetricItems(asset, currencyMode) : [];

  return (
    <div className="grid gap-5 py-4 pb-24 sm:gap-6 sm:py-8 md:pb-8">
      <Card rounded="2xl" padding="lg">
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StockLogo
                symbol={symbol}
                name={displayName}
                assetType={asset?.kind}
                size="lg"
              />
              <h1 className="break-words text-[28px] font-semibold tracking-[-0.03em] leading-tight text-primary">
                {displayName}
              </h1>
              <Badge variant="neutral" className="font-mono">{symbol}</Badge>
              <Badge variant="brand">{asset?.assetType ?? "자산"}</Badge>
            </div>

            <div className="mt-5 flex flex-wrap items-baseline gap-2">
              {isLoading ? (
                <div className="h-12 w-48 animate-pulse rounded-lg bg-card-subtle" />
              ) : latest ? (
                <>
                  {unit === "$" ? <span className="text-[40px] font-bold leading-none text-primary text-numeric">$</span> : null}
                  <span className={`text-[40px] font-bold leading-none text-numeric transition-colors ${isPriceUpdating ? "text-brand" : "text-primary"}`}>
                    {latest}
                  </span>
                  {unit !== "$" ? <span className="text-lg font-semibold text-secondary">{unit}</span> : null}
                  {alternatePrice ? (
                    <span className="text-sm font-semibold text-secondary">
                      {alternatePrice}
                    </span>
                  ) : null}
                </>
              ) : (
                <span className="text-base text-secondary">가격 데이터 준비 중</span>
              )}
            </div>

            {isFiniteNumber(effectiveChangePercent) ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="neutral">전 거래일 대비</Badge>
                <span className={`font-bold text-numeric ${getTrendClassName(effectiveChangePercent)}`}>
                  {formatSigned(convertedChange)} {unit} ({formatPercent(effectiveChangePercent)})
                </span>
                {asset?.previousClose ? (
                  <span className="text-secondary">
                    전일종가 {formatMoney(asset.previousClose, asset, currencyMode)} {unit}
                  </span>
                ) : null}
                {realtimeQuote ? (
                  <span className="inline-flex items-center gap-1 text-secondary">
                    <span className={`h-2 w-2 rounded-[999px] ${realtimeQuote.marketState === "REGULAR" ? "animate-pulse bg-green-500" : "bg-secondary"}`} />
                    {realtimeQuote.marketState === "REGULAR" ? "거래 중" : "장 마감"}
                    {quoteUpdatedAt ? ` · ${formatClock(quoteUpdatedAt)} 기준` : ""}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            {canConvert ? (
              <CurrencyToggle
                value={currencyMode === "krw" ? "₩" : asset?.currency === "USD" ? "$" : asset?.currency ?? "$"}
                ariaLabel="통화 전환"
                onToggle={() =>
                  setCurrencyMode((mode) => (mode === "krw" ? "native" : "krw"))
                }
              />
            ) : null}
            <WatchlistButton
              symbol={symbol}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-border-strong px-4 text-sm font-bold text-primary transition hover:bg-card-subtle focus:outline-none focus:ring-2 focus:ring-brand/35"
            />
            <AddToPortfolioButton
              symbol={symbol}
              currentPrice={asset?.latestPrice}
              currency={asset?.currency}
            />
            <Button href={`/advanced/dates?asset=${encodeURIComponent(symbol)}`} className="hidden md:inline-flex">
              시뮬레이션 시작 →
            </Button>
          </div>
        </div>
      </Card>

      {asset ? (
        <AssetMetaCards
          asset={asset}
          quote={realtimeQuote}
          currencyMode={currencyMode}
        />
      ) : null}

      <div className="sticky top-16 z-20 -mx-4 border-b border-border bg-page/95 px-4 backdrop-blur sm:-mx-6 sm:px-6">
        <nav className="mx-auto flex max-w-5xl gap-6" aria-label="자산 상세 탭">
          {tabs.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              aria-pressed={tab === item.value}
              className={`border-b-2 py-4 text-[14px] font-medium transition ${
                tab === item.value
                  ? "border-primary text-primary"
                  : "border-transparent text-secondary hover:text-primary"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      {tab === "chart" ? (
        <Card rounded="2xl" padding="lg">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
            <div>
              <h2 className="text-[22px] font-semibold text-primary">가격 차트</h2>
              <p className="mt-1 text-sm text-secondary">
                {asset?.chartSource === "local"
                  ? "파이어족 보유 가격 데이터를 사용합니다."
                  : asset?.chartSource === "yahoo"
                    ? "Yahoo Finance 차트 데이터를 사용합니다."
                    : "차트 데이터가 아직 준비되지 않았습니다."}
              </p>
            </div>
            <div className="grid gap-2">
              <div className="hidden">
                {periods.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setPeriod(item.value)}
                    className={`h-8 rounded-md px-3 text-xs font-bold transition ${
                      period === item.value ? "bg-card text-primary shadow-subtle" : "text-secondary hover:text-primary"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {isFiniteNumber(periodChange.changePercent) ? (
                <div className="flex flex-wrap items-baseline justify-start gap-2 rounded-lg bg-card-subtle px-3 py-2 text-sm sm:justify-end">
                  <span className="text-secondary">{periodLabel} 등락</span>
                  <span className={`font-bold text-numeric ${getTrendClassName(periodChange.changePercent)}`}>
                    {formatSigned(convertedPeriodChange)} {unit} ({formatPercent(periodChange.changePercent)})
                  </span>
                </div>
              ) : null}
              <div className="hidden">
                {(["line", "candle"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setChartMode(mode)}
                    className={`h-8 rounded-md px-4 text-xs font-bold transition ${
                      chartMode === mode ? "bg-card text-primary shadow-subtle" : "text-secondary hover:text-primary"
                    }`}
                  >
                    {mode === "line" ? "라인" : "캔들"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 overflow-hidden">
            {isLoading ? (
              <div className="h-[280px] animate-pulse rounded-xl bg-card-subtle sm:h-[400px]" />
            ) : asset && asset.chart.length > 0 ? (
              <AssetChart
                symbol={symbol}
                data={asset.chart.map((point) => ({
                  date: point.date,
                  open: convertValue(point.open, asset, currencyMode) ?? point.open,
                  high: convertValue(point.high, asset, currencyMode) ?? point.high,
                  low: convertValue(point.low, asset, currencyMode) ?? point.low,
                  close: convertValue(point.close, asset, currencyMode) ?? point.close,
                  volume: point.volume,
                }))}
                currentPeriod={period}
                onPeriodChange={setPeriod}
                realtimePriceMultiplier={
                  currencyMode === "krw" && asset.currency !== "KRW"
                    ? isFiniteNumber(asset.fields.usdKrw)
                      ? asset.fields.usdKrw
                      : FALLBACK_USD_KRW
                    : 1
                }
                priceLabel={unit}
              />
            ) : (
              <div className="grid h-[280px] place-items-center rounded-xl bg-card-subtle text-sm text-secondary sm:h-[400px]">
                차트 데이터 없음
              </div>
            )}
          </div>
          {error ? <p className="mt-4 text-sm font-semibold text-up">{error}</p> : null}
          {asset?.warnings.map((warning) => (
            <p key={warning} className="mt-4 text-sm text-secondary">{warning}</p>
          ))}
        </Card>
      ) : null}

      {tab === "info" && asset ? (
        <AssetInfoPanel asset={asset} symbol={symbol} displayName={displayName} currencyMode={currencyMode} metricItems={metricItems} />
      ) : null}

      {tab === "simulate" ? <SimulationPanel symbol={symbol} displayName={displayName} /> : null}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-page/95 p-3 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-5xl gap-2">
          <WatchlistButton
            symbol={symbol}
            className="inline-flex h-[52px] flex-1 items-center justify-center rounded-lg border border-border-strong px-4 text-sm font-bold text-primary transition hover:bg-card-subtle"
          />
          <AddToPortfolioButton
            symbol={symbol}
            currentPrice={asset?.latestPrice}
            currency={asset?.currency}
            className="inline-flex h-[52px] flex-1 items-center justify-center rounded-lg border border-border-strong px-4 text-sm font-bold text-primary transition hover:bg-card-subtle"
          />
          <Button
            size="lg"
            className="flex-[1.5]"
            href={`/advanced/dates?asset=${encodeURIComponent(symbol)}`}
          >
            시뮬레이션 시작 →
          </Button>
        </div>
      </div>
    </div>
  );
}
