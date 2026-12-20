"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchMarketCandles } from "@/lib/market/client";
import {
  ALL_STATIC_ASSETS,
  CHART_TIMEFRAMES,
  findAsset,
  type Asset,
} from "@/lib/market/assets";
import { ema, rsi, macd } from "@/lib/indicators";
import type { Candle, Timeframe } from "@/lib/binance/types";
import { useChartStore } from "@/lib/store/chart-store";
import { cn } from "@/lib/utils";
import { formatPct } from "@/lib/format";
import { THEME_PALETTES, chartAxisColor, chartGridColor, chartTooltipStyle } from "@/lib/theme";

type CompareMode = "price" | "ema" | "rsi" | "macd";

const MODES: { key: CompareMode; label: string }[] = [
  { key: "price", label: "Precio" },
  { key: "ema", label: "EMA" },
  { key: "rsi", label: "RSI" },
  { key: "macd", label: "MACD" },
];

interface Series {
  asset: Asset;
  candles: Candle[];
  color: string;
}

interface Point {
  time: number;
  label: string;
  [key: string]: number | string;
}

function dateLabel(ts: number): string {
  const d = new Date(ts * 1000);
  return `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function CompareDialog() {
  const open = useChartStore((s) => s.comparatorOpen);
  const setOpen = useChartStore((s) => s.setComparatorOpen);
  const activeAssetId = useChartStore((s) => s.assetId);
  const timeframeStore = useChartStore((s) => s.timeframe);
  const config = useChartStore((s) => s.config);
  const theme = useChartStore((s) => s.theme);
  const palette = THEME_PALETTES[theme];
  const seriesColors = [
    palette.blue,
    palette.yellow,
    palette.green,
    palette.purple,
    palette.red,
  ];
  const tooltipStyle = chartTooltipStyle(theme);

  const [mode, setMode] = useState<CompareMode>("price");
  const [timeframe, setTimeframe] = useState<Timeframe>(timeframeStore);
  const [selectedIds, setSelectedIds] = useState<string[]>([activeAssetId, "YAHOO:SPY"]);
  const [picker, setPicker] = useState("");
  const [series, setSeries] = useState<Series[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  // Geometría del panel: arrastrable desde el header y redimensionable desde la esquina.
  const [geometry, setGeometry] = useState({
    left: 0,
    top: 0,
    width: Math.min(1100, 96 * 10),
    height: Math.min(760, 85 * 10),
    ready: false,
  });
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const resizeRef = useRef<{ startX: number; startY: number; w: number; h: number } | null>(null);

  useEffect(() => {
    if (!open || geometry.ready) return;
    const width = Math.min(1100, Math.max(560, window.innerWidth - 48));
    const height = Math.min(760, Math.max(420, window.innerHeight - 48));
    setGeometry({
      left: Math.max(0, Math.round((window.innerWidth - width) / 2)),
      top: Math.max(0, Math.round((window.innerHeight - height) / 2)),
      width,
      height,
      ready: true,
    });
  }, [open, geometry.ready]);

  useEffect(() => {
    if (open) {
      setTimeframe(timeframeStore);
      setSelectedIds((ids) =>
        ids.includes(activeAssetId) ? ids : [activeAssetId, ...ids].slice(0, 5),
      );
    }
  }, [open, activeAssetId, timeframeStore]);

  useEffect(() => {
    if (!open) return;
    const id = ++requestId.current;
    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all(
      selectedIds.map(async (assetId, i) => {
        const asset = findAsset(assetId);
        if (!asset) return null;
        const candles = await fetchMarketCandles(asset, timeframe);
        return { asset, candles, color: seriesColors[i % seriesColors.length] } as Series;
      }),
    )
      .then((results) => {
        if (cancelled || id !== requestId.current) return;
        const valid = results.filter((s): s is Series => !!s && s.candles.length > 0);
        if (valid.length === 0) setError("No hay datos para los activos seleccionados");
        setSeries(valid);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Error al cargar");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [open, selectedIds, timeframe]);

  const pickerOptions = useMemo(() => {
    const q = picker.trim().toUpperCase();
    return ALL_STATIC_ASSETS.filter(
      (a) => !selectedIds.includes(a.id) && (!q || a.symbol.includes(q) || a.name.toUpperCase().includes(q)),
    ).slice(0, 30);
  }, [picker, selectedIds]);

  /**
   * Construye una serie temporal alineada. Modo "price" normaliza a % desde
   * la primera vela para comparar activos con precios muy distintos.
   */
  const data = useMemo<Point[]>(() => {
    if (series.length === 0) return [];
    const maps = series.map((s) => {
      const m = new Map<number, Candle>();
      s.candles.forEach((c) => m.set(c.time, c));
      return m;
    });
    const times = [...new Set(maps.flatMap((m) => [...m.keys()]))].sort((a, b) => a - b);

    const indicatorValues = series.map((s) => {
      const c = s.candles;
      if (mode === "ema") return new Map(ema(c, config.ema20).map((p) => [p.time, p.value]));
      if (mode === "rsi") return new Map(rsi(c, config.rsi).map((p) => [p.time, p.value]));
      if (mode === "macd") {
        return new Map(macd(c, config.macdFast, config.macdSlow, config.macdSignal).map((p) => [p.time, p.macd]));
      }
      return new Map<number, number>();
    });

    const bases = series.map((s) => s.candles[0]?.close || 1);

    return times.map((time) => {
      const row: Point = { time, label: dateLabel(time) };
      series.forEach((s, i) => {
        const key = `s${i}`;
        const candle = maps[i].get(time);
        if (mode === "price") {
          if (candle) row[key] = ((candle.close - bases[i]) / bases[i]) * 100;
        } else {
          const v = indicatorValues[i].get(time);
          if (typeof v === "number" && Number.isFinite(v)) row[key] = v;
        }
      });
      return row;
    });
  }, [series, mode, config]);

  const lastRow = data.at(-1);
  const Chart = mode === "price" ? AreaChart : LineChart;

  if (!open) return null;

  function onHeaderPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button,input")) return;
    dragRef.current = { dx: e.clientX - geometry.left, dy: e.clientY - geometry.top };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onHeaderPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    const left = Math.max(0, Math.min(window.innerWidth - 120, e.clientX - dragRef.current.dx));
    const top = Math.max(0, Math.min(window.innerHeight - 80, e.clientY - dragRef.current.dy));
    setGeometry((g) => ({ ...g, left, top }));
  }

  function onHeaderPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = null;
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
  }

  function onResizePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    resizeRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      w: geometry.width,
      h: geometry.height,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.stopPropagation();
  }

  function onResizePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (!resizeRef.current) return;
    const r = resizeRef.current;
    setGeometry((g) => ({
      ...g,
      width: Math.max(480, Math.min(window.innerWidth - g.left - 8, r.w + e.clientX - r.startX)),
      height: Math.max(360, Math.min(window.innerHeight - g.top - 8, r.h + e.clientY - r.startY)),
    }));
  }

  function onResizePointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    resizeRef.current = null;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
  }

  return (
    <div className="fixed inset-0 z-50" role="presentation">
      <div
        className="absolute inset-0 bg-black/40"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Comparador de activos"
        className="absolute flex flex-col overflow-hidden rounded-lg border border-tv-border bg-tv-panel text-tv-text shadow-2xl"
        style={{
          left: geometry.left,
          top: geometry.top,
          width: geometry.width,
          height: geometry.height,
        }}
      >
        <div
          className="cursor-move border-b border-tv-border px-4 pb-3 pt-2 select-none"
          onPointerDown={onHeaderPointerDown}
          onPointerMove={onHeaderPointerMove}
          onPointerUp={onHeaderPointerUp}
          onPointerCancel={onHeaderPointerUp}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Comparador de activos</h2>
              <p className="text-[11px] text-tv-text-muted">
                Precio normalizado (%) o evolución del indicador · fuentes Binance + Yahoo Finance
              </p>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setOpen(false)}
              className="h-6 w-6 shrink-0 text-tv-text-dim hover:text-tv-text"
              aria-label="Cerrar comparador"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-0.5 rounded bg-tv-bg p-0.5">
            {MODES.map((m) => (
              <button
                key={m.key}
                onClick={() => setMode(m.key)}
                className={cn(
                  "rounded px-2 py-1 text-[11px] transition-colors",
                  mode === m.key
                    ? "bg-tv-panel-hover text-tv-text"
                    : "text-tv-text-muted hover:text-tv-text",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="flex gap-0.5 rounded bg-tv-bg p-0.5">
            {CHART_TIMEFRAMES.map((t) => (
              <button
                key={t}
                onClick={() => setTimeframe(t)}
                className={cn(
                  "rounded px-1.5 py-1 text-[10px] uppercase transition-colors",
                  timeframe === t
                    ? "bg-tv-panel-hover text-tv-text"
                    : "text-tv-text-muted hover:text-tv-text",
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <span className="ml-auto flex items-center gap-1 text-[10px] text-tv-text-dim">
            {loading && <Loader2 className="h-3 w-3 animate-spin" />}
            {mode === "price" ? "Variación acumulada desde la 1ª vela" : "Evolución del indicador"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-y border-tv-border py-2">
          {series.map((s, i) => (
            <span
              key={s.asset.id}
              className="flex items-center gap-1 rounded bg-tv-bg px-2 py-1 text-[11px]"
              style={{ color: s.color }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
              {s.asset.symbol}
              {lastRow && typeof lastRow[`s${i}`] === "number" && (
                <span className="tabular-nums">
                  {mode === "price"
                    ? formatPct(lastRow[`s${i}`] as number)
                    : (lastRow[`s${i}`] as number).toFixed(2)}
                </span>
              )}
              <button
                onClick={() =>
                  setSelectedIds((ids) => ids.filter((id) => id !== s.asset.id))
                }
                className="ml-1 text-tv-text-dim hover:text-tv-red"
                aria-label={`Quitar ${s.asset.symbol}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {selectedIds.length < 5 && (
            <div className="relative">
              <div className="flex items-center gap-1 rounded bg-tv-bg px-2 py-1">
                <Plus className="h-3 w-3 text-tv-text-dim" />
                <Input
                  value={picker}
                  onChange={(e) => setPicker(e.target.value)}
                  placeholder="Agregar activo…"
                  className="h-5 w-28 border-0 bg-transparent p-0 text-[11px]"
                />
              </div>
              {picker && (
                <div className="absolute left-0 top-8 z-50 max-h-52 w-60 overflow-y-auto rounded border border-tv-border bg-tv-bg shadow-xl">
                  {pickerOptions.map((a) => (
                    <button
                      key={a.id}
                      className="flex w-full items-center justify-between px-2 py-1.5 text-left text-[11px] hover:bg-tv-panel-hover"
                      onClick={() => {
                        setSelectedIds((ids) => [...ids, a.id].slice(-5));
                        setPicker("");
                      }}
                    >
                      <span className="text-tv-text">{a.symbol}</span>
                      <span className="truncate pl-2 text-tv-text-dim">{a.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {error && <div className="py-2 text-xs text-tv-red">{error}</div>}

        <div className="min-h-0 flex-1">
          {data.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <Chart data={data} margin={{ top: 10, right: 12, bottom: 4, left: 0 }}>
                <CartesianGrid stroke={chartGridColor(theme)} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  stroke={chartAxisColor(theme)}
                  tick={{ fontSize: 10 }}
                  minTickGap={60}
                />
                <YAxis
                  stroke={chartAxisColor(theme)}
                  tick={{ fontSize: 10 }}
                  domain={["auto", "auto"]}
                  tickFormatter={(v: number) =>
                    mode === "price" ? `${v.toFixed(1)}%` : v.toFixed(1)
                  }
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: palette.text }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {mode === "price" &&
                  series.map((s, i) => (
                    <Area
                      key={s.asset.id}
                      type="monotone"
                      dataKey={`s${i}`}
                      name={s.asset.symbol}
                      stroke={seriesColors[i % seriesColors.length]}
                      fill={seriesColors[i % seriesColors.length]}
                      fillOpacity={0.06}
                      strokeWidth={1.5}
                      connectNulls
                      isAnimationActive={false}
                    />
                  ))}
                {mode !== "price" &&
                  series.map((s, i) => (
                    <Line
                      key={s.asset.id}
                      type="monotone"
                      dataKey={`s${i}`}
                      name={s.asset.symbol}
                      stroke={seriesColors[i % seriesColors.length]}
                      strokeWidth={1.5}
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                  ))}
              </Chart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-tv-text-muted">
              {loading ? "Cargando velas…" : "Selecciona al menos un activo"}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-tv-border px-3 py-2">
          <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
            Cerrar
          </Button>
        </div>

        <button
          type="button"
          aria-label="Redimensionar comparador"
          title="Arrastrá para agrandar o achicar"
          onPointerDown={onResizePointerDown}
          onPointerMove={onResizePointerMove}
          onPointerUp={onResizePointerUp}
          onPointerCancel={onResizePointerUp}
          className="absolute bottom-0 right-0 z-10 h-5 w-5 cursor-nwse-resize bg-[linear-gradient(135deg,transparent_50%,currentColor_50%,currentColor_60%,transparent_60%,transparent_75%,currentColor_75%,currentColor_85%,transparent_85%)] text-tv-text-dim opacity-70 hover:opacity-100"
        />
      </section>
    </div>
  );
}
