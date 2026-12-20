"use client";

import type { Candle, Timeframe } from "@/lib/binance/types";
import type { Asset, AssetType } from "./assets";
import type { YahooQuoteData } from "./yahoo";
import type { OnchainResponse } from "./onchain-types";

export interface MarketQuote extends YahooQuoteData {}

export interface MarketFundamentals {
  symbol: string;
  currency?: string;
  name?: string;
  instrumentType?: string;
  lastPrice: number;
  previousClose: number;
  dividends: { date: number; amount: number }[];
  trailingAnnualDividendRate: number | null;
  dividendYieldPct: number | null;
  quarterlyReturns: { label: string; returnPct: number; startClose: number; endClose: number }[];
  priceEarnings: number | null;
  forwardPE: number | null;
  marketCap: number | null;
  eps: number | null;
  note?: string;
}

export async function fetchMarketFundamentals(asset: Asset): Promise<MarketFundamentals | null> {
  const url = `/api/market?action=fundamentals&asset=${encodeURIComponent(asset.id)}`;
  const data = await getJson<{ fundamentals: MarketFundamentals | null; message?: string }>(url);
  return data.fundamentals ?? null;
}

async function getJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (!res.ok) {
      let msg = `Market ${res.status}`;
      try {
        const body = (await res.json()) as { error?: unknown };
        if (typeof body?.error === "string" && body.error) msg = body.error;
      } catch {}
      throw new Error(msg);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchAssets(type: AssetType | "all", query: string): Promise<Asset[]> {
  const url = `/api/market?action=assets&type=${encodeURIComponent(type)}&q=${encodeURIComponent(query)}`;
  const data = await getJson<{ assets: Asset[] }>(url);
  return Array.isArray(data.assets) ? data.assets : [];
}

export type ChartRange = "default" | "1H" | "1D" | "1W" | "1M" | "6M" | "YTD" | "1Y" | "5Y" | "ALL";

export async function fetchMarketCandles(
  asset: Asset,
  timeframe: Timeframe,
  range: ChartRange = "default",
): Promise<Candle[]> {
  const url = `/api/market?action=candles&asset=${encodeURIComponent(asset.id)}&timeframe=${encodeURIComponent(timeframe)}&range=${encodeURIComponent(range)}`;
  const data = await getJson<{ candles: Candle[] }>(url);
  if (!Array.isArray(data.candles)) return [];
  // Segunda validación en cliente: nunca confiamos en la forma del JSON.
  return data.candles.filter(
    (c) =>
      c &&
      typeof c.time === "number" &&
      Number.isFinite(c.open) &&
      Number.isFinite(c.high) &&
      Number.isFinite(c.low) &&
      Number.isFinite(c.close) &&
      c.close > 0,
  );
}

export async function fetchMarketQuote(asset: Asset): Promise<MarketQuote | null> {
  const url = `/api/market?action=quote&asset=${encodeURIComponent(asset.id)}`;
  const data = await getJson<{ quote: MarketQuote | null }>(url);
  return data.quote ?? null;
}

export async function fetchBinanceQuotes(symbols: string[]) {
  const url = `/api/market?action=quotes&symbols=${encodeURIComponent(symbols.join(","))}`;
  const data = await getJson<{
    quotes: {
      symbol: string;
      lastPrice: number;
      priceChangePercent: number;
    }[];
  }>(url);
  return Array.isArray(data.quotes) ? data.quotes : [];
}

const ONCHAIN_CACHE_MS = 10 * 60 * 1000;
const onchainCache = new Map<string, { at: number; data: OnchainResponse }>();
const onchainInflight = new Map<string, Promise<OnchainResponse>>();

/**
 * Cache corta en cliente por activo para no repetir llamadas al servidor.
 * El servidor revalida la fuente externa (BGeometrics BTC) por 24h.
 */
export async function fetchOnchain(assetId: string): Promise<OnchainResponse> {
  const key = assetId.trim().toUpperCase();
  const cached = onchainCache.get(key);
  if (cached && Date.now() - cached.at < ONCHAIN_CACHE_MS) return cached.data;
  const inflight = onchainInflight.get(key);
  if (inflight) return inflight;

  const promise = (async () => {
    const data = await getJson<OnchainResponse>(`/api/market?action=onchain&asset=${encodeURIComponent(key)}`);
    if (!data || typeof data !== "object" || !data.series) {
      throw new Error("Respuesta on-chain inválida");
    }
    // Cachear aunque esté parcialmente vacío: evita martillar la fuente cuando hay 429.
    onchainCache.set(key, { at: Date.now(), data });
    return data;
  })();

  onchainInflight.set(key, promise);
  try {
    return await promise;
  } finally {
    onchainInflight.delete(key);
  }
}
