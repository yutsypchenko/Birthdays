import type { VercelRequest, VercelResponse } from "@vercel/node";

type TelegramMessage = {
  chat?: { id?: number };
  text?: string;
};

type TelegramUpdate = {
  message?: TelegramMessage;
};

const keyboard = {
  keyboard: [
    [{ text: "🎂 Все дни рождения" }],
    [{ text: "📅 Ближайшие дни рождения" }],
    [{ text: "❓ Помощь" }]
  ],
  resize_keyboard: true,
  is_persistent: true
};

async function sendMessage(token: string, chatId: number, text: string, withMenu = true) {
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      ...(withMenu ? { reply_markup: keyboard } : {})
    })
  });

  const result = await response.json() as { ok?: boolean; description?: string };
  if (!response.ok || !result.ok) {
    throw new Error(result.description || "Telegram sendMessage failed.");
  }
}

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
  const message = update?.message;
  const chatId = message?.chat?.id;
  const text = message?.text?.trim();

  if (!chatId || !text) {
    return res.status(200).json({ ok: true });
  }

  let reply: string;
  let showMenu = true;

  switch (text.toLowerCase()) {
    case "/start":
      reply = "Привет! 👋\\nЯ — Birthday Reminder. Здесь доступны три кнопки для работы с календарём. 💛\\n\\nВажно: сейчас дни рождения хранятся только в localStorage вашего браузера, поэтому бот пока не может прочитать список с сайта.";
      break;
    case "/help":
    case "❓ помощь":
      reply = "❓ Помощь\\n\\n🎂 Все дни рождения — откройте список на сайте Birthday Reminder. Бот пока не имеет доступа к localStorage браузера.\\n\\n📅 Ближайшие дни рождения — ближайшие даты также можно посмотреть на сайте.\\n\\n/start — открыть главное меню.";
      break;
    case "🎂 все дни рождения":
    case "/birthdays":
      reply = "🎂 Дни рождения пока хранятся только в localStorage браузера. Telegram-бот не может прочитать их напрямую.\\n\\nОткройте сайт Birthday Reminder в том браузере, где вы добавляли записи, чтобы увидеть полный список.";
      break;
    case "📅 ближайшие дни рождения":
    case "/upcoming":
      reply = "📅 Чтобы увидеть ближайшие дни рождения, откройте сайт Birthday Reminder в браузере, где сохранены ваши записи.\\n\\nСейчас бот не имеет доступа к localStorage, поэтому не может рассчитать ближайшие даты.";
      break;
    default:
      reply = "Не совсем понял запрос. Используйте три кнопки меню ниже или отправьте /start.";
  }

  try {
    await sendMessage(token, chatId, reply, showMenu);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook reply failed:", error);
    return res.status(200).json({ ok: true });
  }
}
