"use client";

import { cn } from "@/lib/utils";
import { useChartStore, type ChartRange } from "@/lib/store/chart-store";

const RANGES: { value: ChartRange; label: string }[] = [
  { value: "1H", label: "1H" },
  { value: "1D", label: "1D" },
  { value: "1W", label: "1S" },
  { value: "1M", label: "1M" },
  { value: "6M", label: "6M" },
  { value: "YTD", label: "YTD" },
  { value: "1Y", label: "1A" },
  { value: "5Y", label: "5A" },
  { value: "ALL", label: "Todo" },
];

export function RangeSelector() {
  const range = useChartStore((s) => s.range);
  const setRange = useChartStore((s) => s.setRange);

  return (
    <div className="flex items-center gap-0.5">
      {RANGES.map((r) => (
        <button
          key={r.value}
          onClick={() => setRange(r.value)}
          className={cn(
            "rounded px-1.5 py-1 text-[11px] transition-colors",
            range === r.value
              ? "bg-tv-blue/20 font-medium text-tv-blue"
              : "text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text",
          )}
          title={`Rango ${r.label}`}
        >
          {r.label}
        </button>
      ))}
      {range !== "default" && (
        <button
          onClick={() => setRange("default")}
          className="ml-0.5 rounded px-1.5 py-1 text-[11px] text-tv-text-dim hover:bg-tv-panel-hover hover:text-tv-text"
          title="Usar rango por defecto"
        >
          Auto
        </button>
      )}
    </div>
  );
}
