/**
 * Validación central de todos los identificadores que llegan desde la UI,
 * localStorage o parámetros de URL. Nada de esto es "input de confianza".
 */

import type { Timeframe } from "@/lib/binance/types";

export const BINANCE_TIMEFRAMES = [
  "1s",
  "1m",
  "3m",
  "5m",
  "15m",
  "30m",
  "1h",
  "2h",
  "4h",
  "6h",
  "8h",
  "12h",
  "1d",
  "3d",
  "1w",
  "1M",
] as const;

export const CHART_RANGES = [
  "default",
  "1H",
  "1D",
  "1W",
  "1M",
  "6M",
  "YTD",
  "1Y",
  "5Y",
  "ALL",
] as const;

export type ChartRange = (typeof CHART_RANGES)[number];

export function isChartRange(value: unknown): value is ChartRange {
  return typeof value === "string" && (CHART_RANGES as readonly string[]).includes(value);
}

export function normalizeChartRange(value: unknown, fallback: ChartRange = "default"): ChartRange {
  return isChartRange(value) ? value : fallback;
}

/**
 * Símbolo Binance: 3-30 letras/dígitos, siempre sin caracteres especiales.
 * Esto evita path traversal o inyección de query strings al construir URLs.
 */
const BINANCE_SYMBOL_RE = /^[A-Z0-9]{3,30}$/;

/**
 * Símbolo de Yahoo: puede contener letras, dígitos, punto, guion, circunflejo
 * (índices) y el sufijo =X (forex/crypto). Sin espacios ni caracteres de URL.
 */
const YAHOO_SYMBOL_RE = /^[A-Z0-9.^=-]{1,30}$/;

export function isBinanceSymbol(value: unknown): value is string {
  return typeof value === "string" && BINANCE_SYMBOL_RE.test(value);
}

export function isYahooSymbol(value: unknown): value is string {
  return (
    typeof value === "string" &&
    YAHOO_SYMBOL_RE.test(value) &&
    !value.includes("..") &&
    !value.includes("==")
  );
}

export function normalizeBinanceSymbol(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  return isBinanceSymbol(normalized) ? normalized : null;
}

export function normalizeYahooSymbol(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  return isYahooSymbol(normalized) ? normalized : null;
}

export function isTimeframe(value: unknown): value is Timeframe {
  return (
    typeof value === "string" &&
    (BINANCE_TIMEFRAMES as readonly string[]).includes(value)
  );
}

export function normalizeTimeframe(value: unknown, fallback: Timeframe): Timeframe {
  return isTimeframe(value) ? value : fallback;
}

export function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

/** Sanitiza un array de símbolos Binance, descartando cualquier entrada inválida. */
export function sanitizeBinanceSymbols(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out = new Set<string>();
  for (const item of input) {
    const symbol = normalizeBinanceSymbol(item);
    if (symbol) out.add(symbol);
  }
  return [...out].slice(0, 250);
}
