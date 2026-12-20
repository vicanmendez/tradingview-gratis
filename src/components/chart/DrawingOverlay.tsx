"use client";

import { useCallback, useRef, useState } from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import {
  useChartStore,
  type DrawingTool,
  type FreehandDrawing,
  type FreehandPoint,
  type LineDrawing,
} from "@/lib/store/chart-store";
import { resolveDrawingColor } from "@/lib/theme";

interface Props {
  chart: IChartApi | null;
  candleSeries: ISeriesApi<"Candlestick"> | null;
  /** ID universal del activo: BINANCE:BTCUSDT | YAHOO:AAPL. */
  scope: string;
  tool: DrawingTool;
  renderTick: number;
  enabled: boolean;
}

type Draft =
  | { kind: "free"; points: FreehandPoint[] }
  | { kind: "line"; a: FreehandPoint; b: FreehandPoint }
  | null;

/**
 * Overlay SVG para lápiz y línea recta. Todo se guarda en coordenadas de datos
 * (tiempo + precio), no píxeles: al hacer pan/zoom el trazo sigue al chart.
 */
export function DrawingOverlay({
  chart,
  candleSeries,
  scope,
  tool,
  renderTick,
  enabled,
}: Props) {
  const drawings = useChartStore((s) => s.drawings);
  const lines = useChartStore((s) => s.lines);
  const drawingColor = useChartStore((s) => s.drawingColor);
  const theme = useChartStore((s) => s.theme);
  const addDrawing = useChartStore((s) => s.addDrawing);
  const addLine = useChartStore((s) => s.addLine);
  const [draft, setDraft] = useState<Draft>(null);
  const drawingRef = useRef(false);
  void renderTick;

  const toPoint = useCallback(
    (e: React.PointerEvent<SVGSVGElement>): FreehandPoint | null => {
      if (!chart || !candleSeries) return null;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const ts = chart.timeScale().coordinateToTime(x);
      const price = candleSeries.coordinateToPrice(y);
      if (ts === null || price === null || !Number.isFinite(price)) return null;
      return { time: Number(ts), price };
    },
    [chart, candleSeries],
  );

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!enabled) return;
    const p = toPoint(e);
    if (!p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    setDraft(tool === "line" ? { kind: "line", a: p, b: p } : { kind: "free", points: [p] });
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!enabled || !drawingRef.current) return;
    const p = toPoint(e);
    if (!p) return;
    setDraft((prev) => {
      if (!prev) return prev;
      if (prev.kind === "line") {
        if (prev.b.time === p.time && prev.b.price === p.price) return prev;
        return { ...prev, b: p };
      }
      const last = prev.points.at(-1);
      if (last && last.time === p.time && last.price === p.price) return prev;
      return { kind: "free", points: [...prev.points.slice(-499), p] };
    });
  };

  const finish = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (draft?.kind === "free" && draft.points.length >= 2) {
      addDrawing(scope, drawingColor, draft.points);
    } else if (
      draft?.kind === "line" &&
      (draft.a.time !== draft.b.time || draft.a.price !== draft.b.price)
    ) {
      addLine(scope, drawingColor, draft.a, draft.b);
    }
    setDraft(null);
  };

  const toPath = (points: FreehandPoint[]) => {
    if (!chart || !candleSeries || points.length < 2) return "";
    const ts = chart.timeScale();
    const pieces: string[] = [];
    for (let i = 0; i < points.length; i++) {
      const x = ts.timeToCoordinate(points[i].time as UTCTimestamp);
      const y = candleSeries.priceToCoordinate(points[i].price);
      if (x === null || y === null) continue;
      pieces.push(`${pieces.length === 0 ? "M" : "L"} ${x} ${y}`);
    }
    return pieces.join(" ");
  };

  const savedFree: FreehandDrawing[] = drawings.filter((d) => d.symbol === scope);
  const savedLines: LineDrawing[] = lines.filter((l) => l.symbol === scope);
  const color = resolveDrawingColor(drawingColor, theme);

  return (
    <svg
      className="absolute inset-0 h-full w-full"
      style={{
        zIndex: 15,
        pointerEvents: enabled ? "auto" : "none",
        cursor: enabled ? "crosshair" : undefined,
        overflow: "visible",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
    >
      {savedFree.map((d) => (
        <path
          key={d.id}
          d={toPath(d.points)}
          fill="none"
          stroke={resolveDrawingColor(d.color, theme)}
          strokeWidth={d.width}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {savedLines.map((l) => (
        <path
          key={l.id}
          d={toPath([l.a, l.b])}
          fill="none"
          stroke={resolveDrawingColor(l.color, theme)}
          strokeWidth={l.width}
          strokeLinecap="round"
        />
      ))}
      {draft?.kind === "free" && (
        <path
          d={toPath(draft.points)}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.9}
        />
      )}
      {draft?.kind === "line" && (
        <path
          d={toPath([draft.a, draft.b])}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          opacity={0.9}
        />
      )}
    </svg>
  );
}
