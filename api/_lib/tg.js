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
export async function tg(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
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

/* ☰ menyu: start, login, settings, newchat — har bir tilda */
export async function setupMenu() {
  await tg('setMyCommands', { commands: commandsFor('uz') });
  for (const l of ['uz', 'ru', 'en']) await tg('setMyCommands', { commands: commandsFor(l), language_code: l });
  await tg('setChatMenuButton', { menu_button: { type: 'commands' } });
  await tg('setMyDescription', { description: "Zukko — so'z yodlash ustozi. Saytga kirish uchun bir martalik kod beradi." });
  await tg('setMyShortDescription', { short_description: "Zukko saytiga kirish kodi" });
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
