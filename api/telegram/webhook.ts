import type { VercelRequest, VercelResponse } from "@vercel/node";

type TelegramMessage = {
  chat?: { id?: number };
  text?: string;
};

type TelegramCallbackQuery = {
  id: string;
  data?: string;
  message?: TelegramMessage;
};

type TelegramUpdate = {
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
};

const inlineKeyboard = {
  inline_keyboard: [
    [{ text: "🎂 Все дни рождения", callback_data: "birthdays" }],
    [{ text: "📅 Ближайшие дни рождения", callback_data: "upcoming" }],
    [{ text: "❓ Помощь", callback_data: "help" }]
  ]
};

async function telegramRequest(token: string, method: string, payload: Record<string, unknown>) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const result = await response.json() as { ok?: boolean; description?: string };
  if (!response.ok || !result.ok) {
    throw new Error(result.description || `Telegram ${method} failed.`);
  }
}

async function sendMessage(token: string, chatId: number, text: string) {
  await telegramRequest(token, "sendMessage", {
    chat_id: chatId,
    text,
    reply_markup: inlineKeyboard
  });
}

const replies: Record<string, string> = {
  help: "❓ Помощь\n\n🎂 Все дни рождения — список можно посмотреть на сайте Birthday Reminder.\n\n📅 Ближайшие дни рождения — ближайшие даты также доступны на сайте.\n\nВажно: записи сейчас хранятся только в localStorage браузера, поэтому бот не может прочитать их напрямую.",
  birthdays: "🎂 Все дни рождения\n\nЗаписи пока хранятся только в localStorage вашего браузера. Telegram-бот не может прочитать их напрямую. Откройте сайт Birthday Reminder в том браузере, где вы добавляли записи.",
  upcoming: "📅 Ближайшие дни рождения\n\nЧтобы увидеть ближайшие даты, откройте сайт Birthday Reminder в браузере, где сохранены ваши записи. Сейчас бот не имеет доступа к localStorage и не может рассчитать ближайшие даты."
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).send("Method not allowed.");
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token || !webhookSecret) {
    return res.status(500).send("Telegram webhook is not configured.");
  }

  const receivedSecret = req.headers["x-telegram-bot-api-secret-token"];
  if (receivedSecret !== webhookSecret) {
    return res.status(401).send("Unauthorized.");
  }

  const update = req.body as TelegramUpdate;

  try {
    if (update?.callback_query) {
      const callback = update.callback_query;
      const chatId = callback.message?.chat?.id;
      const data = callback.data;

      await telegramRequest(token, "answerCallbackQuery", {
        callback_query_id: callback.id
      });

      if (chatId && data && replies[data]) {
        await sendMessage(token, chatId, replies[data]);
      }
      return res.status(200).json({ ok: true });
    }

    const message = update?.message;
    const chatId = message?.chat?.id;
    const text = message?.text?.trim().toLowerCase();

    if (!chatId || !text) {
      return res.status(200).json({ ok: true });
    }

    if (text === "/start") {
      await sendMessage(
        token,
        chatId,
        "Привет! 👋\nЯ — Birthday Reminder. Выбери действие с помощью кнопок ниже. 💛\n\nВажно: сейчас дни рождения хранятся только в localStorage вашего браузера, поэтому бот пока не может прочитать список с сайта."
      );
    } else if (text === "/help" || text === "❓ помощь") {
      await sendMessage(token, chatId, replies.help);
    } else if (text === "/birthdays" || text === "🎂 все дни рождения") {
      await sendMessage(token, chatId, replies.birthdays);
    } else if (text === "/upcoming" || text === "📅 ближайшие дни рождения") {
      await sendMessage(token, chatId, replies.upcoming);
    } else {
      await sendMessage(token, chatId, "Выбери действие с помощью кнопок ниже или отправь /start.");
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook reply failed:", error);
    return res.status(200).json({ ok: true });
  }
}
