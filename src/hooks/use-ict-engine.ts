'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import {
  Candle,
  Timeframe,
  Signal,
  EngineOutput,
  MTFScannerData,
  ICTEngineConfig,
  DEFAULT_CONFIG,
} from '@/lib/ict-types';
import {
  createInitialState,
  createMTFStates,
  processCandles,
  runMTFScanner,
  ICTEngineState,
  MTFEngineStates,
} from '@/lib/ict-engine';

export interface UseICTEngineReturn {
  engineOutput: EngineOutput | null;
  mtfScanner: MTFScannerData;
  signals: Signal[];
  config: ICTEngineConfig;
  updateConfig: (newCfg: Partial<ICTEngineConfig>) => void;
}

export function useICTEngine(
  candlesByTF: Record<Timeframe, Candle[]>,
  selectedTF: Timeframe
): UseICTEngineReturn {
  const [config, setConfig] = useState<ICTEngineConfig>(DEFAULT_CONFIG);
  const [allSignals, setAllSignals] = useState<Signal[]>([]);

  // Persistent engine state refs
  const engineStateRef = useRef<ICTEngineState>(createInitialState());
  const mtfStatesRef = useRef<MTFEngineStates>(createMTFStates());
  const notifiedSignalsRef = useRef<Set<string>>(new Set());

  // Current TF candles
  const currentCandles = candlesByTF[selectedTF] || [];

  // Run main engine on selected TF candles
  const engineOutput = useMemo(() => {
    if (currentCandles.length < config.swingLen * 2 + 5) {
      return null;
    }
    return processCandles(currentCandles, engineStateRef.current, config);
  }, [currentCandles, config]);

  // Run MTF Scanner
  const mtfScanner = useMemo(() => {
    return runMTFScanner(candlesByTF, mtfStatesRef.current, config);
  }, [candlesByTF, config]);

  // Handle new signals & store to DB + Notify Telegram
  useEffect(() => {
    if (!engineOutput || engineOutput.signals.length === 0) return;

    for (const sig of engineOutput.signals) {
      if (!notifiedSignalsRef.current.has(sig.id)) {
        notifiedSignalsRef.current.add(sig.id);
        setAllSignals((prev) => [sig, ...prev]);

        // Post to DB API
        fetch('/api/signals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sig),
        }).catch((err) => console.error('[ICT Engine] Signal DB save failed:', err));
      }
    }
  }, [engineOutput]);

  // Fetch initial signal history on mount
  useEffect(() => {
    fetch('/api/signals?limit=50')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.signals)) {
          setAllSignals(data.signals);
          data.signals.forEach((s: Signal) => notifiedSignalsRef.current.add(s.id));
        }
      })
      .catch(() => {});
  }, []);

  const updateConfig = (newCfg: Partial<ICTEngineConfig>) => {
    setConfig((prev) => ({ ...prev, ...newCfg }));
  };

  return {
    engineOutput,
    mtfScanner,
    signals: allSignals,
    config,
    updateConfig,
  };
}
