import type { HolidayInfo, UserAccount } from '../types/qonun';

// Uzbekistan national holidays active for 5 days:
// 2 days before, the holiday day itself, and 2 days after.
const HAYIT_DATES: Array<{ iso: string; name: string; greeting: string }> = [
  { iso: '2025-03-30', name: 'Ramazon Hayiti', greeting: 'Ramazon Hayiti ayyomingiz muborak bo‘lsin!' },
  { iso: '2025-06-06', name: 'Qurbon Hayiti', greeting: 'Qurbon Hayiti ayyomingiz muborak bo‘lsin!' },
  { iso: '2026-03-20', name: 'Ramazon Hayiti', greeting: 'Ramazon Hayiti ayyomingiz muborak bo‘lsin!' },
  { iso: '2026-05-27', name: 'Qurbon Hayiti', greeting: 'Qurbon Hayiti ayyomingiz muborak bo‘lsin!' },
  { iso: '2027-03-09', name: 'Ramazon Hayiti', greeting: 'Ramazon Hayiti ayyomingiz muborak bo‘lsin!' },
  { iso: '2027-05-16', name: 'Qurbon Hayiti', greeting: 'Qurbon Hayiti ayyomingiz muborak bo‘lsin!' },
];

function startOfDayMs(year: number, month: number, day: number): number {
  return new Date(year, month - 1, day).getTime();
}

function isWithin5DayWindow(now: Date, month: number, day: number): boolean {
  const todayMs = startOfDayMs(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const msPerDay = 86_400_000;
  for (const offsetYear of [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]) {
    const targetMs = startOfDayMs(offsetYear, month, day);
    const diffDays = Math.round((todayMs - targetMs) / msPerDay);
    if (diffDays >= -2 && diffDays <= 2) {
      return true;
    }
  }
  return false;
}

function isWithinIso5DayWindow(now: Date, isoDate: string): boolean {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  const todayMs = startOfDayMs(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const targetMs = startOfDayMs(y, m, d);
  const diffDays = Math.round((todayMs - targetMs) / 86_400_000);
  return diffDays >= -2 && diffDays <= 2;
}

export function detectActiveHoliday(now: Date = new Date(), overrideSlug?: string): HolidayInfo | null {
  const override = (overrideSlug || '').trim().toLowerCase();

  // 1. Yangi yil (31-dekabr – 1-yanvar) => Dec 29 – Jan 3
  if (
    override === 'yangiyil' ||
    isWithin5DayWindow(now, 12, 31) ||
    isWithin5DayWindow(now, 1, 1)
  ) {
    return {
      id: 'yangiyil',
      name: 'Yangi yil bayrami',
      greeting: 'Yangi yilingiz muborak bo‘lsin! Yangi yilda barcha ishlaringizda qonuniy xotirjamlik va muvaffaqiyat tilaymiz.',
      subtitle: '31-dekabr – 1-yanvar · 5 kunlik bayram bezagi faol',
      accentClass: 'from-slate-950 via-emerald-950 to-amber-950',
      ribbonBgClass: 'bg-emerald-950 text-amber-100 border-b border-amber-400/50',
    };
  }

  // 2. Vatan himoyachilari kuni (14-yanvar) => Jan 12 – Jan 16
  if (override === 'vatan' || isWithin5DayWindow(now, 1, 14)) {
    return {
      id: 'vatan',
      name: 'Vatan himoyachilari kuni',
      greeting: '14-yanvar — Vatan himoyachilari kuni muborak bo‘lsin! Tinchlik, jasorat va kiber-xavfsizlik hamisha yor bo‘lsin.',
      subtitle: '14-yanvar · 5 kunlik bayram bezagi faol',
      accentClass: 'from-sky-950 via-slate-900 to-emerald-950',
      ribbonBgClass: 'bg-sky-950 text-amber-100 border-b border-emerald-400/50',
    };
  }

  // 3. Xotin-qizlar kuni (8-mart) => Mar 6 – Mar 10
  if (override === 'xotinqizlar' || isWithin5DayWindow(now, 3, 8)) {
    return {
      id: 'xotinqizlar',
      name: 'Xalqaro xotin-qizlar kuni',
      greeting: '8-mart — Xalqaro xotin-qizlar kuni muborak bo‘lsin! Bahoriy lolalar va cheksiz ehtirom tilaymiz.',
      subtitle: '8-mart · 5 kunlik bayram bezagi faol',
      accentClass: 'from-rose-950 via-slate-900 to-amber-950',
      ribbonBgClass: 'bg-rose-950 text-amber-100 border-b border-pink-400/50',
    };
  }

  // 4. Navro‘z (21-mart) => Mar 19 – Mar 23
  if (override === 'navruz' || isWithin5DayWindow(now, 3, 21)) {
    return {
      id: 'navruz',
      name: 'Navro‘z umumxalq bayrami',
      greeting: 'Navro‘z ayyomingiz muborak bo‘lsin! Sumalak, bahoriy yangilanish va adolat xonadoningizga fayz olib kelsin.',
      subtitle: '21-mart · 5 kunlik bayram bezagi faol',
      accentClass: 'from-emerald-900 via-slate-900 to-amber-900',
      ribbonBgClass: 'bg-emerald-900 text-amber-100 border-b border-amber-500/50',
    };
  }

  // 5. Xotira va qadrlash kuni (9-may) => May 7 – May 11
  if (override === 'xotira' || isWithin5DayWindow(now, 5, 9)) {
    return {
      id: 'xotira',
      name: 'Xotira va qadrlash kuni',
      greeting: '9-may — Xotira va qadrlash kuni! Tinch osmonimiz va jasur ajdodlarimiz xotirasi abadiy qadrlanadi.',
      subtitle: '9-may · 5 kunlik bayram bezagi faol',
      accentClass: 'from-slate-950 via-slate-900 to-amber-950',
      ribbonBgClass: 'bg-slate-900 text-amber-100 border-b border-amber-500/50',
    };
  }

  // 6. Mustaqillik kuni (1-sentabr) => Aug 30 – Sep 3
  if (override === 'mustaqillik' || isWithin5DayWindow(now, 9, 1)) {
    return {
      id: 'mustaqillik',
      name: 'O‘zbekiston Mustaqilligi kuni',
      greeting: 'Mustaqillik bayramingiz muborak bo‘lsin! Vatanimiz ravnaqi va qonun ustuvorligi abadiy bo‘lsin.',
      subtitle: '1-sentabr · 5 kunlik bayram bezagi faol',
      accentClass: 'from-sky-900 via-slate-900 to-emerald-900',
      ribbonBgClass: 'bg-slate-900 text-amber-200 border-b border-emerald-400/50',
    };
  }

  // 7. O‘qituvchi va murabbiylar kuni (1-oktabr) => Sep 29 – Oct 3
  if (override === 'oqituvchi' || isWithin5DayWindow(now, 10, 1)) {
    return {
      id: 'oqituvchi',
      name: 'O‘qituvchi va murabbiylar kuni',
      greeting: '1-oktabr — O‘qituvchi va murabbiylar kuni muborak bo‘lsin! Ilm-ma’rifat nurini taratayotgan ustozlarga tashakkur.',
      subtitle: '1-oktabr · 5 kunlik bayram bezagi faol',
      accentClass: 'from-amber-950 via-slate-900 to-orange-950',
      ribbonBgClass: 'bg-amber-950 text-amber-100 border-b border-amber-400/50',
    };
  }

  // 8. Konstitutsiya kuni (8-dekabr) => Dec 6 – Dec 10
  if (override === 'konstitutsiya' || isWithin5DayWindow(now, 12, 8)) {
    return {
      id: 'konstitutsiya',
      name: 'O‘zbekiston Konstitutsiyasi kuni',
      greeting: '8-dekabr — O‘zbekiston Respublikasi Konstitutsiyasi kuni muborak bo‘lsin! Adolat va huquqingiz doimo himoyada.',
      subtitle: '8-dekabr · 5 kunlik bayram bezagi faol',
      accentClass: 'from-slate-950 via-sky-950 to-amber-950',
      ribbonBgClass: 'bg-slate-900 text-amber-200 border-b border-amber-500/60',
    };
  }

  // Hayit (5-day window)
  const hayitMatch = HAYIT_DATES.find((h) => isWithinIso5DayWindow(now, h.iso));
  if (override === 'hayit' || hayitMatch) {
    const info = hayitMatch || {
      name: 'Hayit ayyomi',
      greeting: 'Muborak Hayit ayyomingiz qutlug‘ bo‘lsin! Xonadoningizga tinchlik va baraka tilaymiz.',
    };
    return {
      id: 'hayit',
      name: info.name,
      greeting: info.greeting,
      subtitle: 'Hayit ayyomi · 5 kunlik bayram bezagi faol',
      accentClass: 'from-emerald-950 via-slate-900 to-amber-950',
      ribbonBgClass: 'bg-emerald-950 text-amber-100 border-b border-amber-500/40',
    };
  }

  return null;
}

export function isUserBirthdayToday(account: UserAccount | null, now: Date = new Date()): boolean {
  if (!account || !account.birthday) return false;
  const parts = account.birthday.split('-');
  if (parts.length !== 3) return false;
  const bMonth = Number(parts[1]);
  const bDay = Number(parts[2]);
  return now.getMonth() + 1 === bMonth && now.getDate() === bDay;
}

export function isProActive(
  account: UserAccount | null,
  now: Date = new Date(),
  familyGrantedEmails: string[] = []
): {
  active: boolean;
  reason: 'birthday' | 'paid' | 'family' | 'none';
  expiresLabel: string;
} {
  if (!account) {
    return { active: false, reason: 'none', expiresLabel: '' };
  }

  if (isUserBirthdayToday(account, now)) {
    return {
      active: true,
      reason: 'birthday',
      expiresLabel: 'Bugun 23:59:59 gacha (Tug‘ilgan kun sovg‘asi)',
    };
  }

  if (account.proExpiresAt) {
    const exp = new Date(account.proExpiresAt);
    if (exp.getTime() > now.getTime()) {
      const isLifetimeOwner =
        account.lastProCode === 'ASLIDDIN-VIP-2026' ||
        exp.getTime() - now.getTime() > 365 * 5 * 24 * 60 * 60 * 1000;
      return {
        active: true,
        reason: 'paid',
        expiresLabel: isLifetimeOwner
          ? 'VIP Umrbod Himoya'
          : exp.toLocaleDateString('uz-UZ', { year: 'numeric', month: 'long', day: 'numeric' }),
      };
    }
  }

  const emailLower = (account.email || '').trim().toLowerCase();
  if (emailLower && familyGrantedEmails.map((e) => e.toLowerCase()).includes(emailLower)) {
    return {
      active: true,
      reason: 'family',
      expiresLabel: 'Oila a’zosi VIP himoyasi (1 ta PRO — 3 ta qurilma)',
    };
  }

  return { active: false, reason: 'none', expiresLabel: '' };
}

export function daysUntilDate(dueDateStr: string, now: Date = new Date()): number {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = dueDateStr.split('-').map(Number);
  if (!y || !m || !d) return 999;
  const targetStart = new Date(y, m - 1, d).getTime();
  return Math.round((targetStart - todayStart) / (1000 * 60 * 60 * 24));
}
