"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { parseAssetId } from "@/lib/market/assets";
import {
  isTimeframe,
  normalizeBinanceSymbol,
  normalizeTimeframe,
  sanitizeBinanceSymbols,
} from "@/lib/market/validate";
import type { Timeframe } from "@/lib/binance/types";
import type { Theme } from "@/lib/theme";

export type IndicatorKey =
  | "ema20"
  | "ema50"
  | "ema200"
  | "rsi"
  | "macd"
  | "adx"
  | "volume";

export type DrawingTool =
  | "cursor"
  | "hline"
  | "measure"
  | "pencil"
  | "line"
  | "eraser";

export interface PriceLine {
  id: string;
  /** ID universal del activo (BINANCE:BTCUSDT | YAHOO:AAPL). */
  symbol: string;
  price: number;
}

export interface FreehandPoint {
  time: number;
  price: number;
}

export interface FreehandDrawing {
  id: string;
  symbol: string;
  color: string;
  width: number;
  points: FreehandPoint[];
  seq: number;
}

export interface LineDrawing {
  id: string;
  symbol: string;
  color: string;
  width: number;
  a: FreehandPoint;
  b: FreehandPoint;
  seq: number;
}

export interface ChartNote {
  id: string;
  assetId: string;
  text: string;
  createdAt: number;
}

export type CustomIndicatorKind = "sma" | "ema";

export interface CustomIndicator {
  id: string;
  kind: CustomIndicatorKind;
  period: number;
  color: string;
  /** Si false, se calcula pero no se muestra. */
  hidden: boolean;
}

export type ChartRange =
  | "default"
  | "1H"
  | "1D"
  | "1W"
  | "1M"
  | "6M"
  | "YTD"
  | "1Y"
  | "5Y"
  | "ALL";

export type PriceScaleMode = "normal" | "log" | "fromZero";

export interface HelpTarget {
  kind: "technical" | "onchain" | "custom" | "fundamental";
  key: string;
}

export interface IndicatorConfig {
  ema20: number;
  ema50: number;
  ema200: number;
  rsi: number;
  macdFast: number;
  macdSlow: number;
  macdSignal: number;
  adx: number;
}

export const DEFAULT_CONFIG: IndicatorConfig = {
  ema20: 20,
  ema50: 50,
  ema200: 200,
  rsi: 14,
  macdFast: 12,
  macdSlow: 26,
  macdSignal: 9,
  adx: 14,
};

export const INDICATOR_COLORS: Record<IndicatorKey, string> = {
  ema20: "#ffb74d",
  ema50: "#2962ff",
  ema200: "#ab47bc",
  rsi: "#ab47bc",
  macd: "#2962ff",
  adx: "#ff6d00",
  volume: "#787b86",
};

export const DRAWING_COLORS = [
  { name: "Azul", value: "#2962ff" },
  { name: "Rojo", value: "#ef5350" },
  { name: "Verde", value: "#26a69a" },
  { name: "Amarillo", value: "#ffb74d" },
  { name: "Morado", value: "#ab47bc" },
  { name: "Contraste", value: "#e1e4ea" },
] as const;

export const CUSTOM_COLORS = [
  "#f97316",
  "#06b6d4",
  "#a3e635",
  "#e879f9",
  "#f43f5e",
  "#60a5fa",
];

export const DEFAULT_WATCHLIST = [
  "BTCUSDT",
  "ETHUSDT",
  "SOLUSDT",
  "BNBUSDT",
  "XRPUSDT",
  "DOGEUSDT",
  "ADAUSDT",
  "AVAXUSDT",
  "LINKUSDT",
  "MATICUSDT",
];

const VALID_INDICATOR_KEYS: IndicatorKey[] = [
  "ema20",
  "ema50",
  "ema200",
  "rsi",
  "macd",
  "adx",
  "volume",
];

const VALID_RANGES: ChartRange[] = [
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
];

function normalizeRange(value: unknown): ChartRange {
  return typeof value === "string" && (VALID_RANGES as string[]).includes(value)
    ? (value as ChartRange)
    : "default";
}

function normalizePriceScaleMode(value: unknown): PriceScaleMode {
  return value === "log" || value === "fromZero" || value === "normal" ? value : "normal";
}

function safeBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function safeNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.floor(n))) : fallback;
}

function sanitizeFlags(input: unknown, defaults: Record<IndicatorKey, boolean>) {
  const obj = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const out = { ...defaults };
  for (const key of VALID_INDICATOR_KEYS) out[key] = safeBool(obj[key], defaults[key]);
  return out;
}

function sanitizeConfig(input: unknown): IndicatorConfig {
  const obj = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  return {
    ema20: safeNumber(obj.ema20, 2, 500, DEFAULT_CONFIG.ema20),
    ema50: safeNumber(obj.ema50, 2, 500, DEFAULT_CONFIG.ema50),
    ema200: safeNumber(obj.ema200, 2, 500, DEFAULT_CONFIG.ema200),
    rsi: safeNumber(obj.rsi, 2, 100, DEFAULT_CONFIG.rsi),
    macdFast: safeNumber(obj.macdFast, 2, 100, DEFAULT_CONFIG.macdFast),
    macdSlow: safeNumber(obj.macdSlow, 2, 200, DEFAULT_CONFIG.macdSlow),
    macdSignal: safeNumber(obj.macdSignal, 2, 100, DEFAULT_CONFIG.macdSignal),
    adx: safeNumber(obj.adx, 2, 100, DEFAULT_CONFIG.adx),
  };
}

/** Acepta IDs universales y, por compatibilidad, s├¡mbolos Binance antiguos. */
function normalizeScope(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 64) return null;
  if (parseAssetId(input)) return input;
  const binance = normalizeBinanceSymbol(input);
  return binance ? `BINANCE:${binance}` : null;
}

function safePoint(value: unknown): FreehandPoint | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Record<string, unknown>;
  const time = Number(p.time);
  const price = Number(p.price);
  if (!Number.isFinite(time) || !Number.isFinite(price)) return null;
  if (price <= 0 || time < 0 || time > 4102444800) return null;
  return { time, price };
}

function safeColor(input: unknown): string {
  return DRAWING_COLORS.find((c) => c.value === input)?.value ?? DRAWING_COLORS[0].value;
}

function sanitizeNotes(input: unknown): ChartNote[] {
  if (!Array.isArray(input)) return [];
  const out: ChartNote[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const n = item as Record<string, unknown>;
    const id = typeof n.id === "string" && n.id.length <= 80 ? n.id : makeId();
    const assetId = normalizeScope(n.assetId);
    const text = typeof n.text === "string" ? n.text.trim().slice(0, 280) : "";
    const createdAt = safeNumber(n.createdAt, 0, 4102444800000, Date.now());
    if (!assetId || !text) continue;
    out.push({ id, assetId, text, createdAt });
  }
  return out.slice(-200);
}

function sanitizeCustomIndicators(input: unknown): CustomIndicator[] {
  if (!Array.isArray(input)) return [];
  const out: CustomIndicator[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const c = item as Record<string, unknown>;
    const kind = c.kind === "sma" || c.kind === "ema" ? c.kind : null;
    if (!kind) continue;
    const period = safeNumber(c.period, 2, 500, 20);
    const color =
      typeof c.color === "string" && /^#[0-9a-fA-F]{6}$/.test(c.color)
        ? c.color
        : CUSTOM_COLORS[out.length % CUSTOM_COLORS.length];
    const id = typeof c.id === "string" && c.id.length <= 80 ? c.id : makeId();
    out.push({ id, kind, period, color, hidden: safeBool(c.hidden, false) });
  }
  return out.slice(0, 20);
}

interface ChartState {
  /** ID universal del activo: BINANCE:BTCUSDT | YAHOO:AAPL, etc. */
  assetId: string;
  /** S├¡mbolo Binance del chart principal (para WS/watchlist). */
  symbol: string;
  timeframe: Timeframe;
  range: ChartRange;
  priceScaleMode: PriceScaleMode;
  indicators: Record<IndicatorKey, boolean>;
  hidden: Record<IndicatorKey, boolean>;
  config: IndicatorConfig;
  watchlist: string[];
  theme: Theme;
  showLthRealizedPrice: boolean;
  notes: ChartNote[];
  customIndicators: CustomIndicator[];

  // Ephemeral UI state (no persistido)
  tool: DrawingTool;
  drawingColor: string;
  priceLines: PriceLine[];
  drawings: FreehandDrawing[];
  lines: LineDrawing[];
  seq: number;
  onchainOpen: boolean;
  symbolDialogOpen: boolean;
  settingsTarget: IndicatorKey | null;
  comparatorOpen: boolean;
  notesOpen: boolean;
  alertsOpen: boolean;
  helpTarget: HelpTarget | null;

  setSymbol: (s: string) => void;
  setAssetId: (id: string) => void;
  setTimeframe: (t: Timeframe) => void;
  setRange: (r: ChartRange) => void;
  setPriceScaleMode: (m: PriceScaleMode) => void;
  toggleIndicator: (key: IndicatorKey) => void;
  removeIndicator: (key: IndicatorKey) => void;
  toggleHidden: (key: IndicatorKey) => void;
  setConfig: (patch: Partial<IndicatorConfig>) => void;
  addToWatchlist: (s: string) => void;
  removeFromWatchlist: (s: string) => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setTool: (t: DrawingTool) => void;
  setDrawingColor: (c: string) => void;
  addPriceLine: (price: number, scope: string) => void;
  addDrawing: (scope: string, color: string, points: FreehandPoint[]) => void;
  addLine: (scope: string, color: string, a: FreehandPoint, b: FreehandPoint) => void;
  removeLastDrawing: (scope: string) => void;
  clearDrawings: (scope?: string) => void;
  clearPriceLines: (scope?: string) => void;
  addNote: (assetId: string, text: string) => void;
  removeNote: (id: string) => void;
  addCustomIndicator: (kind: CustomIndicatorKind, period: number) => void;
  removeCustomIndicator: (id: string) => void;
  toggleCustomIndicatorHidden: (id: string) => void;
  setOnchainOpen: (v: boolean) => void;
  toggleShowLthRealizedPrice: () => void;
  setSymbolDialogOpen: (v: boolean) => void;
  setSettingsTarget: (k: IndicatorKey | null) => void;
  setComparatorOpen: (v: boolean) => void;
  setNotesOpen: (v: boolean) => void;
  setAlertsOpen: (v: boolean) => void;
  setHelpTarget: (t: HelpTarget | null) => void;
}

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export const useChartStore = create<ChartState>()(
  persist(
    (set) => ({
      assetId: "BINANCE:BTCUSDT",
      symbol: "BTCUSDT",
      timeframe: "15m",
      range: "default",
      priceScaleMode: "normal",
      indicators: {
        ema20: true,
        ema50: true,
        ema200: false,
        rsi: true,
        macd: false,
        adx: false,
        volume: true,
      },
      hidden: {
        ema20: false,
        ema50: false,
        ema200: false,
        rsi: false,
        macd: false,
        adx: false,
        volume: false,
      },
      config: { ...DEFAULT_CONFIG },
      watchlist: DEFAULT_WATCHLIST,
      theme: "dark",
      showLthRealizedPrice: true,
      notes: [],
      customIndicators: [],

      tool: "cursor",
      drawingColor: DRAWING_COLORS[0].value,
      priceLines: [],
      drawings: [],
      lines: [],
      seq: 0,
      onchainOpen: false,
      symbolDialogOpen: false,
      settingsTarget: null,
      comparatorOpen: false,
      notesOpen: false,
      alertsOpen: false,
      helpTarget: null,

      setSymbol: (symbol) => {
        const safe = normalizeBinanceSymbol(symbol) ?? "BTCUSDT";
        set({ symbol: safe, assetId: `BINANCE:${safe}` });
      },
      setAssetId: (assetId) => {
        const parsed = parseAssetId(assetId);
        if (!parsed) return;
        set({
          assetId,
          symbol: parsed.provider === "binance" ? parsed.symbol : "",
        });
      },
      setTimeframe: (timeframe) =>
        set({ timeframe: isTimeframe(timeframe) ? timeframe : "15m" }),
      setRange: (range) => set({ range: normalizeRange(range) }),
      setPriceScaleMode: (priceScaleMode) => set({ priceScaleMode: normalizePriceScaleMode(priceScaleMode) }),
      toggleIndicator: (key) =>
        set((s) => ({
          indicators: { ...s.indicators, [key]: !s.indicators[key] },
          hidden: !s.indicators[key] ? { ...s.hidden, [key]: false } : s.hidden,
        })),
      removeIndicator: (key) =>
        set((s) => ({
          indicators: { ...s.indicators, [key]: false },
          hidden: { ...s.hidden, [key]: false },
        })),
      toggleHidden: (key) =>
        set((s) => ({ hidden: { ...s.hidden, [key]: !s.hidden[key] } })),
      setConfig: (patch) =>
        set((s) => ({
          config: {
            ...s.config,
            ...Object.fromEntries(
              Object.entries(patch).map(([k, v]) => [
                k,
                safeNumber(v, 2, 500, (s.config as unknown as Record<string, number>)[k] ?? 20),
              ]),
            ),
          } as IndicatorConfig,
        })),
      addToWatchlist: (s) =>
        set((state) => {
          const safe = normalizeBinanceSymbol(s);
          if (!safe || state.watchlist.includes(safe) || state.watchlist.length >= 200) {
            return state;
          }
          return { watchlist: [...state.watchlist, safe] };
        }),
      removeFromWatchlist: (s) =>
        set((state) => ({ watchlist: state.watchlist.filter((x) => x !== s) })),
      setTheme: (theme) => set({ theme: theme === "light" ? "light" : "dark" }),
      toggleTheme: () => set((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),
      setTool: (tool) => set({ tool }),
      setDrawingColor: (color) => set({ drawingColor: safeColor(color) }),
      addPriceLine: (price, scope) =>
        set((state) => {
          const safeScope = normalizeScope(scope);
          if (!safeScope || !Number.isFinite(price) || price <= 0) return state;
          return {
            priceLines: [
              ...state.priceLines.slice(-199),
              { id: makeId(), symbol: safeScope, price },
            ],
          };
        }),
      addDrawing: (scope, color, points) =>
        set((state) => {
          const safeScope = normalizeScope(scope);
          const clean = points.map(safePoint).filter((p): p is FreehandPoint => p !== null);
          if (!safeScope || clean.length < 2) return state;
          const seq = state.seq + 1;
          return {
            seq,
            drawings: [
              ...state.drawings.slice(-49),
              {
                id: makeId(),
                symbol: safeScope,
                color: safeColor(color),
                width: 2,
                points: clean.slice(-500),
                seq,
              },
            ],
          };
        }),
      addLine: (scope, color, a, b) =>
        set((state) => {
          const safeScope = normalizeScope(scope);
          const pa = safePoint(a);
          const pb = safePoint(b);
          if (!safeScope || !pa || !pb) return state;
          const seq = state.seq + 1;
          return {
            seq,
            lines: [
              ...state.lines.slice(-49),
              {
                id: makeId(),
                symbol: safeScope,
                color: safeColor(color),
                width: 2,
                a: pa,
                b: pb,
                seq,
              },
            ],
          };
        }),
      removeLastDrawing: (scope) =>
        set((state) => {
          const safeScope = normalizeScope(scope);
          if (!safeScope) return state;
          const lastDrawing = state.drawings.reduce<FreehandDrawing | null>(
            (best, d) =>
              d.symbol === safeScope && (!best || d.seq > best.seq) ? d : best,
            null,
          );
          const lastLine = state.lines.reduce<LineDrawing | null>(
            (best, l) =>
              l.symbol === safeScope && (!best || l.seq > best.seq) ? l : best,
            null,
          );
          if (!lastDrawing && !lastLine) return state;
          if (lastLine && (!lastDrawing || lastLine.seq > lastDrawing.seq)) {
            return { lines: state.lines.filter((l) => l.id !== lastLine.id) };
          }
          return { drawings: state.drawings.filter((d) => d.id !== lastDrawing!.id) };
        }),
      clearDrawings: (scope) =>
        set((state) => {
          const safeScope = scope ? normalizeScope(scope) : null;
          if (scope && !safeScope) return state;
          return {
            drawings: safeScope
              ? state.drawings.filter((d) => d.symbol !== safeScope)
              : [],
            lines: safeScope ? state.lines.filter((l) => l.symbol !== safeScope) : [],
          };
        }),
      clearPriceLines: (scope) =>
        set((state) => {
          const safeScope = scope ? normalizeScope(scope) : null;
          if (scope && !safeScope) return state;
          return {
            priceLines: safeScope
              ? state.priceLines.filter((p) => p.symbol !== safeScope)
              : [],
          };
        }),
      addNote: (assetId, text) =>
        set((state) => {
          const safeAsset = normalizeScope(assetId);
          const clean = text.trim().slice(0, 280);
          if (!safeAsset || !clean) return state;
          return {
            notes: [
              ...state.notes.slice(-199),
              { id: makeId(), assetId: safeAsset, text: clean, createdAt: Date.now() },
            ],
          };
        }),
      removeNote: (id) =>
        set((state) => ({ notes: state.notes.filter((n) => n.id !== id) })),
      addCustomIndicator: (kind, period) =>
        set((state) => {
          if (kind !== "sma" && kind !== "ema") return state;
          const p = safeNumber(period, 2, 500, 20);
          const exists = state.customIndicators.some((c) => c.kind === kind && c.period === p);
          if (exists || state.customIndicators.length >= 20) return state;
          return {
            customIndicators: [
              ...state.customIndicators,
              {
                id: makeId(),
                kind,
                period: p,
                color: CUSTOM_COLORS[state.customIndicators.length % CUSTOM_COLORS.length],
                hidden: false,
              },
            ],
          };
        }),
      removeCustomIndicator: (id) =>
        set((state) => ({
          customIndicators: state.customIndicators.filter((c) => c.id !== id),
        })),
      toggleCustomIndicatorHidden: (id) =>
        set((state) => ({
          customIndicators: state.customIndicators.map((c) =>
            c.id === id ? { ...c, hidden: !c.hidden } : c,
          ),
        })),
      setOnchainOpen: (onchainOpen) => set({ onchainOpen }),
      toggleShowLthRealizedPrice: () =>
        set((s) => ({ showLthRealizedPrice: !s.showLthRealizedPrice })),
      setSymbolDialogOpen: (symbolDialogOpen) => set({ symbolDialogOpen }),
      setSettingsTarget: (settingsTarget) => set({ settingsTarget }),
      setComparatorOpen: (comparatorOpen) => set({ comparatorOpen }),
      setNotesOpen: (notesOpen) => set({ notesOpen }),
      setAlertsOpen: (alertsOpen) => set({ alertsOpen }),
      setHelpTarget: (helpTarget) => set({ helpTarget }),
    }),
    {
      name: "tv-gratis-chart-state",
      version: 4,
      storage: createJSONStorage(() => localStorage),
      // v3 ÔåÆ v4: merge sanea y completa campos nuevos.
      migrate: (persisted) => persisted as ChartState,
      // Sanitizamos TODO lo que vuelve de localStorage: un estado manipulado
      // nunca puede inyectar s├¡mbolos raros en URLs ni romper el render.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ChartState>;
        const assetId = normalizeScope(p.assetId);
        return {
          ...current,
          assetId: assetId ?? current.assetId,
          symbol: normalizeBinanceSymbol(p.symbol) ?? current.symbol,
          timeframe: normalizeTimeframe(
            p.timeframe,
            isTimeframe(current.timeframe) ? current.timeframe : "15m",
          ),
          range: normalizeRange((p as Record<string, unknown>).range),
          priceScaleMode: normalizePriceScaleMode((p as Record<string, unknown>).priceScaleMode),
          indicators: sanitizeFlags(p.indicators, current.indicators),
          hidden: sanitizeFlags(p.hidden, current.hidden),
          config: sanitizeConfig(p.config),
          watchlist: Array.isArray(p.watchlist)
            ? sanitizeBinanceSymbols(p.watchlist).slice(0, 200)
            : current.watchlist,
          theme: p.theme === "light" ? "light" : "dark",
          showLthRealizedPrice: safeBool(p.showLthRealizedPrice, true),
          notes: sanitizeNotes(p.notes),
          customIndicators: sanitizeCustomIndicators(p.customIndicators),
        };
      },
      partialize: (s) => ({
        assetId: s.assetId,
        symbol: s.symbol,
        timeframe: s.timeframe,
        range: s.range,
        priceScaleMode: s.priceScaleMode,
        indicators: s.indicators,
        hidden: s.hidden,
        config: s.config,
        watchlist: s.watchlist,
        theme: s.theme,
        showLthRealizedPrice: s.showLthRealizedPrice,
        notes: s.notes,
        customIndicators: s.customIndicators,
      }),
    },
  ),
);
