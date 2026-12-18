import React from 'react';
import { Bot, Crown, ExternalLink, Lock, Megaphone, MessageSquareLock, ShieldCheck, Users } from 'lucide-react';
import { reportAction } from '../utils/actionFeedback';

interface VexoraUniversalCyberShieldProps {
  isPro?: boolean;
  onOpenPro?: () => void;
}

const PROTECTION_MODES: Array<{
  id: string;
  title: string;
  badge: string;
  description: string;
  buttonLabel: string;
  href: string;
  icon: 'group' | 'channel' | 'chat';
  proOnly: boolean;
  highlights: string[];
}> = [
  {
    id: 'group-shield',
    title: 'Guruh / Chat Himoyasi',
    badge: '1 soniyada avto-o‘chirish',
    description:
      'Guruhga tashlangan zararli .apk, .exe, .ahk fayllar, fishing havolalar va spam xabarlarni 1 soniyada avtomatik o‘chirish.',
    buttonLabel: 'Guruhga Qo‘shish',
    href: 'https://t.me/vexora_rasmiy_bot?startgroup=shield',
    icon: 'group',
    proOnly: true,
    highlights: ['.apk / .exe / .ahk zararli fayllarni to‘sadi', 'Fishing va spam havolalarni darhol o‘chiradi'],
  },
  {
    id: 'channel-shield',
    title: 'Kanal va Izohlar Himoyasi',
    badge: 'Izohlar nazorati',
    description:
      'Kanal muhokamalaridagi (comments) firibgarlik havolalarini bloklash va avtomatik kiber-ogohlantirishlar chiqarish.',
    buttonLabel: 'Kanalga Ulash',
    href: 'https://t.me/vexora_rasmiy_bot?startchannel=shield',
    icon: 'channel',
    proOnly: true,
    highlights: ['Kommentlardagi soxta aksiyalarni bloklaydi', 'Obunachilar uchun avtomatik ogohlantirish chiqaradi'],
  },
  {
    id: 'private-radar',
    title: 'Shaxsiy Chat Radari',
    badge: '24/7 tezkor skaner',
    description: 'Shaxsiy chatda fayl, havola va to‘lov cheklarini tezkor tekshirish.',
    buttonLabel: 'Botda Tekshirish',
    href: 'https://t.me/vexora_rasmiy_bot?start=chat_radar',
    icon: 'chat',
    proOnly: false,
    highlights: ['Click / Payme cheklarini soniyada tekshiradi', 'Shubhali havola va fayllarni oldindan aniqlaydi'],
  },
];

export const VexoraUniversalCyberShield: React.FC<VexoraUniversalCyberShieldProps> = ({
  isPro = false,
  onOpenPro,
}) => {
  return (
    <div className="mt-10 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6 vexora-glass-card">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase flex items-center gap-1.5">
            <Bot className="w-3.5 h-3.5" />
            @vexora_rasmiy_bot Telegram Ekotizimi
          </p>
          <h3 className="mt-1 text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white">
            🛡️ Vexora Universal Kiber-Qalqon (Guruh + Kanal + Chat)
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
            Telegram guruhlaringiz, kanallaringiz va shaxsiy yozishmalaringizni @vexora_rasmiy_bot orqali real vaqtda himoyalang — Guruh va Kanal himoyasi Vexora PRO foydalanuvchilari uchun eksklyuziv tarzda ishlaydi.
          </p>
        </div>

        <a
          href="https://t.me/vexora_rasmiy_bot"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <Bot className="w-4 h-4 text-[#D97706]" />
          @vexora_rasmiy_bot
          <ExternalLink className="w-3.5 h-3.5 text-slate-300" />
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {PROTECTION_MODES.map((mode) => {
          const lockedByPro = mode.proOnly && !isPro;
          return (
            <div
              key={mode.id}
              className={`relative p-5 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1120] border transition-colors flex flex-col justify-between gap-5 ${
                mode.proOnly
                  ? 'border-amber-300/80 dark:border-amber-500/40 hover:border-[#D97706]'
                  : 'border-slate-200 dark:border-slate-800 hover:border-[#D97706]/70'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[#0F172A] dark:bg-[#D97706]/20 text-[#D97706] dark:text-amber-400 flex items-center justify-center shrink-0">
                    {mode.icon === 'group' && <Users className="w-5 h-5" />}
                    {mode.icon === 'channel' && <Megaphone className="w-5 h-5" />}
                    {mode.icon === 'chat' && <MessageSquareLock className="w-5 h-5" />}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {mode.proOnly && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-950 bg-amber-300 dark:bg-amber-400 px-2 py-0.5 rounded-lg whitespace-nowrap shadow-xs">
                        <Crown className="w-3 h-3" />
                        PRO
                      </span>
                    )}
                    <span className="text-[11px] font-semibold font-mono text-[#D97706] dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2.5 py-1 rounded-lg whitespace-nowrap">
                      {mode.badge}
                    </span>
                  </div>
                </div>

                <div>
                  <h4 className="text-base font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
                    <span>{mode.title}</span>
                  </h4>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {mode.description}
                  </p>
                </div>

                <ul className="space-y-1.5 pt-1 text-xs text-slate-700 dark:text-slate-300">
                  {mode.highlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {lockedByPro ? (
                <button
                  type="button"
                  onClick={() => {
                    reportAction('Guruh va Kanal himoyasi Vexora PRO rejimida ishlaydi — faollashtirish oynasi ochildi', {
                      type: 'info',
                      speak: false,
                    });
                    onOpenPro?.();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 text-white dark:text-amber-300 border border-[#D97706]/70 text-xs sm:text-sm font-semibold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400 shrink-0" />
                  <span>{mode.buttonLabel} (Vexora PRO)</span>
                  <Crown className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400 shrink-0" />
                </button>
              ) : (
                <a
                  href={mode.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => reportAction(`${mode.title} botda ochildi`, { speak: false })}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
                >
                  <span>{mode.buttonLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
