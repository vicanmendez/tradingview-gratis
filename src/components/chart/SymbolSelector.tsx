"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Search, ChevronDown } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { searchAssets } from "@/lib/market/client";
import { ASSET_TYPES, findAsset, type Asset, type AssetType } from "@/lib/market/assets";
import { useChartStore } from "@/lib/store/chart-store";
import { cn } from "@/lib/utils";

const TYPE_STYLE: Record<AssetType, string> = {
  crypto: "text-tv-yellow",
  stock: "text-tv-blue",
  etf: "text-tv-purple",
  index: "text-tv-green",
  forex: "text-tv-text-muted",
  commodity: "text-tv-yellow",
};

export function SymbolSelector() {
  const assetId = useChartStore((s) => s.assetId);
  const setAssetId = useChartStore((s) => s.setAssetId);
  const addToWatchlist = useChartStore((s) => s.addToWatchlist);
  const open = useChartStore((s) => s.symbolDialogOpen);
  const setOpen = useChartStore((s) => s.setSymbolDialogOpen);

  const [query, setQuery] = useState("");
  const [type, setType] = useState<AssetType | "all">("all");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = findAsset(assetId);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await searchAssets(type, query.trim());
      setAssets(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron cargar los activos");
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, [type, query]);

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(load, 220); // debounce: no saturamos el proxy
    return () => clearTimeout(id);
  }, [open, load]);

  const filtered = useMemo(() => assets.slice(0, 150), [assets]);

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setQuery("");
      }}
    >
      <DialogTrigger className="group flex items-center gap-2 rounded px-3 py-1.5 text-sm font-semibold hover:bg-tv-panel-hover">
        <Search className="h-3.5 w-3.5 text-tv-text-muted group-hover:text-tv-text" />
        <span className="tabular-nums">{current?.symbol ?? assetId.split(":")[1]}</span>
        <ChevronDown className="h-3.5 w-3.5 text-tv-text-muted" />
      </DialogTrigger>
      <DialogContent className="max-w-xl gap-0 bg-tv-panel p-0">
        <DialogHeader className="border-b border-tv-border px-4 py-3">
          <DialogTitle className="text-sm font-medium">
            Buscar activo · crypto, acciones, ETF, forex y más
          </DialogTitle>
        </DialogHeader>

        <div className="border-b border-tv-border p-3">
          <Input
            autoFocus
            placeholder="BTC, AAPL, SPY, EURUSD, GC=F…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="bg-tv-bg"
          />
          <div className="mt-2 flex flex-wrap gap-1">
            {ASSET_TYPES.map((t) => (
              <button
                key={t.key}
                onClick={() => setType(t.key)}
                className={cn(
                  "rounded px-2 py-1 text-[10px] font-medium uppercase tracking-wide transition-colors",
                  type === t.key
                    ? "bg-tv-blue/20 text-tv-blue"
                    : "bg-tv-bg text-tv-text-muted hover:text-tv-text",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-1 text-[10px] text-tv-text-dim">
          <span>{loading ? "Buscando…" : `${filtered.length} resultados`}</span>
          {loading && <Loader2 className="h-3 w-3 animate-spin" />}
        </div>

        <ScrollArea className="h-[390px]">
          <div className="flex flex-col">
            {error && (
              <div className="p-4 text-center text-xs text-tv-red">{error}</div>
            )}
            {!error && !loading && filtered.length === 0 && (
              <div className="p-4 text-center text-xs text-tv-text-muted">
                Sin resultados
              </div>
            )}
            {filtered.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  setAssetId(a.id);
                  if (a.provider === "binance") addToWatchlist(a.providerSymbol);
                  setOpen(false);
                  setQuery("");
                }}
                className={cn(
                  "flex items-center justify-between gap-3 border-b border-tv-border px-4 py-2 text-left text-xs hover:bg-tv-panel-hover",
                  a.id === assetId && "bg-tv-panel-hover",
                )}
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold text-tv-text">{a.name}</span>
                  <span className="truncate text-[10px] text-tv-text-muted">
                    {a.exchange} · {a.currency}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className={cn("text-[10px] uppercase", TYPE_STYLE[a.type])}>
                    {a.type === "crypto" ? "CRYPTO" : a.type.toUpperCase()}
                  </span>
                  <span className="font-medium text-tv-text">{a.symbol}</span>
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
