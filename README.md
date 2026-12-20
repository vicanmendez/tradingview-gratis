# TradingView Gratis 📈

> **Una alternativa open-source y 100% gratis a TradingView Pro, pensada para LATAM.**
> Velas en vivo, indicadores propios, watchlist, multi-timeframe y métricas on-chain — sin pagar USD, sin login, sin ads.

Plataforma de charts construida sobre datos públicos de **Binance** (crypto, REST + WebSocket), **Yahoo Finance** (acciones, ETFs, índices, forex y materias primas, vía Route Handler) y **BGeometrics** (métricas on-chain de Bitcoin, vía Route Handler), con la misma librería de render que usa TradingView ([`lightweight-charts`](https://github.com/tradingview/lightweight-charts)).

---

## ✨ Features

- 📊 **Velas en vivo** vía WebSocket de Binance (sin API key)
- 🌎 **Filtros de activos**: Crypto, Acciones, ETF, Índices, Forex y Materias primas
- 🔍 **Búsqueda de símbolo** sobre Binance + catálogo curado de Yahoo Finance
- ⏱️ **Multi-timeframe**: 1m / 5m / 15m / 1h / 4h / 1d / 1w
- 📐 **Indicadores client-side**: EMA 20/50/200, RSI 14, MACD 12/26/9, Volumen
- 📈 **Evolución del indicador** en mini-gráfico debajo de las velas
- 🆚 **Comparador** de activos por precio normalizado o por EMA/RSI/MACD
- ✏️ **Lápiz y línea recta** con 6 colores, deshacer y borrar (trazos efímeros)
- 🌓 **Modo claro / oscuro** con persistencia y paleta aplicada a chart, Recharts y PNG
- ⛓️ **Panel on-chain**: precio realizado de tenedores de largo plazo (LTH), MVRV, MVRV Z-Score, NUPL y SOPR
- Notas por activo (persistidas en localStorage)
- Ayuda por indicador: icono cliqueable con explicacion en tecnicos y on-chain
- Indicadores propios: importar/agregar SMA/EMA con periodo, RSI, MACD, Volumen y metricas on-chain de BTC; error claro cuando la fuente no existe (ej. P/E ratio)
- Rangos historicos: 1H, 1D, 1S, 1M, 6M, YTD, 1A, 5A y Todo (primeros registros)
- Escala de precio: automatica, desde $0 o logaritmica
- 📉 **Overlay de precio realizado LTH** sobre las velas de `BINANCE:BTCUSDT`
- 🖼️ **Exportar PNG** del chart incluyendo velas, indicadores y dibujos
- 👁️ **Watchlist** con precios y cambio 24h actualizándose en tiempo real
- 💾 **Persistencia** en localStorage (símbolo, timeframe, indicadores, tema)
- 🔌 **Reconexión robusta** del WebSocket con backoff exponencial
- 🔒 **Sin URLs arbitrarias del cliente**: símbolos validados y proxy `/api/market` contra SSRF
- 🌐 Deploy en Vercel/Cloudflare (con una Route Handler serverless para Yahoo y on-chain)

## 🚀 Empezar

```bash
npm install
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000).

## 🛠️ Stack

| Capa | Tech |
|---|---|
| Framework | Next.js 16 (App Router) |
| Lenguaje | TypeScript |
| Estilos | Tailwind CSS 4 + shadcn/ui |
| Charts | [lightweight-charts](https://github.com/tradingview/lightweight-charts) v5 + Recharts 3 |
| Estado | Zustand (con persistencia sanitizada) |
| Iconos | lucide-react |
| Datos | Binance Public REST + WebSocket · Yahoo Finance y BGeometrics vía `/api/market` |

## 📐 Arquitectura

```
src/
├── app/
│   ├── api/market/route.ts # Proxy seguro: assets, candles, quote, quotes, onchain
│   ├── layout.tsx          # Root, fuentes, TooltipProvider, ThemeSync + init de tema
│   ├── page.tsx            # Dashboard armando el layout
│   └── globals.css         # Variables --tv-* light/dark
├── components/
│   ├── chart/
│   │   ├── PriceChart.tsx          # Chart core (lightweight-charts + panes + overlay LTH)
│   │   ├── SymbolSelector.tsx      # Buscador con filtros por tipo de activo
│   │   ├── TimeframeSelector.tsx
│   │   ├── IndicatorMenu.tsx       # Toggle EMA/RSI/MACD/Volume
│   │   ├── CompareDialog.tsx       # Comparador precio/indicadores (Recharts)
│   │   ├── IndicatorEvolution.tsx  # Mini-gráfico del indicador (Recharts)
│   │   ├── DrawingOverlay.tsx      # Lápiz + línea recta en coordenadas tiempo-precio
│   │   ├── OnchainPanel.tsx        # Panel de métricas on-chain
│   │   └── DownloadChartButton.tsx # Composición y descarga PNG
│   ├── layout/
│   │   ├── Header.tsx              # Incluye toggle de tema y botón On-chain
│   │   ├── ThemeToggle.tsx
│   │   ├── ThemeSync.tsx
│   │   ├── LeftSidebar.tsx         # Herramientas + paleta de colores
│   │   ├── RightSidebar.tsx
│   │   └── BottomPanel.tsx         # Stats 24h
│   ├── watchlist/
│   │   └── Watchlist.tsx           # Precios live multi-símbolo
│   └── ui/                         # shadcn primitives
└── lib/
    ├── binance/
    │   ├── rest.ts            # klines / ticker / exchangeInfo (validado + timeout)
    │   ├── ws.ts              # WS multiplex + auto-reconnect + streams validados
    │   └── types.ts
    ├── market/
    │   ├── assets.ts          # Catálogo curado + parseo `PROVEEDOR:SÍMBOLO`
    │   ├── client.ts          # Funciones cliente hacia `/api/market` (con caché)
    │   ├── validate.ts        # Validación central y sanitización de localStorage
    │   ├── yahoo.ts           # Cliente server-only de Yahoo Finance
    │   ├── onchain.ts         # Cliente server-only de BGeometrics
    │   └── onchain-types.ts   # Tipos compartidos de métricas on-chain
    ├── indicators/
    │   └── index.ts           # SMA, EMA, RSI (Wilder), MACD
    ├── store/
    │   └── chart-store.ts     # Zustand global state (merge sanitizado)
    ├── theme.ts               # Paletas light/dark compartidas
    └── format.ts              # formatPrice / formatPct / formatVolume
```

## 🔎 Fuentes de datos y APIs consultadas

Todas las fuentes fueron verificadas durante el desarrollo. **El navegador nunca recibe una URL arbitraria**: sólo IDs validados (`BINANCE:SYMBOL`, `YAHOO:SYMBOL`) o el action `onchain`, y el servidor construye las URLs finales.

### Integradas

| Fuente | Uso | Endpoint / forma de acceso | Notas |
|---|---|---|---|
| [Binance Public API](https://developers.binance.com/docs/binance-spot-api-docs/rest-api) | Velas y tickers crypto | `GET https://api.binance.com/api/v3/klines`, `GET /api/v3/ticker/24hr`, WS `wss://stream.binance.com:9443/stream` | Sin API key. REST detrás de `/api/market`; WS directo con streams validados. |
| [Yahoo Finance Chart API](https://query1.finance.yahoo.com/v8/finance/chart/) | Acciones, ETFs, índices, forex, materias primas | `GET /api/market?action=candles&asset=YAHOO:AAPL` → servidor consulta `query1.finance.yahoo.com` | Sin CORS directo; va por Route Handler. Ajustes por splits/dividendos. |
| [BGeometrics — Bitcoin Data API](https://bitcoin-data.com/) | Métricas on-chain | Ver tabla siguiente | Sin API key. Plan free: **10 req/h, 15 req/día, últimos 4 años**. |

#### Endpoints on-chain de BGeometrics

Todos aceptan `startday=YYYY-MM-DD&endday=YYYY-MM-DD` y devuelven un array diario con `d`, `unixTs` (segundos, a veces como string tipo `"1.7960832E9"`) y el campo indicado:

| Métrica en la UI | Endpoint (`https://bitcoin-data.com/v1/...`) | Campo | Uso |
|---|---|---|---|
| Precio realizado LTH | `/lth-realized-price` | `lthRealizedPrice` | Coste base de tenedores de largo plazo; se dibuja sobre BTCUSDT |
| MVRV | `/mvrv` | `mvrv` | Market cap / realized cap |
| MVRV Z-Score | `/mvrv-zscore` | `mvrvZscore` | Desviación estadística de MVRV |
| NUPL | `/nupl` | `nupl` | Ganancia/pérdida no realizada (miedo vs. codicia) |
| SOPR | `/sopr` | `sopr` | >1 ganancia realizada, <1 pérdida realizada |

Detalles del plan free: [https://portal.bgeometrics.com/bguser/free-features.html](https://portal.bgeometrics.com/bguser/free-features.html).

Para respetar el límite de 15 req/día, el Route Handler usa `fetch` con `next: { revalidate: 86400 }` (5 peticiones/día) y el cliente mantiene una caché de 10 minutos. BGeometrics se consulta **solo desde el servidor**, nunca desde el navegador (evita CORS y reduce superficie); por eso `connect-src` de la CSP no incluye ese dominio.

### Fuentes evaluadas pero no integradas

| Fuente | Por qué se evaluó | Resultado |
|---|---|---|
| [Coin Metrics Community API](https://community-api.coinmetrics.io/v4) (`https://api.coinmetrics.io/v4`) | Catálogo abierto sin API key, con `CapMVRVCur` y `CapMrktCurUSD` | El tier gratuito **no expone** `CapRealUSD`, `NUPL`, `SOPR` ni precio realizado LTH; una consulta con esas métricas devolvió `403`. MVRV es derivable, pero no cubre lo pedido. No integrada. |
| [Explore21 Data](https://charts.explore21.com/data) | CSV/API/MCP abiertos bajo CC BY 4.0, 30 req/min sin key | Alternativa válida, pero requiere atribución por chart y no se necesitó al encontrar BGeometrics. No integrada. |
| [checkonchain](https://github.com/checkmatey/checkonchain.com) | Proyecto open-source con gráficas de realized price, MVRV, NUPL y SOPR | Código y visualizaciones abiertos, sin un JSON API público estable documentado. No integrada. |
| [Blockchain.com Charts](https://api.blockchain.info/charts) | Posible fuente adicional de MVRV | `GET /charts/mvrv` devuelve `404`. Descartada. |

> Las métricas on-chain son **diarias** y pueden tener al menos 1 día de retraso. Son contexto, no señales de trading.

## 🌐 Deploy a Vercel

```bash
npm i -g vercel
vercel
```

O conectá el repo en [vercel.com/new](https://vercel.com/new) y deploy automático. No hay variables de entorno ni API keys. La página es estática; `/api/market` se despliega como Route Handler serverless para proxyar Yahoo Finance y BGeometrics (Binance sigue siendo directo desde el cliente).

## 🧠 Cómo funciona

### Datos históricos

El selector de **rango** permite traer el historial desde 1 hora hasta los primeros registros (`Todo`): 1H, 1D, 1S, 1M, 6M, YTD, 1A, 5A y Todo. Los rangos largos se paginan en el servidor (hasta 5000 velas) y Yahoo usa intervalos mas gruesos para no exceder limites. El selector de **escala** admite automatica, desde $0 y logaritmica.
Al abrir un símbolo se hace un `GET /api/v3/klines` (REST) que trae las últimas **1000 velas** del par + timeframe activo. Se renderizan instantáneamente.

### Datos en vivo
Una única conexión WebSocket multiplexada (`stream.binance.com`) recibe:
- `<symbol>@kline_<interval>` → updates de la vela actual + cierre de velas
- `<symbol>@miniTicker` → tickers del watchlist

Al reconectarse (Binance corta el WS cada 24h) se vuelven a suscribir todos los streams activos con backoff exponencial.

### Datos de acciones, ETFs, índices, forex y materias primas
Yahoo Finance no expone CORS para consumo directo, por eso el cliente llama a `/api/market` con un `assetId` del tipo `YAHOO:AAPL`. El servidor valida el identificador contra un catálogo curado, consulta Yahoo y devuelve velas/quotes ajustados por splits y dividendos. Crypto usa `BINANCE:SYMBOL`. Nunca se acepta una URL arbitraria desde el navegador.

### Datos on-chain
El botón **On-chain** abre un panel con las cinco métricas y su sparkline. Si el activo es `BINANCE:BTCUSDT` y el toggle está activo, se agrega una línea discontinua amarilla con el **precio realizado LTH**. El overlay se guarda en coordenadas de tiempo, por eso sigue al chart al hacer pan/zoom. Cada dibujo y línea recta se asocia al `asset.id`, así que cambiar de activo no mezcla anotaciones.

### Tema
El estado `theme` se persiste en `localStorage` y se sanea al hidratar (sólo `"dark"` o `"light"`). Un script mínimo aplica la clase antes del primer paint para evitar el flash; `ThemeSync` la mantiene alineada. Las variables `--tv-*` alimentan Tailwind, lightweight-charts, Recharts y el fondo del PNG.

### Seguridad
No hay `eval`, `dangerouslySetInnerHTML`, `postMessage`, cookies ni telemetría. El único script inline es el init de tema, que lee **sólo** la clave conocida del store. Los streams WebSocket, timeframes,las acciones y los días on-chain se validan antes de construir cualquier URL; `localStorage` se sanea al hidratar; la respuesta del servidor lleva CSP y headers de seguridad. `npm audit` reporta 0 vulnerabilidades.

### Indicadores
Se calculan **client-side** sobre el array de velas en cada update. Implementaciones puras de TypeScript:
- `EMA`: seeded con SMA del primer período, luego `close * k + prev * (1-k)`
- `RSI`: Wilder (suavizado exponencial sobre ganancias/pérdidas, período 14)
- `MACD`: EMA(12) − EMA(26), signal = EMA(9) sobre MACD line

Para 1000 velas y panes múltiples el costo es despreciable.

## ⚠️ Qué NO incluye (todavía)

- ❌ Pine Script (propietario de TradingView, no se puede clonar)
- ❌ Drawing tools persistentes (lápiz y línea recta son efímeros; Fibo y trend lines arrastrables todavía no)
- ❌ Replay bar-by-bar
- ❌ Alertas server-side (siguiente video de la serie)
- ❌ Trading real (bot con API privada — video 4)
- ❌ On-chain para activos que no sean Bitcoin (las fuentes consultadas son BTC-only)

## 📺 Serie de videos

Este repo es la base de la serie **"TradingView Gratis"**:

1. ✅ **Video 1 — Base**: lo que ves acá
2. 🔜 **Video 2 — Alertas**: Supabase + Telegram bot
3. 🔜 **Video 3 — Indicadores AI**: SuperTrend, Ichimoku, custom con Claude
4. 🔜 **Video 4 — Bot que opera**: API privada Binance + ejecución

## 📄 Licencia

MIT — usalo, forkealo, monetizalo, lo que quieras.

`lightweight-charts` es Apache 2.0 con atribución a TradingView — la atribución vive en el footer/UI por requerimiento de la licencia.
