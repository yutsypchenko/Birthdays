import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const databaseURL = process.env.FIREBASE_DATABASE_URL;

  if (!token || !chatId) {
    return res.status(500).json({ error: "Додайте TELEGRAM_BOT_TOKEN і TELEGRAM_CHAT_ID у Vercel Environment Variables." });
  }
  if (!serviceAccountRaw || !databaseURL) {
    return res.status(500).json({ error: "Для захисту від повторних тестів налаштуйте Firebase server environment variables." });
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountRaw);
    const app = getApps()[0] || initializeApp({ credential: cert(serviceAccount), databaseURL });
    const db = getDatabase(app);

    // One test message per minute for the whole deployment to prevent endpoint abuse.
    const cooldownRef = db.ref("system/telegramTestLastSentAt");
    const now = Date.now();
    const transaction = await cooldownRef.transaction(lastSent => {
      if (typeof lastSent === "number" && now - lastSent < 60_000) return;
      return now;
    });
    if (!transaction.committed) {
      return res.status(429).json({ error: "Тестове повідомлення вже нещодавно надсилали. Спробуйте за хвилину." });
    }

    const message = "🎂 Тестове повідомлення Birthday Reminder!\n\nТак виглядатиме нагадування про день народження. Бот успішно підключений 💛";
    const telegramResponse = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: message })
    });
    const telegramResult = await telegramResponse.json() as { ok?: boolean; description?: string };
    if (!telegramResponse.ok || !telegramResult.ok) {
      await cooldownRef.remove();
      return res.status(502).json({ error: telegramResult.description || "Telegram не прийняв повідомлення. Перевірте токен і chat ID." });
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Telegram test message failed:", error);
    return res.status(500).json({ error: "Не вдалося надіслати тест. Перевірте серверні налаштування Firebase і Telegram." });
  }
}