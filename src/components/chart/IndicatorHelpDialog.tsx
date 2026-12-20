"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useChartStore } from "@/lib/store/chart-store";
import { FUNDAMENTAL_HELP, ONCHAIN_HELP, TECHNICAL_HELP } from "@/lib/indicator-help";

export function IndicatorHelpDialog() {
  const target = useChartStore((s) => s.helpTarget);
  const setTarget = useChartStore((s) => s.setHelpTarget);

  const content = (() => {
    if (!target) return null;
    if (target.kind === "onchain") return ONCHAIN_HELP[target.key] ?? null;
    if (target.kind === "fundamental") {
      const key = target.key.toLowerCase().replace(/[^a-z0-9]/g, "");
      return (
        FUNDAMENTAL_HELP[key] ??
        FUNDAMENTAL_HELP[key.replace(/ratio$/, "")] ??
        null
      );
    }
    // technical/custom: try exact key, then base kind
    return TECHNICAL_HELP[target.key] ?? TECHNICAL_HELP[target.key.toLowerCase()] ?? null;
  })();

  return (
    <Dialog open={target !== null} onOpenChange={(v) => { if (!v) setTarget(null); }}>
      <DialogContent className="max-w-md border-tv-border bg-tv-panel text-tv-text">
        <DialogHeader>
          <DialogTitle className="text-sm">{content?.title ?? "Indicador"}</DialogTitle>
        </DialogHeader>
        <p className="text-xs leading-5 text-tv-text-muted">
          {content?.description ?? "No hay descripción disponible para este indicador."}
        </p>
        {target?.kind === "onchain" && (
          <p className="text-[10px] text-tv-text-dim">
            Fuente: ver indicador en el panel On-chain. Se consulta vía /api/market; disponibilidad y retraso dependen del activo y la fuente.
          </p>
        )}
        {target?.kind === "fundamental" && (
          <p className="text-[10px] text-tv-text-dim">
            Los indicadores fundamentales no están disponibles en las fuentes configuradas. El ícono ? solo explica qué mide; no agrega el dato al gráfico.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
