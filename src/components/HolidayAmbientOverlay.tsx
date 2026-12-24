import React from 'react';
import type { HolidayInfo } from '../types/qonun';

interface HolidayAmbientOverlayProps {
  holiday: HolidayInfo | null;
  enabled: boolean;
}

const PARTICLE_SEEDS = [
  { left: '4%', delay: '0s', dur: '11s', size: 10 },
  { left: '14%', delay: '1.8s', dur: '13s', size: 12 },
  { left: '24%', delay: '0.6s', dur: '10s', size: 9 },
  { left: '35%', delay: '2.9s', dur: '14s', size: 13 },
  { left: '47%', delay: '1.2s', dur: '12s', size: 11 },
  { left: '58%', delay: '3.4s', dur: '11.5s', size: 10 },
  { left: '68%', delay: '0.3s', dur: '13.5s', size: 14 },
  { left: '79%', delay: '2.1s', dur: '10.5s', size: 10 },
  { left: '89%', delay: '1.5s', dur: '12.5s', size: 12 },
  { left: '95%', delay: '3.8s', dur: '11s', size: 9 },
];

export const HolidayAmbientOverlay: React.FC<HolidayAmbientOverlayProps> = ({ holiday, enabled }) => {
  if (!holiday || !enabled) return null;

  const badgeByHoliday: Record<string, { label: string; colorClass: string; symbol: string }> = {
    yangiyil: {
      label: 'Yangi yil bezagi · Qor va oltin-zumrad',
      colorClass: 'from-emerald-600/30 via-amber-400/20 to-emerald-600/30',
      symbol: '❄',
    },
    vatan: {
      label: '14-yanvar · Vatan himoyachilari kiber-qalqoni',
      colorClass: 'from-sky-500/30 via-white/25 to-emerald-500/30',
      symbol: '🛡',
    },
    xotinqizlar: {
      label: '8-mart · Bahoriy lolalar va pushti-oltin nurlar',
      colorClass: 'from-pink-500/30 via-amber-300/25 to-rose-500/30',
      symbol: '🌷',
    },
    navruz: {
      label: '21-mart · Navro‘z va bahoriy ko‘katlar',
      colorClass: 'from-emerald-500/30 via-amber-400/25 to-lime-500/30',
      symbol: '🌿',
    },
    xotira: {
      label: '9-may · Tinchlik kabutari va xotira lentasi',
      colorClass: 'from-slate-400/25 via-amber-400/30 to-slate-400/25',
      symbol: '🕊',
    },
    mustaqillik: {
      label: '1-sentabr · Mustaqillik bayrog‘i va mushaklar',
      colorClass: 'from-sky-500/35 via-rose-500/20 to-emerald-500/35',
      symbol: '✨',
    },
    oqituvchi: {
      label: '1-oktabr · Oltin kuzgi barglar',
      colorClass: 'from-amber-500/35 via-orange-400/25 to-yellow-500/30',
      symbol: '🍂',
    },
    konstitutsiya: {
      label: '8-dekabr · Konstitutsiya va adolat tarozisi',
      colorClass: 'from-sky-600/30 via-amber-400/35 to-emerald-500/30',
      symbol: '⚖',
    },
    hayit: {
      label: 'Hayit ayyomi · Tinchlik va baraka',
      colorClass: 'from-emerald-600/30 via-amber-400/30 to-emerald-600/30',
      symbol: '🌙',
    },
  };

  const cfg = badgeByHoliday[holiday.id] || badgeByHoliday.yangiyil;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[15] overflow-hidden"
    >
      {/* Top Uzbekistan flag / holiday glow strip */}
      <div className={`h-1 w-full bg-gradient-to-r ${cfg.colorClass}`} />

      {/* Subtle corner emblem */}
      {(holiday.id === 'vatan' || holiday.id === 'mustaqillik' || holiday.id === 'konstitutsiya') && (
        <div className="absolute bottom-6 left-6 hidden md:flex items-center gap-2 rounded-2xl bg-[#0B1120]/70 border border-amber-400/30 px-3 py-2 text-[11px] font-semibold text-amber-100 backdrop-blur-md opacity-80">
          <span className="inline-flex h-3 w-5 overflow-hidden rounded-sm border border-white/20">
            <span className="h-full w-1/3 bg-[#1EB53A]" />
            <span className="h-full w-1/3 bg-white" />
            <span className="h-full w-1/3 bg-[#0099B5]" />
          </span>
          <span>{cfg.symbol} {holiday.name}</span>
        </div>
      )}

      {/* Gentle falling ambient particles */}
      <style>{`
        @keyframes vexoraHolidayFloat {
          0% {
            transform: translateY(-24px) translateX(0px) rotate(0deg);
            opacity: 0;
          }
          12% {
            opacity: 0.72;
          }
          85% {
            opacity: 0.55;
          }
          100% {
            transform: translateY(105vh) translateX(18px) rotate(160deg);
            opacity: 0;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .vexora-holiday-particle {
            animation: none !important;
            opacity: 0 !important;
          }
        }
      `}</style>

      {PARTICLE_SEEDS.map((p, idx) => (
        <span
          key={`${holiday.id}-${idx}`}
          className="vexora-holiday-particle absolute -top-6 select-none drop-shadow-[0_0_8px_rgba(245,158,11,0.45)]"
          style={{
            left: p.left,
            fontSize: `${p.size + 4}px`,
            animation: `vexoraHolidayFloat ${p.dur} linear ${p.delay} infinite`,
          }}
        >
          {holiday.id === 'yangiyil' && (idx % 2 === 0 ? '❄' : '✦')}
          {holiday.id === 'vatan' && (idx % 2 === 0 ? '🛡' : '⭐')}
          {holiday.id === 'xotinqizlar' && (idx % 2 === 0 ? '🌷' : '✿')}
          {holiday.id === 'navruz' && (idx % 2 === 0 ? '🌿' : '🌼')}
          {holiday.id === 'xotira' && (idx % 2 === 0 ? '🕊' : '✦')}
          {holiday.id === 'mustaqillik' && (idx % 3 === 0 ? '✨' : idx % 3 === 1 ? '🎊' : '★')}
          {holiday.id === 'oqituvchi' && (idx % 2 === 0 ? '🍂' : '🍁')}
          {holiday.id === 'konstitutsiya' && (idx % 2 === 0 ? '⚖' : '✦')}
          {holiday.id === 'hayit' && (idx % 2 === 0 ? '🌙' : '✦')}
        </span>
      ))}
    </div>
  );
};
