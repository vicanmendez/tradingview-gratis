"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChartStore } from "@/lib/store/chart-store";
import { THEME_PALETTES } from "@/lib/theme";

/**
 * Compone el canvas del chart (incluyendo panes/ejes) con los SVG de dibujo
 * y exporta un PNG. No usa HTML externo ni sube nada a ningún servidor.
 */
export function DownloadChartButton() {
  const [busy, setBusy] = useState(false);
  const assetId = useChartStore((s) => s.assetId);
  const timeframe = useChartStore((s) => s.timeframe);
  const theme = useChartStore((s) => s.theme);

  async function download() {
    setBusy(true);
    try {
      const root = document.getElementById("chart-export-root");
      if (!root) return;
      const rect = root.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(rect.width * dpr));
      const height = Math.max(1, Math.floor(rect.height * dpr));
      const out = document.createElement("canvas");
      out.width = width;
      out.height = height;
      const ctx = out.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = THEME_PALETTES[theme].bg;
      ctx.fillRect(0, 0, width, height);
      ctx.scale(dpr, dpr);

      // Los canvas de lightweight-charts están en orden de capas.
      for (const canvas of Array.from(root.querySelectorAll("canvas"))) {
        const cw = canvas.width / dpr;
        const ch = canvas.height / dpr;
        try {
          ctx.drawImage(canvas, 0, 0, cw, ch);
        } catch {
          // Algún canvas puede estar todavía inicializándose: se ignora.
        }
      }

      // Los trazos hechos con lápiz viven en un SVG overlay.
      const svg = root.parentElement?.querySelector<SVGSVGElement>("svg[style*='z-index: 15']");
      if (svg) {
        const clone = svg.cloneNode(true) as SVGSVGElement;
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        clone.setAttribute("width", String(rect.width));
        clone.setAttribute("height", String(rect.height));
        const xml = new XMLSerializer().serializeToString(clone);
        const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
        try {
          const img = new Image();
          await new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = url;
          });
          ctx.drawImage(img, 0, 0, rect.width, rect.height);
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      const blob = await new Promise<Blob | null>((resolve) =>
        out.toBlob(resolve, "image/png"),
      );
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `chart-${assetId.replace(/[^A-Za-z0-9]+/g, "-")}-${timeframe}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={download}
      disabled={busy}
      title="Descargar gráfico PNG"
      className="flex items-center gap-1.5 text-xs text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text"
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
      <span>PNG</span>
    </Button>
  );
}
