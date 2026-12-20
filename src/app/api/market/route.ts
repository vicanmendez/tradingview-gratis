import { NextRequest, NextResponse } from "next/server";
import { fetchKlines, fetchKlinesPaged, fetchTickers24h } from "@/lib/binance/rest";
import { ALL_STATIC_ASSETS, parseAssetId, YAHOO_INTERVALS } from "@/lib/market/assets";
import { fetchYahooCandles, fetchYahooFundamentals, fetchYahooQuote } from "@/lib/market/yahoo";
import { fetchOnchainData } from "@/lib/market/onchain";
import {
  clampInt,
  isTimeframe,
  normalizeChartRange,
  normalizeTimeframe,
  sanitizeBinanceSymbols,
} from "@/lib/market/validate";
import type { Candle } from "@/lib/binance/types";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store, max-age=0" };

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

/**
 * GET /api/market?action=candles&asset=BINANCE:BTCUSDT&timeframe=15m&range=1Y
 * GET /api/market?action=quote&asset=YAHOO:AAPL
 * GET /api/market?action=assets&type=stock&q=aapl
 * GET /api/market?action=quotes&symbols=BTCUSDT,ETHUSDT
 * GET /api/market?action=onchain&asset=BINANCE:BTCUSDT
 *
 * El servidor NUNCA acepta URLs: sólo IDs de activos validados contra una
 * whitelist estricta. Esto bloquea SSRF, path traversal e inyección.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const action = params.get("action") ?? "assets";

  try {
    if (action === "assets") {
      const type = params.get("type");
      const q = (params.get("q") ?? "").trim().toUpperCase().slice(0, 40);
      const assets = ALL_STATIC_ASSETS.filter((a) => {
        const matchType = !type || type === "all" || a.type === type;
        const matchQuery =
          !q ||
          a.symbol.includes(q) ||
          a.name.toUpperCase().includes(q) ||
          a.exchange.toUpperCase().includes(q);
        return matchType && matchQuery;
      });
      return NextResponse.json(
        { assets: assets.slice(0, 250) },
        { headers: { "Cache-Control": "public, max-age=300" } },
      );
    }

    if (action === "quotes") {
      const symbols = sanitizeBinanceSymbols((params.get("symbols") ?? "").split(","));
      if (symbols.length === 0) return NextResponse.json({ quotes: [] }, { headers: NO_STORE });
      const quotes = await fetchTickers24h(symbols);
      return NextResponse.json({ quotes }, { headers: NO_STORE });
    }

    // On-chain: el cliente envía solo el assetId validado; la fuente/URL se decide aquí.
    if (action === "onchain") {
      const assetId = params.get("asset") ?? "BINANCE:BTCUSDT";
      const parsedOnchain = parseAssetId(assetId);
      if (!parsedOnchain) return bad("Identificador de activo inválido");
      const days = clampInt(params.get("days"), 30, 365, 90);
      const fullId = `${parsedOnchain.provider.toUpperCase()}:${parsedOnchain.symbol}`;
      const asset = ALL_STATIC_ASSETS.find((a) => a.id === fullId) ?? {
        id: fullId,
        symbol: parsedOnchain.symbol,
        name: parsedOnchain.symbol,
        type: "crypto" as const,
        exchange: parsedOnchain.provider === "binance" ? "Binance" : "Yahoo Finance",
        currency: "USD",
        provider: parsedOnchain.provider,
        providerSymbol: parsedOnchain.symbol,
      };
      const data = await fetchOnchainData(days, asset);
      return NextResponse.json(data, {
        headers: { "Cache-Control": "public, max-age=600" },
      });
    }

    const assetId = params.get("asset") ?? "";
    const parsed = parseAssetId(assetId);
    if (!parsed) return bad("Identificador de activo inválido");

    if (action === "fundamentals") {
      if (parsed.provider !== "yahoo") {
        return NextResponse.json({ fundamentals: null, message: "Fundamentales (P/E, dividendos, reportes) disponibles solo para acciones/ETFs/?ndices v?a Yahoo." }, { headers: NO_STORE });
      }
      const fundamentals = await fetchYahooFundamentals(parsed.symbol);
      if (!fundamentals) return bad("S?mbolo no encontrado", 404);
      return NextResponse.json({ fundamentals }, { headers: { "Cache-Control": "public, max-age=300" } });
    }

    if (action === "quote") {
      if (parsed.provider === "binance") {
        const quotes = await fetchTickers24h([parsed.symbol]);
        if (!quotes.length) return bad("Símbolo no encontrado", 404);
        const q = quotes[0];
        return NextResponse.json(
          {
            quote: {
              lastPrice: q.lastPrice,
              change: q.priceChange,
              changePercent: q.priceChangePercent,
              highPrice: q.highPrice,
              lowPrice: q.lowPrice,
              volume: q.volume,
              previousClose: q.lastPrice - q.priceChange,
            },
          },
          { headers: NO_STORE },
        );
      }
      const quote = await fetchYahooQuote(parsed.symbol);
      if (!quote) return bad("Símbolo no encontrado", 404);
      return NextResponse.json({ quote }, { headers: NO_STORE });
    }

    if (action === "candles") {
      const timeframe = normalizeTimeframe(params.get("timeframe"), "15m");
      if (!isTimeframe(timeframe)) return bad("Timeframe inválido");
      const range = normalizeChartRange(params.get("range"), "default");
      // Límite acotado: evita respuestas gigantes / abuso.
      clampInt(params.get("limit"), 1, 1000, 1000);

      const now = Date.now();
      const rangeStartMs = (() => {
        switch (range) {
          case "1H": return now - 60 * 60 * 1000;
          case "1D": return now - 24 * 60 * 60 * 1000;
          case "1W": return now - 7 * 24 * 60 * 60 * 1000;
          case "1M": return now - 30 * 24 * 60 * 60 * 1000;
          case "6M": return now - 182 * 24 * 60 * 60 * 1000;
          case "YTD": return new Date(new Date().getFullYear(), 0, 1).getTime();
          case "1Y": return now - 365 * 24 * 60 * 60 * 1000;
          case "5Y": return now - 5 * 365 * 24 * 60 * 60 * 1000;
          case "ALL": return Date.UTC(2010, 0, 1);
          default: return null;
        }
      })();

      let candles: Candle[];
      if (parsed.provider === "binance") {
        if (range === "default" || rangeStartMs === null) {
          candles = await fetchKlines(parsed.symbol, timeframe, 1000);
        } else {
          // Rangos largos: paginar. Rangos cortos: una sola llamada.
          const long = ["6M", "YTD", "1Y", "5Y", "ALL"].includes(range);
          candles = long
            ? await fetchKlinesPaged(parsed.symbol, timeframe, rangeStartMs, now, 5000)
            : await fetchKlines(parsed.symbol, timeframe, 1000, rangeStartMs, now);
        }
      } else {
        if (!YAHOO_INTERVALS[timeframe]) return bad("Timeframe no soportado");
        candles = await fetchYahooCandles(parsed.symbol, timeframe, range);
      }
      return NextResponse.json({ candles, source: parsed.provider }, { headers: NO_STORE });
    }

    return bad("Acción desconocida");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    // No filtramos stack traces ni datos sensibles al cliente.
    return NextResponse.json(
      { error: message.slice(0, 160) },
      { status: 502, headers: NO_STORE },
    );
  }
}
