import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).send("Method not allowed");
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) return res.status(401).send("Unauthorized");

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const databaseURL = process.env.FIREBASE_DATABASE_URL;
  if (!token || !chatId || !serviceAccountRaw || !databaseURL) {
    return res.status(500).json({ error: "Missing Telegram or Firebase server environment variables." });
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountRaw);
    const app = getApps()[0] || initializeApp({ credential: cert(serviceAccount), databaseURL });
    const db = getDatabase(app);
    const snapshot = await db.ref("birthdays").get();
    const now = new Date();
    const month = now.getUTCMonth() + 1;
    const day = now.getUTCDate();
    const year = now.getUTCFullYear();
    const sentRef = db.ref(`birthdayNotifications/${year}`);
    const sentSnapshot = await sentRef.get();
    const sent = sentSnapshot.val() || {};
    const due = Object.entries(snapshot.val() || {}).filter(([, raw]) => {
      const item = raw as { date?: string };
      if (!item.date) return false;
      const [, m, d] = item.date.split("-").map(Number);
      return m === month && d === day;
    });

    let delivered = 0;
    for (const [id, raw] of due) {
      if (sent[id]) continue;
      const item = raw as { name?: string; date?: string; note?: string };
      const message = `🎂 Сьогодні день народження у ${item.name || "вашої близької людини"}! Не забудьте привітати 💛`;
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: message })
      });
      if (!response.ok) throw new Error(`Telegram API error: ${response.status}`);
      await sentRef.child(id).set(new Date().toISOString());
      delivered++;
    }
    return res.status(200).json({ checked: due.length, delivered, date: now.toISOString().slice(0, 10) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Birthday notification job failed." });
  }
}