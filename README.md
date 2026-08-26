# ICT XAUUSD Signal Provider with Live MT5 Chart

A real-time ICT (Inner Circle Trader) signal provider for **XAUUSD (Gold)** with a live TradingView-style chart, built with **Next.js 15**, **shadcn/ui**, **Lightweight Charts**, **Prisma + SQLite**, and a **Python MetaTrader 5 WebSocket bridge**.

---

## 🚀 Quick Start Guide

### Step 1: Install Python Dependencies & Start MT5 Bridge

Make sure **MetaTrader 5 (MT5.exe)** is running on your machine and logged in with **XAUUSD** available in Market Watch.

Open a terminal in `bridge/` and run:

```bash
cd bridge
pip install -r requirements.txt
python mt5_bridge.py XAUUSDm
```

> **Note:** The bridge starts a WebSocket server at `ws://localhost:8765` and streams live XAUUSD tick and candle data across M1, M5, M15, H1, and H4 timeframes.

---

### Step 2: Start the Next.js Web App

In the project root directory, run:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## ⚙️ Telegram Notifications Setup

Your Telegram Bot configuration is saved in `.env`:
- **TELEGRAM_BOT_TOKEN**: `8659051543:AAFp6RPhKinZrm0i61ZrStPIoNY83nvnZe8`
- **TELEGRAM_CHAT_ID**: `661875994`

Whenever the ICT Engine detects an armed signal (LONG or SHORT with FVG + MSS + Sweep), an instant alert will be posted to Telegram.

You can test the Telegram connection at any time by navigating to the **Settings** page (`/settings`) in the app.

---

## 📊 Features & Architecture

- **Live Chart**: TradingView Lightweight Charts with real-time MT5 tick updates & timeframe switching (M1, M5, M15, H1, H4).
- **ICT Engine**: Full port of PineScript ICT Model v5:
  - **Structure**: 4H Swing Bias + 1H Dealing Range (Premium/Discount/OTE).
  - **Displacement**: ATR-based displacement candle detection.
  - **Liquidity Sweeps**: BSL/SSL internal sweeps, PDH/PDL & Asia session external sweeps.
  - **PD Arrays**: Fair Value Gaps (FVG) → IFVG inversion, Order Blocks (OB) → Breaker inversion.
  - **Setups**: Bullish & Bearish 3-state sequences (Swept → MSS → Armed FVG Entry), including **Unicorn** and **Turtle Soup** setups.
- **MTF Setup Scanner**: Real-time multi-timeframe state tracker.
- **Prisma + SQLite**: Automatic persistence of all signals with entry, SL, TP, R:R, and P&L tracking.
