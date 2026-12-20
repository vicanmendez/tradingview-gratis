/**
 * Catálogo abierto de activos. Crypto se resuelve contra Binance; el resto
 * contra el endpoint público de Yahoo Finance (sin API key).
 *
 * Fuentes:
 *  - Binance Public API: https://developers.binance.com/docs/binance-spot-api-docs/rest-api
 *  - Yahoo Finance chart: https://query1.finance.yahoo.com/v8/finance/chart/{symbol}
 */

import type { Timeframe } from "@/lib/binance/types";

export type AssetType = "crypto" | "stock" | "etf" | "index" | "forex" | "commodity";
export type AssetProvider = "binance" | "yahoo";

export interface Asset {
  /** Identificador interno estable, p. ej. BINANCE:BTCUSDT o YAHOO:AAPL */
  id: string;
  symbol: string;
  name: string;
  type: AssetType;
  exchange: string;
  currency: string;
  provider: AssetProvider;
  providerSymbol: string;
}

export const ASSET_TYPES: { key: AssetType | "all"; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "crypto", label: "Crypto" },
  { key: "stock", label: "Acciones" },
  { key: "etf", label: "ETF" },
  { key: "index", label: "Índices" },
  { key: "forex", label: "Forex" },
  { key: "commodity", label: "Materias primas" },
];

type StaticAsset = Omit<Asset, "id" | "provider" | "providerSymbol"> & {
  providerSymbol?: string;
};

function yahoo(
  symbol: string,
  name: string,
  type: AssetType,
  exchange: string,
  currency: string,
): Asset {
  return {
    id: `YAHOO:${symbol}`,
    symbol,
    name,
    type,
    exchange,
    currency,
    provider: "yahoo",
    providerSymbol: symbol,
  };
}

/** Lista curada: muchas de estasDIVISIONES/ETFs no están en Binance. */
const YAHOO_ASSETS: Asset[] = [
  // Acciones EEUU
  yahoo("AAPL", "Apple Inc.", "stock", "NasdaqGS", "USD"),
  yahoo("MSFT", "Microsoft Corp.", "stock", "NasdaqGS", "USD"),
  yahoo("NVDA", "NVIDIA Corp.", "stock", "NasdaqGS", "USD"),
  yahoo("GOOGL", "Alphabet Inc.", "stock", "NasdaqGS", "USD"),
  yahoo("AMZN", "Amazon.com Inc.", "stock", "NasdaqGS", "USD"),
  yahoo("META", "Meta Platforms Inc.", "stock", "NasdaqGS", "USD"),
  yahoo("TSLA", "Tesla Inc.", "stock", "NasdaqGS", "USD"),
  yahoo("BRK-B", "Berkshire Hathaway", "stock", "NYSE", "USD"),
  yahoo("JPM", "JPMorgan Chase", "stock", "NYSE", "USD"),
  yahoo("V", "Visa Inc.", "stock", "NYSE", "USD"),
  yahoo("MA", "Mastercard Inc.", "stock", "NYSE", "USD"),
  yahoo("AVGO", "Broadcom Inc.", "stock", "NasdaqGS", "USD"),
  yahoo("LLY", "Eli Lilly and Co.", "stock", "NYSE", "USD"),
  yahoo("UNH", "UnitedHealth Group", "stock", "NYSE", "USD"),
  yahoo("XOM", "Exxon Mobil", "stock", "NYSE", "USD"),
  yahoo("WMT", "Walmart Inc.", "stock", "NYSE", "USD"),
  yahoo("COST", "Costco Wholesale", "stock", "NasdaqGS", "USD"),
  yahoo("AMD", "Advanced Micro Devices", "stock", "NasdaqGS", "USD"),
  yahoo("NFLX", "Netflix Inc.", "stock", "NasdaqGS", "USD"),
  yahoo("CRM", "Salesforce Inc.", "stock", "NYSE", "USD"),
  yahoo("ORCL", "Oracle Corp.", "stock", "NYSE", "USD"),
  yahoo("ADBE", "Adobe Inc.", "stock", "NasdaqGS", "USD"),
  yahoo("INTC", "Intel Corp.", "stock", "NasdaqGS", "USD"),
  yahoo("PYPL", "PayPal Holdings", "stock", "NasdaqGS", "USD"),
  yahoo("UBER", "Uber Technologies", "stock", "NYSE", "USD"),
  yahoo("SHOP", "Shopify Inc.", "stock", "NYSE", "USD"),
  yahoo("PLTR", "Palantir Technologies", "stock", "NasdaqGS", "USD"),
  yahoo("COIN", "Coinbase Global", "stock", "NasdaqGS", "USD"),
  yahoo("MSTR", "Strategy Inc.", "stock", "NasdaqGS", "USD"),
  // ETFs
  yahoo("SPY", "SPDR S&P 500 ETF", "etf", "NYSE Arca", "USD"),
  yahoo("QQQ", "Invesco QQQ Trust", "etf", "NasdaqGM", "USD"),
  yahoo("IWM", "iShares Russell 2000", "etf", "NYSE Arca", "USD"),
  yahoo("DIA", "SPDR Dow Jones Industrial", "etf", "NYSE Arca", "USD"),
  yahoo("VTI", "Vanguard Total Stock Market", "etf", "NYSE Arca", "USD"),
  yahoo("EEM", "iShares MSCI Emerging Markets", "etf", "NYSE Arca", "USD"),
  yahoo("EFA", "iShares MSCI EAFE", "etf", "NYSE Arca", "USD"),
  yahoo("TLT", "iShares 20+ Year Treasury Bond", "etf", "NasdaqGM", "USD"),
  yahoo("GLD", "SPDR Gold Shares", "etf", "NYSE Arca", "USD"),
  yahoo("SLV", "iShares Silver Trust", "etf", "NYSE Arca", "USD"),
  yahoo("XLE", "Energy Select Sector SPDR", "etf", "NYSE Arca", "USD"),
  yahoo("XLF", "Financial Select Sector SPDR", "etf", "NYSE Arca", "USD"),
  yahoo("XLK", "Technology Select Sector SPDR", "etf", "NYSE Arca", "USD"),
  yahoo("ARKK", "ARK Innovation ETF", "etf", "NYSE Arca", "USD"),
  // Índices
  yahoo("^GSPC", "S&P 500", "index", "SNP", "USD"),
  yahoo("^IXIC", "Nasdaq Composite", "index", "Nasdaq", "USD"),
  yahoo("^DJI", "Dow Jones Industrial Average", "index", "DJ", "USD"),
  yahoo("^RUT", "Russell 2000", "index", "CBOE", "USD"),
  yahoo("^VIX", "CBOE Volatility Index", "index", "CBOE", "USD"),
  yahoo("^FTSE", "FTSE 100", "index", "FTSE", "GBP"),
  yahoo("^GDAXI", "DAX PERFORMANCE-INDEX", "index", "XETRA", "EUR"),
  yahoo("^N225", "Nikkei 225", "index", "JP", "JPY"),
  yahoo("^IBEX", "IBEX 35", "index", "BME", "EUR"),
  yahoo("^BVSP", "Ibovespa", "index", "BVMF", "BRL"),
  yahoo("^MXX", "IPC México", "index", "BMV", "MXN"),
  // Forex
  yahoo("EURUSD=X", "EUR / USD", "forex", "CCY", "USD"),
  yahoo("GBPUSD=X", "GBP / USD", "forex", "CCY", "USD"),
  yahoo("USDJPY=X", "USD / JPY", "forex", "CCY", "JPY"),
  yahoo("USDCHF=X", "USD / CHF", "forex", "CCY", "CHF"),
  yahoo("AUDUSD=X", "AUD / USD", "forex", "CCY", "USD"),
  yahoo("USDCAD=X", "USD / CAD", "forex", "CCY", "CAD"),
  yahoo("NZDUSD=X", "NZD / USD", "forex", "CCY", "USD"),
  yahoo("EURJPY=X", "EUR / JPY", "forex", "CCY", "JPY"),
  yahoo("USDMXN=X", "USD / MXN", "forex", "CCY", "MXN"),
  yahoo("USDBRL=X", "USD / BRL", "forex", "CCY", "BRL"),
  yahoo("USDARS=X", "USD / ARS", "forex", "CCY", "ARS"),
  yahoo("USDCLP=X", "USD / CLP", "forex", "CCY", "CLP"),
  yahoo("USDCOP=X", "USD / COP", "forex", "CCY", "COP"),
  // Materias primas
  yahoo("GC=F", "Oro ( futures)", "commodity", "COMEX", "USD"),
  yahoo("SI=F", "Plata (futures)", "commodity", "COMEX", "USD"),
  yahoo("CL=F", "Petróleo WTI", "commodity", "NYMEX", "USD"),
  yahoo("BZ=F", "Petróleo Brent", "commodity", "ICEEUR", "USD"),
  yahoo("NG=F", "Gas natural", "commodity", "NYMEX", "USD"),
  yahoo("HG=F", "Cobre", "commodity", "COMEX", "USD"),
  yahoo("ZC=F", "Maíz", "commodity", "CBOT", "USD"),
  yahoo("ZS=F", "Soja", "commodity", "CBOT", "USD"),
];

/**Crypto popular de Binance (se usa como fallback y para el watchlist inicial). */
const POPULAR_CRYPTO: StaticAsset[] = [
  { symbol: "BTCUSDT", name: "Bitcoin", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "ETHUSDT", name: "Ethereum", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "SOLUSDT", name: "Solana", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "BNBUSDT", name: "BNB", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "XRPUSDT", name: "XRP", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "DOGEUSDT", name: "Dogecoin", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "ADAUSDT", name: "Cardano", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "AVAXUSDT", name: "Avalanche", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "LINKUSDT", name: "Chainlink", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "DOTUSDT", name: "Polkadot", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "MATICUSDT", name: "Polygon", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "LTCUSDT", name: "Litecoin", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "TRXUSDT", name: "TRON", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "TONUSDT", name: "Toncoin", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "SHIBUSDT", name: "Shiba Inu", type: "crypto", exchange: "Binance", currency: "USDT" },
  { symbol: "PEPEUSDT", name: "Pepe", type: "crypto", exchange: "Binance", currency: "USDT" },
];

function toAsset(a: StaticAsset): Asset {
  return {
    ...a,
    id: `BINANCE:${a.symbol}`,
    provider: "binance",
    providerSymbol: a.symbol,
  };
}

export const CRYPTO_FALLBACK: Asset[] = POPULAR_CRYPTO.map(toAsset);

export const ALL_STATIC_ASSETS: Asset[] = [...CRYPTO_FALLBACK, ...YAHOO_ASSETS];

export function findAsset(id: string): Asset | null {
  return ALL_STATIC_ASSETS.find((a) => a.id === id) ?? null;
}

export function findAssetBySymbol(symbol: string): Asset | null {
  return ALL_STATIC_ASSETS.find((a) => a.symbol === symbol) ?? null;
}

/**
 * Confirma que un ID tiene proveedor + símbolo válidos. Se usa en la capa
 * servidor antes de construir cualquier URL externa (SSRF / injection).
 */
export function parseAssetId(id: string): { provider: AssetProvider; symbol: string } | null {
  const [rawProvider, rawSymbol] = id.split(":", 2);
  const provider = rawProvider.toLowerCase();
  if (!rawSymbol || (provider !== "binance" && provider !== "yahoo")) return null;

  if (provider === "binance") {
    if (!/^[A-Z0-9]{3,30}$/.test(rawSymbol)) return null;
    return { provider, symbol: rawSymbol };
  }
  if (!/^[A-Z0-9.^=-]{1,30}$/.test(rawSymbol) || rawSymbol.includes("..")) return null;
  return { provider, symbol: rawSymbol };
}

/**
 * Mapeo del timeframe universal a los intervalos/range soportados por Yahoo.
 * Yahoo no permite 1000 barras de 1m: 1m => 5d, 5m => 1mo, etc.
 */
export const YAHOO_INTERVALS: Record<Timeframe, { interval: string; range: string }> = {
  "1s": { interval: "1m", range: "1d" },
  "1m": { interval: "1m", range: "5d" },
  "3m": { interval: "5m", range: "1mo" },
  "5m": { interval: "5m", range: "1mo" },
  "15m": { interval: "15m", range: "1mo" },
  "30m": { interval: "30m", range: "1mo" },
  "1h": { interval: "60m", range: "1y" },
  "2h": { interval: "60m", range: "1y" },
  "4h": { interval: "60m", range: "1y" },
  "6h": { interval: "1d", range: "5y" },
  "8h": { interval: "1d", range: "5y" },
  "12h": { interval: "1d", range: "5y" },
  "1d": { interval: "1d", range: "5y" },
  "3d": { interval: "1d", range: "5y" },
  "1w": { interval: "1wk", range: "10y" },
  "1M": { interval: "1mo", range: "20y" },
};

/** Timeframes disponibles en el selector de comparador/gráfico. */
export const CHART_TIMEFRAMES: Timeframe[] = [
  "1s",
  "1m",
  "5m",
  "15m",
  "30m",
  "1h",
  "4h",
  "1d",
  "1w",
  "1M",
];
