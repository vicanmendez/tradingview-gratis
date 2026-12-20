import type {
  OnchainMetricKey,
  OnchainPoint,
  OnchainResponse,
  OnchainSeries,
} from "./onchain-types";
import type { Asset } from "./assets";

/**
 * Cliente SERVER-ONLY de métricas on-chain.
 * El navegador NUNCA llama a dominios externos: sólo a /api/market.
 *
 * Fuentes:
 * - BTC: BGeometrics (bitcoin-data.com) sin API key. Free tier: 10 req/h, 15 req/día.
 *   Se usa revalidate largo para no agotar cuota.
 * - Otros activos: por ahora no hay fuente on-chain gratuita confiable sin key para
 *   MVRV/NUPL/SOPR/LTH realized price. Se devuelve respuesta vacía con mensaje claro.
 */

const BGEOM_BASE = "https://bitcoin-data.com/v1";
const REVALIDATE_SECONDS = 86_400;

interface EndpointDef {
  path: string;
  field: string;
  key: OnchainMetricKey;
}

const ENDPOINTS: EndpointDef[] = [
  { path: "lth-realized-price", field: "lthRealizedPrice", key: "lthRealizedPrice" },
  { path: "mvrv", field: "mvrv", key: "mvrv" },
  { path: "mvrv-zscore", field: "mvrvZscore", key: "mvrvZscore" },
  { path: "nupl", field: "nupl", key: "nupl" },
  { path: "sopr", field: "sopr", key: "sopr" },
];

function emptySeries(): OnchainSeries {
  return { lthRealizedPrice: [], mvrv: [], mvrvZscore: [], nupl: [], sopr: [] };
}

function dateWindow(days: number) {
  const end = new Date();
  const start = new Date(end.getTime() - (days - 1) * 86_400_000);
  return {
    startday: start.toISOString().slice(0, 10),
    endday: end.toISOString().slice(0, 10),
  };
}

function parseTime(row: Record<string, unknown>, fallback: unknown): number | null {
  const raw = Number(row.unixTs);
  if (Number.isFinite(raw) && raw > 1_000_000_000 && raw < 10_000_000_000) {
    return Math.floor(raw);
  }
  const parsed = Date.parse(String(fallback ?? ""));
  return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : null;
}

async function fetchBgeomEndpoint(def: EndpointDef, days: number): Promise<OnchainPoint[]> {
  const { startday, endday } = dateWindow(days);
  const url = `${BGEOM_BASE}/${def.path}?startday=${encodeURIComponent(startday)}&endday=${encodeURIComponent(endday)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "tradingview-gratis/1.0" },
      next: { revalidate: REVALIDATE_SECONDS },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`${def.path}: HTTP ${res.status}`);
    const json: unknown = await res.json();
    if (!Array.isArray(json)) return [];
    const points: OnchainPoint[] = [];
    for (const item of json) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const value = Number(row[def.field]);
      const time = parseTime(row, row.d);
      if (!Number.isFinite(value) || time === null) continue;
      points.push({ time, value });
    }
    return points.sort((a, b) => a.time - b.time).slice(-1000);
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchBtcOnchain(days: number, assetId: string): Promise<OnchainResponse> {
  const series = emptySeries();
  const unavailable: OnchainMetricKey[] = [];
  const results = await Promise.allSettled(ENDPOINTS.map((def) => fetchBgeomEndpoint(def, days)));
  results.forEach((result, i) => {
    const key = ENDPOINTS[i].key;
    if (result.status === "fulfilled" && result.value.length > 0) {
      series[key] = result.value;
    } else {
      series[key] = [];
      unavailable.push(key);
    }
  });

  const allEmpty = Object.values(series).every((arr) => arr.length === 0);
  return {
    assetId,
    source: "BGeometrics",
    docs: "https://bitcoin-data.com/",
    days,
    series,
    unavailable,
    message: allEmpty
      ? "No se pudieron obtener métricas on-chain de Bitcoin ahora (la fuente respondió con límite/error). Reintentá más tarde."
      : unavailable.length > 0
        ? "Algunas métricas no están disponibles temporalmente por límite de la fuente."
        : undefined,
  };
}

function isBtcAsset(asset: Asset): boolean {
  if (asset.type !== "crypto") return false;
  const s = asset.symbol.toUpperCase();
  const p = asset.providerSymbol.toUpperCase();
  return s === "BTC" || s === "BTCUSDT" || p === "BTCUSDT" || p === "BTC-USD" || p === "BTCUSD";
}

export async function fetchOnchainData(days: number, asset: Asset): Promise<OnchainResponse> {
  if (isBtcAsset(asset)) {
    return fetchBtcOnchain(days, asset.id);
  }

  return {
    assetId: asset.id,
    source: "No disponible",
    days,
    series: emptySeries(),
    unavailable: [...ENDPOINTS.map((e) => e.key)],
    message:
      asset.type === "crypto"
        ? `Las métricas on-chain (MVRV, NUPL, SOPR, Precio realizado LTH) no están disponibles para ${asset.symbol} en las fuentes gratuitas configuradas. Actualmente solo Bitcoin tiene estas métricas vía BGeometrics.`
        : `Las métricas on-chain no aplican a ${asset.name} (${asset.type}). Seleccioná un activo cripto compatible (Bitcoin).`,
  };
}
