// Har kuni 19:00 (Asia/Tashkent) — Vercel Schedules (vercel.json → schedules.daily-reminder).
// Ochiq URL'i yo'q: uni faqat Vercel'ning rejalashtiruvchisi chaqira oladi
import { handleSchedule } from '@vercel/schedules';
import { sendReminders, tashkentDay } from '../_lib/tg.js';

export const POST = handleSchedule(async (meta) => {
  // uzilishdan keyin eski ishga tushirishlar kelsa — boshqa kunniki bo'lsa, o'tkazib yuboramiz
  if (tashkentDay(meta.scheduledAt.getTime()) !== tashkentDay()) return;
  const sent = await sendReminders();
  console.log(`eslatma: ${sent} ta yuborildi (${meta.executionId})`);
});
