// Telegram orqali kirish: umumiy yordamchilar (Vercel "_" bilan boshlangan fayllarni alohida funksiya qilmaydi)
// Oqim: botda /start → til → «🔐 Login» → raqamni yuborish → 6 xonali kod (6 daqiqa) → saytda kod kiritiladi
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { t, commandsFor, LANGS } from './i18n.js';

export const CODE_TTL_MS = 6 * 60_000;   // kod 6 daqiqa amal qiladi
const FAIL_WINDOW_MS = 10 * 60_000;      // bitta IP: 10 daqiqada ko'pi bilan 10 ta noto'g'ri kod
const MAX_FAILS = 10;

const env = (k) => {
  const v = process.env[k];
  if (!v) throw Object.assign(new Error(`${k} sozlanmagan`), { status: 503, expose: 'Telegram orqali kirish hali sozlanmagan.' });
  return v;
};
export const botUsername = () => env('TELEGRAM_BOT_USERNAME').replace(/^@/, '');

export function normPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length === 9) d = '998' + d;
  return /^\d{10,15}$/.test(d) ? d : '';
}
const newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
// kodning o'zi saqlanmaydi — faqat izi (HMAC)
export const hashCode = (code) => crypto.createHmac('sha256', env('TELEGRAM_WEBHOOK_SECRET')).update('code:' + code).digest('hex');
const iso = (ms) => new Date(ms).toISOString();

/* ===== Ma'lumotlar ombori =====
   SUPABASE_SERVICE_ROLE_KEY bo'lsa — Supabase jadvallari (supabase/tg_login.sql), aks holda — server xotirasi
   (faqat lokal sinov uchun: server qayta ishga tushsa, kodlar o'chadi) */
const useDb = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
async function rest(path, { method = 'GET', body, prefer } = {}) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const r = await fetch(`${env('SUPABASE_URL').replace(/\/$/, '')}/rest/v1/${path}`, {
    method, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`Supabase ${method} ${path}: ${r.status} ${txt}`);
  return txt ? JSON.parse(txt) : null;
}
const mem = globalThis.__zukkoTg || (globalThis.__zukkoTg = { users: new Map(), codes: new Map(), fails: [] });
/* Lokal rejimda foydalanuvchilar (til, raqam) faylga ham yoziladi — server qayta ishga tushsa ham raqam qayta so'ralmaydi.
   Vercel'da fayl tizimi vaqtinchalik: u yerda Supabase ishlatiladi */
const MEM_FILE = path.join(process.cwd(), '.data', 'tg-users.json');
const canFile = () => !process.env.VERCEL;
if (canFile() && !mem.loaded) {
  mem.loaded = true;
  try { for (const u of JSON.parse(fs.readFileSync(MEM_FILE, 'utf8'))) mem.users.set(u.chat_id, u); } catch { /* fayl hali yo'q */ }
}
function persist() {
  if (!canFile()) return;
  try { fs.mkdirSync(path.dirname(MEM_FILE), { recursive: true }); fs.writeFileSync(MEM_FILE, JSON.stringify([...mem.users.values()], null, 1)); }
  catch (e) { console.warn('tg-users.json:', e.message); }
}

export const store = {
  async getUser(chat) {
    if (!useDb()) return mem.users.get(chat) || null;
    return (await rest(`tg_users?chat_id=eq.${chat}&select=*`))[0] || null;
  },
  async saveUser(chat, patch) {
    if (!useDb()) { const u = { chat_id: chat, ...(mem.users.get(chat) || {}), ...patch }; mem.users.set(chat, u); persist(); return u; }
    return (await rest('tg_users?on_conflict=chat_id', { method: 'POST', body: { chat_id: chat, ...patch, updated_at: iso(Date.now()) }, prefer: 'resolution=merge-duplicates,return=representation' }))[0];
  },
  // saytdagi raqam (998…) bo'yicha Telegram foydalanuvchisi
  async byPhone(phone) {
    if (!useDb()) return [...mem.users.values()].find((u) => u.phone === phone) || null;
    return (await rest(`tg_users?phone=eq.${phone}&select=*&order=updated_at.desc&limit=1`))[0] || null;
  },
  // 19:00 eslatmasi uchun: yodlangan so'zi bor foydalanuvchilar
  async withWords() {
    const all = !useDb() ? [...mem.users.values()] : await rest('tg_users?words=not.is.null&select=chat_id,lang,tg_name,words,last_played,streak,reminded_on,game_started');
    return all.filter((u) => Array.isArray(u.words) && u.words.length);
  },
  async activeCode(hash) {
    const now = Date.now();
    if (!useDb()) { const c = mem.codes.get(hash); return c && !c.used && Date.parse(c.expires_at) > now ? c : null; }
    return (await rest(`tg_codes?code_hash=eq.${hash}&used=is.false&expires_at=gt.${iso(now)}&select=*`))[0] || null;
  },
  async addCode(row) {
    if (!useDb()) { mem.codes.set(row.code_hash, { used: false, ...row }); return; }
    await rest('tg_codes', { method: 'POST', body: row });
  },
  // shu chatning barcha faol kodlarini bekor qiladi
  async cancelCodes(chat) {
    if (!useDb()) { for (const c of mem.codes.values()) if (c.chat_id === chat) c.used = true; return; }
    await rest(`tg_codes?chat_id=eq.${chat}&used=is.false`, { method: 'PATCH', body: { used: true } });
  },
  // bir martalik: faqat hali ishlatilmagan bo'lsa "used" qiladi va qatorni qaytaradi
  async useCode(hash) {
    if (!useDb()) { const c = await this.activeCode(hash); if (c) c.used = true; return c; }
    return (await rest(`tg_codes?code_hash=eq.${hash}&used=is.false&expires_at=gt.${iso(Date.now())}`, { method: 'PATCH', body: { used: true }, prefer: 'return=representation' }))[0] || null;
  },
  async fails(ip) {
    const since = Date.now() - FAIL_WINDOW_MS;
    if (!useDb()) { mem.fails = mem.fails.filter((f) => f.at > since); return mem.fails.filter((f) => f.ip === ip).length; }
    return (await rest(`tg_fails?ip=eq.${encodeURIComponent(ip)}&at=gt.${iso(since)}&select=at`)).length;
  },
  async addFail(ip) {
    if (!useDb()) { mem.fails.push({ ip, at: Date.now() }); return; }
    await rest('tg_fails', { method: 'POST', body: { ip } });
    if (Math.random() < 0.05) {   // eski yozuvlarni tozalash
      await rest(`tg_fails?at=lt.${iso(Date.now() - 86_400_000)}`, { method: 'DELETE' }).catch(() => {});
      await rest(`tg_codes?expires_at=lt.${iso(Date.now() - 86_400_000)}`, { method: 'DELETE' }).catch(() => {});
    }
  },
};
export const tooManyFails = async (ip) => (await store.fails(ip)) >= MAX_FAILS;

/* ===== Telegram ===== */
export const tg = (method, body) => tgAs(env('TELEGRAM_BOT_TOKEN'), method, body);
// o'yin boti (GAME_BOT_TOKEN): /start → o'yin, 19:00 eslatmasi
export const gameOn = () => !!(process.env.GAME_BOT_TOKEN && process.env.GAME_BOT_USERNAME);
export const gameTg = (method, body) => tgAs(env('GAME_BOT_TOKEN'), method, body);
export const gameBot = () => (process.env.GAME_BOT_USERNAME || '').replace(/^@/, '');
async function tgAs(token, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok && !/message is not modified|message to edit not found|message can't be/.test(j.description || '')) console.warn('Telegram', method, j.description);
  return j;
}
const hhmm = (ms) => new Date(ms).toLocaleTimeString('ru-RU', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit', hour12: false });
export const langKb = () => ({ inline_keyboard: [Object.entries(LANGS).map(([k, v]) => ({ text: v, callback_data: 'lang:' + k }))] });
export const loginKb = (lang) => ({ keyboard: [[{ text: t(lang).login }]], resize_keyboard: true, is_persistent: true });
// qaytgan foydalanuvchi uchun doimiy tugma: bosilsa — darhol yangi kod
export const codeKb = (lang) => ({ keyboard: [[{ text: t(lang).getCode }]], resize_keyboard: true, is_persistent: true });
export const phoneKb = (lang) => ({ keyboard: [[{ text: t(lang).sendPhone, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true });

/* Yangi kod: eski kodlar bekor qilinadi, izi saqlanadi va Telegram'ga yuboriladi.
   editMsg berilsa (🔄 Yangi kod) — o'sha xabarning o'zi yangilanadi */
export async function issueCode(user, { editMsg } = {}) {
  const L = t(user.lang);
  let code, hash;
  do { code = newCode(); hash = hashCode(code); } while (await store.activeCode(hash));   // faol kodlar takrorlanmasin
  const exp = Date.now() + CODE_TTL_MS;
  await store.cancelCodes(user.chat_id);
  await store.addCode({ code_hash: hash, chat_id: user.chat_id, phone: user.phone, tg_name: user.tg_name || null, lang: user.lang || 'uz', expires_at: iso(exp) });
  const kb = { inline_keyboard: [[{ text: L.newCode, callback_data: 'refresh' }]] };
  if (user.msg_id && user.msg_id !== editMsg) await tg('editMessageText', { chat_id: user.chat_id, message_id: user.msg_id, text: L.cancelled });
  if (editMsg) {
    await tg('editMessageText', { chat_id: user.chat_id, message_id: editMsg, text: L.code(code, hhmm(exp)), parse_mode: 'HTML', reply_markup: kb });
    await store.saveUser(user.chat_id, { msg_id: editMsg });
  } else {
    const j = await tg('sendMessage', { chat_id: user.chat_id, text: L.code(code, hhmm(exp)), parse_mode: 'HTML', reply_markup: kb });
    if (j.result) await store.saveUser(user.chat_id, { msg_id: j.result.message_id });
  }
  return exp;
}

/* ☰ menyu: start, login, play, settings, newchat — har bir tilda */
export async function setupMenu() {
  await tg('setMyCommands', { commands: commandsFor('uz') });
  for (const l of ['uz', 'ru', 'en']) await tg('setMyCommands', { commands: commandsFor(l), language_code: l });
  await tg('setChatMenuButton', { menu_button: { type: 'commands' } });
  await tg('setMyDescription', { description: "Zukko — so'z yodlash ustozi. Saytga kirish kodi beradi va yodlangan so'zlaringizdan o'yin tuzadi." });
  await tg('setMyShortDescription', { short_description: "Zukko: kirish kodi va so'z o'yini" });
}

/* ===== Mini App (so'z o'yini) ===== */
export async function setupGame() {
  const url = appUrl();
  for (const l of ['uz', 'ru', 'en']) await gameTg('setMyCommands', { commands: [{ command: 'start', description: t(l).gameMenu.start }, { command: 'play', description: t(l).gameMenu.play }, { command: 'settings', description: t(l).gameMenu.settings }], ...(l === 'uz' ? {} : { language_code: l }) });
  await gameTg('setMyCommands', { commands: [{ command: 'start', description: t('uz').gameMenu.start }, { command: 'play', description: t('uz').gameMenu.play }, { command: 'settings', description: t('uz').gameMenu.settings }] });
  if (url) await gameTg('setChatMenuButton', { menu_button: { type: 'web_app', text: "🎮 O'ynash", web_app: { url } } });
  await gameTg('setMyDescription', { description: "Zukko o'yini — saytda yodlagan so'zlaringizni o'yin orqali takrorlang: ingliz, rus, nemis, arab. Har kuni 19:00 da eslatadi." });
  await gameTg('setMyShortDescription', { short_description: "Yodlangan so'zlardan o'yin" });
  return url;
}
export const GAME_LANGS = ['en', 'ru', 'de', 'ar'];
// Mini App manzili: APP_URL yoki Vercel'ning asosiy domeni. Telegram faqat https manzilni ochadi
export function appUrl() {
  const base = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : '');
  return /^https:\/\//.test(base) ? base.replace(/\/$/, '') + '/app/' : '';
}
export const playKb = (lang) => {
  const url = appUrl();
  return url ? { inline_keyboard: [[{ text: t(lang).playBtn, web_app: { url } }]] } : null;
};
export const tashkentDay = (ms = Date.now()) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });   // 2026-12-26

/* Saytdan kelgan so'zlar: [{uz, all:{en:{t}, ru:{t}, de:{t}, ar:{t, r}}}] → ixcham va xavfsiz ko'rinish */
const clip = (s, n = 120) => String(s == null ? '' : s).trim().slice(0, n);
export function cleanWords(list) {
  if (!Array.isArray(list)) return [];
  const out = [], seen = new Set();
  for (const h of list.slice(0, 200)) {
    const uz = clip(h && h.uz, 80);
    if (!uz || seen.has(uz.toLowerCase())) continue;
    const a = (h.all && typeof h.all === 'object') ? h.all : {};
    const w = { uz };
    for (const l of GAME_LANGS) { const v = clip(a[l] && a[l].t); if (v && v !== '—') w[l] = v; }
    const r = clip(a.ar && a.ar.r); if (r && w.ar) w.ar_r = r;
    if (Object.keys(w).length > 1) { out.push(w); seen.add(uz.toLowerCase()); }
  }
  return out;
}

/* Telegram Mini App initData tekshiruvi: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app */
export function checkInitData(initData) {
  const p = new URLSearchParams(String(initData || ''));
  const hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  const signedBy = (token) => {
    const secret = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
    const calc = crypto.createHmac('sha256', secret).update(dcs).digest('hex');
    return calc.length === hash.length && crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash));
  };
  if (![process.env.GAME_BOT_TOKEN, process.env.TELEGRAM_BOT_TOKEN].filter(Boolean).some(signedBy)) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 86_400) return null;   // 1 kundan eski — qabul qilinmaydi
  try { const u = JSON.parse(p.get('user') || 'null'); return u && u.id ? u : null; } catch { return null; }
}

/* Saytdagi sessiya → raqam. Supabase bo'lsa token tekshiriladi; lokal sinovda (Supabase'siz) raqam so'rovdan olinadi */
export async function phoneFromSite(req, body) {
  if (!useDb()) return normPhone(body.phone);
  const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!tok) return '';
  const r = await fetch(`${env('SUPABASE_URL').replace(/\/$/, '')}/auth/v1/user`, { headers: { apikey: env('SUPABASE_SERVICE_ROLE_KEY'), Authorization: `Bearer ${tok}` } });
  if (!r.ok) return '';
  const u = await r.json().catch(() => ({}));
  return normPhone((u.user_metadata && u.user_metadata.phone) || u.phone);
}

/* Har kuni 19:00 (Toshkent): bugun o'ynamagan va so'zi bor foydalanuvchilarga eslatma */
export async function sendReminders() {
  const today = tashkentDay();
  let sent = 0;
  for (const u of await store.withWords()) {
    if (u.reminded_on === today) continue;                                          // bugun allaqachon eslatilgan
    if (u.last_played && tashkentDay(Date.parse(u.last_played)) === today) continue; // bugun takrorlagan
    const L = t(u.lang);
    const kb = playKb(u.lang);
    const msg = { chat_id: u.chat_id, text: L.reminder(u.words.length, u.streak || 0), parse_mode: 'HTML', ...(kb ? { reply_markup: kb } : {}) };
    let j = u.game_started && gameOn() ? await gameTg('sendMessage', msg) : { ok: false };
    if (!j.ok) j = await tg('sendMessage', msg);   // o'yin botini ochmagan yoki bloklagan — login boti yozadi
    await store.saveUser(u.chat_id, { reminded_on: today });
    if (j.ok) sent++;
  }
  return sent;
}

/* ===== Saytga kirish: Supabase hisobi (kalit bo'lsa) yoki shu brauzerdagi hisob ===== */
async function auth(path, body) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const r = await fetch(`${env('SUPABASE_URL').replace(/\/$/, '')}/auth/v1/${path}`, {
    method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
}
export async function sessionFor(phone, name) {
  const email = `tg${phone}@telegram.zukko`;   // ichki manzil: unga hech qachon xat yuborilmaydi
  const profile = { username: name || '+' + phone, phone: '+' + phone, via: 'telegram' };
  if (!useDb()) return { local_user: { ...profile, email } };
  const c = await auth('admin/users', { email, email_confirm: true, user_metadata: profile });
  if (!c.ok && c.status !== 422) throw new Error('admin/users: ' + JSON.stringify(c.j));
  const l = await auth('admin/generate_link', { type: 'magiclink', email });
  const hashed = l.j.hashed_token || (l.j.properties && l.j.properties.hashed_token);
  if (!l.ok || !hashed) throw new Error('generate_link: ' + JSON.stringify(l.j));
  const v = await auth('verify', { type: 'magiclink', token_hash: hashed });
  if (!v.ok || !v.j.access_token) throw new Error('verify: ' + JSON.stringify(v.j));
  return v.j;
}

/* ===== HTTP yordamchisi ===== */
export function handle(fn, { allowGet = false } = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (req.method !== 'POST' && !allowGet) return res.status(405).json({ error: 'POST kerak' });
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
      await fn(req, res, body || {});
    } catch (e) {
      if (!e.expose) console.error(e);   // "sozlanmagan" kabi kutilgan holatlar logni to'ldirmasin
      res.status(e.status || 500).json({ error: e.expose || 'Serverda xatolik. Birozdan keyin qaytadan urinib ko\'ring.' });
    }
  };
}
export const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || (req.socket && req.socket.remoteAddress) || 'local';
