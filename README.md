# Birthday Reminder

A Ukrainian-language birthday calendar built with React, TypeScript and Vite.

## Features
- Add, edit, search and delete birthdays.
- See upcoming birthdays and days remaining.
- Save birthday records in the current browser using localStorage.
- Send a test birthday reminder to Telegram through a server-side Vercel API endpoint.
- Responsive layout.

## Local development
1. Install dependencies: `npm install`.
2. Run `npm run dev`.

Birthday records are stored only in the browser where they are entered. They are not synchronized between devices and are not available to server-side scheduled jobs. Clearing browser storage will remove the saved list.

## Vercel environment variables
Set these in Vercel Project Settings → Environment Variables:

- `TELEGRAM_BOT_TOKEN` — Telegram bot token. Never add a `VITE_` prefix.
- `TELEGRAM_CHAT_ID` — destination chat ID. Open the bot in Telegram and press Start before testing.

The **Send test to Telegram** button sends a sample message through `/api/telegram/test`. The Telegram token is read only by the server and is not exposed to the browser.

## Not enabled yet
Automatic birthday reminders are currently disabled because birthday data is stored in browser localStorage and cannot be read by Vercel Cron. To enable automatic scheduled reminders later, the app will need a shared server-accessible database or another persistent storage service.
