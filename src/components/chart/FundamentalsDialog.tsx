"use client";

import { useEffect, useRef, useState } from "react";
import { GripHorizontal, X } from "lucide-react";
import { useChartStore } from "@/lib/store/chart-store";
import { findAsset } from "@/lib/market/assets";
import { fetchMarketFundamentals, type MarketFundamentals } from "@/lib/market/client";

function fmtCap(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "N/D";
  if (Math.abs(v) >= 1e12) return `${(v / 1e12).toFixed(2)}T`;
  if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  return v.toLocaleString();
}

export function FundamentalsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const assetId = useChartStore((s) => s.assetId);
  const asset = findAsset(assetId);
  const [data, setData] = useState<MarketFundamentals | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pos, setPos] = useState({ x: 120, y: 90 });
  const [size, setSize] = useState({ w: 760, h: 560 });
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const resizeRef = useRef<{ dw: number; dh: number; startX: number; startY: number } | null>(null);

  useEffect(() => {
    if (!open || !asset) return;
    if (asset.provider !== "yahoo") { setData(null); setError("Los fundamentales (P/E, dividendos, rendimientos) están disponibles para acciones/ETFs/índices (Yahoo). Para cripto usá el panel On-chain."); return; }
    let cancelled = false;
    setLoading(true); setError(null);
    fetchMarketFundamentals(asset)
      .then((d) => { if (!cancelled) { setData(d); if (!d) setError("No se encontraron datos."); } })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Error cargando fundamentales"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, asset?.id, asset?.provider]);

  useEffect(() => {
    function onMove(e: MouseEvent) {
      if (dragRef.current) {
        setPos({ x: Math.max(0, e.clientX - dragRef.current.dx), y: Math.max(0, e.clientY - dragRef.current.dy) });
      } else if (resizeRef.current) {
        const w = Math.max(420, resizeRef.current.dw + (e.clientX - resizeRef.current.startX));
        const h = Math.max(280, resizeRef.current.dh + (e.clientY - resizeRef.current.startY));
        setSize({ w, h });
      }
    }
    function onUp() { dragRef.current = null; resizeRef.current = null; }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, []);

  if (!open) return null;

  return (
    <div className="fixed z-50 rounded-md border border-tv-border bg-tv-panel text-tv-text shadow-2xl" style={{ left: pos.x, top: pos.y, width: size.w, height: size.h }}>
      <div
        className="flex cursor-move items-center justify-between border-b border-tv-border px-3 py-2 select-none"
        onMouseDown={(e) => { dragRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y }; }}
      >
        <div className="flex items-center gap-2 text-sm font-medium">
          <GripHorizontal className="h-4 w-4 text-tv-text-muted" />
          Fundamentales {asset ? `- ${asset.symbol}` : ""} {data?.name ? `(${data.name})` : ""}
        </div>
        <button onClick={() => onOpenChange(false)} className="rounded p-1 text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text"><X className="h-4 w-4" /></button>
      </div>

      <div className="overflow-auto p-3" style={{ height: size.h - 46 }}>
        {loading && <div className="text-xs text-tv-text-muted">Cargando fundamentales...</div>}
        {error && <div className="mb-2 text-xs text-tv-text-muted">{error}</div>}
        {!loading && data && (
          <div className="space-y-3 text-[11px] text-tv-text-muted">
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
              <div>P/E ratio (TTM): <span className="text-tv-text">{data.priceEarnings != null ? data.priceEarnings.toFixed(2) : "N/D"}</span></div>
              <div>Forward P/E: <span className="text-tv-text">{data.forwardPE != null ? data.forwardPE.toFixed(2) : "N/D"}</span></div>
              <div>EPS (TTM): <span className="text-tv-text">{data.eps != null ? data.eps.toFixed(2) : "N/D"}</span></div>
              <div>Market Cap: <span className="text-tv-text">{fmtCap(data.marketCap)}</span></div>
              <div>Dividendo TTM: <span className="text-tv-text">{data.trailingAnnualDividendRate != null ? data.trailingAnnualDividendRate.toFixed(4) : "N/D"}</span></div>
              <div>Dividend Yield: <span className="text-tv-text">{data.dividendYieldPct != null ? `${data.dividendYieldPct.toFixed(2)}%` : "N/D"}</span></div>
              <div>Moneda: <span className="text-tv-text">{data.currency ?? "N/D"}</span></div>
              <div>Precio actual: <span className="text-tv-text">{data.lastPrice?.toFixed?.(2) ?? "N/D"}</span></div>
            </div>

            <div>
              <div className="mb-1 font-medium text-tv-text">Dividendos recientes</div>
              {data.dividends.length === 0 ? <div className="text-[10px] text-tv-text-dim">Sin dividendos registrados.</div> : (
                <div className="max-h-40 overflow-auto text-[10px]">
                  {data.dividends.slice().reverse().map((d) => (
                    <div key={`${d.date}-${d.amount}`} className="flex justify-between border-b border-tv-border/40 py-0.5">
                      <span>{new Date(d.date * 1000).toISOString().slice(0, 10)}</span>
                      <span className="text-tv-text">{d.amount}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="mb-1 font-medium text-tv-text">Rendimiento por trimestre</div>
              {data.quarterlyReturns.length === 0 ? <div className="text-[10px] text-tv-text-dim">Sin datos suficientes.</div> : (
                <div className="max-h-48 overflow-auto text-[10px]">
                  {data.quarterlyReturns.slice().reverse().map((q) => (
                    <div key={q.label} className="flex justify-between border-b border-tv-border/40 py-0.5">
                      <span>{q.label}</span>
                      <span className={q.returnPct >= 0 ? "text-tv-green" : "text-tv-red"}>{q.returnPct >= 0 ? "+" : ""}{q.returnPct.toFixed(2)}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {data.note && <div className="text-[10px] text-tv-text-dim">{data.note}</div>}
          </div>
        )}
      </div>

      <div
        className="absolute bottom-0 right-0 h-4 w-4 cursor-se-resize"
        onMouseDown={(e) => { e.preventDefault(); resizeRef.current = { dw: size.w, dh: size.h, startX: e.clientX, startY: e.clientY }; }}
        title="Redimensionar"
      >
        <svg viewBox="0 0 16 16" className="h-4 w-4 text-tv-text-muted"><path d="M14 14H10M14 10V14M14 6L6 14" stroke="currentColor" strokeWidth="1.2" fill="none"/></svg>
      </div>
    </div>
  );
}
