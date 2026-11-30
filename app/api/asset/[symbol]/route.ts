import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import yahooFinance from "yahoo-finance2";
import {
  assetDescriptionMap,
  getAssetDisplayName,
  getAssetKind,
  getAssetKindLabel,
} from "@/lib/data/assetDetail";
import { getFallbackDescription, getKoreanDescription } from "@/lib/data/descriptions";
import type { TickerData } from "@/lib/simulation/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 900;

type AssetRouteContext = {
  params: { symbol: string };
};

type YahooQuote = {
  shortName?: string;
  longName?: string;
  quoteType?: string;
  currency?: string;
  regularMarketPrice?: number;
  regularMarketChange?: number;
  regularMarketChangePercent?: number;
  marketCap?: number;
  dividendRate?: number;
  trailingAnnualDividendRate?: number;
  trailingAnnualDividendYield?: number;
  dividendYield?: number;
  forwardPE?: number;
  epsForward?: number;
  epsTrailingTwelveMonths?: number;
  beta?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  dividendDate?: number;
  exDividendDate?: number;
  totalAssets?: number;
  netAssets?: number;
  navPrice?: number;
  trailingPE?: number;
  priceToBook?: number;
  fiftyTwoWeekLow?: number;
  fiftyTwoWeekHigh?: number;
  regularMarketPreviousClose?: number;
  regularMarketTime?: number;
  averageDailyVolume3Month?: number;
  regularMarketVolume?: number;
  trailingEps?: number;
  exchange?: string;
  exchangeTimezoneShortName?: string;
  fullExchangeName?: string;
  sector?: string;
  industry?: string;
  fundFamily?: string;
};

type YahooSummaryValue<T = number> = {
  raw?: T;
  fmt?: string;
  longFmt?: string;
};

type YahooQuoteSummary = {
  quoteSummary?: {
    result?: Array<{
      summaryDetail?: {
        previousClose?: YahooSummaryValue;
        dividendRate?: YahooSummaryValue;
        dividendYield?: YahooSummaryValue;
        totalAssets?: YahooSummaryValue;
        navPrice?: YahooSummaryValue;
        fiftyTwoWeekLow?: YahooSummaryValue;
        fiftyTwoWeekHigh?: YahooSummaryValue;
        trailingPE?: YahooSummaryValue;
      };
      defaultKeyStatistics?: {
        priceToBook?: YahooSummaryValue;
      };
      assetProfile?: {
        sector?: string;
        industry?: string;
        longBusinessSummary?: string;
        city?: string;
        state?: string;
        country?: string;
        fullTimeEmployees?: number;
        website?: string;
      };
      fundProfile?: {
        feesExpensesInvestment?: {
          annualReportExpenseRatio?: YahooSummaryValue;
        };
        fundOverview?: {
          categoryName?: string;
        };
        topHoldings?: {
          equityHoldings?: {
            priceToBook?: YahooSummaryValue;
          };
        };
      };
    }>;
  };
};

type YahooAssetProfile = NonNullable<
  NonNullable<YahooQuoteSummary["quoteSummary"]>["result"]
>[number]["assetProfile"];

const periodMap: Record<string, { range: string; interval: string }> = {
  "1d": { range: "5d", interval: "5m" },
  "1w": { range: "1mo", interval: "15m" },
  "1m": { range: "1mo", interval: "1d" },
  "3m": { range: "6mo", interval: "1d" },
  "6m": { range: "6mo", interval: "1d" },
  "1y": { range: "2y", interval: "1d" },
  "5y": { range: "10y", interval: "1wk" },
  max: { range: "max", interval: "1mo" },
};

const yahoo = new yahooFinance({ suppressNotices: ["yahooSurvey"] });

type ProfileExtras = {
  holdings: { symbol: string | null; name: string; percent: number }[];
  sectorWeights: { key: string; percent: number }[];
  sharesOutstanding: number | null;
  listedAt: string | null;
  issuer: string | null;
  category: string | null;
  expenseRatio: number | null;
  aum: number | null;
  nav: number | null;
  description: string | null;
  sector: string | null;
  industry: string | null;
  employees: number | null;
  headquarters: string | null;
  website: string | null;
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const isoDate = (v: unknown) => {
  if (!v) return null;
  const t = v instanceof Date ? v.getTime() : typeof v === "number" ? v * 1000 : new Date(String(v)).getTime();
  return Number.isFinite(t) && t > 0 ? new Date(t).toISOString().slice(0, 10) : null;
};

/**
 * 종목정보 탭에 쓰는 프로필(보유 종목, 섹터 비중, 상장일, 발행주식수 등).
 * 기존 v10 직접 호출은 인증(crumb) 문제로 자주 비어서, 인증을 처리해 주는 yahoo-finance2로 한 번 더 받는다.
 */
async function fetchProfileExtras(symbol: string): Promise<ProfileExtras | null> {
  try {
    const r: any = await yahoo.quoteSummary(
      symbol,
      { modules: ["topHoldings", "fundProfile", "assetProfile", "defaultKeyStatistics", "summaryDetail", "quoteType"] },
      { validateResult: false },
    );
    const holdings = ((r.topHoldings?.holdings ?? []) as Record<string, unknown>[])
      .map((h) => ({ symbol: str(h.symbol), name: str(h.holdingName) ?? str(h.symbol) ?? "", percent: (num(h.holdingPercent) ?? 0) * 100 }))
      .filter((h) => h.name && h.percent > 0)
      .slice(0, 10);
    const sectorWeights = ((r.topHoldings?.sectorWeightings ?? []) as Record<string, unknown>[])
      .flatMap((row) => Object.entries(row).map(([key, value]) => ({ key, percent: (num(value) ?? 0) * 100 })))
      .filter((w) => w.percent > 0.05)
      .sort((a, b) => b.percent - a.percent);
    const profile = r.assetProfile ?? {};
    const expense = num(r.fundProfile?.feesExpensesInvestment?.annualReportExpenseRatio);

    return {
      holdings,
      sectorWeights,
      sharesOutstanding: num(r.defaultKeyStatistics?.sharesOutstanding),
      listedAt: isoDate(r.quoteType?.firstTradeDateEpochUtc) ?? isoDate(r.defaultKeyStatistics?.fundInceptionDate),
      issuer: str(r.fundProfile?.family),
      category: str(r.fundProfile?.categoryName),
      expenseRatio: expense !== null ? expense * 100 : null,
      aum: num(r.summaryDetail?.totalAssets) ?? num(r.defaultKeyStatistics?.totalAssets),
      nav: num(r.summaryDetail?.navPrice),
      description: str(profile.longBusinessSummary),
      sector: str(profile.sector),
      industry: str(profile.industry),
      employees: num(profile.fullTimeEmployees),
      headquarters: [profile.city, profile.state, profile.country].filter(Boolean).join(", ") || null,
      website: str(profile.website),
    };
  } catch {
    return null;
  }
}

async function readLocalTicker(symbol: string) {
  try {
    const filePath = path.join(process.cwd(), "public", "data", `${symbol}.json`);
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as TickerData;
  } catch {
    return null;
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    next: { revalidate },
    signal: AbortSignal.timeout(8_000),
    headers: {
      Accept: "application/json",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 FIRE-LIFE/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`Yahoo Finance responded with ${response.status}`);
  }

  return (await response.json()) as T;
}

async function fetchYahooQuote(symbol: string) {
  try {
    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(
      symbol,
    )}`;
    const payload = await fetchJson<{
      quoteResponse?: { result?: YahooQuote[] };
    }>(url);

    return payload.quoteResponse?.result?.[0] ?? null;
  } catch {
    return null;
  }
}

async function fetchYahooSummary(symbol: string) {
  try {
    const modules = [
      "summaryDetail",
      "defaultKeyStatistics",
      "assetProfile",
      "fundProfile",
    ].join(",");
    const url = `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(
      symbol,
    )}?modules=${modules}`;
    const payload = await fetchJson<YahooQuoteSummary>(url);

    return payload.quoteSummary?.result?.[0] ?? null;
  } catch {
    return null;
  }
}

async function fetchYahooChart(symbol: string, period: string) {
  const option = periodMap[period] ?? periodMap["1y"];
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol,
  )}?range=${option.range}&interval=${option.interval}`;
  const payload = await fetchJson<{
    chart?: {
      result?: Array<{
        timestamp?: number[];
        indicators?: {
          quote?: Array<{
            open?: Array<number | null>;
            high?: Array<number | null>;
            low?: Array<number | null>;
            close?: Array<number | null>;
            volume?: Array<number | null>;
          }>;
        };
      }>;
    };
  }>(url);
  const result = payload.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const quote = result?.indicators?.quote?.[0];
  const opens = quote?.open ?? [];
  const highs = quote?.high ?? [];
  const lows = quote?.low ?? [];
  const closes = quote?.close ?? [];
  const volumes = quote?.volume ?? [];

  return timestamps.flatMap((timestamp, index) => {
    const close = closes[index];

    if (typeof close !== "number" || !Number.isFinite(close)) {
      return [];
    }

    return [
      {
          date:
            period === "1d" || period === "1w"
              ? new Date(timestamp * 1000).toISOString()
              : new Date(timestamp * 1000).toISOString().slice(0, 10),
        open:
          typeof opens[index] === "number" && Number.isFinite(opens[index])
            ? opens[index]
            : close,
        high:
          typeof highs[index] === "number" && Number.isFinite(highs[index])
            ? highs[index]
            : close,
        low:
          typeof lows[index] === "number" && Number.isFinite(lows[index])
            ? lows[index]
            : close,
        close,
        volume:
          typeof volumes[index] === "number" && Number.isFinite(volumes[index])
            ? volumes[index]
            : null,
      },
    ];
  });
}

function getHeadquarters(profile?: YahooAssetProfile) {
  if (!profile) {
    return null;
  }

  return [profile.city, profile.state, profile.country].filter(Boolean).join(", ") || null;
}

function filterLocalPrices(
  prices: TickerData["prices"],
  period: string,
) {
  const rows = prices.map(([date, close]) => ({
    date,
    open: close,
    high: close,
    low: close,
    close,
    volume: null as number | null,
  }));

  if (period === "max") {
    return rows;
  }

  const monthsByPeriod: Record<string, number> = {
    "1m": 1,
    "3m": 3,
    "6m": 6,
    "1y": 12,
    "5y": 60,
  };
  const lastDate = rows[rows.length - 1]?.date;

  if (!lastDate) {
    return [];
  }

  const since = new Date(`${lastDate}T00:00:00Z`);
  since.setUTCMonth(since.getUTCMonth() - (monthsByPeriod[period] ?? 12));
  const sinceDate = since.toISOString().slice(0, 10);

  return rows.filter((row) => row.date >= sinceDate);
}

function formatYield(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) {
    return null;
  }

  return value > 1 ? value : value * 100;
}

function rawValue(value: YahooSummaryValue | undefined) {
  return typeof value?.raw === "number" && Number.isFinite(value.raw)
    ? value.raw
    : null;
}

function getMarketName(symbol: string, local: TickerData | null, quote: YahooQuote | null) {
  if (symbol.includes("=X")) {
    return "외환시장";
  }

  if (symbol.startsWith("^")) {
    return quote?.fullExchangeName ?? local?.exchange ?? "시장 지수";
  }

  return quote?.fullExchangeName ?? quote?.exchange ?? local?.exchange ?? null;
}

export async function GET(request: Request, { params }: AssetRouteContext) {
  const url = new URL(request.url);
  const period = url.searchParams.get("period") ?? "1y";
  const symbol = decodeURIComponent(params.symbol).trim();
  const isPlainAsset = !symbol.includes("=X") && !symbol.startsWith("^");
  const [local, quote, summary, extras, usdKrwQuote] = await Promise.all([
    readLocalTicker(symbol),
    fetchYahooQuote(symbol),
    fetchYahooSummary(symbol),
    isPlainAsset ? fetchProfileExtras(symbol) : Promise.resolve(null),
    symbol === "KRW=X" ? Promise.resolve(null) : fetchYahooQuote("KRW=X"),
  ]);
  const kind = getAssetKind(symbol, local?.category, quote?.quoteType);
  const displayName = getAssetDisplayName({
    symbol,
    localNameKo: local?.name_ko,
    localName: local?.name,
    quoteLongName: quote?.longName,
    quoteShortName: quote?.shortName,
  });
  const localChart = local ? filterLocalPrices(local.prices, period) : [];
  let yahooChart: Awaited<ReturnType<typeof fetchYahooChart>> = [];

  try {
    yahooChart = await fetchYahooChart(symbol, period);
  } catch {
    yahooChart = [];
  }

  const yahooHasOhlc = yahooChart.some(
    (point) =>
      point.open !== point.close || point.high !== point.close || point.low !== point.close,
  );
  const chart =
    yahooHasOhlc || localChart.length === 0
      ? yahooChart
      : localChart;
  const chartSource: "local" | "yahoo" | "none" =
    chart.length === 0 ? "none" : chart === yahooChart ? "yahoo" : "local";
  const latestLocalPrice = local?.prices[local.prices.length - 1]?.[1] ?? null;
  const latestChartPrice = chart[chart.length - 1]?.close ?? null;
  const latestPrice = quote?.regularMarketPrice ?? latestChartPrice ?? latestLocalPrice;
  const previousClose =
    quote?.regularMarketPreviousClose ??
    rawValue(summary?.summaryDetail?.previousClose);
  const chartChange =
    previousClose && latestPrice ? latestPrice - previousClose : null;
  const dividendYield = formatYield(
    quote?.dividendYield ??
      quote?.trailingAnnualDividendYield ??
      rawValue(summary?.summaryDetail?.dividendYield) ??
      undefined,
  );
  const dividendRate =
    quote?.dividendRate ??
    quote?.trailingAnnualDividendRate ??
    rawValue(summary?.summaryDetail?.dividendRate);
  const assetType = getAssetKindLabel(kind);
  const fiftyTwoWeekLow =
    quote?.fiftyTwoWeekLow ?? rawValue(summary?.summaryDetail?.fiftyTwoWeekLow);
  const fiftyTwoWeekHigh =
    quote?.fiftyTwoWeekHigh ?? rawValue(summary?.summaryDetail?.fiftyTwoWeekHigh);
  const latestChartDate = chart[chart.length - 1]?.date ?? null;
  const expenseRatio = rawValue(
    summary?.fundProfile?.feesExpensesInvestment?.annualReportExpenseRatio,
  );

  // 설명: 직접 쓴 한글 한 줄 → (없으면) 업종 정보로 만든 한 문장. 야후의 영문 소개는 "원문"으로 따로 내려준다.
  const originalDescription = summary?.assetProfile?.longBusinessSummary ?? extras?.description ?? null;
  const koreanDescription =
    getKoreanDescription(symbol) ??
    assetDescriptionMap[symbol] ??
    getFallbackDescription({
      kind,
      sector: quote?.sector ?? summary?.assetProfile?.sector ?? extras?.sector,
      industry: quote?.industry ?? summary?.assetProfile?.industry ?? extras?.industry,
      issuer: quote?.fundFamily ?? extras?.issuer,
      category: summary?.fundProfile?.fundOverview?.categoryName ?? extras?.category,
    });

  return NextResponse.json({
    symbol,
    kind,
    displayName,
    name: quote?.longName ?? quote?.shortName ?? local?.name ?? symbol,
    nameKo: local?.name_ko ?? "",
    assetType,
    currency: quote?.currency ?? local?.currency ?? null,
    exchange: getMarketName(symbol, local, quote),
    latestPrice,
    previousClose: previousClose ?? null,
    change: quote?.regularMarketChange ?? chartChange,
    changePercent:
      quote?.regularMarketChangePercent ??
      (chartChange !== null && previousClose ? (chartChange / previousClose) * 100 : null),
    chart,
    chartSource,
    fields: {
      marketCap: quote?.marketCap ?? null,
      dividendRate: dividendRate ?? null,
      dividendYield,
      forwardPE: quote?.forwardPE ?? null,
      aum:
        quote?.totalAssets ??
        quote?.netAssets ??
        rawValue(summary?.summaryDetail?.totalAssets) ??
        extras?.aum ??
        null,
      nav: quote?.navPrice ?? rawValue(summary?.summaryDetail?.navPrice) ?? extras?.nav ?? null,
      premiumDiscount:
        latestPrice && quote?.navPrice
          ? ((latestPrice - quote.navPrice) / quote.navPrice) * 100
          : null,
      expenseRatio: expenseRatio !== null ? formatYield(expenseRatio) : extras?.expenseRatio ?? null,
      underlyingIndex:
        summary?.fundProfile?.fundOverview?.categoryName ??
        extras?.category ??
        (kind === "index" ? displayName : null),
      issuer: quote?.fundFamily ?? extras?.issuer ?? null,
      peRatio: quote?.trailingPE ?? rawValue(summary?.summaryDetail?.trailingPE),
      eps: quote?.epsTrailingTwelveMonths ?? quote?.trailingEps ?? null,
      forwardEps: quote?.epsForward ?? null,
      beta: quote?.beta ?? null,
      priceToBook:
        quote?.priceToBook ??
        rawValue(summary?.defaultKeyStatistics?.priceToBook) ??
        rawValue(summary?.fundProfile?.topHoldings?.equityHoldings?.priceToBook),
      fiftyTwoWeekLow,
      fiftyTwoWeekHigh,
      sector: quote?.sector ?? summary?.assetProfile?.sector ?? extras?.sector ?? null,
      industry: quote?.industry ?? summary?.assetProfile?.industry ?? extras?.industry ?? null,
      previousClose: previousClose ?? null,
      dayHigh: quote?.regularMarketDayHigh ?? null,
      dayLow: quote?.regularMarketDayLow ?? null,
      dividendDate: quote?.dividendDate ?? null,
      exDividendDate: quote?.exDividendDate ?? null,
      latestTradingDate:
        quote?.regularMarketTime
          ? new Date(quote.regularMarketTime * 1000).toISOString().slice(0, 10)
          : latestChartDate,
      volume: quote?.regularMarketVolume ?? null,
      averageVolume: quote?.averageDailyVolume3Month ?? null,
      description: koreanDescription ?? originalDescription,
      descriptionIsOriginal: !koreanDescription && Boolean(originalDescription),
      descriptionOriginal: koreanDescription ? originalDescription : null,
      headquarters: getHeadquarters(summary?.assetProfile) ?? extras?.headquarters ?? null,
      employees: summary?.assetProfile?.fullTimeEmployees ?? extras?.employees ?? null,
      website: summary?.assetProfile?.website ?? extras?.website ?? null,
      holdings: extras?.holdings ?? [],
      sectorWeights: extras?.sectorWeights ?? [],
      sharesOutstanding: extras?.sharesOutstanding ?? null,
      listedAt: extras?.listedAt ?? null,
      usdKrw: usdKrwQuote?.regularMarketPrice ?? null,
    },
    updatedAt: new Date().toISOString(),
    warnings:
      chartSource === "none"
        ? ["차트 데이터를 불러오지 못했습니다. 기본 정보만 표시합니다."]
        : [],
  });
}
