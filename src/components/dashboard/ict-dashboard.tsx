'use client';

import React from 'react';
import { DashboardState, SetupState } from '@/lib/ict-types';
import { formatPrice } from '@/lib/utils';
import { TrendingUp, TrendingDown, Clock, Target, Layers } from 'lucide-react';

interface ICTDashboardProps {
  dashboard: DashboardState | null;
}

function formatSetupState(state: SetupState, isUnicorn: boolean, isTurtleSoup: boolean): string {
  if (state === 0) return '—';
  if (state === 1) return '1 Swept';
  if (state === 2) return '2 MSS';
  return `3 Armed${isUnicorn ? ' (UNI)' : isTurtleSoup ? ' (TS)' : ''}`;
}

export function ICTDashboard({ dashboard }: ICTDashboardProps) {
  if (!dashboard) {
    return (
      <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-xl animate-pulse">
        <div className="h-4 bg-slate-800 rounded w-1/3 mb-3" />
        <div className="space-y-2">
          <div className="h-3 bg-slate-800/60 rounded" />
          <div className="h-3 bg-slate-800/60 rounded" />
          <div className="h-3 bg-slate-800/60 rounded" />
        </div>
      </div>
    );
  }

  const { bias, dealingRange, session, nearBSL, nearSSL, longSetup, shortSetup } = dashboard;

  const isBullBias = bias === 'bullish';
  const isBearBias = bias === 'bearish';

  const dolText = isBullBias
    ? nearBSL ? `$${formatPrice(nearBSL)} (BSL)` : '—'
    : nearSSL ? `$${formatPrice(nearSSL)} (SSL)` : '—';

  return (
    <div className="bg-slate-900/90 border border-slate-800/90 rounded-xl p-4 shadow-xl backdrop-blur-md space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <div className="flex items-center space-x-2">
          <Layers className="h-4 w-4 text-amber-400" />
          <h3 className="font-bold text-sm text-slate-100 uppercase tracking-wide">
            ICT XAU Model v5
          </h3>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
          Clean Mode
        </span>
      </div>

      {/* Grid Stats */}
      <div className="grid grid-cols-2 gap-2.5 text-xs">
        {/* 4H Direction / Bias */}
        <div className="bg-slate-950/70 p-2.5 rounded-lg border border-slate-800/60 flex flex-col justify-between">
          <span className="text-slate-400 text-[11px] flex items-center gap-1">
            {isBullBias ? <TrendingUp className="h-3 w-3 text-emerald-400" /> : <TrendingDown className="h-3 w-3 text-rose-400" />}
            4H Direction
          </span>
          <span
            className={`font-bold mt-1 text-sm ${
              isBullBias ? 'text-emerald-400' : isBearBias ? 'text-rose-400' : 'text-slate-400'
            }`}
          >
            {bias.toUpperCase()}
          </span>
        </div>

        {/* Current Session */}
        <div className="bg-slate-950/70 p-2.5 rounded-lg border border-slate-800/60 flex flex-col justify-between">
          <span className="text-slate-400 text-[11px] flex items-center gap-1">
            <Clock className="h-3 w-3 text-amber-400" />
            Session
          </span>
          <span className="font-bold mt-1 text-sm text-slate-200 uppercase">
            {session.current}
          </span>
        </div>
      </div>

      {/* Dealing Range / Premium & Discount Bar */}
      {dealingRange && (
        <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800/60 space-y-1.5">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-slate-400">1H Dealing Range</span>
            <span
              className={dealingRange.inDiscount ? 'text-emerald-400' : 'text-rose-400'}
            >
              {dealingRange.inDiscount ? 'DISCOUNT' : 'PREMIUM'} ({dealingRange.pdPercent.toFixed(0)}%)
            </span>
          </div>

          {/* Progress Bar */}
          <div className="relative w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                dealingRange.inDiscount ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
              style={{ width: `${dealingRange.pdPercent}%` }}
            />
          </div>

          <div className="flex justify-between text-[10px] font-mono text-slate-400 pt-0.5">
            <span>Low: ${formatPrice(dealingRange.low)}</span>
            <span>EQ: ${formatPrice(dealingRange.equilibrium)}</span>
            <span>High: ${formatPrice(dealingRange.high)}</span>
          </div>
        </div>
      )}

      {/* Draw on Liquidity */}
      <div className="flex items-center justify-between text-xs bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60">
        <span className="text-slate-400 flex items-center gap-1.5">
          <Target className="h-3.5 w-3.5 text-amber-400" />
          Draw on Liquidity
        </span>
        <span className="font-mono font-bold text-slate-200">{dolText}</span>
      </div>

      {/* Setup Sequences State */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        {/* Long Setup */}
        <div
          className={`p-2.5 rounded-lg border flex flex-col justify-between ${
            longSetup.state > 0
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-slate-950/50 border-slate-800/60 text-slate-400'
          }`}
        >
          <span className="text-[10px] uppercase font-semibold text-slate-400">Long Setup</span>
          <span className="font-bold text-xs mt-1">
            {formatSetupState(longSetup.state, longSetup.isUnicorn, longSetup.isTurtleSoup)}
          </span>
        </div>

        {/* Short Setup */}
        <div
          className={`p-2.5 rounded-lg border flex flex-col justify-between ${
            shortSetup.state > 0
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              : 'bg-slate-950/50 border-slate-800/60 text-slate-400'
          }`}
        >
          <span className="text-[10px] uppercase font-semibold text-slate-400">Short Setup</span>
          <span className="font-bold text-xs mt-1">
            {formatSetupState(shortSetup.state, shortSetup.isUnicorn, shortSetup.isTurtleSoup)}
          </span>
        </div>
      </div>
    </div>
  );
}
