-- Supabase → SQL Editor'da bir marta ishga tushiring (tg_login.sql'dan keyin).
-- Telegram Mini App: yodlangan so'zlardan o'yin va har kuni 19:00 dagi eslatma
alter table public.tg_users
  add column if not exists words       jsonb,        -- saytdagi «Yodlangan so'zlar»: [{"uz":"ovqat","en":"food","ru":"еда","de":"das Essen","ar":"طَعَام","ar_r":"ta'am"}]
  add column if not exists game_langs  text[],       -- o'yin tillari: {en,ru}
  add column if not exists last_played timestamptz,  -- oxirgi o'yin (bugun o'ynagan bo'lsa eslatma yuborilmaydi)
  add column if not exists streak      int not null default 0,  -- necha kun ketma-ket takrorlagan
  add column if not exists reminded_on date;         -- oxirgi eslatma kuni (Toshkent vaqti)
create index if not exists tg_users_phone on public.tg_users (phone);
-- Alohida o'yin boti: foydalanuvchi uni ochganmi (ochgan bo'lsa 19:00 eslatmasini o'yin boti yuboradi)
alter table public.tg_users add column if not exists game_started boolean not null default false;
