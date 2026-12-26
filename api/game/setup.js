// Bir marta ochiladi: /api/game/setup?key=<TELEGRAM_WEBHOOK_SECRET> — o'yin botini shu saytga ulaydi,
// ☰ menyuni va pastki «🎮 O'ynash» tugmasini (Mini App) o'rnatadi
import { handle, gameTg, setupGame } from '../_lib/tg.js';

export default handle(async (req, res) => {
  const key = new URL(req.url, 'http://x').searchParams.get('key');
  if (!process.env.TELEGRAM_WEBHOOK_SECRET || key !== process.env.TELEGRAM_WEBHOOK_SECRET) return res.status(401).json({ error: "key noto'g'ri" });
  const url = `https://${req.headers['x-forwarded-host'] || req.headers.host}/api/game/webhook`;
  const hook = await gameTg('setWebhook', { url, secret_token: process.env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  const app = await setupGame();
  res.json({ webhook: url, app: app || "APP_URL yo'q: menyu tugmasi o'rnatilmadi", telegram: hook });
}, { allowGet: true });
