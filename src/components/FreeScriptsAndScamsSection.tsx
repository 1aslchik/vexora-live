import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Car,
  Check,
  Copy,
  ShieldAlert,
  ShoppingBag,
  Smartphone,
  CreditCard,
  MessageSquareWarning,
  Link2,
  Bot,
} from 'lucide-react';
import { SpeakButton } from './SpeakButton';
import { reportAction } from '../utils/actionFeedback';

interface ScriptScenario {
  id: 'ypx' | 'dokon' | 'ishxona';
  label: string;
  title: string;
  article: string;
  icon: React.FC<{ className?: string }>;
  sentences: string[];
  tip: string;
}

const LIVE_SCRIPTS: ScriptScenario[] = [
  {
    id: 'ypx',
    label: 'YPX to‘xtatganda',
    title: 'YPX inspektori to‘xtatganda 15 soniyalik javob',
    article: 'VM 172-son qaror (18-band) · MJtK 276-modda',
    icon: Car,
    sentences: [
      'Assalomu alaykum! Iltimos, xizmat guvohnomangizni ko‘rsating va to‘xtatish sababini aniq ayting.',
      'Men qoidabuzarlik sodir etgan bo‘lsam, buni tasdiqlovchi video yoki foto dalilni ko‘rsatishingizni so‘rayman.',
      'Mening telefonimda jarayonni qonuniy yozib olish huquqim bor; agar kelishmovchilik bo‘lsa, bayonnomaga e’tirozimni yozaman.',
    ],
    tip: 'Xodim bilan xotirjam va hurmat bilan gaplashing. Hujjatlarni bermasdan oldin xizmat guvohnomasini ko‘rib olishingiz qonuniy huquqingizdir.',
  },
  {
    id: 'dokon',
    label: 'Do‘kon tovarni olmaganda',
    title: 'Yaroqsiz tovarni qaytarib olmagan do‘konga javob',
    article: '«Iste’molchilar huquqlarini himoya qilish to‘g‘risida»gi Qonun 13 va 18-moddalar',
    icon: ShoppingBag,
    sentences: [
      'Qonunning 13-moddasiga ko‘ra, nuqsonli tovarni almashtirib berish yoki pulimni to‘liq qaytarishingiz shart.',
      'Agar chek bo‘lmasa ham, tovar shu do‘kondan olingani bank o‘tkazmasi, quti yoki guvoh bilan tasdiqlanadi.',
      'Rad etsangiz, hozirning o‘zida 1159 ishonch telefoni va Raqobat qo‘mitasiga rasmiy shikoyat qoldiraman.',
    ],
    tip: 'Do‘kon rad javobini bersa, yozma e’tiroz (pretenziya) nusxasiga qabul qilish sanasi va imzo qo‘ydiring.',
  },
  {
    id: 'ishxona',
    label: 'Maosh kechiktirilganda',
    title: 'Ish beruvchi maoshni bermayotganida 15 soniyalik javob',
    article: 'O‘zR Mehnat kodeksi 253 va 333-moddalar',
    icon: Briefcase,
    sentences: [
      'Mehnat kodeksining 253-moddasiga asosan, ish haqi kamida oyiga ikki marta belgilangan muddatda to‘lanishi shart.',
      'Kechiktirilgan har bir kun uchun qonunda belgilangan foizda qo‘shimcha kompensatsiya to‘lash majburiyatingiz bor.',
      'Maosh 3 kun ichida to‘lanmasa, Davlat mehnat inspeksiyasiga va sudga rasmiy ariza topshiraman.',
    ],
    tip: 'Talabingizni Telegram yoki elektron pochta orqali yozma yuborib, skrinshotni dalil sifatida saqlab qo‘ying.',
  },
];

const TOP_5_SCAMS = [
  {
    rank: '01',
    title: 'Soxta Telegram botlar («Sovg‘a / Kompensatsiya»)',
    danger: '96% xavf',
    icon: Bot,
    summary: '«Davlatdan 500 000 so‘m yordam» yoki «Yutuq chiqdi» deb karta raqam va SMS kod so‘raydigan botlar.',
    warning: 'Hech qachon SMS kodni kiritmang — rasmiy yordam faqat my.gov.uz orqali ko‘rsatiladi.',
  },
  {
    rank: '02',
    title: 'Zararli .APK virus fayllar («To‘y taklifnomasi / Chek»)',
    danger: '94% xavf',
    icon: Smartphone,
    summary: '«Mana to‘y taklifnomasi» yoki «Foto.apk» nomli fayl ochilsa, bank ilovalari va SMS kodlarni o‘g‘irlaydi.',
    warning: 'Rasm yoki video hech qachon .apk kengaytmasida bo‘lmaydi — uni zudlik bilan o‘chiring.',
  },
  {
    rank: '03',
    title: 'Fishing SMS va qisqa havolalar',
    danger: '91% xavf',
    icon: Link2,
    summary: '«Sizga jarima keldi», «Karta bloklandi» matni bilan soxta saytga olib o‘tuvchi havolalar.',
    warning: 'Havolani ochishdan oldin Vexora Kiber-Himoya radarida tekshiring.',
  },
  {
    rank: '04',
    title: 'Soxta bank qo‘ng‘iroqlari («Xavfsizlik bo‘limi»)',
    danger: '89% xavf',
    icon: MessageSquareWarning,
    summary: 'O‘zini bank yoki Markaziy bank xodimi deb tanishtirib, «hisobingizga hujum bo‘lyapti» deya pulni boshqa kartaga o‘tkazishni so‘rash.',
    warning: 'Haqiqiy bank xodimi hech qachon SMS kod, CVV yoki pul o‘tkazishni so‘ramaydi.',
  },
  {
    rank: '05',
    title: 'Oldindan to‘lov tuzoqlari (OLX / Instagram do‘konlar)',
    danger: '86% xavf',
    icon: CreditCard,
    summary: 'Arzon narx bilan qiziqtirib, «yetkazib berish uchun 50% zaklat tashlang» deb so‘ng bloklab qo‘yish.',
    warning: 'Notanish sotuvchiga zaklat o‘tkazmang; avval karta va profilni Qora Ro‘yxatda tekshiring.',
  },
];

interface FreeScriptsAndScamsSectionProps {
  onOpenCyber: () => void;
}

export const FreeScriptsAndScamsSection: React.FC<FreeScriptsAndScamsSectionProps> = ({
  onOpenCyber,
}) => {
  const [selectedId, setSelectedId] = useState<ScriptScenario['id']>('ypx');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeScript = LIVE_SCRIPTS.find((s) => s.id === selectedId) || LIVE_SCRIPTS[0];
  const ActiveIcon = activeScript.icon;
  const fullScriptText = `${activeScript.title}. ${activeScript.article}. ${activeScript.sentences
    .map((s, idx) => `${idx + 1}. ${s}`)
    .join(' ')}`;

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(
        `${activeScript.title}\nAsos: ${activeScript.article}\n\n${activeScript.sentences
          .map((s, i) => `${i + 1}) ${s}`)
          .join('\n')}`
      );
      setCopiedId(activeScript.id);
      reportAction('Jonli skript nusxalandi', { speak: false });
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      reportAction('Nusxalab bo‘lmadi', { type: 'info', speak: false });
    }
  };

  return (
    <section className="py-14 bg-white/50 dark:bg-[#0B1120]/55 backdrop-blur-[2px]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* FREE FEATURE 1: Mening Huquqim — 15 Soniyalik Jonli Skriptlar */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
                Bepul · Tezkor Himoya
              </p>
              <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Mening Huquqim — 15 Soniyalik Jonli Skriptlar
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
                Yuzma-yuz bahsda darhol aytiladigan 3 ta qisqa, qonuniy moddaga asoslangan tayyor gap va ovozli yordam.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
              {LIVE_SCRIPTS.map((item) => {
                const Icon = item.icon;
                const active = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#0F172A] dark:bg-[#D97706] text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-md p-6 vexora-glass-card">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0F172A] dark:bg-[#D97706] text-amber-400 dark:text-white flex items-center justify-center shrink-0">
                  <ActiveIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">{activeScript.title}</h3>
                  <p className="mt-0.5 text-xs font-mono font-semibold text-[#D97706] dark:text-amber-400">
                    Qonuniy asos: {activeScript.article}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SpeakButton compact text={fullScriptText} speechId={`live-script-${activeScript.id}`} />
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-xs font-semibold text-[#0F172A] dark:text-slate-200 cursor-pointer"
                >
                  {copiedId === activeScript.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#D97706]" />
                  )}
                  {copiedId === activeScript.id ? 'Nusxalandi' : 'Nusxalash'}
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              {activeScript.sentences.map((sentence, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 p-4"
                >
                  <span className="font-mono text-xs font-bold text-[#D97706] dark:text-amber-400">
                    {idx + 1}-gap
                  </span>
                  <p className="mt-2 text-sm text-[#0F172A] dark:text-slate-100 leading-relaxed font-medium">
                    “{sentence}”
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700/40 px-4 py-3 text-xs text-amber-950 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <span>{activeScript.tip}</span>
            </div>
          </div>
        </div>

        {/* FREE FEATURE 2: Firibgarlar Tuzog'i — Bugungi Top-5 Reyting */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
                <ShieldAlert className="w-4 h-4" />
                Kiber-Ogohlantirish · Bepul
              </div>
              <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Firibgarlar Tuzog‘i — Bugungi Top-5 Reyting
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
                O‘zbekistonda hozir eng ko‘p tarqalayotgan 5 ta kiber-firibgarlik sxemasidan ogoh bo‘ling.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCyber}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              Shubhali havola / faylni tekshirish
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {TOP_5_SCAMS.map((scam) => {
              const Icon = scam.icon;
              return (
                <article
                  key={scam.rank}
                  className="rounded-2xl bg-white dark:bg-[#0F172A] border border-red-200/80 dark:border-red-900/60 shadow-sm p-5 flex flex-col justify-between gap-3 vexora-glass-card"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-red-600 dark:text-red-400">
                          #{scam.rank}
                        </span>
                        <Icon className="w-4 h-4 text-red-600 dark:text-red-400" />
                      </div>
                      <span className="text-[11px] font-mono font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/70 px-2 py-0.5 rounded-md">
                        {scam.danger}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-[#0F172A] dark:text-white leading-snug">
                      {scam.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {scam.summary}
                    </p>
                  </div>
                  <p className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-medium text-amber-800 dark:text-amber-300">
                    Himoya: {scam.warning}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
