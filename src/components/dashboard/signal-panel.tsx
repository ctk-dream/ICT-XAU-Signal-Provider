'use client';

import React, { useState } from 'react';
import { Signal } from '@/lib/ict-types';
import { SignalCard } from './signal-card';
import { Zap, History, BellRing } from 'lucide-react';

interface SignalPanelProps {
  signals: Signal[];
  currentPrice: number | null;
}

export function SignalPanel({ signals, currentPrice }: SignalPanelProps) {
  const [tab, setTab] = useState<'active' | 'history'>('active');

  const activeSignals = signals.filter((s) => s.status === 'ACTIVE');
  const historySignals = signals.filter((s) => s.status !== 'ACTIVE');

  const displayList = tab === 'active' ? activeSignals : signals;

  return (
    <div className="bg-slate-900/90 border border-slate-800/90 rounded-xl p-4 shadow-xl backdrop-blur-md flex flex-col h-full min-h-[350px]">
      {/* Header Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
        <div className="flex items-center space-x-2">
          <Zap className="h-4 w-4 text-amber-400" />
          <h3 className="font-bold text-sm text-slate-100 uppercase tracking-wide">
            Live Signals
          </h3>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center space-x-1 bg-slate-950 p-1 rounded-lg border border-slate-800/60">
          <button
            onClick={() => setTab('active')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
              tab === 'active'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Active</span>
            {activeSignals.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-950 text-amber-400 font-bold font-mono">
                {activeSignals.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setTab('history')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
              tab === 'history'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="h-3 w-3" />
            <span>History</span>
          </button>
        </div>
      </div>

      {/* Signal List Feed */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[450px]">
        {displayList.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center text-slate-400 space-y-2">
            <BellRing className="h-8 w-8 text-slate-500 stroke-[1.5] animate-pulse" />
            <p className="text-xs font-medium">No {tab} signals right now</p>
            <p className="text-[11px] text-slate-400 max-w-[200px]">
              The ICT model is monitoring MT5 live tick data for liquidity sweeps & displacement setups.
            </p>
          </div>
        ) : (
          displayList.map((signal) => (
            <SignalCard key={signal.id} signal={signal} currentPrice={currentPrice} />
          ))
        )}
      </div>
    </div>
  );
}
