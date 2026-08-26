// ═══════════════════════════════════════════════════════════════
//  ICT Signal Engine — TypeScript port of the PineScript
//  "ICT Full Model [XAUUSD] v5" indicator.
//
//  This engine processes candle arrays and produces ICT signals,
//  overlays, and dashboard data. It is a pure-function engine
//  with no side effects — all state is passed in and returned.
// ═══════════════════════════════════════════════════════════════

import {
  Candle,
  Bias,
  SetupState,
  SignalDirection,
  SetupVariant,
  Signal,
  FVGZone,
  OrderBlock,
  LiquidityLevel,
  SweepEvent,
  MSSEvent,
  DealingRange,
  SessionInfo,
  SessionName,
  SetupSequence,
  DashboardState,
  MTFScannerRow,
  ICTEngineConfig,
  DEFAULT_CONFIG,
  EngineOutput,
} from './ict-types';

// ─── Utility helpers ─────────────────────────────────────────

let idCounter = 0;
function uid(): string {
  return `ict_${Date.now()}_${++idCounter}`;
}

/** True Range of a single candle. */
function tr(candle: Candle, prev?: Candle): number {
  if (!prev) return candle.high - candle.low;
  return Math.max(
    candle.high - candle.low,
    Math.abs(candle.high - prev.close),
    Math.abs(candle.low - prev.close)
  );
}

/** Average True Range over `length` candles ending at index `idx`. */
function atr(candles: Candle[], idx: number, length: number): number {
  if (idx < length) return candles[idx].high - candles[idx].low;
  let sum = 0;
  for (let i = idx - length + 1; i <= idx; i++) {
    sum += tr(candles[i], i > 0 ? candles[i - 1] : undefined);
  }
  return sum / length;
}

/** Highest high over `length` candles ending at `idx`. */
function highest(candles: Candle[], idx: number, length: number): number {
  let h = -Infinity;
  const start = Math.max(0, idx - length + 1);
  for (let i = start; i <= idx; i++) h = Math.max(h, candles[i].high);
  return h;
}

/** Lowest low over `length` candles ending at `idx`. */
function lowest(candles: Candle[], idx: number, length: number): number {
  let l = Infinity;
  const start = Math.max(0, idx - length + 1);
  for (let i = start; i <= idx; i++) l = Math.min(l, candles[i].low);
  return l;
}

/** Bars since condition was last true (scan backwards from idx). Returns null if never true. */
function barsSince(candles: Candle[], idx: number, condFn: (c: Candle, i: number) => boolean, maxLookback = 50): number | null {
  for (let i = idx; i >= Math.max(0, idx - maxLookback); i--) {
    if (condFn(candles[i], i)) return idx - i;
  }
  return null;
}

// ─── Session detection ───────────────────────────────────────

/** Parse session hours. Times in ET (America/New_York). */
function getSession(timestamp: number): SessionInfo {
  const d = new Date(timestamp * 1000);
  // Convert to ET
  const etStr = d.toLocaleString('en-US', { timeZone: 'America/New_York' });
  const et = new Date(etStr);
  const h = et.getHours();
  const m = et.getMinutes();
  const minutes = h * 60 + m;

  // London KZ: 02:00-05:00 ET
  const inLondon = minutes >= 120 && minutes < 300;
  // New York KZ: 07:00-10:00 ET
  const inNewYork = minutes >= 420 && minutes < 600;
  // Asia: 20:00-00:00 ET
  const inAsia = minutes >= 1200 || minutes < 0;

  const inKillzone = inLondon || inNewYork;
  let current: SessionName = 'OUTSIDE';
  if (inLondon) current = 'LONDON';
  else if (inNewYork) current = 'NEW_YORK';
  else if (inAsia) current = 'ASIA';

  return { current, inKillzone, inLondon, inNewYork, inAsia };
}

// ─── Pivot detection ─────────────────────────────────────────

interface PivotPoint {
  value: number;
  barIndex: number;
  time: number;
}

function findPivotHighs(candles: Candle[], swingLen: number): PivotPoint[] {
  const pivots: PivotPoint[] = [];
  for (let i = swingLen; i < candles.length - swingLen; i++) {
    let isPivot = true;
    for (let j = 1; j <= swingLen; j++) {
      if (candles[i].high <= candles[i - j].high || candles[i].high <= candles[i + j].high) {
        isPivot = false;
        break;
      }
    }
    if (isPivot) {
      pivots.push({ value: candles[i].high, barIndex: i, time: candles[i].time });
    }
  }
  return pivots;
}

function findPivotLows(candles: Candle[], swingLen: number): PivotPoint[] {
  const pivots: PivotPoint[] = [];
  for (let i = swingLen; i < candles.length - swingLen; i++) {
    let isPivot = true;
    for (let j = 1; j <= swingLen; j++) {
      if (candles[i].low >= candles[i - j].low || candles[i].low >= candles[i + j].low) {
        isPivot = false;
        break;
      }
    }
    if (isPivot) {
      pivots.push({ value: candles[i].low, barIndex: i, time: candles[i].time });
    }
  }
  return pivots;
}

// ═══════════════════════════════════════════════════════════════
//  ICT Engine State — mutable state that persists across ticks
// ═══════════════════════════════════════════════════════════════

export interface ICTEngineState {
  // Swing structure
  pivotHighs: PivotPoint[];
  pivotLows: PivotPoint[];
  lastPH: PivotPoint | null;
  lastPL: PivotPoint | null;
  prevPH: number | null;
  prevPL: number | null;

  // Liquidity levels (internal)
  bslLevels: LiquidityLevel[];
  sslLevels: LiquidityLevel[];

  // FVG zones
  fvgZones: FVGZone[];

  // Order blocks
  orderBlocks: OrderBlock[];

  // Setup sequences
  longSetup: SetupSequence;
  shortSetup: SetupSequence;

  // External liquidity
  prevDayHigh: number | null;
  prevDayLow: number | null;
  asiaHigh: number | null;
  asiaLow: number | null;

  // Accumulated events for current bar
  sweepEvents: SweepEvent[];
  mssEvents: MSSEvent[];
  signals: Signal[];

  // Processing tracker
  lastProcessedIndex: number;
  lastProcessedTime: number;
}

function createDefaultSetup(): SetupSequence {
  return {
    state: 0,
    sweepLevel: null,
    mssLevel: null,
    mssBarIndex: 0,
    fvgTop: null,
    fvgBot: null,
    fvgBarIndex: 0,
    barIndex: 0,
    isTurtleSoup: false,
    isUnicorn: false,
  };
}

export function createInitialState(): ICTEngineState {
  return {
    pivotHighs: [],
    pivotLows: [],
    lastPH: null,
    lastPL: null,
    prevPH: null,
    prevPL: null,
    bslLevels: [],
    sslLevels: [],
    fvgZones: [],
    orderBlocks: [],
    longSetup: createDefaultSetup(),
    shortSetup: createDefaultSetup(),
    prevDayHigh: null,
    prevDayLow: null,
    asiaHigh: null,
    asiaLow: null,
    sweepEvents: [],
    mssEvents: [],
    signals: [],
    lastProcessedIndex: -1,
    lastProcessedTime: 0,
  };
}

// ═══════════════════════════════════════════════════════════════
//  MAIN ENGINE — processes a candle array and returns results
// ═══════════════════════════════════════════════════════════════

export function processCandles(
  candles: Candle[],
  state: ICTEngineState,
  config: ICTEngineConfig = DEFAULT_CONFIG
): EngineOutput {
  if (candles.length < config.swingLen * 2 + 5) {
    return emptyOutput(state);
  }

  const cfg = config;
  const n = candles.length;
  const idx = n - 1;
  const c = candles[idx];
  const prevCandle = candles[idx - 1];

  // Clear per-tick events
  state.sweepEvents = [];
  state.mssEvents = [];
  const newSignals: Signal[] = [];

  // ─── ATR ───────────────────────────────────────────
  const currentATR = atr(candles, idx, cfg.atrLen);

  // ─── BIAS (simplified — uses swing structure on the same TF) ───
  const bias = calcBias(candles, cfg.swingLen, idx);

  // ─── DEALING RANGE ─────────────────────────────────
  const dealingRange = calcDealingRange(candles, idx, cfg, currentATR);

  // ─── SESSION ───────────────────────────────────────
  const session = getSession(c.time);

  // ─── PIVOTS ────────────────────────────────────────
  updatePivots(candles, state, cfg, idx, currentATR);

  // ─── LIQUIDITY SWEEP DETECTION ─────────────────────
  const { sweepBSL, sweepSSL, breakBSL, breakSSL } = detectSweeps(
    candles, state, idx, currentATR, cfg
  );

  // External sweeps
  const extSweepUp = detectExternalSweepUp(c, state);
  const extSweepDn = detectExternalSweepDown(c, state);

  if (sweepSSL || extSweepDn) {
    state.sweepEvents.push({
      type: extSweepDn ? (c.low < (state.prevDayLow ?? Infinity) ? 'PDL' : 'ASIA_L') : 'SSL',
      level: c.low,
      barIndex: idx,
      time: c.time,
    });
  }
  if (sweepBSL || extSweepUp) {
    state.sweepEvents.push({
      type: extSweepUp ? (c.high > (state.prevDayHigh ?? -Infinity) ? 'PDH' : 'ASIA_H') : 'BSL',
      level: c.high,
      barIndex: idx,
      time: c.time,
    });
  }

  // ─── DISPLACEMENT ──────────────────────────────────
  const barRng = c.high - c.low;
  const bodyOk = barRng > 0 && Math.abs(c.close - c.open) / barRng >= cfg.bodyRatio;
  const isDisplacement = barRng > currentATR * cfg.atrMult && bodyOk;
  const dispUp = isDisplacement && c.close > c.open;
  const dispDn = isDisplacement && c.close < c.open;

  // Check recent displacement
  const bsUpFn = (cn: Candle) => {
    const br = cn.high - cn.low;
    const bo = br > 0 && Math.abs(cn.close - cn.open) / br >= cfg.bodyRatio;
    return br > currentATR * cfg.atrMult && bo && cn.close > cn.open;
  };
  const bsDnFn = (cn: Candle) => {
    const br = cn.high - cn.low;
    const bo = br > 0 && Math.abs(cn.close - cn.open) / br >= cfg.bodyRatio;
    return br > currentATR * cfg.atrMult && bo && cn.close < cn.open;
  };

  const bsUp = barsSince(candles, idx, (cn) => bsUpFn(cn), cfg.mssWindow + 1);
  const bsDn = barsSince(candles, idx, (cn) => bsDnFn(cn), cfg.mssWindow + 1);
  const dispUpRecent = bsUp !== null && bsUp <= cfg.mssWindow;
  const dispDnRecent = bsDn !== null && bsDn <= cfg.mssWindow;

  // ─── FVG DETECTION ─────────────────────────────────
  if (idx >= 2) {
    detectFVGs(candles, state, idx, currentATR, cfg);
  }

  // ─── ORDER BLOCK DETECTION ─────────────────────────
  if (dispUp || dispDn) {
    detectOrderBlocks(candles, state, idx, dispUp, currentATR, cfg);
  }

  // ─── UPDATE FVG / OB — check for breaks & staleness ─
  updateZones(candles, state, idx, currentATR, cfg);

  // ─── NEAREST LIQUIDITY ─────────────────────────────
  let nearBSL: number | null = null;
  for (const liq of state.bslLevels) {
    if (liq.level > c.close && (nearBSL === null || liq.level < nearBSL)) {
      nearBSL = liq.level;
    }
  }
  let nearSSL: number | null = null;
  for (const liq of state.sslLevels) {
    if (liq.level < c.close && (nearSSL === null || liq.level > nearSSL)) {
      nearSSL = liq.level;
    }
  }

  // ═══════════ BULLISH SEQUENCE ═══════════
  processBullishSequence(
    candles, state, idx, cfg, currentATR,
    sweepSSL, extSweepDn, dispUpRecent,
    nearBSL, bias, dealingRange, session,
    newSignals
  );

  // ═══════════ BEARISH SEQUENCE ═══════════
  processBearishSequence(
    candles, state, idx, cfg, currentATR,
    sweepBSL, extSweepUp, dispDnRecent,
    nearSSL, bias, dealingRange, session,
    newSignals
  );

  // ─── Update signals ────────────────────────────────
  state.signals = [...state.signals, ...newSignals];
  state.lastProcessedIndex = idx;
  state.lastProcessedTime = c.time;

  return {
    dashboard: {
      bias,
      dealingRange,
      session,
      nearBSL,
      nearSSL,
      longSetup: { ...state.longSetup },
      shortSetup: { ...state.shortSetup },
    },
    fvgZones: [...state.fvgZones],
    orderBlocks: [...state.orderBlocks],
    liquidityLevels: [...state.bslLevels, ...state.sslLevels],
    sweepEvents: [...state.sweepEvents],
    mssEvents: [...state.mssEvents],
    signals: newSignals,
    mtfScanner: [],  // MTF is populated at a higher level
  };
}

// ─── Bias calculation ────────────────────────────────────────

function calcBias(candles: Candle[], swingLen: number, idx: number): Bias {
  let lastHigh: number | null = null;
  let lastLow: number | null = null;
  let state: Bias = 'neutral';

  for (let i = swingLen; i <= Math.min(idx, candles.length - swingLen - 1); i++) {
    // Check pivot high
    let isPH = true;
    for (let j = 1; j <= swingLen; j++) {
      if (i - j < 0 || i + j >= candles.length) { isPH = false; break; }
      if (candles[i].high <= candles[i - j].high || candles[i].high <= candles[i + j].high) {
        isPH = false; break;
      }
    }
    if (isPH) lastHigh = candles[i].high;

    // Check pivot low
    let isPL = true;
    for (let j = 1; j <= swingLen; j++) {
      if (i - j < 0 || i + j >= candles.length) { isPL = false; break; }
      if (candles[i].low >= candles[i - j].low || candles[i].low >= candles[i + j].low) {
        isPL = false; break;
      }
    }
    if (isPL) lastLow = candles[i].low;

    if (lastHigh !== null && candles[i].close > lastHigh) state = 'bullish';
    if (lastLow !== null && candles[i].close < lastLow) state = 'bearish';
  }

  return state;
}

// ─── Dealing range ───────────────────────────────────────────

function calcDealingRange(
  candles: Candle[], idx: number, cfg: ICTEngineConfig, currentATR: number
): DealingRange | null {
  if (idx < cfg.rangeLook) return null;

  const cap = currentATR * cfg.maxRangeATR;
  const lk1 = cfg.rangeLook;
  const lk2 = Math.max(6, Math.floor(lk1 / 2));
  const lk3 = Math.max(5, Math.floor(lk1 / 4));

  const h1 = highest(candles, idx, lk1);
  const l1 = lowest(candles, idx, lk1);
  const h2 = highest(candles, idx, lk2);
  const l2 = lowest(candles, idx, lk2);
  const h3 = highest(candles, idx, lk3);
  const l3 = lowest(candles, idx, lk3);

  let rh = h3, rl = l3;
  if (h2 - l2 <= cap) { rh = h2; rl = l2; }
  if (h1 - l1 <= cap) { rh = h1; rl = l1; }

  if (rh <= rl) return null;

  const size = rh - rl;
  const eq = (rh + rl) / 2;
  const close = candles[idx].close;
  const pdRaw = ((close - rl) / size) * 100;
  const pdPct = Math.max(0, Math.min(100, pdRaw));

  return {
    high: rh,
    low: rl,
    size,
    equilibrium: eq,
    pdPercent: pdPct,
    inDiscount: close < eq,
    inPremium: close > eq,
    oteLongTop: rl + size * 0.38,
    oteLongBot: rl + size * 0.21,
    oteShortTop: rh - size * 0.21,
    oteShortBot: rh - size * 0.38,
    inOteLong: close <= rl + size * 0.38 && close >= rl + size * 0.21,
    inOteShort: close >= rh - size * 0.38 && close <= rh - size * 0.21,
  };
}

// ─── Pivot updates ───────────────────────────────────────────

function updatePivots(
  candles: Candle[], state: ICTEngineState, cfg: ICTEngineConfig,
  idx: number, currentATR: number
) {
  const sl = cfg.swingLen;
  const checkIdx = idx - sl;
  if (checkIdx < sl || checkIdx >= candles.length) return;

  // Check for pivot high at checkIdx
  let isPH = true;
  for (let j = 1; j <= sl; j++) {
    if (checkIdx - j < 0 || checkIdx + j >= candles.length) { isPH = false; break; }
    if (candles[checkIdx].high <= candles[checkIdx - j].high ||
        candles[checkIdx].high <= candles[checkIdx + j].high) {
      isPH = false; break;
    }
  }

  if (isPH) {
    const phv = candles[checkIdx].high;
    const point: PivotPoint = { value: phv, barIndex: checkIdx, time: candles[checkIdx].time };

    // Add to BSL levels
    state.bslLevels.push({
      id: uid(),
      level: phv,
      type: 'BSL',
      barIndex: checkIdx,
      startTime: candles[checkIdx].time,
    });
    while (state.bslLevels.length > cfg.maxLiq) {
      state.bslLevels.shift();
    }

    state.lastPH = point;
    state.prevPH = phv;
  }

  // Check for pivot low at checkIdx
  let isPL = true;
  for (let j = 1; j <= sl; j++) {
    if (checkIdx - j < 0 || checkIdx + j >= candles.length) { isPL = false; break; }
    if (candles[checkIdx].low >= candles[checkIdx - j].low ||
        candles[checkIdx].low >= candles[checkIdx + j].low) {
      isPL = false; break;
    }
  }

  if (isPL) {
    const plv = candles[checkIdx].low;
    const point: PivotPoint = { value: plv, barIndex: checkIdx, time: candles[checkIdx].time };

    state.sslLevels.push({
      id: uid(),
      level: plv,
      type: 'SSL',
      barIndex: checkIdx,
      startTime: candles[checkIdx].time,
    });
    while (state.sslLevels.length > cfg.maxLiq) {
      state.sslLevels.shift();
    }

    state.lastPL = point;
    state.prevPL = plv;
  }
}

// ─── Sweep detection ─────────────────────────────────────────

function detectSweeps(
  candles: Candle[], state: ICTEngineState, idx: number,
  currentATR: number, cfg: ICTEngineConfig
): { sweepBSL: boolean; sweepSSL: boolean; breakBSL: boolean; breakSSL: boolean } {
  const c = candles[idx];
  let sweepBSL = false, sweepSSL = false;
  let breakBSL = false, breakSSL = false;

  // Check BSL (buy-side liquidity)
  for (let i = state.bslLevels.length - 1; i >= 0; i--) {
    const liq = state.bslLevels[i];
    if (c.high > liq.level) {
      if (c.close < liq.level) {
        sweepBSL = true;
      } else {
        breakBSL = true;
      }
      state.bslLevels.splice(i, 1);
    }
  }

  // Check SSL (sell-side liquidity)
  for (let i = state.sslLevels.length - 1; i >= 0; i--) {
    const liq = state.sslLevels[i];
    if (c.low < liq.level) {
      if (c.close > liq.level) {
        sweepSSL = true;
      } else {
        breakSSL = true;
      }
      state.sslLevels.splice(i, 1);
    }
  }

  return { sweepBSL, sweepSSL, breakBSL, breakSSL };
}

// ─── External sweep detection ────────────────────────────────

function detectExternalSweepUp(c: Candle, state: ICTEngineState): boolean {
  if (state.prevDayHigh !== null && c.high > state.prevDayHigh && c.close < state.prevDayHigh) return true;
  if (state.asiaHigh !== null && c.high > state.asiaHigh && c.close < state.asiaHigh) return true;
  return false;
}

function detectExternalSweepDown(c: Candle, state: ICTEngineState): boolean {
  if (state.prevDayLow !== null && c.low < state.prevDayLow && c.close > state.prevDayLow) return true;
  if (state.asiaLow !== null && c.low < state.asiaLow && c.close > state.asiaLow) return true;
  return false;
}

// ─── FVG detection ───────────────────────────────────────────

function detectFVGs(
  candles: Candle[], state: ICTEngineState, idx: number,
  currentATR: number, cfg: ICTEngineConfig
) {
  if (!cfg.showFVG || idx < 2) return;

  const c = candles[idx];
  const c2 = candles[idx - 2];

  // Bullish FVG: current low > 2-bars-ago high
  const bullGap = c.low > c2.high && (c.low - c2.high) >= currentATR * cfg.fvgMin;
  // Bearish FVG: current high < 2-bars-ago low
  const bearGap = c.high < c2.low && (c2.low - c.high) >= currentATR * cfg.fvgMin;

  if (bullGap) {
    state.fvgZones.push({
      id: uid(),
      top: c.low,
      bot: c2.high,
      direction: 1,
      inverted: false,
      barIndex: idx,
      startTime: c.time,
    });
  }

  if (bearGap) {
    state.fvgZones.push({
      id: uid(),
      top: c2.low,
      bot: c.high,
      direction: -1,
      inverted: false,
      barIndex: idx,
      startTime: c.time,
    });
  }

  // Trim to max
  while (state.fvgZones.length > cfg.maxFvg) {
    state.fvgZones.shift();
  }
}

// ─── Order Block detection ───────────────────────────────────

function detectOrderBlocks(
  candles: Candle[], state: ICTEngineState, idx: number,
  isDispUp: boolean, currentATR: number, cfg: ICTEngineConfig
) {
  if (!cfg.showOB) return;

  if (isDispUp) {
    // Find the last bearish candle before the displacement
    let k = 1;
    for (let j = 1; j <= Math.min(10, idx); j++) {
      if (candles[idx - j].close < candles[idx - j].open) {
        k = j;
        break;
      }
    }
    const obCandle = candles[idx - k];
    state.orderBlocks.push({
      id: uid(),
      top: obCandle.high,
      bot: obCandle.low,
      direction: 1,
      inverted: false,
      barIndex: idx - k,
      startTime: obCandle.time,
    });
  } else {
    // Bearish displacement — find last bullish candle
    let k = 1;
    for (let j = 1; j <= Math.min(10, idx); j++) {
      if (candles[idx - j].close > candles[idx - j].open) {
        k = j;
        break;
      }
    }
    const obCandle = candles[idx - k];
    state.orderBlocks.push({
      id: uid(),
      top: obCandle.high,
      bot: obCandle.low,
      direction: -1,
      inverted: false,
      barIndex: idx - k,
      startTime: obCandle.time,
    });
  }

  while (state.orderBlocks.length > cfg.maxOb) {
    state.orderBlocks.shift();
  }
}

// ─── Zone updates (stale / broken / inverted) ────────────────

function updateZones(
  candles: Candle[], state: ICTEngineState, idx: number,
  currentATR: number, cfg: ICTEngineConfig
) {
  const c = candles[idx];

  // Update FVG zones
  for (let i = state.fvgZones.length - 1; i >= 0; i--) {
    const fvg = state.fvgZones[i];
    const mid = (fvg.top + fvg.bot) / 2;
    const stale = Math.abs(mid - c.close) > currentATR * cfg.zoneDist ||
                  idx - fvg.barIndex > cfg.zoneAge;
    const broke = fvg.direction === 1 ? c.close < fvg.bot : c.close > fvg.top;

    if (stale) {
      state.fvgZones.splice(i, 1);
    } else if (broke && !fvg.inverted && cfg.showIFVG) {
      // Invert to IFVG
      fvg.direction = (fvg.direction === 1 ? -1 : 1) as 1 | -1;
      fvg.inverted = true;
    } else if (broke) {
      state.fvgZones.splice(i, 1);
    }
  }

  // Update Order Blocks
  for (let i = state.orderBlocks.length - 1; i >= 0; i--) {
    const ob = state.orderBlocks[i];
    const mid = (ob.top + ob.bot) / 2;
    const stale = Math.abs(mid - c.close) > currentATR * cfg.zoneDist ||
                  idx - ob.barIndex > cfg.zoneAge;
    const broke = ob.direction === 1 ? c.close < ob.bot : c.close > ob.top;

    if (stale) {
      state.orderBlocks.splice(i, 1);
    } else if (broke && !ob.inverted && cfg.showBRK) {
      // Invert to Breaker
      ob.direction = (ob.direction === 1 ? -1 : 1) as 1 | -1;
      ob.inverted = true;
    } else if (broke) {
      state.orderBlocks.splice(i, 1);
    }
  }
}

// ═══════════ BULLISH SEQUENCE ═══════════

function processBullishSequence(
  candles: Candle[], state: ICTEngineState, idx: number,
  cfg: ICTEngineConfig, currentATR: number,
  sweepSSL: boolean, extSweepDn: boolean, dispUpRecent: boolean,
  nearBSL: number | null, bias: Bias, dr: DealingRange | null,
  session: SessionInfo, signals: Signal[]
) {
  const c = candles[idx];
  const ls = state.longSetup;

  // Reset if timeout or invalidation
  if (ls.state > 0 && (idx - ls.barIndex > cfg.maxWait || (ls.sweepLevel !== null && c.low < ls.sweepLevel))) {
    state.longSetup = createDefaultSetup();
    return;
  }

  // State 0 → 1: SSL sweep
  if (ls.state === 0 && (sweepSSL || extSweepDn)) {
    let mssLevel: number | null = null;

    if (cfg.mssSource === 'Most recent swing' && state.lastPH && state.lastPH.value > c.close) {
      mssLevel = state.lastPH.value;
    } else if (nearBSL !== null) {
      mssLevel = nearBSL;
    }

    if (mssLevel !== null) {
      state.longSetup = {
        state: 1,
        sweepLevel: c.low,
        mssLevel,
        mssBarIndex: state.lastPH?.barIndex ?? idx,
        fvgTop: null,
        fvgBot: null,
        fvgBarIndex: 0,
        barIndex: idx,
        isTurtleSoup: extSweepDn,
        isUnicorn: false,
      };
    }
  }

  // State 1 → 2: MSS confirmation (close above swing high with displacement)
  if (state.longSetup.state === 1 && state.longSetup.mssLevel !== null) {
    if (c.close > state.longSetup.mssLevel + currentATR * cfg.mssMargin && dispUpRecent) {
      state.longSetup.state = 2;
      state.mssEvents.push({
        direction: 'LONG',
        level: state.longSetup.mssLevel,
        barIndex: idx,
        time: c.time,
        clearance: (c.close - state.longSetup.mssLevel) / currentATR,
      });
    }
  }

  // State 2 → 3: Bullish FVG forms
  if (state.longSetup.state === 2 && idx >= 2) {
    const c2 = candles[idx - 2];
    if (c.low > c2.high && (c.low - c2.high) >= currentATR * cfg.fvgMin) {
      state.longSetup.fvgTop = c.low;
      state.longSetup.fvgBot = c2.high;
      state.longSetup.fvgBarIndex = idx;
      state.longSetup.state = 3;

      // Check for Unicorn (FVG overlaps a breaker)
      for (const ob of state.orderBlocks) {
        if (ob.inverted && ob.direction === 1) {
          if (ob.bot <= state.longSetup.fvgTop! && ob.top >= state.longSetup.fvgBot!) {
            state.longSetup.isUnicorn = true;
          }
        }
      }
    }
  }

  // State 3: Entry trigger
  if (state.longSetup.state === 3 && idx > state.longSetup.fvgBarIndex) {
    const top = state.longSetup.fvgTop!;
    const bot = state.longSetup.fvgBot!;
    const entry = cfg.entryMode === 'Top of FVG' ? top :
                  cfg.entryMode === 'Bottom of FVG' ? bot : (top + bot) / 2;

    const biasOk = !cfg.useBias || bias === 'bullish';
    const pdOk = !cfg.usePD || (dr?.inDiscount ?? false);
    const oteOk = !cfg.useOTE || (dr?.inOteLong ?? false);
    const kzOk = !cfg.useKZ || session.inKillzone;
    const uniOk = !cfg.onlyUni || state.longSetup.isUnicorn;

    if (c.low <= entry && biasOk && pdOk && oteOk && kzOk && uniOk) {
      const sniper = cfg.stopMode === 'Below FVG (sniper)';
      const sl = sniper ? bot - currentATR * cfg.stopBuf : state.longSetup.sweepLevel! - currentATR * cfg.stopBuf;
      const tp = entry + (entry - sl) * cfg.rrTarget;

      const variant: SetupVariant = state.longSetup.isUnicorn ? 'UNICORN' :
                                    state.longSetup.isTurtleSoup ? 'TURTLE_SOUP' : 'STANDARD';

      signals.push({
        id: uid(),
        type: 'LONG',
        variant,
        timeframe: 'M5', // Will be overridden by caller
        entry,
        stopLoss: sl,
        takeProfit: tp,
        riskReward: cfg.rrTarget,
        sweepLevel: state.longSetup.sweepLevel!,
        mssLevel: state.longSetup.mssLevel!,
        fvgTop: top,
        fvgBot: bot,
        status: 'ACTIVE',
        createdAt: new Date(c.time * 1000),
        notified: false,
      });

      // Reset sequence
      state.longSetup = createDefaultSetup();
    }
  }
}

// ═══════════ BEARISH SEQUENCE ═══════════

function processBearishSequence(
  candles: Candle[], state: ICTEngineState, idx: number,
  cfg: ICTEngineConfig, currentATR: number,
  sweepBSL: boolean, extSweepUp: boolean, dispDnRecent: boolean,
  nearSSL: number | null, bias: Bias, dr: DealingRange | null,
  session: SessionInfo, signals: Signal[]
) {
  const c = candles[idx];
  const ss = state.shortSetup;

  // Reset if timeout or invalidation
  if (ss.state > 0 && (idx - ss.barIndex > cfg.maxWait || (ss.sweepLevel !== null && c.high > ss.sweepLevel))) {
    state.shortSetup = createDefaultSetup();
    return;
  }

  // State 0 → 1: BSL sweep
  if (ss.state === 0 && (sweepBSL || extSweepUp)) {
    let mssLevel: number | null = null;

    if (cfg.mssSource === 'Most recent swing' && state.lastPL && state.lastPL.value < c.close) {
      mssLevel = state.lastPL.value;
    } else if (nearSSL !== null) {
      mssLevel = nearSSL;
    }

    if (mssLevel !== null) {
      state.shortSetup = {
        state: 1,
        sweepLevel: c.high,
        mssLevel,
        mssBarIndex: state.lastPL?.barIndex ?? idx,
        fvgTop: null,
        fvgBot: null,
        fvgBarIndex: 0,
        barIndex: idx,
        isTurtleSoup: extSweepUp,
        isUnicorn: false,
      };
    }
  }

  // State 1 → 2: MSS confirmation
  if (state.shortSetup.state === 1 && state.shortSetup.mssLevel !== null) {
    if (c.close < state.shortSetup.mssLevel - currentATR * cfg.mssMargin && dispDnRecent) {
      state.shortSetup.state = 2;
      state.mssEvents.push({
        direction: 'SHORT',
        level: state.shortSetup.mssLevel,
        barIndex: idx,
        time: c.time,
        clearance: (state.shortSetup.mssLevel - c.close) / currentATR,
      });
    }
  }

  // State 2 → 3: Bearish FVG forms
  if (state.shortSetup.state === 2 && idx >= 2) {
    const c2 = candles[idx - 2];
    if (c.high < c2.low && (c2.low - c.high) >= currentATR * cfg.fvgMin) {
      state.shortSetup.fvgTop = c2.low;
      state.shortSetup.fvgBot = c.high;
      state.shortSetup.fvgBarIndex = idx;
      state.shortSetup.state = 3;

      // Check for Unicorn
      for (const ob of state.orderBlocks) {
        if (ob.inverted && ob.direction === -1) {
          if (ob.bot <= state.shortSetup.fvgTop! && ob.top >= state.shortSetup.fvgBot!) {
            state.shortSetup.isUnicorn = true;
          }
        }
      }
    }
  }

  // State 3: Entry trigger
  if (state.shortSetup.state === 3 && idx > state.shortSetup.fvgBarIndex) {
    const top = state.shortSetup.fvgTop!;
    const bot = state.shortSetup.fvgBot!;
    const entry = cfg.entryMode === 'Top of FVG' ? bot :
                  cfg.entryMode === 'Bottom of FVG' ? top : (top + bot) / 2;

    const biasOk = !cfg.useBias || bias === 'bearish';
    const pdOk = !cfg.usePD || (dr?.inPremium ?? false);
    const oteOk = !cfg.useOTE || (dr?.inOteShort ?? false);
    const kzOk = !cfg.useKZ || session.inKillzone;
    const uniOk = !cfg.onlyUni || state.shortSetup.isUnicorn;

    if (c.high >= entry && biasOk && pdOk && oteOk && kzOk && uniOk) {
      const sniper = cfg.stopMode === 'Below FVG (sniper)';
      const sl = sniper ? top + currentATR * cfg.stopBuf : state.shortSetup.sweepLevel! + currentATR * cfg.stopBuf;
      const tp = entry - (sl - entry) * cfg.rrTarget;

      const variant: SetupVariant = state.shortSetup.isUnicorn ? 'UNICORN' :
                                    state.shortSetup.isTurtleSoup ? 'TURTLE_SOUP' : 'STANDARD';

      signals.push({
        id: uid(),
        type: 'SHORT',
        variant,
        timeframe: 'M5',
        entry,
        stopLoss: sl,
        takeProfit: tp,
        riskReward: cfg.rrTarget,
        sweepLevel: state.shortSetup.sweepLevel!,
        mssLevel: state.shortSetup.mssLevel!,
        fvgTop: top,
        fvgBot: bot,
        status: 'ACTIVE',
        createdAt: new Date(c.time * 1000),
        notified: false,
      });

      state.shortSetup = createDefaultSetup();
    }
  }
}

// ─── Empty output ────────────────────────────────────────────

function emptyOutput(state: ICTEngineState): EngineOutput {
  return {
    dashboard: {
      bias: 'neutral',
      dealingRange: null,
      session: { current: 'OUTSIDE', inKillzone: false, inLondon: false, inNewYork: false, inAsia: false },
      nearBSL: null,
      nearSSL: null,
      longSetup: createDefaultSetup(),
      shortSetup: createDefaultSetup(),
    },
    fvgZones: [],
    orderBlocks: [],
    liquidityLevels: [],
    sweepEvents: [],
    mssEvents: [],
    signals: [],
    mtfScanner: [],
  };
}

// ═══════════════════════════════════════════════════════════════
//  MTF Scanner — run the engine on multiple timeframes
// ═══════════════════════════════════════════════════════════════

export interface MTFEngineStates {
  M1: ICTEngineState;
  M5: ICTEngineState;
  M15: ICTEngineState;
  H1: ICTEngineState;
  H4: ICTEngineState;
}

export function createMTFStates(): MTFEngineStates {
  return {
    M1: createInitialState(),
    M5: createInitialState(),
    M15: createInitialState(),
    H1: createInitialState(),
    H4: createInitialState(),
  };
}

export function runMTFScanner(
  candlesByTF: Record<string, Candle[]>,
  states: MTFEngineStates,
  config: ICTEngineConfig = DEFAULT_CONFIG
): MTFScannerRow[] {
  const tfs: Array<{ key: keyof MTFEngineStates; label: string }> = [
    { key: 'M1', label: 'M1' },
    { key: 'M5', label: 'M5' },
    { key: 'M15', label: 'M15' },
    { key: 'H1', label: 'H1' },
    { key: 'H4', label: 'H4' },
  ];

  const rows: MTFScannerRow[] = [];

  for (const { key, label } of tfs) {
    const candles = candlesByTF[key];
    if (!candles || candles.length < config.swingLen * 2 + 5) {
      rows.push({
        timeframe: key,
        longState: 0,
        shortState: 0,
        longEntry: null,
        shortEntry: null,
      });
      continue;
    }

    const output = processCandles(candles, states[key], config);

    // Override timeframe on any signals
    for (const sig of output.signals) {
      sig.timeframe = key;
    }

    const ls = output.dashboard.longSetup;
    const ss = output.dashboard.shortSetup;

    rows.push({
      timeframe: key,
      longState: ls.state,
      shortState: ss.state,
      longEntry: ls.state === 3 && ls.fvgTop && ls.fvgBot ? (ls.fvgTop + ls.fvgBot) / 2 : null,
      shortEntry: ss.state === 3 && ss.fvgTop && ss.fvgBot ? (ss.fvgTop + ss.fvgBot) / 2 : null,
    });
  }

  return rows;
}
