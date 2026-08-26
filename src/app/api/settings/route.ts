import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const settings = await db.settings.findMany();
    const result: Record<string, string> = {};
    settings.forEach((s: { key: string; value: string }) => {
      result[s.key] = s.value;
    });
    return NextResponse.json({ settings: result });
  } catch (error) {
    return NextResponse.json({ settings: {} });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    for (const [key, value] of Object.entries(body)) {
      await db.settings.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) },
      });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
