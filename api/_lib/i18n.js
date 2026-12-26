// Bot matnlari: o'zbek, rus, ingliz
export const LANGS = { uz: "🇺🇿 O'zbekcha", ru: '🇷🇺 Русский', en: '🇬🇧 English' };

const T = {
  uz: {
    playBtn: "🎮 So'zlarni takrorlash",
    openGame: (b) => `🎮 So'z o'yini alohida botda: @${b}\nPastdagi tugmani bosing — o'yin boti ochiladi.`,
    gameHello: (name) => `Salom, ${name}! 👋\n\n<b>Zukko o'yini</b> — saytda yodlagan so'zlaringizni o'yin orqali takrorlaysiz.\nHar kuni <b>19:00</b> da, agar o'sha kuni o'ynamagan bo'lsangiz, eslatib qo'yaman.`,
    gameMenu: { start: 'Boshlash', play: "O'yinni ochish", settings: 'Til' },
    play: (n) => n ? `🎮 <b>So'z o'yini</b>

Yodlangan <b>${n} ta</b> so'zingizdan o'yin tayyor. Qaysi tillarda o'ynashni o'yin ichida tanlaysiz.` : `🎮 <b>So'z o'yini</b>

Hali yodlangan so'zingiz yo'q. Saytda so'zni tarjima qilib, <b>«Yodlash»</b> tugmasini bosing — so'ng shu yerda o'ynaysiz. Hozircha namuna so'zlar bilan sinab ko'ring.`,
    noApp: "O'yin hali sozlanmagan (APP_URL yo'q).",
    reminder: (n, s) => `⏰ <b>Bugun so'zlarni takrorlamadingiz!</b>

Yodlangan <b>${n} ta</b> so'zingiz sizni kutyapti. 2 daqiqalik o'yin — va ular esdan chiqmaydi.${s > 1 ? `
🔥 <b>${s} kunlik</b> seriyangizni uzmang!` : ''}`,
    chooseLang: '🌐 Tilni tanlang:',
    langSaved: "✅ Til saqlandi: O'zbekcha",
    welcome: (n) => `Salom, ${n}! 👋\n\n<b>Zukko</b> — so'z yodlash ustozi.\nSaytga kirish uchun pastdagi <b>«🔐 Login»</b> tugmasini bosing.`,
    login: '🔐 Login',
    getCode: '🔑 Yangi kod olish',
    welcomeBack: (n) => `Qaytganingizdan xursandmiz, ${n}! 👋\n\nRaqamingiz saqlangan — hech narsa kiritish shart emas.\nPastdagi <b>«🔑 Yangi kod olish»</b> tugmasini bosing.`,
    askPhone: '📱 Telefon raqamingizni yuboring — pastdagi <b>«📱 Raqamni yuborish»</b> tugmasini bosing.\n\nBot sizga <b>6 xonali kod</b> beradi.',
    sendPhone: '📱 Raqamni yuborish',
    typedPhone: "🔒 Xavfsizlik uchun raqamni qo'lda yozmang — pastdagi <b>«📱 Raqamni yuborish»</b> tugmasini bosing. Shunda Telegram raqam sizniki ekanini tasdiqlaydi.",
    notOwn: "Faqat <b>o'zingizning</b> raqamingizni yuboring.",
    badPhone: "Raqamni o'qib bo'lmadi. Qaytadan urinib ko'ring.",
    phoneOk: (p) => `✅ Raqam tasdiqlandi: <b>+${p}</b>`,
    code: (c, t) => `🔐 <b>Zukko</b> — kirish kodi:\n\n<code>${c}</code>\n\nKodni saytdagi <b>«Telegram orqali kirish»</b> oynasiga kiriting.\n⏱ <b>6 daqiqa</b> amal qiladi (<b>${t}</b> gacha).\n\n⚠️ Kodni hech kimga bermang.`,
    newCode: '🔄 Yangi kod',
    refreshed: '✅ Yangi kod — 6 daqiqa amal qiladi.',
    cancelled: '❌ Bu kod bekor qilingan.',
    used: "✅ Kod ishlatildi — Zukko'ga kirdingiz.",
    needLogin: 'Avval «🔐 Login» tugmasini bosing.',
    settings: '⚙️ Sozlamalar\n\nTilni almashtirish:',
    newChat: '🆕 Yangi suhbat boshlandi. Eski kodlar bekor qilindi.',
    menu: { start: 'Boshlash', login: 'Saytga kirish kodi', play: "Yodlangan so'zlardan o'yin", settings: 'Sozlamalar (til)', newchat: 'Yangi suhbat' },
  },
  ru: {
    playBtn: '🎮 Повторить слова',
    openGame: (b) => `🎮 Игра со словами — в отдельном боте: @${b}\nНажмите кнопку ниже, чтобы открыть его.`,
    gameHello: (name) => `Привет, ${name}! 👋\n\n<b>Игра Zukko</b> — повторяйте слова, выученные на сайте, в игре.\nКаждый день в <b>19:00</b> напомню, если вы ещё не играли.`,
    gameMenu: { start: 'Начать', play: 'Открыть игру', settings: 'Язык' },
    play: (n) => n ? `🎮 <b>Игра со словами</b>

Игра из ваших <b>${n}</b> выученных слов готова. Языки выберете внутри игры.` : `🎮 <b>Игра со словами</b>

Выученных слов пока нет. Переведите слово на сайте и нажмите <b>«Yodlash»</b> — потом играйте здесь. А пока попробуйте на примерах.`,
    noApp: 'Игра ещё не настроена (нет APP_URL).',
    reminder: (n, s) => `⏰ <b>Сегодня вы не повторили слова!</b>

Вас ждут <b>${n}</b> выученных слов. Игра на 2 минуты — и они не забудутся.${s > 1 ? `
🔥 Не прерывайте серию: <b>${s} дн.</b>!` : ''}`,
    chooseLang: '🌐 Выберите язык:',
    langSaved: '✅ Язык сохранён: Русский',
    welcome: (n) => `Привет, ${n}! 👋\n\n<b>Zukko</b> — помощник для запоминания слов.\nЧтобы войти на сайт, нажмите <b>«🔐 Войти»</b> ниже.`,
    login: '🔐 Войти',
    getCode: '🔑 Получить новый код',
    welcomeBack: (n) => `С возвращением, ${n}! 👋\n\nВаш номер сохранён — ничего вводить не нужно.\nНажмите <b>«🔑 Получить новый код»</b> ниже.`,
    askPhone: '📱 Отправьте свой номер — нажмите кнопку <b>«📱 Отправить номер»</b> ниже.\n\nБот пришлёт <b>6-значный код</b>.',
    sendPhone: '📱 Отправить номер',
    typedPhone: '🔒 В целях безопасности не вводите номер вручную — нажмите <b>«📱 Отправить номер»</b>. Так Telegram подтвердит, что номер ваш.',
    notOwn: 'Отправьте, пожалуйста, <b>свой</b> номер.',
    badPhone: 'Не удалось прочитать номер. Попробуйте ещё раз.',
    phoneOk: (p) => `✅ Номер подтверждён: <b>+${p}</b>`,
    code: (c, t) => `🔐 <b>Zukko</b> — код для входа:\n\n<code>${c}</code>\n\nВведите код на сайте в окне <b>«Войти через Telegram»</b>.\n⏱ Действует <b>6 минут</b> (до <b>${t}</b>).\n\n⚠️ Никому не сообщайте код.`,
    newCode: '🔄 Новый код',
    refreshed: '✅ Новый код — действует 6 минут.',
    cancelled: '❌ Этот код отменён.',
    used: '✅ Код использован — вы вошли в Zukko.',
    needLogin: 'Сначала нажмите «🔐 Войти».',
    settings: '⚙️ Настройки\n\nСменить язык:',
    newChat: '🆕 Новый чат начат. Старые коды отменены.',
    menu: { start: 'Начать', login: 'Код для входа на сайт', play: 'Игра из выученных слов', settings: 'Настройки (язык)', newchat: 'Новый чат' },
  },
  en: {
    playBtn: '🎮 Review words',
    openGame: (b) => `🎮 The word game lives in a separate bot: @${b}\nTap the button below to open it.`,
    gameHello: (name) => `Hi, ${name}! 👋\n\n<b>Zukko game</b> — review the words you learned on the website by playing.\nEvery day at <b>19:00</b> I'll remind you if you haven't played yet.`,
    gameMenu: { start: 'Start', play: 'Open the game', settings: 'Language' },
    play: (n) => n ? `🎮 <b>Word game</b>

A game from your <b>${n}</b> learned words is ready. You'll pick the languages inside the game.` : `🎮 <b>Word game</b>

No learned words yet. Translate a word on the website and tap <b>«Yodlash»</b> — then play here. Meanwhile, try it with sample words.`,
    noApp: "The game isn't set up yet (no APP_URL).",
    reminder: (n, s) => `⏰ <b>You haven't reviewed your words today!</b>

<b>${n}</b> learned words are waiting. A 2-minute game keeps them fresh.${s > 1 ? `
🔥 Don't break your <b>${s}-day</b> streak!` : ''}`,
    chooseLang: '🌐 Choose your language:',
    langSaved: '✅ Language saved: English',
    welcome: (n) => `Hi, ${n}! 👋\n\n<b>Zukko</b> — your word-learning tutor.\nTo sign in to the website, tap <b>«🔐 Login»</b> below.`,
    login: '🔐 Login',
    getCode: '🔑 Get a new code',
    welcomeBack: (n) => `Welcome back, ${n}! 👋\n\nYour number is saved — nothing to enter.\nTap <b>«🔑 Get a new code»</b> below.`,
    askPhone: '📱 Share your phone number — tap <b>«📱 Share number»</b> below.\n\nThe bot will send you a <b>6-digit code</b>.',
    sendPhone: '📱 Share number',
    typedPhone: "🔒 For security, don't type the number — tap <b>«📱 Share number»</b> so Telegram confirms it's yours.",
    notOwn: 'Please share <b>your own</b> number.',
    badPhone: "Couldn't read the number. Please try again.",
    phoneOk: (p) => `✅ Number confirmed: <b>+${p}</b>`,
    code: (c, t) => `🔐 <b>Zukko</b> — sign-in code:\n\n<code>${c}</code>\n\nEnter it on the website in the <b>«Sign in with Telegram»</b> window.\n⏱ Valid for <b>6 minutes</b> (until <b>${t}</b>).\n\n⚠️ Never share this code.`,
    newCode: '🔄 New code',
    refreshed: '✅ New code — valid for 6 minutes.',
    cancelled: '❌ This code was cancelled.',
    used: "✅ Code used — you're signed in to Zukko.",
    needLogin: 'Tap «🔐 Login» first.',
    settings: '⚙️ Settings\n\nChange language:',
    newChat: '🆕 New chat started. Old codes were cancelled.',
    menu: { start: 'Start', login: 'Website sign-in code', play: 'Game from learned words', settings: 'Settings (language)', newchat: 'New chat' },
  },
};
export const t = (lang) => T[lang] || T.uz;
// «🔐 Login» tugmasi qaysi tilda bosilgan bo'lsa ham taniymiz
export const isLoginText = (s) => Object.values(T).some((x) => x.login === s);
// «🔑 Yangi kod olish» tugmasi (istalgan tilda)
export const isCodeText = (s) => Object.values(T).some((x) => x.getCode === s);
// ☰ menyu buyruqlari (har bir til uchun)
export const commandsFor = (lang) => Object.entries(t(lang).menu).map(([command, description]) => ({ command, description }));
