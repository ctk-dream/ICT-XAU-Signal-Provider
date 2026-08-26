'use client';

import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

interface ConnectionStatusProps {
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  currentPrice: number | null;
  onReconnect: () => void;
}

export function ConnectionStatus({
  isConnected,
  isConnecting,
  error,
  currentPrice,
  onReconnect,
}: ConnectionStatusProps) {
  return (
    <div className="flex items-center space-x-3 text-xs">
      {/* Live Price Pill */}
      {currentPrice !== null && (
        <div className="flex items-center px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700/60 font-mono font-bold text-emerald-400 shadow-sm animate-pulse">
          <span className="text-slate-400 mr-1.5 font-sans font-normal text-[10px] uppercase">XAUUSD</span>
          ${currentPrice.toFixed(2)}
        </div>
      )}

      {/* Connection Indicator */}
      <div
        className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors ${
          isConnected
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
            : isConnecting
            ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
            : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
        }`}
      >
        <span className="relative flex h-2 w-2">
          {isConnected && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          )}
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              isConnected ? 'bg-emerald-500' : isConnecting ? 'bg-amber-500' : 'bg-rose-500'
            }`}
          ></span>
        </span>

        <span>
          {isConnected ? 'MT5 Connected' : isConnecting ? 'Connecting Bridge...' : 'Bridge Offline'}
        </span>

        {!isConnected && (
          <button
            onClick={onReconnect}
            title="Retry Connection"
            className="ml-1 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <RefreshCw className="h-3 w-3 animate-spin-slow" />
          </button>
        )}
      </div>
    </div>
  );
}
