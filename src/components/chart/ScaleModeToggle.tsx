"use client";

import { Scale } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChartStore, type PriceScaleMode } from "@/lib/store/chart-store";

const OPTIONS: { value: PriceScaleMode; label: string; hint: string }[] = [
  { value: "normal", label: "Automática", hint: "Escala ajustada al rango visible" },
  { value: "fromZero", label: "Desde $0", hint: "Incluye el cero en la escala" },
  { value: "log", label: "Logarítmica", hint: "Útil para ver cambios porcentuales" },
];

export function ScaleModeToggle() {
  const mode = useChartStore((s) => s.priceScaleMode);
  const setMode = useChartStore((s) => s.setPriceScaleMode);
  const current = OPTIONS.find((o) => o.value === mode) ?? OPTIONS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-8 items-center gap-1.5 rounded px-2 text-xs text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text">
        <Scale className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{current.label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="border-tv-border bg-tv-panel text-tv-text">
        {OPTIONS.map((o) => (
          <DropdownMenuItem
            key={o.value}
            onClick={() => setMode(o.value)}
            className={o.value === mode ? "text-tv-blue" : "text-tv-text-muted"}
          >
            <div>
              <div className="text-xs">{o.label}</div>
              <div className="text-[10px] text-tv-text-dim">{o.hint}</div>
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
