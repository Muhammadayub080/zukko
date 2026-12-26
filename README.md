# Zukko — so'z yodlash ustozi

Rus, ingliz, nemis va arab tillarida so'z yodlashga yordam beradigan bepul veb-ilova.
Demo Day 2026 uchun tayyorlangan.

## Imkoniyatlar

- **Ro'yxatdan o'tish** — username va email bilan; har bir foydalanuvchining o'z lug'ati bor.
- **Cheksiz tarjima** — istalgan so'z yoki ibora o'zbek tilidan 4 tilga: ingliz, rus, nemis, arab.
  Boshqa tilda yozilgan so'zni ham o'zbekchaga aniqlaydi.
- **Talaffuz** — har bir so'zni ovoz chiqarib o'qib beradi; arabcha so'zlar lotincha o'qilishi bilan.
- **Kartochkalar (Leytner usuli)** — so'zlar 5 ta qutidan o'tib yodlanadi.
- **Hammasi bepul**, cheklovsiz.

## Ishga tushirish

Hech narsa o'rnatish shart emas: `index.html` faylini brauzerda oching.

## Texnik tafsilotlar

- Bitta `index.html` fayl: HTML, CSS va JavaScript, kutubxonalarsiz.
- Tarjima: 42 ta so'zli ichki lug'at (internetsiz) + Google Tarjimon (onlayn).
- Ovoz: brauzerning Web Speech API'si.
- Ma'lumotlar brauzerning `localStorage` xotirasida saqlanadi.

## Telegram Mini App — so'z o'yini

- Saytdagi **«Yodlangan so'zlar»** ostida **«🎮 Telegram'da takrorlash»** tugmasi bor. U botni (`?start=play`) ochadi, bot esa o'yin tugmasini yuboradi. Botda `/play` buyrug'i ham shu ishni qiladi.
- Yodlangan so'zlar Telegram orqali kirgan foydalanuvchining bot hisobiga yoziladi (`/api/tg/words`).
- O'yin (`app/index.html`) avval **qaysi tillarda o'ynashni** so'raydi (ingliz, rus, nemis, arab), keyin:
  - **⚡ Tez javob** — 10 savol, 4 ta variant, vaqt va ketma-ketlik bonuslari (masalan, «ovqat» → inglizcha? → *food*);
  - **🧩 Juftlash** — 5 ta so'zni tarjimasi bilan juftlash.
- **Eslatma:** har kuni **19:00 da (Toshkent vaqti)** o'sha kuni o'ynamagan foydalanuvchiga bot «Bugun so'zlarni takrorlamadingiz!» deb yozadi (`vercel.json` → `schedules`, `api/tg/remind.js`).

Sozlash (bir marta):
1. Supabase → SQL Editor: `supabase/tg_game.sql` ni ishga tushiring.
2. Deploy qiling, so'ng `/api/tg/setup?key=<TELEGRAM_WEBHOOK_SECRET>` ni oching (☰ menyuga `/play` qo'shiladi).
3. Ixtiyoriy: Vercel'da `APP_URL=https://<domen>` (aks holda asosiy domen olinadi).

### Alohida o'yin boti

O'yin login botidan **alohida botda** ishlaydi. Telegram foydalanuvchi ID'si ikkala botda bir xil bo'lgani uchun so'zlar va natijalar umumiy.
1. @BotFather → `/newbot` → yangi bot (masalan, `zukko_oyin_bot`).
2. Vercel → Environment Variables: `GAME_BOT_TOKEN`, `GAME_BOT_USERNAME`.
3. Redeploy, so'ng `/api/game/setup?key=<TELEGRAM_WEBHOOK_SECRET>` ni oching: bot ulanadi va pastki **«🎮 O'ynash»** tugmasi o'rnatiladi.

Saytdagi «Telegram'da takrorlash» tugmasi va login botidagi `/play` buyrug'i endi o'yin botini ochadi. 19:00 eslatmasini o'yin boti yuboradi; foydalanuvchi o'yin botini hali ochmagan bo'lsa, login boti yuboradi.
