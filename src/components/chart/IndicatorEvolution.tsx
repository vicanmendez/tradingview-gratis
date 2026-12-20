"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchMarketCandles } from "@/lib/market/client";
import { findAsset } from "@/lib/market/assets";
import { ema, rsi, macd, adx } from "@/lib/indicators";
import { useChartStore, type IndicatorKey } from "@/lib/store/chart-store";
import type { Candle } from "@/lib/binance/types";
import { THEME_PALETTES, chartAxisColor, chartGridColor, chartTooltipStyle } from "@/lib/theme";

type EvolutionKey = "ema20" | "ema50" | "ema200" | "rsi" | "macd" | "adx";

const OPTIONS = [
  { key: "ema20", label: "EMA", colorKey: "yellow" },
  { key: "rsi", label: "RSI", colorKey: "purple" },
  { key: "macd", label: "MACD", colorKey: "blue" },
  { key: "adx", label: "ADX", colorKey: "yellow" },
] as const;

export function IndicatorEvolution() {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState<EvolutionKey>("ema20");
  const [candles, setCandles] = useState<Candle[]>([]);
  const [loading, setLoading] = useState(false);

  const assetId = useChartStore((s) => s.assetId);
  const timeframe = useChartStore((s) => s.timeframe);
  const config = useChartStore((s) => s.config);
  const indicators = useChartStore((s) => s.indicators);
  const theme = useChartStore((s) => s.theme);
  const palette = THEME_PALETTES[theme];
  const tooltipStyle = chartTooltipStyle(theme);

  useEffect(() => {
    if (!open) return;
    const asset = findAsset(assetId);
    if (!asset) return;
    let cancelled = false;
    setLoading(true);
    fetchMarketCandles(asset, timeframe)
      .then((data) => !cancelled && setCandles(data))
      .catch(() => !cancelled && setCandles([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, assetId, timeframe, key]);

  const data = useMemo(() => {
    if (candles.length === 0) return [];
    let values: { time: number; value: number }[];
    let value2: { time: number; value: number }[] | null = null;

    if (key === "rsi") values = rsi(candles, config.rsi);
    else if (key === "adx") values = adx(candles, config.adx ?? 14);
    else if (key === "macd") {
      const m = macd(candles, config.macdFast, config.macdSlow, config.macdSignal);
      values = m.map((p) => ({ time: p.time, value: p.macd }));
      value2 = m.map((p) => ({ time: p.time, value: p.signal }));
    } else {
      const period =
        key === "ema200" ? config.ema200 : key === "ema50" ? config.ema50 : config.ema20;
      values = ema(candles, period);
    }

    const byTime = new Map(values.map((p) => [p.time, p.value]));
    const byTime2 = value2 ? new Map(value2.map((p) => [p.time, p.value])) : null;
    return values.slice(-300).map((p) => {
      const d = new Date(p.time * 1000);
      return {
        label: `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
        valor: p.value,
        señal: byTime2?.get(p.time),
      };
    });
  }, [candles, config, key]);

  const available: EvolutionKey[] = (["ema20", "ema50", "ema200", "rsi", "macd", "adx"] as IndicatorKey[])
    .filter((k) => indicators[k]) as EvolutionKey[];

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex h-7 items-center gap-1.5 border-t border-tv-border bg-tv-panel px-3 text-[10px] text-tv-text-muted transition-colors hover:text-tv-text"
      >
        <Activity className="h-3 w-3" />
        Mostrar gráfico de evolución del indicador
      </button>
    );
  }

  const current = OPTIONS.find((o) => o.key === key) ?? OPTIONS[0];
  const currentColor = palette[current.colorKey];

  return (
    <div className="flex h-40 shrink-0 flex-col border-t border-tv-border bg-tv-panel">
      <div className="flex h-7 shrink-0 items-center gap-2 px-3">
        <Activity className="h-3 w-3 text-tv-text-muted" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-tv-text-muted">
          Evolución
        </span>
        <div className="flex gap-0.5">
          {(available.length ? available : (["ema20", "rsi", "macd", "adx"] as EvolutionKey[])).map((k) => {
            const opt = OPTIONS.find((o) => o.key === k) ?? {
              key: k,
              label: k.toUpperCase(),
              colorKey: "blue" as const,
            };
            return (
              <button
                key={k}
                onClick={() => setKey(k)}
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] transition-colors",
                  key === k ? "bg-tv-panel-hover text-tv-text" : "text-tv-text-dim hover:text-tv-text",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <span className="text-[10px] tabular-nums" style={{ color: currentColor }}>
          {key === "rsi" ? config.rsi : key === "adx" ? (config.adx ?? 14) : key === "macd" ? "12/26/9" : config.ema20}
        </span>
        <button
          onClick={() => setOpen(false)}
          className="ml-auto text-tv-text-dim hover:text-tv-text"
          aria-label="Cerrar gráfico de indicador"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
      <div className="min-h-0 flex-1 px-1 pb-1">
        {loading && (
          <div className="flex h-full items-center justify-center text-[10px] text-tv-text-muted">
            Cargando…
          </div>
        )}
        {!loading && data.length === 0 && (
          <div className="flex h-full items-center justify-center text-[10px] text-tv-text-muted">
            Sin datos suficientes para el indicador
          </div>
        )}
        {!loading && data.length > 0 && (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={chartGridColor(theme)} strokeDasharray="2 4" />
              <XAxis
                dataKey="label"
                stroke={chartAxisColor(theme)}
                tick={{ fontSize: 9 }}
                minTickGap={70}
              />
              <YAxis
                yAxisId="v"
                stroke={chartAxisColor(theme)}
                tick={{ fontSize: 9 }}
                domain={["auto", "auto"]}
                width={44}
              />
              <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: palette.text }} />
              <Line
                yAxisId="v"
                type="monotone"
                dataKey="valor"
                name={current.label}
                stroke={currentColor}
                strokeWidth={1.3}
                dot={false}
                isAnimationActive={false}
              />
              {key === "macd" && (
                <Line
                  yAxisId="v"
                  type="monotone"
                  dataKey="señal"
                  name="Señal"
                  stroke={palette.yellow}
                  strokeWidth={1}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
