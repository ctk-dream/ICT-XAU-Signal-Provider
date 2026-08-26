'use client';

import React from 'react';
import { Signal } from '@/lib/ict-types';
import { formatPrice, formatPips } from '@/lib/utils';
import { ArrowUpRight, ArrowDownRight, ShieldAlert, Target, Zap } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface SignalCardProps {
  signal: Signal;
  currentPrice: number | null;
}

export function SignalCard({ signal, currentPrice }: SignalCardProps) {
  const isLong = signal.type === 'LONG';

  // Live P&L calculation (in pips / $1 move = 10 pips for Gold)
  let livePips: number | null = null;
  if (currentPrice !== null && signal.status === 'ACTIVE') {
    const diff = isLong ? currentPrice - signal.entry : signal.entry - currentPrice;
    livePips = diff * 10; // Gold 0.10 = 1 pip
  } else if (signal.pnlPips !== undefined && signal.pnlPips !== null) {
    livePips = signal.pnlPips;
  }

  const isProfitable = livePips !== null && livePips > 0;

  return (
    <div
      className={`p-3.5 rounded-xl border transition-all shadow-lg ${
        isLong
          ? 'bg-gradient-to-br from-emerald-950/40 via-slate-900 to-slate-950 border-emerald-500/30 hover:border-emerald-500/60'
          : 'bg-gradient-to-br from-rose-950/40 via-slate-900 to-slate-950 border-rose-500/30 hover:border-rose-500/60'
      }`}
    >
      {/* Top Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-2">
          <div
            className={`p-1.5 rounded-lg ${
              isLong ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
            }`}
          >
            {isLong ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
          </div>

          <div>
            <div className="flex items-center space-x-1.5 font-bold text-xs">
              <span className={isLong ? 'text-emerald-400' : 'text-rose-400'}>
                {signal.type} {signal.timeframe}
              </span>
              {signal.variant !== 'STANDARD' && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {signal.variant === 'UNICORN' ? '🦄 Unicorn' : '🐢 Turtle'}
                </span>
              )}
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              {formatDistanceToNow(new Date(signal.createdAt), { addSuffix: true })}
            </span>
          </div>
        </div>

        {/* Status Badge */}
        <div className="text-right">
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
              signal.status === 'ACTIVE'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 animate-pulse'
                : signal.status === 'HIT_TP'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
            }`}
          >
            {signal.status}
          </span>
          {livePips !== null && (
            <div
              className={`text-[11px] font-mono font-bold mt-1 ${
                isProfitable ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatPips(livePips)}
            </div>
          )}
        </div>
      </div>

      {/* Trade Level Details */}
      <div className="grid grid-cols-4 gap-1.5 p-2 rounded-lg bg-slate-950/70 border border-slate-800/80 text-[11px] font-mono">
        <div>
          <span className="text-[9px] text-slate-400 block font-sans">ENTRY</span>
          <span className="font-bold text-slate-100">${formatPrice(signal.entry)}</span>
        </div>

        <div>
          <span className="text-[9px] text-slate-400 block font-sans">STOP LOSS</span>
          <span className="font-bold text-rose-400">${formatPrice(signal.stopLoss)}</span>
        </div>

        <div>
          <span className="text-[9px] text-slate-400 block font-sans font-semibold">TAKE PROFIT</span>
          <span className="font-bold text-emerald-400">${formatPrice(signal.takeProfit)}</span>
        </div>

        <div>
          <span className="text-[9px] text-slate-400 block font-sans">R : R</span>
          <span className="font-bold text-amber-400">1:{signal.riskReward.toFixed(1)}</span>
        </div>
      </div>
    </div>
  );
}
