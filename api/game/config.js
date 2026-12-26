// Sayt uchun: «Telegram'da takrorlash» tugmasi qaysi botni ochishi kerak (o'yin boti sozlanmagan bo'lsa — login boti)
import { handle, gameOn, gameBot } from '../_lib/tg.js';

export default handle(async (req, res) => {
  res.json({ bot: gameOn() ? gameBot() : (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, '') });
}, { allowGet: true });
