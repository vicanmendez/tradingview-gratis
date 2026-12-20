import type { CSSProperties } from "react";

export type Theme = "dark" | "light";

export interface ThemePalette {
  bg: string;
  panel: string;
  panelHover: string;
  border: string;
  text: string;
  textMuted: string;
  textDim: string;
  green: string;
  red: string;
  blue: string;
  yellow: string;
  purple: string;
  grid: string;
  contrast: string;
}

export const THEME_PALETTES: Record<Theme, ThemePalette> = {
  dark: {
    bg: "#131722",
    panel: "#1e222d",
    panelHover: "#2a2e39",
    border: "#2a2e39",
    text: "#d1d4dc",
    textMuted: "#787b86",
    textDim: "#50535e",
    green: "#26a69a",
    red: "#ef5350",
    blue: "#2962ff",
    yellow: "#ffb74d",
    purple: "#ab47bc",
    grid: "#1e222d",
    contrast: "#e1e4ea",
  },
  light: {
    bg: "#ffffff",
    panel: "#f7f8fa",
    panelHover: "#eceff3",
    border: "#d9dde5",
    text: "#131722",
    textMuted: "#5d626e",
    textDim: "#8b909c",
    green: "#089981",
    red: "#f23645",
    blue: "#2962ff",
    yellow: "#e69100",
    purple: "#8e5bd0",
    grid: "#eef0f4",
    contrast: "#1f2937",
  },
};

/** El color "Contraste" se adapta al tema para no desaparecer sobre el fondo. */
export function resolveDrawingColor(color: string, theme: Theme): string {
  const palette = THEME_PALETTES[theme];
  return color === THEME_PALETTES.dark.contrast ? palette.contrast : color;
}

export function chartAxisColor(theme: Theme): string {
  return THEME_PALETTES[theme].textMuted;
}

export function chartGridColor(theme: Theme): string {
  return THEME_PALETTES[theme].grid;
}

export function chartTooltipStyle(theme: Theme): CSSProperties {
  const p = THEME_PALETTES[theme];
  return {
    background: p.panel,
    border: `1px solid ${p.border}`,
    fontSize: 10,
    color: p.text,
  };
}
