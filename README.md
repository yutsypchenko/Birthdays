# Birthday Reminder

A Ukrainian-language birthday calendar built with React, TypeScript, Vite, Firebase Realtime Database and Vercel Cron.

## Features
- Add, edit, search and delete birthdays.
- See upcoming birthdays and days remaining.
- Store birthday records in Firebase Realtime Database.
- Send one Telegram reminder per birthday per year using a daily Vercel Cron job.
- Responsive layout.

## Local development
1. Install dependencies: `npm install`.
2. Create a `.env.local` file with the frontend Firebase values:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_DATABASE_URL`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
3. Run `npm run dev`.

If Firebase frontend variables are not configured, the app uses browser localStorage for a local preview. Local data is not available to the scheduled Telegram job.

## Vercel environment variables
Set these in Vercel Project Settings → Environment Variables:

### Frontend
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_DATABASE_URL`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

### Server-only
- `TELEGRAM_BOT_TOKEN` — Telegram bot token. Never use a `VITE_` prefix.
- `TELEGRAM_CHAT_ID` — destination chat ID. Start the bot/chat first so Telegram can deliver messages.
- `FIREBASE_DATABASE_URL` — Firebase Realtime Database URL.
- `FIREBASE_SERVICE_ACCOUNT_JSON` — complete Firebase service-account JSON for the Firebase Admin SDK.
- `CRON_SECRET` — optional secret to protect the cron endpoint. If set, Vercel Cron must send it as a Bearer token.

The Telegram job runs daily at 08:00 UTC. Change the cron schedule in `vercel.json` if a different time is needed.

## Important security note
The browser Firebase configuration is not a server secret. Configure Firebase Realtime Database Security Rules deliberately before storing personal birthday data. Do not make the database publicly writable. The Telegram bot token and Firebase service-account JSON must remain server-only environment variables.
