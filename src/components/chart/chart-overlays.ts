// ═══════════════════════════════════════════════════════════════
//  Chart Overlays — Helper functions to draw ICT concepts on
//  TradingView Lightweight Charts v4.
// ═══════════════════════════════════════════════════════════════

import {
  SeriesMarker,
  Time,
} from 'lightweight-charts';
import {
  FVGZone,
  OrderBlock,
  SweepEvent,
  MSSEvent,
  Signal,
} from '@/lib/ict-types';

/**
 * Convert Unix timestamp (seconds) to Lightweight Charts Time format.
 */
export function toChartTime(time: number): Time {
  return time as Time;
}

/**
 * Generate candlestick series markers for Sweeps, MSS events, and Signal entries.
 */
export function generateChartMarkers(
  sweepEvents: SweepEvent[],
  mssEvents: MSSEvent[],
  signals: Signal[]
): SeriesMarker<Time>[] {
  const markers: SeriesMarker<Time>[] = [];

  // Liquidity sweeps
  for (const sweep of sweepEvents) {
    const isBull = sweep.type === 'SSL' || sweep.type === 'PDL' || sweep.type === 'ASIA_L';
    markers.push({
      time: toChartTime(sweep.time),
      position: isBull ? 'belowBar' : 'aboveBar',
      color: isBull ? '#10B981' : '#EF4444',
      shape: isBull ? 'arrowUp' : 'arrowDown',
      text: `${sweep.type} SWEEP`,
      size: 1,
    });
  }

  // MSS events
  for (const mss of mssEvents) {
    const isLong = mss.direction === 'LONG';
    markers.push({
      time: toChartTime(mss.time),
      position: isLong ? 'belowBar' : 'aboveBar',
      color: isLong ? '#3B82F6' : '#F59E0B',
      shape: 'square',
      text: `MSS (${mss.clearance.toFixed(1)} ATR)`,
      size: 1,
    });
  }

  // Active Signals
  for (const sig of signals) {
    const isLong = sig.type === 'LONG';
    markers.push({
      time: toChartTime(Math.floor(new Date(sig.createdAt).getTime() / 1000)),
      position: isLong ? 'belowBar' : 'aboveBar',
      color: isLong ? '#10B981' : '#EF4444',
      shape: 'circle',
      text: `🎯 ${sig.type} ${sig.variant} @ ${sig.entry.toFixed(2)}`,
      size: 2,
    });
  }

  // Sort markers by time
  return markers.sort((a, b) => (a.time as number) - (b.time as number));
}

export interface ZoneOverlay {
  id: string;
  type: 'FVG' | 'IFVG' | 'OB' | 'BRK';
  top: number;
  bot: number;
  startTime: number;
  endTime?: number;
  color: string;
  label: string;
}

/**
 * Transform FVG zones and Order Blocks into simple zone overlay models.
 */
export function buildZoneOverlays(
  fvgZones: FVGZone[],
  orderBlocks: OrderBlock[],
  currentPrice: number
): ZoneOverlay[] {
  const zones: ZoneOverlay[] = [];

  // FVG & IFVG
  for (const fvg of fvgZones) {
    const isBull = fvg.direction === 1;
    const isIFVG = fvg.inverted;

    zones.push({
      id: fvg.id,
      type: isIFVG ? 'IFVG' : 'FVG',
      top: fvg.top,
      bot: fvg.bot,
      startTime: fvg.startTime,
      color: isIFVG
        ? (isBull ? 'rgba(127, 119, 221, 0.25)' : 'rgba(239, 159, 39, 0.25)')
        : (isBull ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'),
      label: isIFVG ? 'IFVG' : 'FVG',
    });
  }

  // Order Blocks & Breakers
  for (const ob of orderBlocks) {
    const isBull = ob.direction === 1;
    const isBrk = ob.inverted;

    zones.push({
      id: ob.id,
      type: isBrk ? 'BRK' : 'OB',
      top: ob.top,
      bot: ob.bot,
      startTime: ob.startTime,
      color: isBrk
        ? (isBull ? 'rgba(59, 130, 246, 0.3)' : 'rgba(245, 158, 11, 0.3)')
        : (isBull ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)'),
      label: isBrk ? 'BRK' : 'OB',
    });
  }

  return zones;
}
