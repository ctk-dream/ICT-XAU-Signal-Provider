import { NextResponse } from 'next/server';
import { testConnection } from '@/lib/telegram';

export async function POST() {
  try {
    const result = await testConnection();
    if (result.ok) {
      return NextResponse.json({ success: true, message: `Connected to Telegram bot: @${result.botName}` });
    }
    return NextResponse.json({ success: false, message: 'Telegram bot connection test failed. Check TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Error testing connection' }, { status: 500 });
  }
}
