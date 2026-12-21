// Saytdan: 6 xonali kod. Faol (6 daqiqa o'tmagan, ishlatilmagan) bo'lsa — foydalanuvchi kiradi
import { handle, hashCode, store, sessionFor, tg, clientIp, tooManyFails } from '../_lib/tg.js';
import { t } from '../_lib/i18n.js';

export default handle(async (req, res, body) => {
  const code = String(body.code || '').replace(/\D/g, ''), ip = clientIp(req);
  if (code.length !== 6) return res.status(400).json({ error: '6 xonali kodni kiriting.' });
  // kodni taxmin qilib topishning oldini olish: bitta IP'dan 10 daqiqada 10 tadan ko'p xato bo'lsa — kutish
  if (await tooManyFails(ip)) return res.status(429).json({ error: "Juda ko'p noto'g'ri urinish. 10 daqiqadan keyin qaytadan urinib ko'ring." });
  const row = await store.useCode(hashCode(code));
  if (!row) {
    await store.addFail(ip);
    return res.status(400).json({ error: "Kod noto'g'ri yoki muddati (6 daqiqa) tugagan. Botdagi «🔄 Yangi kod» tugmasini bosing." });
  }
  const user = await store.getUser(row.chat_id);
  if (user && user.msg_id) await tg('editMessageText', { chat_id: row.chat_id, message_id: user.msg_id, text: t(row.lang).used });
  res.json(await sessionFor(row.phone, row.tg_name));
});
