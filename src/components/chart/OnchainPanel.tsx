"use client";

import { useEffect, useState } from "react";
import { CircleHelp, ExternalLink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchOnchain } from "@/lib/market/client";
import type {
  OnchainMetricKey,
  OnchainPoint,
  OnchainResponse,
} from "@/lib/market/onchain-types";
import { THEME_PALETTES, type ThemePalette } from "@/lib/theme";
import { useChartStore } from "@/lib/store/chart-store";

interface MetricDef {
  key: OnchainMetricKey;
  label: string;
  detail: string;
  color: keyof ThemePalette;
  format: (v: number) => string;
}

const METRICS: MetricDef[] = [
  {
    key: "lthRealizedPrice",
    label: "Precio realizado LTH",
    detail: "Coste base de los tenedores de largo plazo",
    color: "yellow",
    format: (v) => `$${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
  },
  {
    key: "mvrv",
    label: "MVRV",
    detail: "Capitalización de mercado / capitalización realizada",
    color: "blue",
    format: (v) => v.toFixed(2),
  },
  {
    key: "mvrvZscore",
    label: "MVRV Z-Score",
    detail: "Desviación de MVRV respecto a su media histórica",
    color: "purple",
    format: (v) => v.toFixed(2),
  },
  {
    key: "nupl",
    label: "NUPL",
    detail: "Ganancia/pérdida no realizada de la red",
    color: "green",
    format: (v) => `${(v * 100).toFixed(1)}%`,
  },
  {
    key: "sopr",
    label: "SOPR",
    detail: "Monedas movidas hoy: >1 ganancia, <1 pérdida",
    color: "red",
    format: (v) => v.toFixed(3),
  },
];

function Sparkline({ points, color }: { points: OnchainPoint[]; color: string }) {
  const data = points.slice(-60);
  if (data.length < 2) return null;
  let min = Infinity;
  let max = -Infinity;
  for (const p of data) {
    min = Math.min(min, p.value);
    max = Math.max(max, p.value);
  }
  const range = max - min || 1;
  const coords = data
    .map((p, i) => {
      const x = (i / (data.length - 1)) * 100;
      const y = 28 - ((p.value - min) / range) * 26;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox="0 0 100 30"
      preserveAspectRatio="none"
      className="h-8 w-24 shrink-0"
      aria-hidden="true"
    >
      <polyline
        points={coords}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function OnchainPanel() {
  const open = useChartStore((s) => s.onchainOpen);
  const setOpen = useChartStore((s) => s.setOnchainOpen);
  const showLth = useChartStore((s) => s.showLthRealizedPrice);
  const toggleLth = useChartStore((s) => s.toggleShowLthRealizedPrice);
  const theme = useChartStore((s) => s.theme);
  const assetId = useChartStore((s) => s.assetId);
  const setHelpTarget = useChartStore((s) => s.setHelpTarget);

  const [data, setData] = useState<OnchainResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    fetchOnchain(assetId)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Error al cargar");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, assetId]);

  if (!open) return null;

  const palette = THEME_PALETTES[theme];
  const isBtc = assetId.toUpperCase().includes("BTC");
  const hasLth = (data?.series.lthRealizedPrice?.length ?? 0) > 0;
  const lthAvailable = isBtc && hasLth;

  return (
    <section
      className="absolute right-3 top-3 z-30 flex max-h-[calc(100%-1.5rem)] w-[360px] max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-md border border-tv-border bg-tv-panel/98 shadow-2xl backdrop-blur"
      aria-label="Métricas on-chain de Bitcoin"
    >
      <div className="flex items-center justify-between border-b border-tv-border px-3 py-2">
        <div>
          <h2 className="text-xs font-semibold text-tv-text">On-chain · Bitcoin</h2>
          <p className="text-[10px] text-tv-text-muted">
            Fuente: BGeometrics · datos diarios
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-tv-text-muted hover:text-tv-text"
          onClick={() => setOpen(false)}
          aria-label="Cerrar panel on-chain"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        <div className="mb-3 rounded border border-tv-border bg-tv-bg px-2 py-1.5 text-[10px] text-tv-text-muted">
          Activo: <span className="font-medium text-tv-text">{assetId}</span>
          {data?.source && <span className="ml-1">? Fuente: {data.source}</span>}
        </div>

        <button
          type="button"
          disabled={!lthAvailable}
          onClick={toggleLth}
          aria-pressed={showLth && lthAvailable}
          className="mb-3 flex w-full items-center justify-between rounded border border-tv-border bg-tv-bg px-2 py-1.5 text-left text-[11px] text-tv-text disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>
            Mostrar precio realizado LTH en la gr?fica
            {!lthAvailable && <span className="block text-[10px] text-tv-text-muted">{isBtc ? "No hay datos LTH disponibles ahora para este activo." : "Disponible solo para Bitcoin cuando la fuente tiene datos."}</span>}
          </span>
          <span
            className={`ml-2 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
              showLth && lthAvailable ? "bg-tv-green/20 text-tv-green" : "bg-tv-panel-hover text-tv-text-muted"
            }`}
          >
            {showLth && lthAvailable ? "ACTIVO" : "OFF"}
          </span>
        </button>

        {data?.message && (
          <div className="mb-3 rounded border border-tv-border bg-tv-panel-hover/40 px-2 py-2 text-[10px] leading-4 text-tv-text-muted">
            {data.message}
          </div>
        )}

        {loading && !data && (
          <div className="py-6 text-center text-[11px] text-tv-text-muted">Cargando métricas…</div>
        )}
        {error && (
          <div className="mb-2 rounded border border-tv-red/40 bg-tv-red/10 px-2 py-1 text-[10px] text-tv-red">
            {error}
          </div>
        )}

        {data && (
          <>
            <div className="space-y-1.5">
              {METRICS.map((m) => {
                const series = data.series[m.key] ?? [];
                const latest = series.at(-1)?.value;
                const color = palette[m.color];
                return (
                  <div
                    key={m.key}
                    className="flex items-center justify-between gap-2 rounded border border-tv-border/70 bg-tv-bg px-2 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
                        <span className="truncate text-[11px] font-medium text-tv-text">{m.label}</span>
                        <button
                          type="button"
                          onClick={() => setHelpTarget({ kind: "onchain", key: m.key })}
                          className="shrink-0 rounded p-0.5 text-tv-text-dim hover:bg-tv-panel-hover hover:text-tv-blue"
                          aria-label={`Ayuda sobre ${m.label}`}
                          title="Qué significa"
                        >
                          <CircleHelp className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="truncate text-[9px] text-tv-text-muted">{m.detail}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Sparkline points={series} color={color} />
                      <span className="w-[64px] text-right text-[12px] font-semibold tabular-nums text-tv-text">
                        {latest === undefined ? "—" : m.format(latest)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {data.unavailable.length > 0 && (
              <p className="mt-2 text-[10px] text-tv-text-muted">
                Sin datos temporalmente: {data.unavailable.join(", ")}.
              </p>
            )}
            <p className="mt-2 text-[10px] leading-relaxed text-tv-text-muted">
              MVRV y Z-Score señalan infravaloración/euforia; NUPL indica miedo o codicia;
              SOPR &lt; 1 implica pérdidas realizadas. Datos con al menos 1 día de retraso.
            </p>
          </>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-tv-border px-3 py-1.5">
        <span className="text-[9px] text-tv-text-muted">
          Plan gratuito · caché 24 h · {data?.days ?? 90} días
        </span>
        <a
          href="https://bitcoin-data.com/"
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="flex items-center gap-1 text-[9px] text-tv-blue hover:underline"
        >
          Docs <ExternalLink className="h-2.5 w-2.5" />
        </a>
      </div>
    </section>
  );
}

