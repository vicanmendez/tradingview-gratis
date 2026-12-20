"use client";

import { Header } from "@/components/layout/Header";
import { LeftSidebar } from "@/components/layout/LeftSidebar";
import { RightSidebar } from "@/components/layout/RightSidebar";
import { BottomPanel } from "@/components/layout/BottomPanel";
import { PriceChart } from "@/components/chart/PriceChart";
import { IndicatorSettingsDialog } from "@/components/chart/IndicatorSettingsDialog";
import { CompareDialog } from "@/components/chart/CompareDialog";
import { IndicatorEvolution } from "@/components/chart/IndicatorEvolution";
import { OnchainPanel } from "@/components/chart/OnchainPanel";
import { NotesDialog } from "@/components/chart/NotesDialog";
import { IndicatorHelpDialog } from "@/components/chart/IndicatorHelpDialog";
import { AuthAlertsDialog } from "@/components/chart/AuthAlertsDialog";
import { findAsset } from "@/lib/market/assets";
import { useChartStore } from "@/lib/store/chart-store";

export default function HomePage() {
  const assetId = useChartStore((s) => s.assetId);
  const symbol = useChartStore((s) => s.symbol);
  const timeframe = useChartStore((s) => s.timeframe);
  const asset = findAsset(assetId) ?? findAsset("BINANCE:BTCUSDT")!;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-tv-bg">
      <Header />
      <div className="flex min-h-0 flex-1">
        <LeftSidebar />
        <main className="relative flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <PriceChart asset={asset} symbol={symbol} timeframe={timeframe} />
          </div>
          <OnchainPanel />
          <IndicatorEvolution />
        </main>
        <RightSidebar />
      </div>
      <BottomPanel />
      <IndicatorSettingsDialog />
      <CompareDialog />
      <NotesDialog />
      <IndicatorHelpDialog />
      <AuthAlertsDialog />
    </div>
  );
}
