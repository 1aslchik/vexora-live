import type { HolidayInfo, UserAccount } from '../types/qonun';

// Uzbekistan national holidays active strictly from 00:00:00 to 23:59:59 local time
const HAYIT_DATES: Record<string, { name: string; greeting: string }> = {
  '2025-03-30': { name: 'Ramazon Hayiti', greeting: 'Ramazon Hayiti ayyomingiz muborak bo‘lsin!' },
  '2025-06-06': { name: 'Qurbon Hayiti', greeting: 'Qurbon Hayiti ayyomingiz muborak bo‘lsin!' },
  '2026-03-20': { name: 'Ramazon Hayiti', greeting: 'Ramazon Hayiti ayyomingiz muborak bo‘lsin!' },
  '2026-05-27': { name: 'Qurbon Hayiti', greeting: 'Qurbon Hayiti ayyomingiz muborak bo‘lsin!' },
  '2027-03-09': { name: 'Ramazon Hayiti', greeting: 'Ramazon Hayiti ayyomingiz muborak bo‘lsin!' },
  '2027-05-16': { name: 'Qurbon Hayiti', greeting: 'Qurbon Hayiti ayyomingiz muborak bo‘lsin!' },
};

export function detectActiveHoliday(now: Date = new Date(), overrideSlug?: string): HolidayInfo | null {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const override = (overrideSlug || '').trim().toLowerCase();

  if (override === 'navruz' || (month === 3 && day === 21)) {
    return {
      id: 'navruz',
      name: 'Navro‘z umumxalq bayrami',
      greeting: 'Navro‘z ayyomingiz muborak bo‘lsin! Bahoriy yangilanish va adolat hamrohingiz bo‘lsin.',
      subtitle: '21-mart · 00:00–23:59 bayram dizayni faol',
      accentClass: 'from-emerald-800 via-slate-900 to-amber-900',
      ribbonBgClass: 'bg-emerald-900 text-amber-100 border-b border-amber-500/40',
    };
  }

  if (override === 'mustaqillik' || (month === 9 && day === 1)) {
    return {
      id: 'mustaqillik',
      name: 'O‘zbekiston Mustaqilligi kuni',
      greeting: 'Mustaqillik bayramingiz muborak bo‘lsin! Vatanimiz ravnaqi va qonun ustuvorligi abadiy bo‘lsin.',
      subtitle: '1-sentabr · 00:00–23:59 bayram dizayni faol',
      accentClass: 'from-sky-900 via-slate-900 to-emerald-900',
      ribbonBgClass: 'bg-slate-900 text-amber-200 border-b border-emerald-400/40',
    };
  }

  if (override === 'konstitutsiya' || (month === 12 && day === 8)) {
    return {
      id: 'konstitutsiya',
      name: 'O‘zbekiston Konstitutsiyasi kuni',
      greeting: 'O‘zbekiston Respublikasi Konstitutsiyasi kuni muborak bo‘lsin! Huquqlaringiz doimo himoyada.',
      subtitle: '8-dekabr · 00:00–23:59 bayram dizayni faol',
      accentClass: 'from-slate-950 via-slate-900 to-amber-950',
      ribbonBgClass: 'bg-slate-900 text-amber-200 border-b border-amber-500/50',
    };
  }

  if (override === 'yangiyil' || (month === 12 && day === 31) || (month === 1 && day === 1)) {
    return {
      id: 'yangiyil',
      name: 'Yangi yil bayrami',
      greeting: 'Yangi yilingiz muborak bo‘lsin! Yangi yilda barcha ishlaringizda qonuniy xotirjamlik tilaymiz.',
      subtitle: 'Yangi yil · 00:00–23:59 bayram dizayni faol',
      accentClass: 'from-slate-950 via-indigo-950 to-amber-950',
      ribbonBgClass: 'bg-slate-900 text-amber-100 border-b border-amber-400/40',
    };
  }

  if (override === 'hayit' || HAYIT_DATES[isoDate]) {
    const hayit = HAYIT_DATES[isoDate] || {
      name: 'Hayit ayyomi',
      greeting: 'Muborak Hayit ayyomingiz qutlug‘ bo‘lsin! Xonadoningizga tinchlik va baraka tilaymiz.',
    };
    return {
      id: 'hayit',
      name: hayit.name,
      greeting: hayit.greeting,
      subtitle: 'Hayit ayyomi · 00:00–23:59 bayram dizayni faol',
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
      expiresLabel: 'Oila a’zosi VIP himoyasi (1 ta PRO — 3 ta yaqin odam)',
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
