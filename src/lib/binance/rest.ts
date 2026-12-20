import type { Candle, SymbolInfo, Ticker24h, Timeframe } from "./types";
import {
  isTimeframe,
  normalizeBinanceSymbol,
  sanitizeBinanceSymbols,
} from "@/lib/market/validate";

const BASE = "https://api.binance.com/api/v3";

/** Timeout defensivo: nunca dejamos una petición colgada indefinidamente. */
function fetchJson(url: string, timeoutMs = 12000): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { cache: "no-store", signal: controller.signal })
    .then((res) => {
      if (!res.ok) throw new Error(`Binance ${res.status}`);
      return res.json();
    })
    .finally(() => clearTimeout(timeout));
}

function finite(n: unknown): number {
  const v = typeof n === "string" ? Number(n) : (n as number);
  return Number.isFinite(v) ? v : 0;
}

function mapKlines(data: unknown): Candle[] {
  if (!Array.isArray(data)) return [];
  return (data as unknown[][])
    .filter((k) => Array.isArray(k) && typeof k[0] === "number")
    .map((k) => ({
      time: Math.floor((k[0] as number) / 1000),
      open: finite(k[1]),
      high: finite(k[2]),
      low: finite(k[3]),
      close: finite(k[4]),
      volume: finite(k[5]),
      isFinal: true,
    }))
    .filter((k) => k.time > 0 && k.close > 0);
}

export async function fetchKlines(
  symbol: string,
  interval: Timeframe,
  limit = 1000,
  startTimeMs?: number,
  endTimeMs?: number,
): Promise<Candle[]> {
  const safeSymbol = normalizeBinanceSymbol(symbol);
  if (!safeSymbol) throw new Error("Símbolo Binance inválido");
  if (!isTimeframe(interval)) throw new Error("Timeframe inválido");
  const safeLimit = Math.max(1, Math.min(1000, Math.floor(limit) || 1000));

  const q = new URLSearchParams({
    symbol: safeSymbol,
    interval,
    limit: String(safeLimit),
  });
  if (typeof startTimeMs === "number" && Number.isFinite(startTimeMs) && startTimeMs > 0) {
    q.set("startTime", String(Math.floor(startTimeMs)));
  }
  if (typeof endTimeMs === "number" && Number.isFinite(endTimeMs) && endTimeMs > 0) {
    q.set("endTime", String(Math.floor(endTimeMs)));
  }
  const url = `${BASE}/klines?${q.toString()}`;
  return mapKlines(await fetchJson(url));
}

/** Fetch paginado hacia adelante (capped) para rangos largos. */
export async function fetchKlinesPaged(
  symbol: string,
  interval: Timeframe,
  startTimeMs: number,
  endTimeMs: number,
  maxCandles = 5000,
): Promise<Candle[]> {
  const out: Candle[] = [];
  let cursor = Math.max(0, Math.floor(startTimeMs));
  const end = Math.floor(endTimeMs);
  for (let i = 0; i < 10 && cursor < end && out.length < maxCandles; i++) {
    const batch = await fetchKlines(symbol, interval, 1000, cursor, end);
    if (batch.length === 0) break;
    for (const c of batch) {
      if (out.length === 0 || c.time > out[out.length - 1].time) out.push(c);
    }
    const last = batch[batch.length - 1];
    const next = last.time * 1000 + 1;
    if (next <= cursor) break;
    cursor = next;
    if (batch.length < 1000) break;
  }
  return out.slice(-maxCandles);
}

export async function fetchTicker24h(symbol: string): Promise<Ticker24h> {
  const safeSymbol = normalizeBinanceSymbol(symbol);
  if (!safeSymbol) throw new Error("Símbolo Binance inválido");
  const url = `${BASE}/ticker/24hr?symbol=${encodeURIComponent(safeSymbol)}`;
  const t = (await fetchJson(url)) as Record<string, string>;
  return {
    symbol: String(t.symbol ?? safeSymbol),
    lastPrice: finite(t.lastPrice),
    priceChange: finite(t.priceChange),
    priceChangePercent: finite(t.priceChangePercent),
    highPrice: finite(t.highPrice),
    lowPrice: finite(t.lowPrice),
    volume: finite(t.volume),
    quoteVolume: finite(t.quoteVolume),
  };
}

export async function fetchTickers24h(symbols: string[]): Promise<Ticker24h[]> {
  const safe = sanitizeBinanceSymbols(symbols);
  if (safe.length === 0) return [];
  const arr = JSON.stringify(safe);
  const url = `${BASE}/ticker/24hr?symbols=${encodeURIComponent(arr)}`;
  const data = (await fetchJson(url)) as Record<string, string>[];
  if (!Array.isArray(data)) return [];
  return data.map((t) => ({
    symbol: String(t.symbol ?? ""),
    lastPrice: finite(t.lastPrice),
    priceChange: finite(t.priceChange),
    priceChangePercent: finite(t.priceChangePercent),
    highPrice: finite(t.highPrice),
    lowPrice: finite(t.lowPrice),
    volume: finite(t.volume),
    quoteVolume: finite(t.quoteVolume),
  }));
}

let cachedSymbols: SymbolInfo[] | null = null;
let cachedAt = 0;

export async function fetchExchangeSymbols(): Promise<SymbolInfo[]> {
  // Cache con TTL: evita abusar del endpoint y reduce superficie de datos.
  if (cachedSymbols && Date.now() - cachedAt < 6 * 60 * 60 * 1000) return cachedSymbols;
  const data = (await fetchJson(`${BASE}/exchangeInfo`, 15000)) as {
    symbols?: Record<string, unknown>[];
  };
  const symbols = Array.isArray(data.symbols) ? data.symbols : [];
  cachedSymbols = symbols
    .filter(
      (s) =>
        s.status === "TRADING" &&
        s.quoteAsset === "USDT" &&
        typeof s.symbol === "string" &&
        /^[A-Z0-9]{3,30}$/.test(s.symbol),
    )
    .map((s) => ({
      symbol: s.symbol as string,
      baseAsset: typeof s.baseAsset === "string" ? s.baseAsset : "",
      quoteAsset: "USDT",
      status: "TRADING",
    }));
  cachedAt = Date.now();
  return cachedSymbols;
}
