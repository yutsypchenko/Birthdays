import type { VercelRequest, VercelResponse } from "@vercel/node";

type TelegramMessage = {
  chat?: { id?: number };
  text?: string;
  reply_to_message?: { text?: string };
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

const createPrompt = "✍️ Напиши, кому предназначено поздравление, с каким событием, кем тебе приходится этот человек и каким должен быть тон (например: душевный, весёлый, нежный или официальный). Можешь добавить личные детали. Я подготовлю персональное сообщение. Ответь на это сообщение.";
const inlineKeyboard = {
  inline_keyboard: [
    [{ text: "🎂 Все дни рождения", callback_data: "birthdays" }],
    [{ text: "📅 Ближайшие дни рождения", callback_data: "upcoming" }],
    [{ text: "💌 Создать сообщение", callback_data: "create_message" }],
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

async function generateGreeting(apiKey: string, userRequest: string) {
  const response = await fetch("https://api-cdn.deploy.com/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "deepseek-ai/deepseek-v4.1-flash",
      messages: [
        {
          role: "system",
          content: "Ты — талантливый автор персональных поздравлений. Напиши оригинальное, искреннее и естественное поздравление на языке запроса пользователя. Учитывай имя, повод, отношения, желаемый тон и личные детали. Не выдумывай факты о человеке. Верни только готовый текст поздравления, без вступления и пояснений. Не используй чрезмерно шаблонные фразы."
        },
        { role: "user", content: userRequest }
      ]
    })
  });

  const responseText = await response.text();
  let result: {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
    message?: string;
  };

  try {
    result = JSON.parse(responseText) as typeof result;
  } catch {
    console.error("Deploy API returned non-JSON response:", {
      status: response.status,
      body: responseText.slice(0, 1000)
    });
    throw new Error(`Deploy API вернул неожиданный ответ (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const details = result.error?.message || result.message || responseText.slice(0, 1000);
    console.error("Deploy API request failed:", {
      status: response.status,
      statusText: response.statusText,
      details
    });
    throw new Error(`Deploy API error (HTTP ${response.status}): ${details}`);
  }

  const greeting = result.choices?.[0]?.message?.content?.trim();
  if (!greeting) {
    console.error("Deploy API response contained no greeting:", responseText.slice(0, 1000));
    throw new Error("Deploy API вернул пустой ответ или неожиданный формат.");
  }
  return greeting;
}

const replies: Record<string, string> = {
  help: "❓ Помощь\n\n🎂 Все дни рождения — демонстрационный список.\n📅 Ближайшие дни рождения — демонстрационные даты.\n💌 Создать сообщение — AI подготовит персональное поздравление по твоему описанию.\n\nДанные списка пока демонстрационные и не связаны с календарём на сайте.",
  birthdays: "🎂 Все дни рождения\n\n🧁 ДЕМО-СПИСОК (тестовые данные)\n\n👩 Анна — 22 декабря\n👨 Максим — 5 января\n👩 Мария — 14 марта\n👨 Илья — 2 августа\n\nЭто пример ответа. Реальные записи с сайта пока не подключены.",
  upcoming: "📅 Ближайшие дни рождения\n\n🎉 Ближайшие даты (демо):\n\n1. 👩 Анна — 22 декабря\n2. 👨 Максим — 5 января\n\nЭто тестовые данные, а не реальные записи из календаря."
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

  if (req.headers["x-telegram-bot-api-secret-token"] !== webhookSecret) {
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

      if (chatId && data === "create_message") {
        await telegramRequest(token, "sendMessage", {
          chat_id: chatId,
          text: createPrompt,
          reply_markup: {
            force_reply: true,
            input_field_placeholder: "Опиши, какое поздравление нужно..."
          }
        });
      } else if (chatId && data && replies[data]) {
        await sendMessage(token, chatId, replies[data]);
      }
      return res.status(200).json({ ok: true });
    }

    const message = update?.message;
    const chatId = message?.chat?.id;
    const originalText = message?.text?.trim();

    if (!chatId || !originalText) {
      return res.status(200).json({ ok: true });
    }

    if (message.reply_to_message?.text === createPrompt) {
      const apiKey = process.env.DEPLOY_API_KEY;
      if (!apiKey) {
        await sendMessage(token, chatId, "⚙️ Для AI-поздравлений пока не настроен DEPLOY_API_KEY. Добавь его в Vercel → Settings → Environment Variables, затем передеплой проект.");
        return res.status(200).json({ ok: true });
      }

      await telegramRequest(token, "sendChatAction", {
        chat_id: chatId,
        action: "typing"
      });

      try {
        const greeting = await generateGreeting(apiKey, originalText);
        await sendMessage(token, chatId, `💌 Твоё персональное поздравление:\n\n${greeting}`);
      } catch (error) {
        console.error("Deploy greeting generation failed:", error);
        const rawReason = error instanceof Error ? error.message : "Неизвестная ошибка";
        const safeReason = rawReason
          .replace(/Bearer\\s+\\S+/gi, "Bearer [скрыто]")
          .replace(/sk-[A-Za-z0-9_-]+/g, "[ключ скрыт]")
          .slice(0, 500);
        await sendMessage(
          token,
          chatId,
          `⚠️ Не удалось создать поздравление через AI.\\n\\nДиагностика: ${safeReason}`
        );
      }
      return res.status(200).json({ ok: true });
    }

    const text = originalText.toLowerCase();
    if (text === "/start") {
      await sendMessage(token, chatId, "Привет! 👋\nЯ — Birthday Reminder. Выбери действие с помощью кнопок ниже. 💛\n\nТеперь я также могу создать персональное поздравление с помощью AI.");
    } else if (text === "/help" || text === "❓ помощь") {
      await sendMessage(token, chatId, replies.help);
    } else if (text === "/birthdays" || text === "🎂 все дни рождения") {
      await sendMessage(token, chatId, replies.birthdays);
    } else if (text === "/upcoming" || text === "📅 ближайшие дни рождения") {
      await sendMessage(token, chatId, replies.upcoming);
    } else {
      await sendMessage(token, chatId, "Выбери действие с помощью кнопок ниже. Для создания поздравления нажми «💌 Создать сообщение».");
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook reply failed:", error);
    return res.status(200).json({ ok: true });
  }
}