"use client";

import { useEffect } from "react";
import { useChartStore } from "@/lib/store/chart-store";

/** Mantiene la clase del <html> sincronizada con el tema persistido. */
export function ThemeSync() {
  const theme = useChartStore((s) => s.theme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.classList.toggle("light", theme === "light");
  }, [theme]);

  return null;
}
