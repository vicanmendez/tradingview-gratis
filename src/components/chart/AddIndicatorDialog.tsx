"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useChartStore, type HelpTarget } from "@/lib/store/chart-store";
import { findAsset } from "@/lib/market/assets";
import { IMPORT_SUGGESTIONS, resolveIndicatorImport } from "@/lib/indicator-catalog";
import { fetchMarketFundamentals, type MarketFundamentals } from "@/lib/market/client";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function AddIndicatorDialog({ open, onOpenChange }: Props) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errorHelp, setErrorHelp] = useState<HelpTarget | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [fundamentals, setFundamentals] = useState<MarketFundamentals | null>(null);
  const [fundLoading, setFundLoading] = useState(false);

  const assetId = useChartStore((s) => s.assetId);
  const toggleIndicator = useChartStore((s) => s.toggleIndicator);
  const indicators = useChartStore((s) => s.indicators);
  const setConfig = useChartStore((s) => s.setConfig);
  const addCustomIndicator = useChartStore((s) => s.addCustomIndicator);
  const setOnchainOpen = useChartStore((s) => s.setOnchainOpen);
  const setHelpTarget = useChartStore((s) => s.setHelpTarget);
  const showLth = useChartStore((s) => s.showLthRealizedPrice);
  const toggleShowLth = useChartStore((s) => s.toggleShowLthRealizedPrice);

  const asset = findAsset(assetId) ?? findAsset("BINANCE:BTCUSDT")!;

  useEffect(() => {
    if (!open) return;
    if (asset.provider !== "yahoo") { setFundamentals(null); return; }
    let cancelled = false;
    setFundLoading(true);
    fetchMarketFundamentals(asset)
      .then((d) => { if (!cancelled) setFundamentals(d); })
      .catch(() => { if (!cancelled) setFundamentals(null); })
      .finally(() => { if (!cancelled) setFundLoading(false); });
    return () => { cancelled = true; };
  }, [open, asset.id, asset.provider]);

  function submit(raw?: string) {
    const input = (raw ?? value).trim();
    setError(null);
    setErrorHelp(null);
    setOk(null);
    const res = resolveIndicatorImport(input, asset);
    if (!res.ok) {
      setError(res.message);
      const fundamentalMatch = input.match(/\b(p\/e|pe|per|eps|roe|roa|market\s?cap|dividend(?: yield)?|dividendo)\b/i);
      if (fundamentalMatch) setErrorHelp({ kind: "fundamental", key: fundamentalMatch[1] });
      return;
    }

    if (res.kind === "builtin") {
      if (res.key === "rsi") {
        const m = input.match(/(\d{1,3})/);
        if (m) setConfig({ rsi: Math.max(2, Math.min(100, Number(m[1]))) });
      }
      if (res.key === "adx") {
        const m = input.match(/(\d{1,3})/);
        if (m) setConfig({ adx: Math.max(2, Math.min(100, Number(m[1]))) });
      }
      if (!indicators[res.key]) toggleIndicator(res.key);
      setOk(`${res.label} agregado.`);
      setValue("");
      return;
    }

    if (res.kind === "custom") {
      const before = useChartStore.getState().customIndicators.length;
      addCustomIndicator(res.indicatorKind, res.period);
      const after = useChartStore.getState().customIndicators.length;
      if (after === before) {
        setError(`${res.label} ya existe o se alcanzó el límite de indicadores personalizados.`);
        return;
      }
      setOk(`${res.label} agregado.`);
      setValue("");
      return;
    }

    // onchain
    setOnchainOpen(true);
    if (res.key === "lthRealizedPrice" && !showLth) toggleShowLth();
    setOk(`${res.label}: abrí el panel on-chain para ${asset.symbol}. La disponibilidad depende de la fuente del activo seleccionado.`);
    setValue("");
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) {
          setError(null);
          setOk(null);
        }
      }}
    >
      <DialogContent className="max-w-2xl border-tv-border bg-tv-panel text-tv-text">
        <DialogHeader>
          <DialogTitle className="text-sm">Agregar / importar indicador</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <p className="text-[11px] text-tv-text-muted">
            Importá indicadores disponibles en las fuentes configuradas. Para {asset.name} ({asset.type === "crypto" ? "cripto" : asset.type === "stock" ? "acción" : asset.type}), se valida la compatibilidad.
          </p>

          <div className="flex gap-2">
            <Input
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
                setOk(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              placeholder="Ej: SMA 20, EMA 21, RSI, ADX, MACD, MVRV, P/E ratio..."
              className="h-8 border-tv-border bg-tv-bg text-xs text-tv-text"
            />
            <Button size="sm" onClick={() => submit()} className="h-8 bg-tv-blue text-white hover:bg-tv-blue/90">
              <Plus className="mr-1 h-3.5 w-3.5" />
              Agregar
            </Button>
          </div>

          {error && (
            <div className="rounded border border-tv-red/40 bg-tv-red/10 px-2.5 py-2 text-[11px] text-tv-red">
              <div>{error}</div>
              {errorHelp && (
                <button
                  onClick={() => setHelpTarget(errorHelp)}
                  className="mt-1 text-[10px] text-tv-text-dim underline decoration-dotted hover:text-tv-blue"
                >
                  ¿Qué mide {errorHelp.key}?
                </button>
              )}
            </div>
          )}
          {ok && (
            <div className="rounded border border-tv-green/40 bg-tv-green/10 px-2.5 py-2 text-[11px] text-tv-green">
              {ok}
            </div>
          )}

          <div>
            <div className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-tv-text-dim">Sugerencias</div>
            <div className="flex flex-wrap gap-1.5">
              {IMPORT_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setValue(s);
                    submit(s);
                  }}
                  className="rounded border border-tv-border bg-tv-bg px-2 py-1 text-[10px] text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {asset.provider === "yahoo" && (
            <div className="rounded border border-tv-border bg-tv-bg/40 px-2.5 py-2">
              <div className="mb-2 text-[10px] font-medium uppercase tracking-wide text-tv-text-dim">Fundamentales / dividendos (Yahoo)</div>
              {fundLoading && <div className="text-[11px] text-tv-text-muted">Cargando fundamentales...</div>}
              {!fundLoading && !fundamentals && <div className="text-[11px] text-tv-text-muted">No se pudieron cargar datos fundamentales.</div>}
              {!fundLoading && fundamentals && (
                <div className="space-y-2 text-[11px] text-tv-text-muted">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
                    <div>P/E (TTM): <span className="text-tv-text">{fundamentals.priceEarnings != null ? fundamentals.priceEarnings.toFixed(2) : "N/D"}</span></div>
                    <div>Forward P/E: <span className="text-tv-text">{fundamentals.forwardPE != null ? fundamentals.forwardPE.toFixed(2) : "N/D"}</span></div>
                    <div>EPS: <span className="text-tv-text">{fundamentals.eps ?? "N/D"}</span></div>
                    <div>Market Cap: <span className="text-tv-text">{fundamentals.marketCap != null ? (fundamentals.marketCap >= 1e12 ? (fundamentals.marketCap/1e12).toFixed(2)+'T' : fundamentals.marketCap >= 1e9 ? (fundamentals.marketCap/1e9).toFixed(2)+'B' : fundamentals.marketCap.toLocaleString()) : "N/D"}</span></div>
                    <div>Dividendo TTM: <span className="text-tv-text">{fundamentals.trailingAnnualDividendRate != null ? fundamentals.trailingAnnualDividendRate.toFixed(4) : "N/D"}</span></div>
                    <div>Dividend Yield: <span className="text-tv-text">{fundamentals.dividendYieldPct != null ? `${fundamentals.dividendYieldPct.toFixed(2)}%` : "N/D"}</span></div>
                  </div>

                  <div>
                    <div className="mb-1 text-[10px] font-medium text-tv-text">Dividendos recientes</div>
                    {fundamentals.dividends.length === 0 ? (
                      <div className="text-[10px] text-tv-text-dim">Sin dividendos registrados en el período consultado.</div>
                    ) : (
                      <div className="max-h-24 overflow-auto text-[10px]">
                        {fundamentals.dividends.slice().reverse().slice(0, 8).map((d) => (
                          <div key={`${d.date}-${d.amount}`} className="flex justify-between gap-2 border-b border-tv-border/40 py-0.5">
                            <span>{new Date(d.date * 1000).toISOString().slice(0, 10)}</span>
                            <span className="text-tv-text">{d.amount}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="mb-1 text-[10px] font-medium text-tv-text">Rendimiento por trimestre</div>
                    {fundamentals.quarterlyReturns.length === 0 ? (
                      <div className="text-[10px] text-tv-text-dim">Sin datos suficientes.</div>
                    ) : (
                      <div className="max-h-28 overflow-auto text-[10px]">
                        {fundamentals.quarterlyReturns.slice().reverse().map((q) => (
                          <div key={q.label} className="flex justify-between gap-2 border-b border-tv-border/40 py-0.5">
                            <span>{q.label}</span>
                            <span className={q.returnPct >= 0 ? "text-tv-green" : "text-tv-red"}>{q.returnPct >= 0 ? "+" : ""}{q.returnPct.toFixed(2)}%</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {fundamentals.note && <div className="text-[10px] text-tv-text-dim">{fundamentals.note}</div>}
                </div>
              )}
            </div>
          )}

          <div className="rounded border border-tv-border bg-tv-bg/40 px-2.5 py-2 text-[10px] leading-4 text-tv-text-muted">
            <span className="font-medium text-tv-text">Fuentes disponibles:</span> cálculo local sobre velas (SMA/EMA/RSI/MACD/ADX/Volumen) para cualquier activo; métricas on-chain (MVRV, MVRV Z-Score, NUPL, SOPR, Precio realizado LTH) por activo vía /api/market (hoy: Bitcoin con BGeometrics; otros activos: no disponible si no hay fuente). Fundamentales de acciones/ETFs: dividendos y rendimientos trimestrales desde Yahoo (chart); P/E/EPS/Market Cap quedan como N/D sin fuente con credenciales.
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
