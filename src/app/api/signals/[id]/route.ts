import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sendStatusUpdate } from '@/lib/telegram';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { status, pnlPips } = body;

    const updated = await db.signal.update({
      where: { id },
      data: {
        status,
        pnlPips,
        closedAt: ['HIT_TP', 'HIT_SL', 'CANCELLED'].includes(status) ? new Date() : undefined,
      },
    });

    // Notify status change to Telegram
    try {
      await sendStatusUpdate(updated as any);
    } catch {}

    return NextResponse.json({ signal: updated });
  } catch (error) {
    console.error('[API Signal PATCH]', error);
    return NextResponse.json({ error: 'Failed to update signal' }, { status: 500 });
  }
}
