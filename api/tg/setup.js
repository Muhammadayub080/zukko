// Bir marta ochiladi: /api/tg/setup?key=<TELEGRAM_WEBHOOK_SECRET> — botni shu saytga ulaydi va ☰ menyuni o'rnatadi
import { handle, tg, setupMenu } from '../_lib/tg.js';

export default handle(async (req, res) => {
  const key = new URL(req.url, 'http://x').searchParams.get('key');
  if (!process.env.TELEGRAM_WEBHOOK_SECRET || key !== process.env.TELEGRAM_WEBHOOK_SECRET) return res.status(401).json({ error: "key noto'g'ri" });
  const url = `https://${req.headers['x-forwarded-host'] || req.headers.host}/api/tg/webhook`;
  const hook = await tg('setWebhook', { url, secret_token: process.env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  await setupMenu();
  res.json({ webhook: url, telegram: hook });
}, { allowGet: true });
