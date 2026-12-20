"use client";

import { useState } from "react";
import { Activity, Check, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChartStore, type IndicatorKey } from "@/lib/store/chart-store";
import { AddIndicatorDialog } from "./AddIndicatorDialog";

interface Entry {
  key: IndicatorKey;
  label: (cfg: {
    ema20: number;
    ema50: number;
    ema200: number;
    rsi: number;
    adx: number;
    macdFast: number;
    macdSlow: number;
    macdSignal: number;
  }) => string;
  group: string;
}

const ENTRIES: Entry[] = [
  { key: "ema20", group: "Medias móviles", label: (c) => `EMA ${c.ema20}` },
  { key: "ema50", group: "Medias móviles", label: (c) => `EMA ${c.ema50}` },
  { key: "ema200", group: "Medias móviles", label: (c) => `EMA ${c.ema200}` },
  { key: "volume", group: "Volumen", label: () => "Volumen" },
  { key: "rsi", group: "Osciladores", label: (c) => `RSI (${c.rsi})` },
  { key: "adx", group: "Osciladores", label: (c) => `ADX (${c.adx})` },
  {
    key: "macd",
    group: "Osciladores",
    label: (c) => `MACD (${c.macdFast}, ${c.macdSlow}, ${c.macdSignal})`,
  },
];

export function IndicatorMenu() {
  const indicators = useChartStore((s) => s.indicators);
  const config = useChartStore((s) => s.config);
  const toggle = useChartStore((s) => s.toggleIndicator);
  const [addOpen, setAddOpen] = useState(false);

  const groups = ENTRIES.reduce<Record<string, Entry[]>>((acc, i) => {
    (acc[i.group] ||= []).push(i);
    return acc;
  }, {});

  const activeCount = Object.values(indicators).filter(Boolean).length;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs text-tv-text hover:bg-tv-panel-hover">
          <Activity className="h-3.5 w-3.5" />
          <span>Indicadores</span>
          {activeCount > 0 && (
            <span className="ml-1 rounded bg-tv-blue/20 px-1.5 py-0.5 text-[10px] font-semibold text-tv-blue">
              {activeCount}
            </span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64 border-tv-border bg-tv-panel text-tv-text">
          <DropdownMenuItem
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-2 text-xs text-tv-blue"
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar / importar indicador…
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {Object.entries(groups).map(([group, items], idx) => (
            <DropdownMenuGroup key={group}>
              {idx > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-tv-text-muted">
                {group}
              </DropdownMenuLabel>
              {items.map((i) => (
                <DropdownMenuItem
                  key={i.key}
                  closeOnClick={false}
                  onClick={() => toggle(i.key)}
                  className="flex items-center justify-between text-xs"
                >
                  <span>{i.label(config)}</span>
                  {indicators[i.key] && <Check className="h-3.5 w-3.5 text-tv-blue" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <AddIndicatorDialog open={addOpen} onOpenChange={setAddOpen} />
    </>
  );
}
