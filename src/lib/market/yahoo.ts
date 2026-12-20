/**
 * Cliente de endpoints publicos de Yahoo Finance.
 * Se ejecuta SOLO en el servidor (Route Handler): el browser nunca habla
 * directamente con Yahoo, lo que evita CORS y mantiene la superficie pequena.
 */

import "server-only";
import type { Candle } from "@/lib/binance/types";
import { YAHOO_INTERVALS } from "./assets";
import type { Timeframe } from "@/lib/binance/types";

const YAHOO_BASE = "https://query1.finance.yahoo.com/v8/finance/chart";
const YAHOO_SUMMARY_BASE = "https://query2.finance.yahoo.com/v10/finance/quoteSummary";

interface YahooQuote {
  open: (number | null)[];
  high: (number | null)[];
  low: (number | null)[];
  close: (number | null)[];
  volume: (number | null)[];
}

interface YahooDividendEvent {
  amount?: number;
  date?: number;
}

interface YahooResponse {
  chart?: {
    result?: {
      meta?: {
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        regularMarketDayHigh?: number;
        regularMarketDayLow?: number;
        regularMarketVolume?: number;
        longName?: string;
        shortName?: string;
        currency?: string;
        instrumentType?: string;
      };
      timestamp?: number[];
      indicators?: { quote?: YahooQuote[]; adjclose?: { adjclose?: (number | null)[] }[] };
      events?: {
        dividends?: Record<string, YahooDividendEvent>;
        splits?: Record<string, { date?: number; numerator?: number; denominator?: number }>;
      };
    }[];
    error?: { description?: string } | null;
  };
}

export interface YahooDividend {
  date: number; // unix seconds
  amount: number;
}

export interface YahooQuarterReturn {
  label: string; // e.g. 2026-Q1
  returnPct: number;
  startClose: number;
  endClose: number;
}

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

async function fetchChart(symbol: string, interval: string, range: string): Promise<YahooResponse> {
  const url = `${YAHOO_BASE}/${encodeURIComponent(symbol)}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}&includeAdjustedClose=true&events=div%2Csplit`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: {
        "User-Agent": UA,
        Accept: "application/json",
      },
    });
    if (!res.ok) throw new Error(`Yahoo ${res.status}`);
    return (await res.json()) as YahooResponse;
  } finally {
    clearTimeout(timeout);
  }
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

const RANGE_TO_YAHOO: Record<string, string> = {
  "1H": "1d",
  "1D": "5d",
  "1W": "1mo",
  "1M": "3mo",
  "6M": "6mo",
  YTD: "ytd",
  "1Y": "1y",
  "5Y": "5y",
  ALL: "max",
};

function yahooIntervalForRange(timeframe: Timeframe, range: string): string {
  // Para rangos largos usamos intervalos mas gruesos si el timeframe es muy fino.
  if (range === "5Y" || range === "ALL") {
    if (["1m", "3m", "5m", "15m", "30m"].includes(timeframe)) return "1d";
    if (["1h", "2h", "4h", "6h", "8h", "12h"].includes(timeframe)) return "1d";
    return (YAHOO_INTERVALS[timeframe] ?? YAHOO_INTERVALS["1d"]).interval;
  }
  if (range === "1Y" || range === "YTD" || range === "6M") {
    if (["1m", "3m", "5m"].includes(timeframe)) return "1h";
    return (YAHOO_INTERVALS[timeframe] ?? YAHOO_INTERVALS["1d"]).interval;
  }
  return (YAHOO_INTERVALS[timeframe] ?? YAHOO_INTERVALS["1d"]).interval;
}

export async function fetchYahooCandles(
  symbol: string,
  timeframe: Timeframe,
  range: string = "default",
): Promise<Candle[]> {
  const mapping = YAHOO_INTERVALS[timeframe] ?? YAHOO_INTERVALS["1d"];
  const yahooRange = range !== "default" ? (RANGE_TO_YAHOO[range] ?? mapping.range) : mapping.range;
  const interval = range !== "default" ? yahooIntervalForRange(timeframe, range) : mapping.interval;
  const body = await fetchChart(symbol, interval, yahooRange);
  const result = body.chart?.result?.[0];
  if (!result || !Array.isArray(result.timestamp)) return [];

  const q = result.indicators?.quote?.[0];
  if (!q) return [];
  const adj = result.indicators?.adjclose?.[0]?.adjclose;

  const out: Candle[] = [];
  for (let i = 0; i < result.timestamp.length; i++) {
    const t = result.timestamp[i];
    const o = q.open?.[i];
    const h = q.high?.[i];
    const l = q.low?.[i];
    let c = q.close?.[i];
    if (
      typeof t !== "number" ||
      typeof o !== "number" ||
      typeof h !== "number" ||
      typeof l !== "number" ||
      typeof c !== "number" ||
      c <= 0
    ) {
      continue;
    }
    // Ajustar por splits/dividendos para que EMA/RSI no tengan saltos falsos.
    const adjusted = Array.isArray(adj) ? adj[i] : null;
    if (typeof adjusted === "number" && adjusted > 0 && c !== 0) {
      const factor = adjusted / c;
      if (Number.isFinite(factor) && factor > 0) {
        out.push({
          time: t,
          open: o * factor,
          high: h * factor,
          low: l * factor,
          close: adjusted,
          volume: num(q.volume?.[i]),
          isFinal: true,
        });
        continue;
      }
    }
    out.push({
      time: t,
      open: o,
      high: h,
      low: l,
      close: c,
      volume: num(q.volume?.[i]),
      isFinal: true,
    });
  }
  const max = range === "default" ? 1000 : 5000;
  return out.slice(-max);
}

export interface YahooQuoteData {
  lastPrice: number;
  change: number;
  changePercent: number;
  highPrice: number;
  lowPrice: number;
  volume: number;
  previousClose: number;
}

export interface YahooFundamentalsData {
  symbol: string;
  currency?: string;
  name?: string;
  instrumentType?: string;
  lastPrice: number;
  previousClose: number;
  dividends: YahooDividend[];
  trailingAnnualDividendRate: number | null;
  dividendYieldPct: number | null;
  quarterlyReturns: YahooQuarterReturn[];
  priceEarnings: number | null;
  forwardPE: number | null;
  marketCap: number | null;
  eps: number | null;
  note?: string;
}

function extractDividends(body: YahooResponse): YahooDividend[] {
  const divs = body.chart?.result?.[0]?.events?.dividends;
  if (!divs || typeof divs !== "object") return [];
  const out: YahooDividend[] = [];
  for (const v of Object.values(divs)) {
    const date = Number(v?.date);
    const amount = Number(v?.amount);
    if (Number.isFinite(date) && date > 0 && Number.isFinite(amount) && amount >= 0) {
      out.push({ date: Math.floor(date), amount });
    }
  }
  return out.sort((a, b) => a.date - b.date).slice(-40);
}

function quarterLabel(tsSec: number): string {
  const d = new Date(tsSec * 1000);
  const q = Math.floor(d.getUTCMonth() / 3) + 1;
  return `${d.getUTCFullYear()}-Q${q}`;
}

function computeQuarterlyReturns(candles: Candle[]): YahooQuarterReturn[] {
  if (candles.length < 2) return [];
  const byQ = new Map<string, { first: number; last: number }>();
  for (const c of candles) {
    const label = quarterLabel(c.time);
    const prev = byQ.get(label);
    if (!prev) byQ.set(label, { first: c.close, last: c.close });
    else prev.last = c.close;
  }
  const out: YahooQuarterReturn[] = [];
  for (const [label, v] of byQ.entries()) {
    if (!Number.isFinite(v.first) || v.first <= 0) continue;
    out.push({
      label,
      returnPct: ((v.last - v.first) / v.first) * 100,
      startClose: v.first,
      endClose: v.last,
    });
  }
  return out.slice(-12);
}

// --- Yahoo crumb/cookie (public, same approach as yfinance) ---
let crumbCache: { cookie: string; crumb: string; at: number } | null = null;
const CRUMB_TTL_MS = 10 * 60 * 1000;

function parseCookieHeader(setCookie: string | null): string {
  if (!setCookie) return "";
  // take first cookie pair
  return setCookie.split(",").map((p) => p.trim().split(";")[0]).filter(Boolean).join("; ");
}

async function getYahooCrumb(): Promise<{ cookie: string; crumb: string } | null> {
  if (crumbCache && Date.now() - crumbCache.at < CRUMB_TTL_MS) return crumbCache;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    // Step 1: get cookie
    const cRes = await fetch("https://fc.yahoo.com", {
      signal: controller.signal,
      redirect: "manual",
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
    });
    const cookie = parseCookieHeader(cRes.headers.get("set-cookie"));
    if (!cookie) return null;

    // Step 2: get crumb
    const r = await fetch("https://query2.finance.yahoo.com/v1/test/getcrumb", {
      signal: controller.signal,
      headers: { "User-Agent": UA, Accept: "*/*", Cookie: cookie },
    });
    if (!r.ok) return null;
    const crumb = (await r.text()).trim();
    if (!crumb || crumb.includes("<")) return null;
    crumbCache = { cookie, crumb, at: Date.now() };
    return crumbCache;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function rawNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (v && typeof v === "object" && "raw" in (v as Record<string, unknown>)) {
    const r = (v as Record<string, unknown>).raw;
    if (typeof r === "number" && Number.isFinite(r)) return r;
  }
  return null;
}

async function fetchYahooQuoteSummary(symbol: string): Promise<{
  priceEarnings: number | null;
  forwardPE: number | null;
  marketCap: number | null;
  eps: number | null;
  dividendYieldPct: number | null;
  dividendRate: number | null;
  name?: string;
  currency?: string;
} | null> {
  const auth = await getYahooCrumb();
  if (!auth) return null;
  const url = `${YAHOO_SUMMARY_BASE}/${encodeURIComponent(symbol)}?modules=price,summaryDetail,defaultKeyStatistics,financialData&crumb=${encodeURIComponent(auth.crumb)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": UA, Accept: "application/json", Cookie: auth.cookie },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = await res.json() as any;
    const result = json?.quoteSummary?.result?.[0];
    if (!result) return null;
    const sd = result.summaryDetail ?? {};
    const ks = result.defaultKeyStatistics ?? {};
    const pr = result.price ?? {};
    const dyRaw = rawNum(sd.dividendYield);
    return {
      priceEarnings: rawNum(sd.trailingPE),
      forwardPE: rawNum(sd.forwardPE) ?? rawNum(ks.forwardPE),
      marketCap: rawNum(pr.marketCap) ?? rawNum(sd.marketCap),
      eps: rawNum(ks.trailingEps),
      dividendYieldPct: dyRaw != null ? dyRaw * 100 : null,
      dividendRate: rawNum(sd.dividendRate),
      name: typeof pr.longName === "string" ? pr.longName : (typeof pr.shortName === "string" ? pr.shortName : undefined),
      currency: typeof pr.currency === "string" ? pr.currency : undefined,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchYahooQuote(symbol: string): Promise<YahooQuoteData | null> {
  const body = await fetchChart(symbol, "1d", "5d");
  const meta = body.chart?.result?.[0]?.meta;
  if (!meta) return null;
  const last = num(meta.regularMarketPrice);
  const prev = num(meta.chartPreviousClose);
  return {
    lastPrice: last,
    change: last - prev,
    changePercent: prev > 0 ? ((last - prev) / prev) * 100 : 0,
    highPrice: num(meta.regularMarketDayHigh),
    lowPrice: num(meta.regularMarketDayLow),
    volume: num(meta.regularMarketVolume),
    previousClose: prev,
  };
}

export async function fetchYahooFundamentals(symbol: string): Promise<YahooFundamentalsData | null> {
  // 5y gives enough history for quarterly returns; events include dividends.
  const [body, summary] = await Promise.all([
    fetchChart(symbol, "1d", "5y"),
    fetchYahooQuoteSummary(symbol),
  ]);
  const result = body.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta) return null;
  const last = num(meta.regularMarketPrice);
  const prev = num(meta.chartPreviousClose);
  const dividends = extractDividends(body);

  // derive TTM dividend from last 365 days
  const oneYearAgo = Date.now() / 1000 - 365 * 24 * 3600;
  const ttm = dividends.filter((d) => d.date >= oneYearAgo).reduce((s, d) => s + d.amount, 0);
  const trailingAnnualDividendRate = summary?.dividendRate ?? (ttm > 0 ? ttm : null);
  const dividendYieldPct = summary?.dividendYieldPct ?? (trailingAnnualDividendRate && last > 0 ? (trailingAnnualDividendRate / last) * 100 : null);

  // compute quarterly returns from candles
  const candles = await fetchYahooCandles(symbol, "1d", "5Y");
  const quarterlyReturns = computeQuarterlyReturns(candles);

  return {
    symbol,
    currency: summary?.currency ?? meta.currency,
    name: summary?.name ?? meta.longName ?? meta.shortName,
    instrumentType: meta.instrumentType,
    lastPrice: last,
    previousClose: prev,
    dividends: dividends.slice(-12),
    trailingAnnualDividendRate,
    dividendYieldPct,
    quarterlyReturns,
    priceEarnings: summary?.priceEarnings ?? null,
    forwardPE: summary?.forwardPE ?? null,
    marketCap: summary?.marketCap ?? null,
    eps: summary?.eps ?? null,
    note: summary
      ? "Fuente: Yahoo Finance (quoteSummary/chart, server-side). Dividendos y rendimientos trimestrales calculados desde hist?rico."
      : "P/E, EPS y Market Cap no disponibles en este momento (fall? el handshake crumb de Yahoo). Dividendos y rendimientos trimestrales se calculan desde hist?rico.",
  };
}
