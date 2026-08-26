// ═══════════════════════════════════════════════════════════════
//  ICT Engine Types — TypeScript type definitions for the
//  ICT (Inner Circle Trader) signal model.
// ═══════════════════════════════════════════════════════════════

// ─── Candle / Price Data ─────────────────────────────────────

export interface Candle {
  time: number;   // Unix timestamp (seconds)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Tick {
  bid: number;
  ask: number;
  last: number;
  volume: number;
  time: number;
  time_msc: number;
}

// ─── ICT Concepts ────────────────────────────────────────────

export type Bias = 'bullish' | 'bearish' | 'neutral';
export type SetupState = 0 | 1 | 2 | 3; // idle | swept | mss | armed
export type SignalDirection = 'LONG' | 'SHORT';
export type SetupVariant = 'STANDARD' | 'UNICORN' | 'TURTLE_SOUP';
export type SignalStatus = 'ACTIVE' | 'HIT_TP' | 'HIT_SL' | 'EXPIRED' | 'CANCELLED';

export type Timeframe = 'M1' | 'M5' | 'M15' | 'H1' | 'H4';

export type DisplayMode = 'Clean' | 'Full';
export type EntryMode = 'Top of FVG' | 'CE (50% of FVG)' | 'Bottom of FVG';
export type StopMode = 'Below sweep (safe)' | 'Below FVG (sniper)';
export type MSSSource = 'Most recent swing' | 'Nearest swing above/below';

// ─── Zone / Overlay Types ────────────────────────────────────

export interface FVGZone {
  id: string;
  top: number;
  bot: number;
  direction: 1 | -1;      // 1 = bullish, -1 = bearish
  inverted: boolean;       // true = IFVG
  barIndex: number;        // bar when created
  startTime: number;       // timestamp of creation
}

export interface OrderBlock {
  id: string;
  top: number;
  bot: number;
  direction: 1 | -1;
  inverted: boolean;       // true = Breaker
  barIndex: number;
  startTime: number;
}

export interface LiquidityLevel {
  id: string;
  level: number;
  type: 'BSL' | 'SSL';    // Buy-side / Sell-side
  barIndex: number;
  startTime: number;
}

export interface SweepEvent {
  type: 'BSL' | 'SSL' | 'PDH' | 'PDL' | 'ASIA_H' | 'ASIA_L';
  level: number;
  barIndex: number;
  time: number;
}

export interface MSSEvent {
  direction: SignalDirection;
  level: number;
  barIndex: number;
  time: number;
  clearance: number;  // how far past the level (in ATR units)
}

// ─── Signal ──────────────────────────────────────────────────

export interface Signal {
  id: string;
  type: SignalDirection;
  variant: SetupVariant;
  timeframe: Timeframe;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  riskReward: number;
  sweepLevel: number;
  mssLevel: number;
  fvgTop: number;
  fvgBot: number;
  status: SignalStatus;
  pnlPips?: number;
  createdAt: Date;
  updatedAt?: Date;
  closedAt?: Date;
  notified: boolean;
}

// ─── Dealing Range / Premium-Discount ────────────────────────

export interface DealingRange {
  high: number;
  low: number;
  size: number;
  equilibrium: number;
  pdPercent: number;          // 0-100
  inDiscount: boolean;
  inPremium: boolean;
  oteLongTop: number;
  oteLongBot: number;
  oteShortTop: number;
  oteShortBot: number;
  inOteLong: boolean;
  inOteShort: boolean;
}

// ─── Session / Killzone ──────────────────────────────────────

export type SessionName = 'LONDON' | 'NEW_YORK' | 'ASIA' | 'OUTSIDE';

export interface SessionInfo {
  current: SessionName;
  inKillzone: boolean;
  inLondon: boolean;
  inNewYork: boolean;
  inAsia: boolean;
}

// ─── Setup Sequence State ────────────────────────────────────

export interface SetupSequence {
  state: SetupState;
  sweepLevel: number | null;
  mssLevel: number | null;
  mssBarIndex: number;
  fvgTop: number | null;
  fvgBot: number | null;
  fvgBarIndex: number;
  barIndex: number;           // bar when sequence started
  isTurtleSoup: boolean;
  isUnicorn: boolean;
}

// ─── Dashboard State ─────────────────────────────────────────

export interface DashboardState {
  bias: Bias;
  dealingRange: DealingRange | null;
  session: SessionInfo;
  nearBSL: number | null;     // nearest buy-side liquidity above
  nearSSL: number | null;     // nearest sell-side liquidity below
  longSetup: SetupSequence;
  shortSetup: SetupSequence;
}

// ─── MTF Scanner ─────────────────────────────────────────────

export interface MTFScannerRow {
  timeframe: Timeframe;
  longState: SetupState;
  shortState: SetupState;
  longEntry: number | null;   // CE of armed FVG
  shortEntry: number | null;
}

export type MTFScannerData = MTFScannerRow[];

// ─── Engine Configuration ────────────────────────────────────

export interface ICTEngineConfig {
  // Structure
  swingLen: number;            // default: 5
  rangeLook: number;           // default: 30
  maxRangeATR: number;         // default: 8.0

  // Displacement
  atrLen: number;              // default: 14
  atrMult: number;             // default: 1.5
  bodyRatio: number;           // default: 0.5
  mssWindow: number;           // default: 3
  mssMargin: number;           // default: 0.10
  mssSource: MSSSource;        // default: 'Most recent swing'

  // Filters
  useBias: boolean;            // default: true
  usePD: boolean;              // default: true
  useOTE: boolean;             // default: false
  useKZ: boolean;              // default: false
  maxWait: number;             // default: 30

  // Entry
  entryMode: EntryMode;        // default: 'CE (50% of FVG)'
  stopMode: StopMode;          // default: 'Below sweep (safe)'
  rrTarget: number;            // default: 3.0
  stopBuf: number;             // default: 0.15
  onlyUni: boolean;            // default: false

  // PD Arrays
  showFVG: boolean;
  showIFVG: boolean;
  fvgMin: number;              // default: 0.3
  maxFvg: number;              // default: 4
  showOB: boolean;
  showBRK: boolean;
  maxOb: number;               // default: 3

  // Liquidity
  maxLiq: number;              // default: 5
  eqTol: number;               // default: 0.15

  // Display
  zoneDist: number;            // default: 4.0
  zoneAge: number;             // default: 60
}

export const DEFAULT_CONFIG: ICTEngineConfig = {
  swingLen: 5,
  rangeLook: 30,
  maxRangeATR: 8.0,
  atrLen: 14,
  atrMult: 1.5,
  bodyRatio: 0.5,
  mssWindow: 3,
  mssMargin: 0.10,
  mssSource: 'Most recent swing',
  useBias: true,
  usePD: true,
  useOTE: false,
  useKZ: false,
  maxWait: 30,
  entryMode: 'CE (50% of FVG)',
  stopMode: 'Below sweep (safe)',
  rrTarget: 3.0,
  stopBuf: 0.15,
  onlyUni: false,
  showFVG: true,
  showIFVG: true,
  fvgMin: 0.3,
  maxFvg: 4,
  showOB: true,
  showBRK: true,
  maxOb: 3,
  maxLiq: 5,
  eqTol: 0.15,
  zoneDist: 4.0,
  zoneAge: 60,
};

// ─── Engine Output ───────────────────────────────────────────

export interface EngineOutput {
  dashboard: DashboardState;
  fvgZones: FVGZone[];
  orderBlocks: OrderBlock[];
  liquidityLevels: LiquidityLevel[];
  sweepEvents: SweepEvent[];
  mssEvents: MSSEvent[];
  signals: Signal[];
  mtfScanner: MTFScannerData;
}

// ─── WebSocket Messages ──────────────────────────────────────

export interface WSConnectedMessage {
  type: 'connected';
  symbol: string;
  timeframes: string[];
  server_time: number;
}

export interface WSHistoryMessage {
  type: 'history';
  timeframe: string;
  symbol: string;
  candles: Candle[];
}

export interface WSCandleUpdateMessage {
  type: 'candle_update';
  timeframe: string;
  symbol: string;
  data: Candle;
}

export interface WSCandleClosedMessage {
  type: 'candle_closed';
  timeframe: string;
  symbol: string;
  data: Candle;
}

export interface WSTickMessage {
  type: 'tick';
  symbol: string;
  bid: number;
  ask: number;
  last: number;
  volume: number;
  time: number;
  time_msc: number;
}

export type WSMessage =
  | WSConnectedMessage
  | WSHistoryMessage
  | WSCandleUpdateMessage
  | WSCandleClosedMessage
  | WSTickMessage;
