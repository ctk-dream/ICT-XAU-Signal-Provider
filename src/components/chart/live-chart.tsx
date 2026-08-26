'use client';

import React, { useEffect, useRef } from 'react';
import {
  createChart,
  IChartApi,
  ISeriesApi,
  CandlestickData,
  ColorType,
  PriceScaleMode,
  CandlestickSeries,
} from 'lightweight-charts';
import { Candle, Timeframe, EngineOutput, Signal } from '@/lib/ict-types';
import { generateChartMarkers, toChartTime } from './chart-overlays';

interface LiveChartProps {
  candles: Candle[];
  selectedTF: Timeframe;
  onSelectTF: (tf: Timeframe) => void;
  engineOutput: EngineOutput | null;
  activeSignals: Signal[];
  currentPrice: number | null;
}

const TIMEFRAMES: Timeframe[] = ['M1', 'M5', 'M15', 'H1', 'H4'];

export function LiveChart({
  candles,
  selectedTF,
  onSelectTF,
  engineOutput,
  activeSignals,
  currentPrice,
}: LiveChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);

  // Initialize TradingView Lightweight Chart
  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#090D16' },
        textColor: '#94A3B8',
        fontSize: 12,
        fontFamily: 'Inter, system-ui, sans-serif',
      },
      grid: {
        vertLines: { color: 'rgba(30, 41, 59, 0.4)', style: 1 },
        horzLines: { color: 'rgba(30, 41, 59, 0.4)', style: 1 },
      },
      crosshair: {
        mode: 0,
        vertLine: {
          color: '#475569',
          width: 1,
          style: 3,
          labelBackgroundColor: '#1E293B',
        },
        horzLine: {
          color: '#475569',
          width: 1,
          style: 3,
          labelBackgroundColor: '#1E293B',
        },
      },
      rightPriceScale: {
        borderColor: '#1E293B',
        mode: PriceScaleMode.Normal,
        autoScale: true,
      },
      timeScale: {
        borderColor: '#1E293B',
        timeVisible: true,
        secondsVisible: false,
      },
      autoSize: true,
    });

    const seriesOptions = {
      upColor: '#10B981',
      downColor: '#EF4444',
      borderUpColor: '#10B981',
      borderDownColor: '#EF4444',
      wickUpColor: '#34D399',
      wickDownColor: '#F87171',
    };

    let series: any;
    if (typeof (chart as any).addCandlestickSeries === 'function') {
      series = (chart as any).addCandlestickSeries(seriesOptions);
    } else {
      series = chart.addSeries(CandlestickSeries, seriesOptions);
    }

    chartRef.current = chart;
    seriesRef.current = series;

    // Handle window resize
    const handleResize = () => {
      if (containerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, []);

  // Sync candle data into series
  useEffect(() => {
    if (!seriesRef.current || candles.length === 0) return;

    // Format candles for lightweight-charts
    const data: CandlestickData[] = candles.map((c) => ({
      time: toChartTime(c.time),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    seriesRef.current.setData(data);

    // Apply markers (sweeps, MSS, active signals)
    if (engineOutput) {
      const markers = generateChartMarkers(
        engineOutput.sweepEvents,
        engineOutput.mssEvents,
        activeSignals
      );
      if (typeof (seriesRef.current as any).setMarkers === 'function') {
        (seriesRef.current as any).setMarkers(markers);
      }
    }
  }, [candles, engineOutput, activeSignals]);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#090D16] border border-slate-800/80 rounded-xl overflow-hidden shadow-2xl">
      {/* Top Bar / Timeframe Selector */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/90 border-b border-slate-800/80 backdrop-blur-md">
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-1 font-bold text-sm tracking-wide text-slate-100">
            <span className="text-amber-400">GOLD</span>
            <span className="text-slate-400 text-xs font-mono">/ XAUUSD</span>
          </div>

          <div className="h-4 w-px bg-slate-800" />

          {/* Timeframe Pill Group */}
          <div className="flex items-center space-x-1 bg-slate-950 p-1 rounded-lg border border-slate-800/60">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                onClick={() => onSelectTF(tf)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                  selectedTF === tf
                    ? 'bg-amber-500 text-slate-950 shadow-md scale-105'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        {/* Live Market Price & Session Badge */}
        <div className="flex items-center space-x-3">
          {engineOutput?.dashboard.session && (
            <div className="hidden sm:flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-slate-800/70 text-slate-300 border border-slate-700/50">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
              <span>{engineOutput.dashboard.session.current} SESSION</span>
            </div>
          )}

          {currentPrice && (
            <div className="font-mono text-sm font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-lg border border-emerald-500/20">
              ${currentPrice.toFixed(2)}
            </div>
          )}
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="relative flex-1 w-full h-full min-h-[400px]" ref={containerRef}>
        {/* Background Watermark */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5">
          <span className="font-extrabold text-7xl text-slate-100 tracking-widest font-mono">
            ICT XAU
          </span>
        </div>
      </div>
    </div>
  );
}
