import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sendSignalAlert } from '@/lib/telegram';
import type { Signal } from '@/lib/ict-types';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const status = searchParams.get('status');

    const where: any = {};
    if (status) where.status = status;

    const signals = await db.signal.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return NextResponse.json({ signals });
  } catch (error) {
    console.error('[API Signals GET]', error);
    return NextResponse.json({ error: 'Failed to fetch signals' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body: Signal = await req.json();

    const created = await db.signal.create({
      data: {
        id: body.id,
        type: body.type,
        variant: body.variant,
        timeframe: body.timeframe,
        entry: body.entry,
        stopLoss: body.stopLoss,
        takeProfit: body.takeProfit,
        riskReward: body.riskReward,
        sweepLevel: body.sweepLevel,
        mssLevel: body.mssLevel,
        fvgTop: body.fvgTop,
        fvgBot: body.fvgBot,
        status: body.status || 'ACTIVE',
        createdAt: new Date(body.createdAt),
        notified: false,
      },
    });

    // Send Telegram Notification
    let notified = false;
    try {
      notified = await sendSignalAlert(body);
      if (notified) {
        await db.signal.update({
          where: { id: created.id },
          data: { notified: true },
        });
      }
    } catch (e) {
      console.error('[API Signals POST Telegram]', e);
    }

    return NextResponse.json({ signal: created, notified }, { status: 201 });
  } catch (error) {
    console.error('[API Signals POST]', error);
    return NextResponse.json({ error: 'Failed to create signal' }, { status: 500 });
  }
}
