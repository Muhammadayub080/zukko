// Lokal ishga tushirish: sayt + /api funksiyalari (Vercel'dagidek). `npm run dev`
// Botni lokal sinash: .env.local ichida TG_POLLING=1 — webhook o'rniga Telegram'dan o'zi so'rab turadi.
// DIQQAT: TG_POLLING botning Vercel'dagi webhook'ini o'chiradi; tugatgach saytda /api/tg/setup?key=... ni qayta oching.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
for (const f of ['.env', '.env.local']) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

function wrapRes(res) {
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (o) => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); return res; };
  return res;
}
// lokal bot ham, Supabase kaliti ham yo'q — kod tekshiruvi internetdagi saytga uzatiladi (API_PROXY bilan o'zgartirsa bo'ladi)
const REMOTE = process.env.TG_POLLING === '1' || process.env.SUPABASE_SERVICE_ROLE_KEY ? '' : (process.env.API_PROXY || 'https://zukko-five.vercel.app').replace(/\/$/, '');
async function api(req, res, name) {
  const file = path.join(ROOT, 'api', name + '.js');
  if (!/^[a-z0-9/-]+$/i.test(name) || !fs.existsSync(file)) return wrapRes(res).status(404).json({ error: 'topilmadi' });
  let raw = '';
  for await (const c of req) raw += c;
  /* Bot internetdagi saytda (webhook) ishlasa, kodlar Supabase'da turadi. Lokalda Supabase kaliti bo'lmasa,
     lokal xotira ularni bilmaydi va to'g'ri kodni ham «noto'g'ri» deydi — shuning uchun so'rovni o'sha saytga uzatamiz */
  if (REMOTE && /^tg\/(verify|words)$/.test(name)) {
    try {
      const r = await fetch(`${REMOTE}/api/${name}`, { method: req.method, headers: { 'Content-Type': 'application/json', ...(req.headers.authorization ? { Authorization: req.headers.authorization } : {}) }, body: raw || undefined });
      res.statusCode = r.status; res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.end(await r.text());
    } catch (e) { return wrapRes(res).status(502).json({ error: `${REMOTE} bilan bog'lanib bo'lmadi.` }); }
  }
  try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = raw; }
  try {
    const mod = await import(pathToFileURL(file).href);
    await mod.default(req, wrapRes(res));
  } catch (e) {
    // bitta funksiyadagi xato butun serverni yiqitmasin
    console.error(`/api/${name}:`, e);
    if (!res.headersSent) wrapRes(res).status(500).json({ error: 'Serverda xatolik.' });
  }
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return api(req, res, url.pathname.slice(5).replace(/\/$/, ''));
  const rel = decodeURIComponent(url.pathname);
  // maxfiy va server fayllari berilmaydi
  if (/(^|\/)(\.|api\/|supabase\/|node_modules\/|eski-qatorsiz\/)|\.mjs$/.test(rel.slice(1))) { res.statusCode = 404; return res.end('404'); }
  let p = path.join(ROOT, rel);
  if (!p.startsWith(ROOT)) { res.statusCode = 404; return res.end('404'); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[path.extname(p)] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store');
  fs.createReadStream(p).pipe(res);
});

let port = +(process.env.PORT || 5500);
server.on('error', (e) => { if (e.code === 'EADDRINUSE' && port < 5510) server.listen(++port); else throw e; });
server.on('listening', () => console.log(`Zukko: http://localhost:${port}`));
server.listen(port);

/* ---- Lokal 19:00 eslatmasi (Vercel'da buni vercel.json → schedules bajaradi) ----
   faqat botlar lokal ishlaganda (TG_POLLING=1): aks holda eslatmani Vercel yuboradi va ikki marta kelmasin */
if (process.env.TELEGRAM_BOT_TOKEN && process.env.TG_POLLING === '1') {
  const { sendReminders } = await import(pathToFileURL(path.join(ROOT, 'api/_lib/tg.js')).href);
  const hm = () => new Date().toLocaleTimeString('ru-RU', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit', hour12: false });
  const run = () => sendReminders().then((n) => console.log(`eslatma: ${n} ta yuborildi`)).catch((e) => console.error('eslatma:', e.message));
  setInterval(() => { if (hm() === '19:00') run(); }, 60_000);
  if (process.env.REMIND_NOW === '1') run();   // sinov: darhol yuborish
}

/* ---- Lokal botlar: Telegram'dan yangilanishlarni o'zi oladi (login boti va o'yin boti) ---- */
async function poll(token, hookFile, label, setup) {
  const T = (m, b) => fetch(`https://api.telegram.org/bot${token}/${m}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }).then((r) => r.json());
  const { default: hook } = await import(pathToFileURL(path.join(ROOT, hookFile)).href);
  await T('deleteWebhook');
  await setup().catch((e) => console.error(label, 'menyu:', e.message));
  console.log(`${label} lokal rejimda ishlayapti (polling)${process.env.SUPABASE_SERVICE_ROLE_KEY ? '' : " — Supabase kaliti yo'q: ma'lumotlar server xotirasida"}.`);
  let offset = 0;
  for (;;) {
    try {
      const j = await T('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'callback_query'] });
      for (const u of j.result || []) {
        offset = u.update_id + 1;
        // faqat turi yoziladi (raqam/ism logga tushmaydi)
        const kind = u.callback_query ? `tugma: ${u.callback_query.data}` : u.message && u.message.contact ? 'raqam yuborildi' : u.message && u.message.text ? `xabar: ${u.message.text.startsWith('/') ? u.message.text.split(' ')[0] : 'matn'}` : 'boshqa';
        console.log(`${label} ← ${kind}`);
        const res = wrapRes({ statusCode: 200, setHeader() {}, end() {} });
        await hook({ method: 'POST', headers: { 'x-telegram-bot-api-secret-token': process.env.TELEGRAM_WEBHOOK_SECRET }, body: u }, res);
      }
    } catch (e) { console.error(label, 'polling (internet?):', e.cause ? e.cause.code || e.cause.message : e.message, '— 3 soniyadan keyin qayta urinaman'); await new Promise((r) => setTimeout(r, 3000)); }
  }
}
if (process.env.TG_POLLING === '1') {
  const lib = await import(pathToFileURL(path.join(ROOT, 'api/_lib/tg.js')).href);
  if (process.env.TELEGRAM_BOT_TOKEN) poll(process.env.TELEGRAM_BOT_TOKEN, 'api/tg/webhook.js', 'login bot', lib.setupMenu);
  if (process.env.GAME_BOT_TOKEN) poll(process.env.GAME_BOT_TOKEN, 'api/game/webhook.js', "o'yin bot", lib.setupGame);
}
