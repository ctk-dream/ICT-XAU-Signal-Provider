// ═══════════════════════════════════════════════════════════════
//  Telegram Bot — sends ICT signal alerts to a Telegram channel
// ═══════════════════════════════════════════════════════════════

import type { Signal } from './ict-types';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const CHAT_ID = process.env.TELEGRAM_CHAT_ID || '';

const TELEGRAM_API = `https://api.telegram.org/bot${BOT_TOKEN}`;

interface TelegramResponse {
  ok: boolean;
  description?: string;
}

/**
 * Send a formatted signal alert to Telegram.
 */
export async function sendSignalAlert(signal: Signal): Promise<boolean> {
  if (!BOT_TOKEN || !CHAT_ID) {
    console.warn('[Telegram] Bot token or chat ID not configured in environment');
    return false;
  }

  const message = formatSignalMessage(signal);

  try {
    const res = await fetch(`${TELEGRAM_API}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: message,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });

    const data: TelegramResponse = await res.json();

    if (!data.ok) {
      console.error('[Telegram] Send failed:', data.description);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[Telegram] Error:', error);
    return false;
  }
}

/**
 * Send a status update for an existing signal (TP hit, SL hit, etc.)
 */
export async function sendStatusUpdate(signal: Signal): Promise<boolean> {
  if (!BOT_TOKEN || !CHAT_ID) return false;

  const emoji = signal.status === 'HIT_TP' ? '✅' : signal.status === 'HIT_SL' ? '❌' : '⚠️';
  const message = `${emoji} <b>${signal.type} ${signal.variant}</b> — ${signal.status}\n` +
    `Entry: ${signal.entry.toFixed(2)} | P&L: ${signal.pnlPips ? signal.pnlPips.toFixed(1) : 'N/A'} pips`;

  try {
    const res = await fetch(`${TELEGRAM_API}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: message,
        parse_mode: 'HTML',
      }),
    });
    const data: TelegramResponse = await res.json();
    return data.ok;
  } catch {
    return false;
  }
}

/**
 * Format a signal into a rich Telegram message.
 */
function formatSignalMessage(signal: Signal): string {
  const isLong = signal.type === 'LONG';
  const arrow = isLong ? '🟢' : '🔴';
  const dir = isLong ? '📈 LONG' : '📉 SHORT';

  let variantBadge = '';
  if (signal.variant === 'UNICORN') variantBadge = ' 🦄 UNICORN';
  else if (signal.variant === 'TURTLE_SOUP') variantBadge = ' 🐢 TURTLE SOUP';

  const time = new Date(signal.createdAt).toLocaleString('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return [
    `${arrow} <b>${dir} XAUUSD${variantBadge}</b>`,
    `━━━━━━━━━━━━━━━━━━`,
    `📍 <b>Entry:</b> ${signal.entry.toFixed(2)}`,
    `🛑 <b>SL:</b> ${signal.stopLoss.toFixed(2)}`,
    `🎯 <b>TP:</b> ${signal.takeProfit.toFixed(2)}`,
    `📊 <b>R:R:</b> 1:${signal.riskReward.toFixed(1)}`,
    `⏱ <b>TF:</b> ${signal.timeframe}`,
    ``,
    `📐 <b>FVG:</b> ${signal.fvgBot.toFixed(2)} — ${signal.fvgTop.toFixed(2)}`,
    `🔍 <b>Sweep:</b> ${signal.sweepLevel.toFixed(2)}`,
    `📏 <b>MSS:</b> ${signal.mssLevel.toFixed(2)}`,
    ``,
    `🕐 ${time} ET`,
    `<i>#ICT #XAUUSD #${signal.type} #${signal.timeframe}</i>`,
  ].join('\n');
}

/**
 * Test the Telegram bot connection.
 */
export async function testConnection(): Promise<{ ok: boolean; botName?: string }> {
  if (!BOT_TOKEN) return { ok: false };

  try {
    const res = await fetch(`${TELEGRAM_API}/getMe`);
    const data = await res.json();
    if (data.ok) {
      return { ok: true, botName: data.result.username };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}
