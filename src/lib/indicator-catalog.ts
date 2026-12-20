import type { Asset } from "@/lib/market/assets";
import type { CustomIndicatorKind, IndicatorKey } from "@/lib/store/chart-store";

export type ImportResult =
  | { ok: true; kind: "builtin"; key: IndicatorKey; label: string }
  | { ok: true; kind: "custom"; indicatorKind: CustomIndicatorKind; period: number; label: string }
  | { ok: true; kind: "onchain"; key: "lthRealizedPrice" | "mvrv" | "mvrvZscore" | "nupl" | "sopr"; label: string }
  | { ok: false; message: string };

const ONCHAIN_KEYS = new Set(["lthrealizedprice", "preciorealizadolth", "realizedpricelth", "mvrv", "mvrvzscore", "mvrv-zscore", "nupl", "sopr"]);

const FUNDAMENTAL_KEYS: Record<string, string> = {
  "p/e": "P/E ratio",
  "pe": "P/E ratio",
  "per": "P/E ratio",
  "peratio": "P/E ratio",
  "priceearnings": "P/E ratio",
  "eps": "EPS",
  "roe": "ROE",
  "roa": "ROA",
  "dividendyield": "Dividend Yield",
  "dividend": "Dividend Yield",
  "marketcap": "Market Cap",
  "capmarket": "Market Cap",
  "revenue": "Revenue",
  "ebitda": "EBITDA",
  "debttoequity": "Debt/Equity",
};

const CRYPTO_ONLY_KEYS = new Set([
  "fundingrate",
  "openinterest",
  "liquidations",
  "exchangeflow",
  "hashrate",
  "feargreed",
]);

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9/]+/g, "");
}

function parsePeriod(raw: string, fallback: number): number {
  const m = raw.match(/(\d{1,3})/);
  if (!m) return fallback;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(2, Math.min(500, Math.floor(n)));
}

export function resolveIndicatorImport(input: string, asset: Asset): ImportResult {
  const raw = input.trim();
  if (!raw) return { ok: false, message: "Escribí el nombre de un indicador." };
  const n = norm(raw);
  const compact = raw.toLowerCase().replace(/\s+/g, " ").trim();

  // Fundamentals
  for (const [key, label] of Object.entries(FUNDAMENTAL_KEYS)) {
    if (n === key || n.includes(key)) {
      if (asset.type === "crypto") {
        return {
          ok: false,
          message: `${label} no aplica a criptomonedas y no está disponible en las fuentes configuradas.`,
        };
      }
      return {
        ok: false,
        message: `${label} no está disponible en las fuentes de datos configuradas actualmente.`,
      };
    }
  }

  // Crypto-only non-onchain indicators
  for (const key of CRYPTO_ONLY_KEYS) {
    if (n.includes(key)) {
      if (asset.type !== "crypto") {
        return { ok: false, message: `El indicador "${raw}" es de cripto y no corresponde a acciones/activos tradicionales.` };
      }
      return { ok: false, message: `"${raw}" no se encontró en las fuentes de datos disponibles.` };
    }
  }

  // On-chain
  if (ONCHAIN_KEYS.has(n) || n.includes("onchain")) {
    const onchainLabelMap: Record<string, { key: "lthRealizedPrice" | "mvrv" | "mvrvZscore" | "nupl" | "sopr"; label: string }> = {
      mvrv: { key: "mvrv", label: "MVRV" },
      mvrvzscore: { key: "mvrvZscore", label: "MVRV Z-Score" },
      nupl: { key: "nupl", label: "NUPL" },
      sopr: { key: "sopr", label: "SOPR" },
      lthrealizedprice: { key: "lthRealizedPrice", label: "Precio realizado LTH" },
      preciorealizadolth: { key: "lthRealizedPrice", label: "Precio realizado LTH" },
      realizedpricelth: { key: "lthRealizedPrice", label: "Precio realizado LTH" },
    };
    const mapped = onchainLabelMap[n] ||
      (n.includes("mvrv") && n.includes("z") ? onchainLabelMap.mvrvzscore : null) ||
      (n.includes("lth") || n.includes("realized") ? onchainLabelMap.lthrealizedprice : null) ||
      (n.includes("mvrv") ? onchainLabelMap.mvrv : null) ||
      (n.includes("nupl") ? onchainLabelMap.nupl : null) ||
      (n.includes("sopr") ? onchainLabelMap.sopr : null);

    if (!mapped) {
      return { ok: false, message: `Indicador on-chain "${raw}" no se encontró en las fuentes disponibles.` };
    }
    if (asset.type !== "crypto") {
      return { ok: false, message: `${mapped.label} es un indicador on-chain y no corresponde a acciones/activos tradicionales. Seleccioná un cripto (Bitcoin tiene soporte completo).` };
    }
    return { ok: true, kind: "onchain", key: mapped.key, label: mapped.label };
  }

  // Built-in technicals
  if (n === "rsi" || n.startsWith("rsi")) {
    return { ok: true, kind: "builtin", key: "rsi", label: `RSI (${parsePeriod(raw, 14)})` };
  }
  if (n === "adx" || n.startsWith("adx")) {
    return { ok: true, kind: "builtin", key: "adx", label: `ADX (${parsePeriod(raw, 14)})` };
  }
  if (n === "macd" || n.startsWith("macd")) {
    return { ok: true, kind: "builtin", key: "macd", label: "MACD" };
  }
  if (n === "volume" || n === "volumen" || n === "vol") {
    return { ok: true, kind: "builtin", key: "volume", label: "Volumen" };
  }

  // SMA / EMA custom
  const maMatch = compact.match(/^(sma|ema)\s*\(?\s*(\d{1,3})?\s*\)?$/i) || compact.match(/^(sma|ema)[^0-9]*(\d{1,3})$/i);
  if (maMatch) {
    const kind = maMatch[1].toLowerCase() as CustomIndicatorKind;
    const period = parsePeriod(maMatch[2] ?? "", kind === "sma" ? 20 : 20);
    // Map common EMA defaults to built-ins for convenience
    if (kind === "ema" && (period === 20 || period === 50 || period === 200)) {
      const key = `ema${period}` as IndicatorKey;
      return { ok: true, kind: "builtin", key, label: `EMA ${period}` };
    }
    return { ok: true, kind: "custom", indicatorKind: kind, period, label: `${kind.toUpperCase()} ${period}` };
  }

  // Common name aliases
  if (n.includes("movingaverage") || n.includes("media movil") || n === "ma") {
    return { ok: false, message: "Indicador ambiguo. Especificá el tipo y período, por ejemplo: SMA 20 o EMA 50." };
  }

  return {
    ok: false,
    message: `"${raw}" no se encontró en las fuentes de datos disponibles. Probá con SMA/EMA (período), RSI, MACD, Volumen, o métricas on-chain de BTC (MVRV, NUPL, SOPR, Precio realizado LTH).`,
  };
}

export const IMPORT_SUGGESTIONS = [
  "SMA 20",
  "EMA 21",
  "RSI",
  "ADX",
  "MACD",
  "Volumen",
  "MVRV",
  "MVRV Z-Score",
  "NUPL",
  "SOPR",
  "Precio realizado LTH",
  "P/E ratio",
];
