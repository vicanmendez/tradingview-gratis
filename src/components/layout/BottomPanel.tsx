"use client";

import { useEffect, useState } from "react";
import { useChartStore } from "@/lib/store/chart-store";
import { fetchMarketQuote } from "@/lib/market/client";
import { findAsset } from "@/lib/market/assets";
import type { MarketQuote } from "@/lib/market/client";
import { formatPrice, formatPct, formatVolume } from "@/lib/format";
import { cn } from "@/lib/utils";

export function BottomPanel() {
  const assetId = useChartStore((s) => s.assetId);
  const asset = findAsset(assetId);
  const [t, setT] = useState<MarketQuote | null>(null);

  useEffect(() => {
    if (!asset) return;
    let cancelled = false;
    setT(null);
    const load = () => {
      fetchMarketQuote(asset)
        .then((x) => {
          if (!cancelled) setT(x);
        })
        .catch(() => {});
    };
    load();
    const id = setInterval(load, 10000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [asset]);

  const upClass = (n: number) => (n >= 0 ? "text-tv-green" : "text-tv-red");

  return (
    <div className="flex h-9 shrink-0 items-center gap-0 overflow-x-auto border-t border-tv-border bg-tv-panel px-3 text-xs">
      <Stat label="Símbolo" value={asset?.symbol ?? assetId} />
      <Stat
        label="24h Cambio"
        value={t ? formatPct(t.changePercent) : "—"}
        valueClass={t ? upClass(t.changePercent) : ""}
      />
      <Stat label="24h Alto" value={t ? formatPrice(t.highPrice) : "—"} valueClass="text-tv-green" />
      <Stat label="24h Bajo" value={t ? formatPrice(t.lowPrice) : "—"} valueClass="text-tv-red" />
      <Stat label="24h Vol" value={t ? formatVolume(t.volume) : "—"} />
      <div className="ml-auto flex items-center gap-2 whitespace-nowrap text-[10px] text-tv-text-dim">
        <span className="inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-tv-green" />
        <span>{asset?.provider === "binance" ? "Binance · Live" : "Yahoo Finance · Diff"}</span>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5 border-r border-tv-border px-3">
      <span className="text-tv-text-dim">{label}</span>
      <span className={cn("font-medium tabular-nums", valueClass ?? "text-tv-text")}>
        {value}
      </span>
    </div>
  );
}
