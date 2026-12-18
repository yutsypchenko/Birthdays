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

The **Send test to Telegram** button sends a sample message through `/api/telegram/test`. The Telegram token is read only by the server and is not exposed to the browser.\n\n## Telegram bot menu\nThe webhook endpoint `/api/telegram/webhook` provides three reply-keyboard buttons: **🎂 Все дни рождения**, **📅 Ближайшие дни рождения**, and **❓ Помощь**. It also handles `/start`, `/help`, `/birthdays`, and `/upcoming`. Because birthday records remain in browser `localStorage`, the bot clearly explains that it cannot read the browser list yet.\n\nTo enable the menu:\n1. Add `TELEGRAM_WEBHOOK_SECRET` in Vercel Environment Variables. Use a random string of 32+ characters containing only letters, numbers, `_` or `-`. Keep `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` as already configured.\n2. Redeploy the project.\n3. Set the webhook by opening this URL in a browser, replacing the placeholders with your bot token, deployed site domain, and the exact webhook secret: `https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://<YOUR-VERCEL-DOMAIN>/api/telegram/webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>`\n4. A successful response should contain `"ok":true` and `"result":true`. Then open the bot in Telegram and send `/start`. The three buttons will appear below the chat input.\n5. Optionally, open BotFather, send `/setcommands`, choose your bot, and register: `start - Главное меню`, `help - Помощь`, `birthdays - Все дни рождения`, `upcoming - Ближайшие дни рождения`. These are optional slash-command shortcuts; the three main buttons are supplied by the webhook keyboard.\n\nDo not share the webhook URL while it contains the bot token or secret. If you change the webhook secret, update the Vercel variable, redeploy, and run `setWebhook` again with the new secret.

## Not enabled yet
Automatic birthday reminders are currently disabled because birthday data is stored in browser localStorage and cannot be read by Vercel Cron. To enable automatic scheduled reminders later, the app will need a shared server-accessible database or another persistent storage service.
