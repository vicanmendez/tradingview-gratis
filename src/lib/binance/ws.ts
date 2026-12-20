import type { Candle, Timeframe } from "./types";
import {
  isTimeframe,
  normalizeBinanceSymbol,
  sanitizeBinanceSymbols,
} from "@/lib/market/validate";

const WS_BASE = "wss://stream.binance.com:9443/stream";

interface KlineMsg {
  stream: string;
  data: {
    s: string;
    k: {
      t: number;
      o: string;
      c: string;
      h: string;
      l: string;
      v: string;
      x: boolean;
    };
  };
}

interface MiniTickerMsg {
  stream: string;
  data: {
    s: string;
    c: string;
    o: string;
  };
}

type WSMsg = KlineMsg | MiniTickerMsg;

export interface KlineSubscription {
  symbol: string;
  interval: Timeframe;
  onCandle: (c: Candle) => void;
}

export interface TickerSubscription {
  symbols: string[];
  onTick: (s: { symbol: string; close: number; open: number; pct: number }) => void;
}

/**
 * Conexión WS multiplexada única con auto-reconnect. Todos los streams se
 * validan contra whitelist antes de enviarlos al servidor.
 */
export class BinanceWS {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private nextId = 1;
  private klineSubs = new Map<string, KlineSubscription>();
  private tickerSubs = new Map<string, (m: MiniTickerMsg["data"]) => void>();
  private connected = false;
  private closing = false;

  connect() {
    if (this.ws || this.closing) return;
    this.ws = new WebSocket(WS_BASE);

    this.ws.onopen = () => {
      this.connected = true;
      this.reconnectAttempts = 0;
      const streams = [...this.klineSubs.keys(), ...this.tickerSubs.keys()];
      if (streams.length > 0) {
        this.send({ method: "SUBSCRIBE", params: streams, id: this.nextId++ });
      }
    };

    this.ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as WSMsg | { result?: unknown; id?: number };
        if (msg && typeof msg === "object" && "stream" in msg) this.dispatch(msg as WSMsg);
      } catch {
        // Mensajes malformados se descartan: nunca se evalúan ni se inyectan en DOM.
      }
    };

    this.ws.onclose = () => {
      this.connected = false;
      this.ws = null;
      if (!this.closing) this.scheduleReconnect();
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  private scheduleReconnect() {
    if (this.reconnectTimer || this.closing) return;
    const delay = Math.min(30000, 1000 * 2 ** Math.min(this.reconnectAttempts, 5));
    this.reconnectAttempts++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private send(payload: object) {
    if (this.ws && this.connected && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private dispatch(msg: WSMsg) {
    if (typeof msg.stream !== "string") return;
    if (msg.stream.includes("@kline_")) {
      const sub = this.klineSubs.get(msg.stream);
      if (!sub) return;
      const k = (msg as KlineMsg).data?.k;
      if (!k || typeof k.t !== "number") return;
      const open = Number(k.o);
      const close = Number(k.c);
      const high = Number(k.h);
      const low = Number(k.l);
      const volume = Number(k.v);
      if (![open, close, high, low, volume].every(Number.isFinite)) return;
      sub.onCandle({
        time: Math.floor(k.t / 1000),
        open,
        close,
        high,
        low,
        volume,
        isFinal: k.x === true,
      });
    } else if (msg.stream.includes("@miniTicker")) {
      const handler = this.tickerSubs.get(msg.stream);
      if (!handler) return;
      const data = (msg as MiniTickerMsg).data;
      if (!data || typeof data.c !== "string" || typeof data.o !== "string") return;
      handler(data);
    }
  }

  subscribeKline(sub: KlineSubscription): () => void {
    const symbol = normalizeBinanceSymbol(sub.symbol);
    if (!symbol || !isTimeframe(sub.interval)) return () => {};
    const stream = `${symbol.toLowerCase()}@kline_${sub.interval}`;
    this.klineSubs.set(stream, { ...sub, symbol });
    if (this.connected) this.send({ method: "SUBSCRIBE", params: [stream], id: this.nextId++ });
    return () => {
      this.klineSubs.delete(stream);
      if (this.connected) this.send({ method: "UNSUBSCRIBE", params: [stream], id: this.nextId++ });
    };
  }

  subscribeMiniTickers(
    symbols: string[],
    onTick: (s: { symbol: string; close: number; open: number; pct: number }) => void,
  ): () => void {
    const safe = sanitizeBinanceSymbols(symbols);
    const streams = safe.map((s) => `${s.toLowerCase()}@miniTicker`);
    streams.forEach((stream) => {
      this.tickerSubs.set(stream, (d) => {
        const close = Number(d.c);
        const open = Number(d.o);
        if (!Number.isFinite(close) || !Number.isFinite(open)) return;
        onTick({
          symbol: String(d.s ?? ""),
          close,
          open,
          pct: open === 0 ? 0 : ((close - open) / open) * 100,
        });
      });
    });
    if (this.connected && streams.length) {
      this.send({ method: "SUBSCRIBE", params: streams, id: this.nextId++ });
    }
    return () => {
      streams.forEach((s) => this.tickerSubs.delete(s));
      if (this.connected && streams.length) {
        this.send({ method: "UNSUBSCRIBE", params: streams, id: this.nextId++ });
      }
    };
  }

  close() {
    this.closing = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
    this.connected = false;
  }
}

let singleton: BinanceWS | null = null;
export function getBinanceWS(): BinanceWS {
  if (typeof window === "undefined") return new BinanceWS();
  if (!singleton) {
    singleton = new BinanceWS();
    singleton.connect();
  }
  // Si el socket se cerró por error de red, lo levantamos de nuevo.
  return singleton;
}
