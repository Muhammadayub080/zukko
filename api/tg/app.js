// Mini App (app/index.html) API. Har bir so'rovda Telegram'ning imzolangan initData'si tekshiriladi
//   load   → { name, langs, words, streak, playedToday }
//   langs  → { langs: ['en','ru'] }  o'yin tillarini saqlaydi
//   played → o'yin tugadi: bugun takrorlandi (19:00 eslatmasi kelmaydi), kunlik seriya hisoblanadi
import { handle, store, checkInitData, GAME_LANGS, tashkentDay } from '../_lib/tg.js';

export default handle(async (req, res, body) => {
  const tu = checkInitData(body.initData);
  if (!tu) return res.status(401).json({ error: 'Telegram orqali oching.' });
  const chat = tu.id;
  const user = (await store.getUser(chat)) || { chat_id: chat };
  const name = [tu.first_name, tu.last_name].filter(Boolean).join(' ').slice(0, 40);

  if (body.action === 'langs') {
    const langs = [...new Set((Array.isArray(body.langs) ? body.langs : []).filter((l) => GAME_LANGS.includes(l)))];
    if (!langs.length) return res.status(400).json({ error: 'Kamida bitta tilni tanlang.' });
    await store.saveUser(chat, { game_langs: langs });
    return res.json({ langs });
  }

  const today = tashkentDay(), yesterday = tashkentDay(Date.now() - 86_400_000);
  const last = user.last_played ? tashkentDay(Date.parse(user.last_played)) : '';
  if (body.action === 'played') {
    const streak = last === today ? (user.streak || 1) : last === yesterday ? (user.streak || 0) + 1 : 1;
    await store.saveUser(chat, { last_played: new Date().toISOString(), streak });
    return res.json({ streak, playedToday: true });
  }

  res.json({
    name: name || user.tg_name || '',
    langs: Array.isArray(user.game_langs) ? user.game_langs : [],
    words: Array.isArray(user.words) ? user.words : [],
    streak: last === today || last === yesterday ? user.streak || 0 : 0,
    playedToday: last === today,
  });
});
