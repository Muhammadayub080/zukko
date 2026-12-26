// Telegram bot. ☰ menyu: /start · /login · /play (so'z o'yini) · /settings (til) · /newchat
// Birinchi marta: /start → til → «🔐 Login» → «📱 Raqamni yuborish» → 6 xonali kod (6 daqiqa)
// Qaytgan foydalanuvchi: hech narsa so'ralmaydi — pastda doim «🔑 Yangi kod olish» tugmasi, bosilsa darhol kod
import { handle, normPhone, store, issueCode, tg, langKb, loginKb, codeKb, phoneKb, playKb, gameOn, gameBot } from '../_lib/tg.js';
import { t, LANGS, isLoginText, isCodeText } from '../_lib/i18n.js';

const say = (chat, text, reply_markup) => tg('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', ...(reply_markup ? { reply_markup } : {}) });

export default handle(async (req, res, u) => {
  if (!process.env.TELEGRAM_WEBHOOK_SECRET || req.headers['x-telegram-bot-api-secret-token'] !== process.env.TELEGRAM_WEBHOOK_SECRET) return res.status(401).end();
  const m = u.message, cq = u.callback_query;
  const from = (m || cq || {}).from;
  if (!from) return res.end();
  const chat = from.id, name = [from.first_name, from.last_name].filter(Boolean).join(' ').slice(0, 40) || "do'stim";
  const user = (await store.getUser(chat)) || { chat_id: chat };
  const lang = user.lang || (LANGS[from.language_code] ? from.language_code : 'uz');
  const L = t(lang);
  // raqami saqlangan foydalanuvchiga — «Yangi kod olish», yangisiga — «Login»
  const greet = (l) => user.phone ? say(chat, t(l).welcomeBack(name), codeKb(l)) : say(chat, t(l).welcome(name), loginKb(l));

  // 🎮 o'yin: Mini App'ni ochadigan tugma (saytdagi «Telegram'da takrorlash» → t.me/bot?start=play)
  const play = async (l) => {
    // o'yin boti sozlangan bo'lsa — o'sha botga yo'naltiramiz
    if (gameOn()) return say(chat, t(l).openGame(gameBot()), { inline_keyboard: [[{ text: t(l).playBtn, url: `https://t.me/${gameBot()}?start=play` }]] });
    const kb = playKb(l);
    await say(chat, kb ? t(l).play((user.words || []).length) : t(l).noApp, kb);
  };

  /* --- inline tugmalar --- */
  if (cq) {
    const d = cq.data || '';
    if (d.startsWith('lang:') && LANGS[d.slice(5)]) {
      const nl = d.slice(5);
      await store.saveUser(chat, { lang: nl, tg_name: name });
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      await tg('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: t(nl).langSaved });
      await greet(nl);
    } else if (d === 'refresh' && user.phone) {
      await issueCode({ ...user, lang }, { editMsg: cq.message.message_id });
      await tg('answerCallbackQuery', { callback_query_id: cq.id, text: L.refreshed });
    } else {
      await tg('answerCallbackQuery', { callback_query_id: cq.id, text: L.needLogin, show_alert: true });
    }
    return res.end();
  }
  if (m.chat.type !== 'private') return res.end();

  /* --- raqam yuborildi (faqat birinchi marta): tasdiqlab, saqlaymiz va kod beramiz --- */
  if (m.contact) {
    if (m.contact.user_id !== from.id) { await say(chat, L.notOwn, phoneKb(lang)); return res.end(); }
    const phone = normPhone(m.contact.phone_number);
    if (!phone) { await say(chat, L.badPhone, phoneKb(lang)); return res.end(); }
    const saved = await store.saveUser(chat, { phone, tg_name: name, lang });
    await say(chat, L.phoneOk(phone), codeKb(lang));
    await issueCode({ ...user, ...saved, lang });
    return res.end();
  }

  const text = (m.text || '').trim(), cmd = (text.match(/^\/(\w+)/) || [])[1];
  // «🔑 Yangi kod olish», «🔐 Login», /login — raqam saqlangan bo'lsa darhol kod, aks holda raqam so'raladi
  if (isCodeText(text) || isLoginText(text) || cmd === 'login') {
    if (user.phone) await issueCode({ ...user, lang });
    else await say(chat, L.askPhone, phoneKb(lang));
    return res.end();
  }
  // /play yoki saytdagi tugma (t.me/bot?start=play → «/start play») — o'yinni ochish tugmasi
  if (cmd === 'play' || (cmd === 'start' && text.split(/\s+/)[1] === 'play')) {
    if (!user.lang) await store.saveUser(chat, { lang, tg_name: name });
    await play(lang);
    return res.end();
  }
  // /start — doim til tanlanadi; tanlangach raqami saqlangan foydalanuvchiga darhol «🔑 Yangi kod olish» (raqam qayta so'ralmaydi)
  if (cmd === 'start') { await say(chat, L.chooseLang, langKb()); return res.end(); }
  if (cmd === 'settings') { await say(chat, L.settings, langKb()); return res.end(); }
  if (cmd === 'newchat') {
    await store.cancelCodes(chat);
    if (user.msg_id) await tg('editMessageText', { chat_id: chat, message_id: user.msg_id, text: L.cancelled });
    await store.saveUser(chat, { msg_id: null });   // raqam o'chirilmaydi: qayta so'ralmaydi
    await say(chat, L.newChat);
    await greet(lang);
    return res.end();
  }
  // raqamni qo'lda yozdi — o'zgalarning raqami bilan kirib bo'lmasligi uchun faqat tugma orqali qabul qilamiz
  if (/^\+?[\d\s()-]{9,}$/.test(text)) {
    if (user.phone) await issueCode({ ...user, lang });
    else await say(chat, L.typedPhone, phoneKb(lang));
    return res.end();
  }
  if (!user.lang) { await say(chat, L.chooseLang, langKb()); return res.end(); }
  await greet(lang);
  res.end();
});
