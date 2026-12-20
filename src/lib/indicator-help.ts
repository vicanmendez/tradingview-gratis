export interface IndicatorHelp {
  title: string;
  description: string;
}

export const TECHNICAL_HELP: Record<string, IndicatorHelp> = {
  ema20: {
    title: "EMA (Media Móvil Exponencial)",
    description:
      "Promedia el precio dando más peso a las velas recientes. Ayuda a ver la tendencia y zonas dinámicas de soporte/resistencia. Un período corto reacciona más rápido; uno largo suaviza más.",
  },
  ema50: {
    title: "EMA (Media Móvil Exponencial)",
    description:
      "Promedia el precio dando más peso a las velas recientes. La EMA 50 suele usarse como tendencia de mediano plazo.",
  },
  ema200: {
    title: "EMA (Media Móvil Exponencial)",
    description:
      "Promedia el precio dando más peso a las velas recientes. La EMA 200 suele usarse como referencia de tendencia de largo plazo.",
  },
  rsi: {
    title: "RSI (Relative Strength Index)",
    description:
      "Oscilador de 0 a 100 que mide la fuerza de subidas vs. bajadas. Valores altos (ej. >70) indican sobrecompra; bajos (ej. <30) sobreventa. No es una señal por sí sola: conviene confirmarla con tendencia.",
  },

  adx: {
    title: "ADX (Average Directional Index)",
    description:
      "Mide la fuerza de la tendencia en una escala de 0 a 100, sin indicar direcci?n (suba o baja). Valores por encima de 25 suelen indicar tendencia fuerte; por debajo de 20, rango/lateralizaci?n. Se calcula con +DI/-DI (Wilder) y ayuda a decidir si conviene usar estrategias de tendencia o de rango.",
  },
  macd: {
    title: "MACD (Moving Average Convergence Divergence)",
    description:
      "Muestra la diferencia entre dos EMAs (rápida y lenta) y una línea de señal. El histograma refleja la distancia entre ambas. Cruces y divergencias pueden indicar cambios de momentum.",
  },
  volume: {
    title: "Volumen",
    description:
      "Cantidad negociada en cada vela. Ayuda a validar movimientos: un salto de precio con volumen alto suele tener más convicción que uno con volumen bajo.",
  },
  sma: {
    title: "SMA (Media Móvil Simple)",
    description:
      "Promedio aritmético de los últimos N cierres. A diferencia de la EMA, todos los precios pesan igual. Útil para suavizar ruido y definir tendencia.",
  },
};

export const FUNDAMENTAL_HELP: Record<string, IndicatorHelp> = {
  "p/e": {
    title: "P/E ratio (Price / Earnings)",
    description:
      "Cociente entre el precio de la acción y su ganancia por acción. Indica cuántas veces se está pagando el beneficio: valores altos pueden reflejar expectativas de crecimiento o sobrevaloración; bajos, posible infravaloración. No aplica a criptomonedas.",
  },
  pe: {
    title: "P/E ratio (Price / Earnings)",
    description:
      "Cociente entre el precio de la acción y su ganancia por acción. Indica cuántas veces se está pagando el beneficio. No aplica a criptomonedas.",
  },
  eps: {
    title: "EPS (Ganancia por acción)",
    description:
      "Beneficio neto de la empresa dividido por el número de acciones en circulación. Es la base del P/E y una medida directa de rentabilidad por acción.",
  },
  roe: {
    title: "ROE (Return on Equity)",
    description:
      "Mide la rentabilidad del capital propio: beneficio neto entre patrimonio neto. Indica qué tan eficiente es la empresa generando ganancias con el dinero de sus accionistas.",
  },
  marketcap: {
    title: "Market Cap (Capitalización bursátil)",
    description:
      "Precio de la acción multiplicado por las acciones en circulación. Representa el valor de mercado total de la empresa, no su deuda ni su caja.",
  },
  dividendyield: {
    title: "Dividend Yield",
    description:
      "Dividendo anual por acción dividido por el precio actual. Expresa el retorno en efectivo anual como porcentaje del precio.",
  },
};

export const ONCHAIN_HELP: Record<string, IndicatorHelp> = {
  lthRealizedPrice: {
    title: "Precio realizado LTH",
    description:
      "Precio promedio al que los tenedores de largo plazo (LTH) adquirieron sus monedas, según datos on-chain. Se usa como referencia de coste base: estar muy por encima/abajo puede indicar euforia o capitulación.",
  },
  mvrv: {
    title: "MVRV",
    description:
      "Relación entre capitalización de mercado y capitalización realizada (Market Value / Realized Value). Valores muy altos sugieren sobrevaloración/euforia; valores bajos, posible infravaloración.",
  },
  mvrvZscore: {
    title: "MVRV Z-Score",
    description:
      "Mide cuántas desviaciones se aleja el valor de mercado del valor realizado. Ayuda a identificar extremos históricos de sobrecalentamiento o infravaloración con más contexto estadístico que MVRV simple.",
  },
  nupl: {
    title: "NUPL (Net Unrealized Profit/Loss)",
    description:
      "Mide la ganancia o pérdida no realizada de toda la red. Valores altos indican que el mercado está en ganancia (posible codicia); valores cercanos a 0 o negativos indican estrés/capitulación.",
  },
  sopr: {
    title: "SOPR (Spent Output Profit Ratio)",
    description:
      "Indica si las monedas movidas en cadena se venden con ganancia o pérdida. SOPR > 1 implica ganancia realizada en promedio; SOPR < 1 implica venta en pérdida.",
  },
};
