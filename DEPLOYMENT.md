# Deploying ICT XAUUSD Signal Provider to Vercel

Deploying this app to Vercel allows you to access your live ICT chart and signals from anywhere (phone, tablet, laptop) or share it with others.

---

## ⚡ Important Architecture Note

Because **MetaTrader 5 (MT5.exe)** requires a Windows machine to run:

1. **Next.js Web App** ➔ Deployed on **Vercel** (global CDN, fast UI)
2. **MT5 Python Bridge** ➔ Runs on your **Local Windows PC** (or a Windows VPS)
3. **Bridge Tunnel** ➔ Exposes `ws://localhost:8765` securely so Vercel can connect via WebSocket.

---

## 🚀 Step 1: Push your project to GitHub

1. Create a new repository on [GitHub](https://github.com/new).
2. Push your code:
```bash
git init
git add .
git commit -m "Initial commit - ICT XAU Signal App"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/ict-xau-signal.git
git push -u origin main
```

---

## 🌐 Step 2: Make your local MT5 Bridge accessible via WebSocket

Since Vercel is in the cloud, it needs to reach your MT5 Python bridge. You can use **ngrok** (free tool) to create a secure tunnel:

1. Download [ngrok](https://ngrok.com/download)
2. Expose your WebSocket port 8765:
```bash
ngrok tcp 8765
```
3. `ngrok` will give you a public URL like `tcp://4.tcp.ngrok.io:12345`.
4. Your WebSocket URL becomes: `wss://4.tcp.ngrok.io:12345`

---

## 🗄️ Step 3: Setup Database (Supabase / Vercel Postgres)

Since Vercel is serverless, use a free cloud database like **Supabase** (Postgres) or **Turso** (Edge SQLite):

1. Create a free project on [Supabase](https://supabase.com).
2. Copy your `DATABASE_URL` connection string from Supabase Settings.
3. In `prisma/schema.prisma`, change datasource provider to `postgresql`:
```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

---

## ☁️ Step 4: Import to Vercel

1. Go to [Vercel Dashboard](https://vercel.com/new) ➔ Click **Add New Project**.
2. Select your `ict-xau-signal` GitHub repository.
3. Add Environment Variables:
   - `NEXT_PUBLIC_MT5_WS_URL`: `wss://4.tcp.ngrok.io:12345` (your ngrok or VPS URL)
   - `DATABASE_URL`: Your Supabase connection string
   - `TELEGRAM_BOT_TOKEN`: `8659051543:AAFp6RPhKinZrm0i61ZrStPIoNY83nvnZe8`
   - `TELEGRAM_CHAT_ID`: `661875994`
4. Click **Deploy**! 🎉
