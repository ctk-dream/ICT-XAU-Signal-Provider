#!/usr/bin/env python3
"""
MT5 WebSocket Bridge — streams candle + tick data from MetaTrader 5
to all connected WebSocket clients (Next.js app).

Usage:
    python mt5_bridge.py [SYMBOL]

Example:
    python mt5_bridge.py XAUUSDm
"""

import os
import sys
import asyncio
import json
import logging
import time
from typing import Any

import MetaTrader5 as mt5
import websockets

# ─── Configuration ───────────────────────────────────────────
HOST = os.getenv("MT5_WS_HOST", "localhost")
PORT = int(os.getenv("MT5_WS_PORT", "8765"))

# Allow symbol override via CLI argument or env var (default: XAUUSDm)
SYMBOL = sys.argv[1] if len(sys.argv) > 1 else os.getenv("MT5_SYMBOL", "XAUUSDm")

TIMEFRAMES = {
    "M1":  mt5.TIMEFRAME_M1,
    "M5":  mt5.TIMEFRAME_M5,
    "M15": mt5.TIMEFRAME_M15,
    "H1":  mt5.TIMEFRAME_H1,
    "H4":  mt5.TIMEFRAME_H4,
}

HISTORY_BARS = 500
TICK_INTERVAL = 0.25        # 250ms tick updates
CANDLE_INTERVAL = 1.0       # 1s candle checks

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger("mt5-bridge")

# ─── State ───────────────────────────────────────────────────
clients: set = set()
last_candle_time: dict[str, int] = {}   # per-timeframe


def init_mt5() -> bool:
    """Initialize MT5 connection and select the symbol."""
    if not mt5.initialize():
        log.error(f"MT5 initialize() failed: {mt5.last_error()}")
        return False

    info = mt5.terminal_info()
    if info is None:
        log.error("Cannot get terminal info")
        return False

    log.info(f"MT5 connected: {info.name} build {info.build}")

    # Check if requested symbol exists
    sym = mt5.symbol_info(SYMBOL)
    if sym is None:
        log.error(f"Symbol '{SYMBOL}' not found in MT5 Market Watch.")
        # Try finding symbols matching gold
        all_syms = mt5.symbols_get()
        if all_syms:
            gold_syms = [s.name for s in all_syms if "XAU" in s.name or "GOLD" in s.name]
            if gold_syms:
                log.info(f"Available Gold symbols in your MT5: {', '.join(gold_syms)}")
        return False

    if not sym.visible:
        mt5.symbol_select(SYMBOL, True)

    log.info(f"Symbol '{SYMBOL}' ready — Spread: {sym.spread}, Digits: {sym.digits}")
    return True


def candle_to_dict(rate) -> dict:
    """Convert MT5 rate (numpy struct) to JSON-serializable dict."""
    return {
        "time": int(rate["time"]),
        "open": float(rate["open"]),
        "high": float(rate["high"]),
        "low":  float(rate["low"]),
        "close": float(rate["close"]),
        "volume": float(rate["tick_volume"]),
    }


async def send_history(ws: Any):
    """Send historical candles for all timeframes to a newly connected client."""
    for tf_name, tf_val in TIMEFRAMES.items():
        rates = mt5.copy_rates_from_pos(SYMBOL, tf_val, 0, HISTORY_BARS)
        if rates is None or len(rates) == 0:
            log.warning(f"No history for {tf_name}")
            continue

        candles = [candle_to_dict(r) for r in rates]
        msg = json.dumps({
            "type": "history",
            "timeframe": tf_name,
            "symbol": SYMBOL,
            "candles": candles,
        })
        await ws.send(msg)
        log.info(f"Sent {len(candles)} {tf_name} candles to client")

        last_candle_time[tf_name] = int(rates[-1]["time"])


async def broadcast(message: str):
    """Broadcast a message to all connected clients."""
    if not clients:
        return
    dead = set()
    for ws in clients:
        try:
            await ws.send(message)
        except Exception:
            dead.add(ws)
    clients.difference_update(dead)


async def poll_candles():
    """Poll MT5 for new candles across all timeframes."""
    while True:
        try:
            for tf_name, tf_val in TIMEFRAMES.items():
                rates = mt5.copy_rates_from_pos(SYMBOL, tf_val, 0, 3)
                if rates is None or len(rates) == 0:
                    continue

                latest = rates[-1]
                latest_time = int(latest["time"])
                prev_time = last_candle_time.get(tf_name, 0)

                if latest_time > prev_time:
                    if prev_time > 0 and len(rates) >= 2:
                        completed = rates[-2]
                        msg = json.dumps({
                            "type": "candle_closed",
                            "timeframe": tf_name,
                            "symbol": SYMBOL,
                            "data": candle_to_dict(completed),
                        })
                        await broadcast(msg)

                    last_candle_time[tf_name] = latest_time

                msg = json.dumps({
                    "type": "candle_update",
                    "timeframe": tf_name,
                    "symbol": SYMBOL,
                    "data": candle_to_dict(latest),
                })
                await broadcast(msg)

        except Exception as e:
            log.error(f"Candle poll error: {e}")

        await asyncio.sleep(CANDLE_INTERVAL)


async def poll_ticks():
    """Poll MT5 for the latest tick (bid/ask)."""
    while True:
        try:
            tick = mt5.symbol_info_tick(SYMBOL)
            if tick is not None:
                msg = json.dumps({
                    "type": "tick",
                    "symbol": SYMBOL,
                    "bid": float(tick.bid),
                    "ask": float(tick.ask),
                    "last": float(tick.last) if tick.last > 0 else float(tick.bid),
                    "volume": float(tick.volume),
                    "time": int(tick.time),
                    "time_msc": int(tick.time_msc),
                })
                await broadcast(msg)
        except Exception as e:
            log.error(f"Tick poll error: {e}")

        await asyncio.sleep(TICK_INTERVAL)


async def handle_client(ws: Any):
    """Handle a new WebSocket client connection."""
    clients.add(ws)
    remote = getattr(ws, 'remote_address', 'client')
    log.info(f"Client connected: {remote} (total: {len(clients)})")

    try:
        await ws.send(json.dumps({
            "type": "connected",
            "symbol": SYMBOL,
            "timeframes": list(TIMEFRAMES.keys()),
            "server_time": int(time.time()),
        }))

        await send_history(ws)

        async for message in ws:
            try:
                data = json.loads(message)
                cmd = data.get("type", "")

                if cmd == "ping":
                    await ws.send(json.dumps({"type": "pong"}))

                elif cmd == "request_history":
                    tf = data.get("timeframe", "M5")
                    count = min(data.get("count", HISTORY_BARS), 2000)
                    tf_val = TIMEFRAMES.get(tf)
                    if tf_val is not None:
                        rates = mt5.copy_rates_from_pos(SYMBOL, tf_val, 0, count)
                        if rates is not None:
                            candles = [candle_to_dict(r) for r in rates]
                            await ws.send(json.dumps({
                                "type": "history",
                                "timeframe": tf,
                                "symbol": SYMBOL,
                                "candles": candles,
                            }))

            except json.JSONDecodeError:
                pass

    except Exception:
        pass
    finally:
        clients.discard(ws)
        log.info(f"Client disconnected: {remote} (remaining: {len(clients)})")


async def main():
    """Start the WebSocket bridge server."""
    log.info(f"Target Symbol: {SYMBOL}")
    if not init_mt5():
        log.error("Failed to initialize MT5. Exiting.")
        return

    log.info(f"Starting WebSocket server on ws://{HOST}:{PORT}")

    candle_task = asyncio.create_task(poll_candles())
    tick_task = asyncio.create_task(poll_ticks())

    try:
        async with websockets.serve(handle_client, HOST, PORT):
            log.info(f"Bridge running — streaming '{SYMBOL}' on ws://{HOST}:{PORT}")
            log.info("Press Ctrl+C to stop")
            await asyncio.Future()
    except asyncio.CancelledError:
        pass
    finally:
        candle_task.cancel()
        tick_task.cancel()
        mt5.shutdown()
        log.info("MT5 shutdown complete")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        log.info("Bridge stopped by user")
