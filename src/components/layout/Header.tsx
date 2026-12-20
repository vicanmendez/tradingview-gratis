"use client";

import { Activity, Bell, Code2, GitCompareArrows, LineChart, StickyNote, Zap } from "lucide-react";
import { SymbolSelector } from "@/components/chart/SymbolSelector";
import { TimeframeSelector } from "@/components/chart/TimeframeSelector";
import { RangeSelector } from "@/components/chart/RangeSelector";
import { ScaleModeToggle } from "@/components/chart/ScaleModeToggle";
import { IndicatorMenu } from "@/components/chart/IndicatorMenu";
import { DownloadChartButton } from "@/components/chart/DownloadChartButton";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { useChartStore } from "@/lib/store/chart-store";
import { FundamentalsDialog } from "@/components/chart/FundamentalsDialog";
import { useState } from "react";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  const setComparatorOpen = useChartStore((s) => s.setComparatorOpen);
  const onchainOpen = useChartStore((s) => s.onchainOpen);
  const setOnchainOpen = useChartStore((s) => s.setOnchainOpen);
  const notesOpen = useChartStore((s) => s.notesOpen);
  const setNotesOpen = useChartStore((s) => s.setNotesOpen);
  const alertsOpen = useChartStore((s) => s.alertsOpen);
  const setAlertsOpen = useChartStore((s) => s.setAlertsOpen);
  const [fundamentalsOpen, setFundamentalsOpen] = useState(false);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-tv-border bg-tv-panel px-3">
      <div className="flex items-center gap-1">
        <div className="flex items-center gap-2 pr-2">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-tv-blue/20">
            <Zap className="h-4 w-4 text-tv-blue" />
          </div>
          <span className="text-sm font-semibold text-tv-text">
            TradingView <span className="text-tv-text-muted">Gratis</span>
          </span>
        </div>
        <Separator orientation="vertical" className="h-6 bg-tv-border" />
        <SymbolSelector />
        <Separator orientation="vertical" className="h-6 bg-tv-border" />
        <TimeframeSelector />
        <Separator orientation="vertical" className="mx-1 h-6 bg-tv-border" />
        <RangeSelector />
        <Separator orientation="vertical" className="mx-1 h-6 bg-tv-border" />
        <ScaleModeToggle />
        <IndicatorMenu />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setComparatorOpen(true)}
          className="ml-1 flex items-center gap-1.5 text-xs text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text"
        >
          <GitCompareArrows className="h-3.5 w-3.5" />
          Comparar
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOnchainOpen(!onchainOpen)}
          aria-pressed={onchainOpen}
          className={`ml-1 flex items-center gap-1.5 text-xs hover:bg-tv-panel-hover hover:text-tv-text ${
            onchainOpen ? "text-tv-blue" : "text-tv-text-muted"
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          On-chain
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setNotesOpen(!notesOpen)}
          aria-pressed={notesOpen}
          className={`ml-1 flex items-center gap-1.5 text-xs hover:bg-tv-panel-hover hover:text-tv-text ${
            notesOpen ? "text-tv-blue" : "text-tv-text-muted"
          }`}
        >
          <StickyNote className="h-3.5 w-3.5" />
          Notas
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setFundamentalsOpen(true)}
          className="ml-1 flex items-center gap-1.5 text-xs text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text"
        >
          <LineChart className="h-3.5 w-3.5" />
          Fundamentales
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setAlertsOpen(!alertsOpen)}
          aria-pressed={alertsOpen}
          className={`ml-1 flex items-center gap-1.5 text-xs hover:bg-tv-panel-hover hover:text-tv-text ${
            alertsOpen ? "text-tv-blue" : "text-tv-text-muted"
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          Alertas
        </Button>
        <FundamentalsDialog open={fundamentalsOpen} onOpenChange={setFundamentalsOpen} />
      </div>

      <div className="flex items-center gap-2">
        <ThemeToggle />
        <DownloadChartButton />
        <a
          href="https://github.com/vicanmendez/tradingview-gratis"
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text"
        >
          <Code2 className="h-3.5 w-3.5" />
          <span>Source</span>
        </a>
      </div>
    </header>
  );
}
