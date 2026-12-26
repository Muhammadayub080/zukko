// Saytdan: «Yodlangan so'zlar» ro'yxati. Telegram orqali kirgan foydalanuvchining raqami bo'yicha
// botdagi hisobiga yoziladi — Mini App o'yini va 19:00 eslatmasi shu so'zlardan foydalanadi
import { handle, store, cleanWords, phoneFromSite } from '../_lib/tg.js';

export default handle(async (req, res, body) => {
  const phone = await phoneFromSite(req, body);
  if (!phone) return res.status(401).json({ error: 'Avval Telegram orqali kiring.' });
  const user = await store.byPhone(phone);
  if (!user) return res.status(404).json({ error: 'Bu raqam botda topilmadi.' });
  // kirganda: hisobdagi so'zlar qaytariladi (sayt ularni shu brauzerdagilar bilan birlashtiradi)
  if (body.load) return res.json({ words: Array.isArray(user.words) ? user.words : [] });
  const words = cleanWords(body.words);
  await store.saveUser(user.chat_id, { words });
  res.json({ saved: words.length });
});
