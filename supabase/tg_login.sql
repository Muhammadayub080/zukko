-- Supabase → SQL Editor'da bir marta ishga tushiring (sayt Vercel'da ishlashi uchun kerak).
-- Telegram orqali kirish. Kodning o'zi emas, faqat izi (HMAC) saqlanadi.
drop table if exists public.tg_login;   -- oldingi sinov sxemasi (kerak emas)

create table if not exists public.tg_users (
  chat_id    bigint primary key,           -- Telegram foydalanuvchisi
  lang       text,                         -- uz | ru | en
  phone      text,                         -- bot orqali tasdiqlangan raqam: 998901234567
  tg_name    text,
  msg_id     bigint,                       -- botdagi oxirgi kod xabari
  updated_at timestamptz not null default now()
);
create table if not exists public.tg_codes (
  code_hash  text primary key,             -- HMAC-SHA256(kod)
  chat_id    bigint not null,
  phone      text not null,
  tg_name    text,
  lang       text,
  expires_at timestamptz not null,         -- berilgandan 6 daqiqa
  used       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists tg_codes_chat on public.tg_codes (chat_id) where not used;
create table if not exists public.tg_fails (  -- noto'g'ri kod urinishlari (taxmin qilishdan himoya)
  id bigint generated always as identity primary key,
  ip text not null,
  at timestamptz not null default now()
);
create index if not exists tg_fails_ip on public.tg_fails (ip, at);

-- RLS yoqiladi va ruxsat berilmaydi: jadvallarni faqat server (service_role) o'qiy oladi
alter table public.tg_users enable row level security;
alter table public.tg_codes enable row level security;
alter table public.tg_fails enable row level security;
