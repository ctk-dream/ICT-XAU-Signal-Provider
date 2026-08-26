'use client';

import React from 'react';
import Link from 'next/link';
import { useMT5Stream } from '@/hooks/use-mt5-stream';
import { useICTEngine } from '@/hooks/use-ict-engine';
import { LiveChart } from '@/components/chart/live-chart';
import { ICTDashboard } from '@/components/dashboard/ict-dashboard';
import { MTFScanner } from '@/components/dashboard/mtf-scanner';
import { SignalPanel } from '@/components/dashboard/signal-panel';
import { ConnectionStatus } from '@/components/connection-status';
import { ThemeToggle } from '@/components/theme-toggle';
import { Settings, Send, Flame } from 'lucide-react';

export default function HomePage() {
  const {
    candlesByTF,
    currentPrice,
    isConnected,
    isConnecting,
    error,
    selectedTF,
    setSelectedTF,
    reconnect,
  } = useMT5Stream();

  const { engineOutput, mtfScanner, signals } = useICTEngine(candlesByTF, selectedTF);

  const currentCandles = candlesByTF[selectedTF] || [];

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#030712] text-slate-100 font-sans">
      {/* Top Navbar */}
      <header className="flex items-center justify-between px-5 py-2.5 bg-slate-950 border-b border-slate-800/80 shadow-md">
        <div className="flex items-center space-x-3">
          <div className="p-1.5 rounded-lg bg-gradient-to-tr from-amber-600 to-amber-400 text-slate-950 font-black shadow-lg shadow-amber-500/20">
            <Flame className="h-5 w-5 fill-slate-950" />
          </div>
          <div>
            <h1 className="font-extrabold text-base tracking-tight text-slate-100 flex items-center gap-2">
              ICT XAUUSD <span className="text-amber-400 font-mono text-xs font-semibold px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20">v5 MODEL</span>
            </h1>
            <p className="text-[11px] text-slate-400">Live MT5 Stream & Signal Provider</p>
          </div>
        </div>

        {/* Status + Actions */}
        <div className="flex items-center space-x-4">
          <ConnectionStatus
            isConnected={isConnected}
            isConnecting={isConnecting}
            error={error}
            currentPrice={currentPrice}
            onReconnect={reconnect}
          />

          <div className="h-4 w-px bg-slate-800" />

          {/* Action Links */}
          <div className="flex items-center space-x-2">
            <Link
              href="/settings"
              className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-amber-400 hover:border-amber-500/40 transition-all flex items-center gap-1.5 text-xs font-semibold"
              title="ICT Engine & Telegram Settings"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Settings</span>
            </Link>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Workspace Body */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 overflow-hidden">
        {/* Left Column: Live Chart (8 columns on desktop) */}
        <section className="lg:col-span-8 h-full min-h-[450px]">
          <LiveChart
            candles={currentCandles}
            selectedTF={selectedTF}
            onSelectTF={setSelectedTF}
            engineOutput={engineOutput}
            activeSignals={signals.filter((s) => s.status === 'ACTIVE')}
            currentPrice={currentPrice}
          />
        </section>

        {/* Right Column: Dashboard & Signals Panel (4 columns on desktop) */}
        <section className="lg:col-span-4 h-full flex flex-col space-y-3 overflow-y-auto pr-1">
          {/* ICT Model Dashboard */}
          <ICTDashboard dashboard={engineOutput?.dashboard || null} />

          {/* MTF Setup Scanner */}
          <MTFScanner scannerData={mtfScanner} />

          {/* Live Signals Feed */}
          <div className="flex-1 min-h-[300px]">
            <SignalPanel signals={signals} currentPrice={currentPrice} />
          </div>
        </section>
      </main>
    </div>
  );
}
