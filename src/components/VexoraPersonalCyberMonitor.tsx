import React, { useEffect, useState } from 'react';
import {
  BellRing,
  Briefcase,
  Car,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  ShieldAlert,
} from 'lucide-react';
import {
  type CyberMonitorDirection,
  type CyberMonitorProfile,
  loadCyberMonitorProfile,
  saveCyberMonitorProfile,
} from '../utils/storage';
import { reportAction } from '../utils/actionFeedback';

interface VexoraPersonalCyberMonitorProps {
  compact?: boolean;
}

const MONITOR_DIRECTIONS: Array<{
  id: CyberMonitorDirection;
  title: string;
  subtitle: string;
  alertSample: string;
  icon: 'car' | 'shop' | 'student' | 'all';
}> = [
  {
    id: 'haydovchi',
    title: 'Haydovchi',
    subtitle: 'YPX jarima va avto-firibgarlik nazorati',
    alertSample: 'Soxta jarima SMSlari, soxta sug‘urta/radar havolalari va avto-savdo aldovlaridan ogohlantiradi.',
    icon: 'car',
  },
  {
    id: 'tadbirkor',
    title: 'Tadbirkor / Onlayn Do‘kon',
    subtitle: 'To‘lov cheki va hamkor xavfsizligi',
    alertSample: 'Soxta Payme/Click cheklari, zaklad firibgarlari va kanal izohlaridagi spam hujumlaridan himoyalaydi.',
    icon: 'shop',
  },
  {
    id: 'talaba',
    title: 'Talaba / Xodim',
    subtitle: 'Ish, grant va shaxsiy karta himoyasi',
    alertSample: 'Soxta ish/grant e’lonlari, zararli .apk fayllar va karta SMS-kodini so‘rovchi fishingdan asraydi.',
    icon: 'student',
  },
  {
    id: 'barcha',
    title: 'Barcha kiber-xavflar',
    subtitle: 'To‘liq 24/7 universal kiber-monitor',
    alertSample: 'Barcha yangi fishing domenlar, deepfake qo‘ng‘iroqlar, zararli fayllar va firibgarlik sxemalarini yuboradi.',
    icon: 'all',
  },
];

export const VexoraPersonalCyberMonitor: React.FC<VexoraPersonalCyberMonitorProps> = ({ compact = false }) => {
  const [profile, setProfile] = useState<CyberMonitorProfile>(() => loadCyberMonitorProfile());

  useEffect(() => {
    const syncHandler = () => {
      setProfile(loadCyberMonitorProfile());
    };
    window.addEventListener('vexora-cyber-monitor-updated', syncHandler);
    window.addEventListener('storage', syncHandler);
    return () => {
      window.removeEventListener('vexora-cyber-monitor-updated', syncHandler);
      window.removeEventListener('storage', syncHandler);
    };
  }, []);

  const handleSelectDirection = (dir: CyberMonitorDirection) => {
    const next = saveCyberMonitorProfile(dir, false);
    setProfile(next);
    const chosen = MONITOR_DIRECTIONS.find((d) => d.id === dir);
    reportAction(`Kiber-Monitor yo‘nalishi saqlandi: ${chosen?.title || dir}`, { speak: false });
  };

  const handleActivateInBot = () => {
    const next = saveCyberMonitorProfile(profile.direction, true);
    setProfile(next);
    reportAction('@vexora_rasmiy_bot Kiber-Monitor faollashtirildi', { speak: false });
  };

  const selectedMeta = MONITOR_DIRECTIONS.find((d) => d.id === profile.direction) || MONITOR_DIRECTIONS[3];
  const botDeepLink = `https://t.me/vexora_rasmiy_bot?start=monitor_${profile.direction}`;

  return (
    <div
      className={`${
        compact ? 'mt-6' : 'mt-10'
      } bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5 vexora-glass-card`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase flex items-center gap-1.5">
            <BellRing className="w-3.5 h-3.5" />
            Vexora Shaxsiy Kiber-Monitor
          </p>
          <h3 className="mt-1 text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white">
            Yo‘nalish bo‘yicha avtomatik kiber-ogohlantirishlar
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
            Faoliyat yo‘nalishingizni tanlang — sohangizga oid yangi firibgarlik sxemalari, zararli havolalar va xavfsizlik signallari @vexora_rasmiy_bot orqali yuborib boriladi.
          </p>
        </div>

        <a
          href={botDeepLink}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleActivateInBot}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0"
        >
          <BellRing className="w-4 h-4 shrink-0" />
          <span>Telegram Botda Faollashtirish</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {MONITOR_DIRECTIONS.map((dir) => {
          const isSelected = profile.direction === dir.id;
          return (
            <button
              key={dir.id}
              type="button"
              onClick={() => handleSelectDirection(dir.id)}
              aria-pressed={isSelected}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                isSelected
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-[#0F172A] dark:border-[#D97706] shadow-sm'
                  : 'bg-white dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#D97706]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-white/15 text-amber-300 dark:text-white'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-[#D97706] dark:text-amber-400'
                  }`}
                >
                  {dir.icon === 'car' && <Car className="w-4 h-4" />}
                  {dir.icon === 'shop' && <Briefcase className="w-4 h-4" />}
                  {dir.icon === 'student' && <GraduationCap className="w-4 h-4" />}
                  {dir.icon === 'all' && <ShieldAlert className="w-4 h-4" />}
                </div>
                {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-white shrink-0" />}
              </div>

              <div>
                <p className="text-sm font-bold leading-snug">{dir.title}</p>
                <p
                  className={`mt-0.5 text-xs ${
                    isSelected ? 'text-slate-200 dark:text-amber-50' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {dir.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="text-slate-700 dark:text-slate-300">
          <strong className="text-[#0F172A] dark:text-white">Tanlangan yo‘nalish ({selectedMeta.title}):</strong>{' '}
          {selectedMeta.alertSample}
        </div>
        <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
          {profile.activatedAt
            ? `Botga ulangan (${new Date(profile.activatedAt).toLocaleDateString('uz-UZ')})`
            : 'Qurilmada saqlangan'}
        </span>
      </div>
    </div>
  );
};
