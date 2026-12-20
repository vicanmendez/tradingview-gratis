export const ONCHAIN_METRICS = [
  "lthRealizedPrice",
  "mvrv",
  "mvrvZscore",
  "nupl",
  "sopr",
] as const;

export type OnchainMetricKey = (typeof ONCHAIN_METRICS)[number];

export interface OnchainPoint {
  /** Unix timestamp en segundos. */
  time: number;
  value: number;
}

export type OnchainSeries = Record<OnchainMetricKey, OnchainPoint[]>;

export interface OnchainResponse {
  /** ID del activo consultado (ej. BINANCE:BTCUSDT). */
  assetId: string;
  /** Etiqueta visible de la fuente. */
  source: string;
  docs?: string;
  days: number;
  series: OnchainSeries;
  /** Métricas que no pudieron obtenerse en esta actualización. */
  unavailable: OnchainMetricKey[];
  /** Mensaje claro cuando no hay fuente para el activo/métrica. */
  message?: string;
}
