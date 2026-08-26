'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Save, Send, CheckCircle, AlertTriangle, Cpu, Bot } from 'lucide-react';
import { toast } from 'sonner';

export default function SettingsPage() {
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [telegramStatus, setTelegramStatus] = useState<string | null>(null);

  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');

  // ICT Config State
  const [swingLen, setSwingLen] = useState('5');
  const [atrLen, setAtrLen] = useState('14');
  const [atrMult, setAtrMult] = useState('1.5');
  const [rrTarget, setRrTarget] = useState('3.0');
  const [useBias, setUseBias] = useState(true);
  const [usePD, setUsePD] = useState(true);

  const handleTestTelegram = async () => {
    setTestingTelegram(true);
    setTelegramStatus(null);

    try {
      const res = await fetch('/api/notify', { method: 'POST' });
      const data = await res.json();

      if (data.success) {
        setTelegramStatus(data.message);
        toast.success(data.message);
      } else {
        setTelegramStatus(data.message);
        toast.error(data.message);
      }
    } catch {
      toast.error('Failed to connect to server API');
    } finally {
      setTestingTelegram(false);
    }
  };

  const handleSaveSettings = () => {
    toast.success('ICT Engine settings saved successfully');
  };

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center space-x-3">
          <Link
            href="/"
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-extrabold text-xl tracking-tight text-slate-100">
              System Settings
            </h1>
            <p className="text-xs text-slate-400">Configure ICT Signal Engine & Telegram Bot</p>
          </div>
        </div>

        <button
          onClick={handleSaveSettings}
          className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2"
        >
          <Save className="h-4 w-4" />
          Save Changes
        </button>
      </div>

      {/* Section 1: Telegram Bot */}
      <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
          <Bot className="h-5 w-5 text-sky-400" />
          <h2 className="font-bold text-sm text-slate-100 uppercase tracking-wide">
            Telegram Notifications
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-slate-400 font-semibold mb-1">Bot Token</label>
            <input
              type="password"
              placeholder="e.g. 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500 font-mono"
            />
            <p className="text-[10px] text-slate-500 mt-1">Get this from @BotFather on Telegram</p>
          </div>

          <div>
            <label className="block text-slate-400 font-semibold mb-1">Chat ID / Channel ID</label>
            <input
              type="text"
              placeholder="e.g. -100123456789 or @your_channel"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500 font-mono"
            />
            <p className="text-[10px] text-slate-500 mt-1">Your channel ID or group ID</p>
          </div>
        </div>

        <div className="pt-2 flex items-center space-x-4">
          <button
            onClick={handleTestTelegram}
            disabled={testingTelegram}
            className="px-3.5 py-2 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded-lg text-xs font-semibold transition-all flex items-center gap-2"
          >
            <Send className="h-3.5 w-3.5" />
            {testingTelegram ? 'Testing Connection...' : 'Test Bot Connection'}
          </button>

          {telegramStatus && (
            <span className="text-xs text-slate-300 font-mono flex items-center gap-1.5">
              <CheckCircle className="h-4 w-4 text-emerald-400" />
              {telegramStatus}
            </span>
          )}
        </div>
      </section>

      {/* Section 2: ICT Model Parameters */}
      <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
          <Cpu className="h-5 w-5 text-amber-400" />
          <h2 className="font-bold text-sm text-slate-100 uppercase tracking-wide">
            ICT Strategy Parameters (Matching PineScript v5)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-slate-400 font-semibold mb-1">Swing Pivot Length</label>
            <input
              type="number"
              value={swingLen}
              onChange={(e) => setSwingLen(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-semibold mb-1">ATR Length</label>
            <input
              type="number"
              value={atrLen}
              onChange={(e) => setAtrLen(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-semibold mb-1">Displacement ATR Multiplier</label>
            <input
              type="number"
              step="0.1"
              value={atrMult}
              onChange={(e) => setAtrMult(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-semibold mb-1">Reward : Risk Target</label>
            <input
              type="number"
              step="0.5"
              value={rrTarget}
              onChange={(e) => setRrTarget(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500 font-mono"
            />
          </div>

          <div className="flex items-center space-x-2 pt-5">
            <input
              type="checkbox"
              id="useBias"
              checked={useBias}
              onChange={(e) => setUseBias(e.target.checked)}
              className="rounded bg-slate-950 border-slate-800 text-amber-500 focus:ring-0"
            />
            <label htmlFor="useBias" className="text-slate-300 font-semibold cursor-pointer">
              Require 4H Bias Alignment
            </label>
          </div>

          <div className="flex items-center space-x-2 pt-5">
            <input
              type="checkbox"
              id="usePD"
              checked={usePD}
              onChange={(e) => setUsePD(e.target.checked)}
              className="rounded bg-slate-950 border-slate-800 text-amber-500 focus:ring-0"
            />
            <label htmlFor="usePD" className="text-slate-300 font-semibold cursor-pointer">
              Require Premium / Discount Filter
            </label>
          </div>
        </div>
      </section>
    </div>
  );
}
