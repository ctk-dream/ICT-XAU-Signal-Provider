'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Candle, Tick, Timeframe, WSMessage } from '@/lib/ict-types';

const WS_URL = process.env.NEXT_PUBLIC_MT5_WS_URL || 'ws://localhost:8765';

export interface UseMT5StreamReturn {
  candlesByTF: Record<Timeframe, Candle[]>;
  currentPrice: number | null;
  latestTick: Tick | null;
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  selectedTF: Timeframe;
  setSelectedTF: (tf: Timeframe) => void;
  reconnect: () => void;
}

export function useMT5Stream(): UseMT5StreamReturn {
  const [candlesByTF, setCandlesByTF] = useState<Record<Timeframe, Candle[]>>({
    M1: [],
    M5: [],
    M15: [],
    H1: [],
    H4: [],
  });
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [latestTick, setLatestTick] = useState<Tick | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTF, setSelectedTF] = useState<Timeframe>('M5');

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    setIsConnecting(true);
    setError(null);

    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        setIsConnecting(false);
        setError(null);
        console.log('[MT5 Stream] Connected to bridge at', WS_URL);
      };

      ws.onmessage = (event) => {
        try {
          const msg: WSMessage = JSON.parse(event.data);

          switch (msg.type) {
            case 'history': {
              const tf = msg.timeframe as Timeframe;
              if (tf && Array.isArray(msg.candles)) {
                setCandlesByTF((prev) => ({
                  ...prev,
                  [tf]: msg.candles,
                }));
              }
              break;
            }

            case 'candle_update':
            case 'candle_closed': {
              const tf = msg.timeframe as Timeframe;
              const candle = msg.data;
              if (tf && candle) {
                setCandlesByTF((prev) => {
                  const list = prev[tf] || [];
                  if (list.length === 0) return { ...prev, [tf]: [candle] };

                  const lastIndex = list.length - 1;
                  const lastCandle = list[lastIndex];

                  if (lastCandle.time === candle.time) {
                    // Update current forming candle
                    const updated = [...list];
                    updated[lastIndex] = candle;
                    return { ...prev, [tf]: updated };
                  } else if (candle.time > lastCandle.time) {
                    // Append new candle
                    return { ...prev, [tf]: [...list, candle] };
                  }
                  return prev;
                });
              }
              break;
            }

            case 'tick': {
              setCurrentPrice(msg.bid);
              setLatestTick({
                bid: msg.bid,
                ask: msg.ask,
                last: msg.last,
                volume: msg.volume,
                time: msg.time,
                time_msc: msg.time_msc,
              });
              break;
            }
          }
        } catch (e) {
          console.error('[MT5 Stream] Error parsing message:', e);
        }
      };

      ws.onerror = (e) => {
        console.warn('[MT5 Stream] WebSocket error:', e);
        setError('Bridge connection failed. Is mt5_bridge.py running?');
      };

      ws.onclose = () => {
        setIsConnected(false);
        setIsConnecting(false);
        wsRef.current = null;

        // Auto-reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, 3000);
      };
    } catch (err) {
      setIsConnecting(false);
      setError('Could not establish WebSocket connection');
    }
  }, []);

  const reconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
    }
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    connect();
  }, [connect]);

  useEffect(() => {
    connect();
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect]);

  return {
    candlesByTF,
    currentPrice,
    latestTick,
    isConnected,
    isConnecting,
    error,
    selectedTF,
    setSelectedTF,
    reconnect,
  };
}
