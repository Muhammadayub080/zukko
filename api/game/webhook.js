// O'yin boti (GAME_BOT_TOKEN). Login botidan alohida: faqat so'z o'yini va 19:00 eslatmasi.
// /start · /play — o'yinni ochish tugmasi; /settings — til. Pastki menyu tugmasi ham o'yinni ochadi (setup.js)
// Telegram foydalanuvchi ID'si ikkala botda bir xil — so'zlar va natijalar umumiy (tg_users)
import { handle, store, gameTg, playKb, langKb } from '../_lib/tg.js';
import { t, LANGS } from '../_lib/i18n.js';

const say = (chat, text, reply_markup) => gameTg('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', ...(reply_markup ? { reply_markup } : {}) });

export default handle(async (req, res, u) => {
  if (!process.env.TELEGRAM_WEBHOOK_SECRET || req.headers['x-telegram-bot-api-secret-token'] !== process.env.TELEGRAM_WEBHOOK_SECRET) return res.status(401).end();
  const m = u.message, cq = u.callback_query;
  const from = (m || cq || {}).from;
  if (!from) return res.end();
  const chat = from.id, name = [from.first_name, from.last_name].filter(Boolean).join(' ').slice(0, 40) || "do'stim";
  const user = (await store.getUser(chat)) || { chat_id: chat };
  const lang = user.lang || (LANGS[from.language_code] ? from.language_code : 'uz');
  // foydalanuvchi bu botni ochdi — endi 19:00 eslatmasini shu bot yuboradi
  if (!user.game_started) await store.saveUser(chat, { game_started: true, lang, tg_name: user.tg_name || name });
  const play = (l) => {
    const kb = playKb(l);
    return say(chat, kb ? t(l).play((user.words || []).length) : t(l).noApp, kb);
  };

  if (cq) {
    const d = cq.data || '';
    await gameTg('answerCallbackQuery', { callback_query_id: cq.id });
    if (d.startsWith('lang:') && LANGS[d.slice(5)]) {
      const nl = d.slice(5);
      await store.saveUser(chat, { lang: nl });
      await gameTg('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: t(nl).langSaved });
      await play(nl);
    }
    return res.end();
  }
  if (m.chat.type !== 'private') return res.end();

  const cmd = ((m.text || '').trim().match(/^\/(\w+)/) || [])[1];
  if (cmd === 'settings') { await say(chat, t(lang).chooseLang, langKb()); return res.end(); }
  if (cmd === 'start') await say(chat, t(lang).gameHello(name));
  await play(lang);
  res.end();
});
