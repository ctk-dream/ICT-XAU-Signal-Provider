'use client';

import React from 'react';
import { MTFScannerData, SetupState } from '@/lib/ict-types';
import { formatPrice } from '@/lib/utils';
import { Radio } from 'lucide-react';

interface MTFScannerProps {
  scannerData: MTFScannerData;
}

function getSetupBadge(longState: SetupState, shortState: SetupState): {
  text: string;
  colorClass: string;
} {
  if (longState === 3) return { text: 'LONG ARMED', colorClass: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 animate-pulse' };
  if (shortState === 3) return { text: 'SHORT ARMED', colorClass: 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse' };
  if (longState === 2) return { text: 'long MSS', colorClass: 'text-emerald-400/80 bg-emerald-500/10' };
  if (shortState === 2) return { text: 'short MSS', colorClass: 'text-rose-400/80 bg-rose-500/10' };
  if (longState === 1) return { text: 'long swept', colorClass: 'text-emerald-500/60' };
  if (shortState === 1) return { text: 'short swept', colorClass: 'text-rose-500/60' };
  return { text: '—', colorClass: 'text-slate-600' };
}

export function MTFScanner({ scannerData }: MTFScannerProps) {
  return (
    <div className="bg-slate-900/90 border border-slate-800/90 rounded-xl p-4 shadow-xl backdrop-blur-md space-y-3">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center space-x-2">
          <Radio className="h-4 w-4 text-emerald-400 animate-pulse" />
          <h3 className="font-bold text-sm text-slate-100 uppercase tracking-wide">
            MTF Setup Scanner
          </h3>
        </div>
        <span className="text-[10px] text-slate-400 font-mono">Live Sync</span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="text-slate-400 border-b border-slate-800 text-[11px] uppercase tracking-wider font-semibold">
              <th className="py-2 px-2">TF</th>
              <th className="py-2 px-2">Setup</th>
              <th className="py-2 px-2 text-right">Entry</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-mono">
            {scannerData.map((row) => {
              const badge = getSetupBadge(row.longState, row.shortState);
              const entryPrice = row.longEntry ?? row.shortEntry;

              return (
                <tr key={row.timeframe} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-2 px-2 font-bold text-slate-200">{row.timeframe}</td>
                  <td className="py-2 px-2">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${badge.colorClass}`}
                    >
                      {badge.text}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-right text-slate-300 font-bold">
                    {entryPrice ? `$${formatPrice(entryPrice)}` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
