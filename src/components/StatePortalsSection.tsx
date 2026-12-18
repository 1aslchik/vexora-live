import React, { useState } from 'react';
import {
  Building2,
  ExternalLink,
  FileSearch,
  Globe,
  Landmark,
  MapPin,
  MessageSquare,
  Scale,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { SpeakButton } from './SpeakButton';
import { reportAction } from '../utils/actionFeedback';

interface StatePortalItem {
  id: string;
  name: string;
  domain: string;
  url: string;
  category: 'xizmatlar' | 'murojaat' | 'nazorat' | 'sud' | 'qonun' | 'mulk';
  categoryLabel: string;
  icon: 'globe' | 'message' | 'shield' | 'scale' | 'book' | 'map';
  purpose: string;
  howToUse: string[];
  popularServices: string[];
}

const OFFICIAL_PORTALS: StatePortalItem[] = [
  {
    id: 'my-gov',
    name: 'Yagona interaktiv davlat xizmatlari portali',
    domain: 'my.gov.uz',
    url: 'https://my.gov.uz',
    category: 'xizmatlar',
    categoryLabel: 'Davlat xizmatlari',
    icon: 'globe',
    purpose:
      'OneID orqali kirib, navbat kutmasdan 600 dan ortiq davlat xizmatlaridan onlayn foydalanish, ma’lumotnoma olish va arizalar holatini kuzatish uchun asosiy rasmiy portal.',
    howToUse: [
      'my.gov.uz saytiga kiring va «Kirish» tugmasi orqali OneID (id.egov.uz) tizimiga kiring.',
      'Qidiruv satriga kerakli xizmat nomini yozing (masalan: «Sudlanmaganlik», «Kadastr pasporti», «Pensiya»).',
      'Ma’lumotlarni tasdiqlab ariza yuboring — tayyor QR-kodli hujjatni PDF shaklida yuklab oling.',
    ],
    popularServices: ['Sudlanmaganlik ma’lumotnomasi', 'Mehnat daftarchasi ko‘chirmasi', 'Avtomobil jarimalari va sug‘urta'],
  },
  {
    id: 'pm-gov',
    name: 'O‘zbekiston Respublikasi Prezidentining virtual qabulxonasi',
    domain: 'pm.gov.uz',
    url: 'https://pm.gov.uz',
    category: 'murojaat',
    categoryLabel: 'Rasmiy murojaat',
    icon: 'message',
    purpose:
      'Mahalliy hokimliklar, idoralar yoki mansabdor shaxslarning harakatsizligi, fuqarolar huquqlarining buzilishi bo‘yicha to‘g‘ridan-to‘g‘ri rasmiy murojaat va shikoyat yuborish uchun.',
    howToUse: [
      'pm.gov.uz saytida «Murojaat yuborish» bo‘limini oching yoki OneID orqali shaxsingizni tasdiqlang.',
      'Hudud, tuman va muammo yo‘nalishini tanlab, dalillar (sana, shaxs, hujjat) bilan qisqa va aniq bayon yozing.',
      'Yuborilgandan keyin berilgan murojaat raqami va parolini saqlab qo‘ying — natijani «Murojaat holatini tekshirish»da kuzatasiz.',
    ],
    popularServices: ['Qonunbuzilish ustidan shikoyat', 'Ariza holatini kuzatish', 'Xalq qabulxonalari manzillari'],
  },
  {
    id: 'mib-uz',
    name: 'Majburiy ijro byurosi — qarzdorlik va cheklovni tekshirish',
    domain: 'mib.uz',
    url: 'https://mib.uz',
    category: 'nazorat',
    categoryLabel: 'Qarzdorlik va taqiq',
    icon: 'shield',
    purpose:
      'Xorijga chiqishga vaqtinchalik cheklov bor-yo‘qligini, aliment, sud qarori yoki kommunal qarzdorlik bo‘yicha ijro ishlarini oldindan tekshirish uchun.',
    howToUse: [
      'mib.uz saytining «Interaktiv xizmatlar» bo‘limidan «Cheklovni tekshirish» yoki «Qarzdorlikni tekshirish»ni tanlang.',
      'Pasport/ID-karta seriya raqami yoki JSHSHIR (14 raqam) hamda telefon raqamingizni kiriting.',
      'Agar cheklov aniqlansa, ijro hujjati raqami bo‘yicha qarzdorlikni to‘lab, davlat ijrochisidan taqiqni yechishni talab qiling.',
    ],
    popularServices: ['Xorijga chiqish taqiqini tekshirish', 'Ijro ishlari bo‘yicha qarz', 'Aliment qarzdorligini nazorat qilish'],
  },
  {
    id: 'sud-uz',
    name: 'O‘zbekiston Respublikasi Oliy sudi — sud majlislari va qarorlar',
    domain: 'sud.uz',
    url: 'https://sud.uz',
    category: 'sud',
    categoryLabel: 'Sud tizimi',
    icon: 'scale',
    purpose:
      'Fuqarolik, jinoyat, ma’muriy va iqtisodiy sudlar jadvalini ko‘rish, ishingiz qaysi sudyaga tushganini bilish va e’lon qilingan sud qarorlari bilan tanishish uchun.',
    howToUse: [
      'sud.uz saytidagi «Interaktiv xizmatlar» yoki «Sud majlislari jadvali» bo‘limiga o‘ting.',
      'Viloyat va tuman/shahar sudini tanlab, ish raqami yoki taraflar F.I.Sh. orqali majlis sanasi va zalini tekshiring.',
      '«Sud qarorlari» bo‘limida shunga o‘xshash ishlar bo‘yicha chiqarilgan ochiq sud amaliyotini o‘rganishingiz mumkin.',
    ],
    popularServices: ['Sud majlislari jadvali', 'Elektron sudga da’vo yuborish (my.sud.uz)', 'Ochiq sud qarorlari bazasi'],
  },
  {
    id: 'lex-uz',
    name: 'O‘zbekiston Respublikasi Qonunchilik ma’lumotlari milliy bazasi',
    domain: 'lex.uz',
    url: 'https://lex.uz',
    category: 'qonun',
    categoryLabel: 'Rasmiy qonunlar',
    icon: 'book',
    purpose:
      'O‘zbekiston Konstitutsiyasi, barcha Kodekslar (FK, MK, MJtK, JK, OK), Prezident farmonlari va Vazirlar Mahkamasi qarorlarining eng so‘nggi rasmiy tahririni tekshirish uchun.',
    howToUse: [
      'lex.uz saytiga kirib qidiruv maydoniga kodeks nomi yoki modda raqamini yozing (masalan: «Mehnat kodeksi 155-modda»).',
      'Hujjatning yuqori qismida «Amaldagi tahrir» belgisiga e’tibor bering — eski, kuchini yo‘qotgan tahrirga tayanmang.',
      'Zarur moddani nusxalab, ariza yoki pretenziya matnida aniq havola sifatida ko‘rsating.',
    ],
    popularServices: ['Amaldagi Kodekslar matni', 'Yangi qabul qilingan qonunlar', 'BHM va stavkalar bo‘yicha qarorlar'],
  },
  {
    id: 'kadastr-uz',
    name: 'Davlat kadastrlari palatasi — ko‘chmas mulk va yer kadastr ma’lumotlari',
    domain: 'kadastr.uz',
    url: 'https://kadastr.uz',
    category: 'mulk',
    categoryLabel: 'Kadastr va mulk',
    icon: 'map',
    purpose:
      'Uy-joy yoki yer uchastkasi sotib olishdan oldin mulk kadastr raqami, maydoni, chegaralari va hududiy kadastr bo‘limlari xizmatlari haqida rasmiy ma’lumot olish uchun.',
    howToUse: [
      'kadastr.uz saytiga kiring va «Xizmatlar» yoki «Hududiy boshqarmalar» bo‘limini oching.',
      'Kadastr pasportini shakllantirish va ko‘chmas mulkka bo‘lgan huquqlarni davlat ro‘yxatidan o‘tkazish uchun my.gov.uz integratsiyasi orqali ariza yuboring.',
      'Oldi-sotdidan oldin sotuvchidan kadastr raqamini so‘rab, mulkda taqiq (garov/xatlov) yo‘qligini notarius va kadastr reyestrida tekshirtiring.',
    ],
    popularServices: ['Kadastr pasporti xizmati', 'Mulk huquqini ro‘yxatdan o‘tkazish', 'Hududiy kadastr filiallari'],
  },
];

const PORTAL_CATEGORIES: Array<{ id: 'all' | StatePortalItem['category']; label: string }> = [
  { id: 'all', label: 'Barcha portallar (6)' },
  { id: 'xizmatlar', label: 'Davlat xizmatlari' },
  { id: 'sud', label: 'Sud va qonunlar' },
  { id: 'nazorat', label: 'Qarzdorlik / MIB' },
  { id: 'murojaat', label: 'Murojaat' },
  { id: 'mulk', label: 'Kadastr va mulk' },
];

export const StatePortalsSection: React.FC = () => {
  const [filterCat, setFilterCat] = useState<'all' | StatePortalItem['category']>('all');
  const [query, setQuery] = useState('');

  const filtered = OFFICIAL_PORTALS.filter((p) => {
    const matchesCat =
      filterCat === 'all' ||
      p.category === filterCat ||
      (filterCat === 'sud' && (p.category === 'sud' || p.category === 'qonun'));
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.domain.toLowerCase().includes(q) ||
      p.purpose.toLowerCase().includes(q) ||
      p.popularServices.some((s) => s.toLowerCase().includes(q));
    return matchesCat && matchesQuery;
  });

  const renderIcon = (icon: StatePortalItem['icon']) => {
    switch (icon) {
      case 'globe':
        return <Globe className="w-5 h-5" />;
      case 'message':
        return <MessageSquare className="w-5 h-5" />;
      case 'shield':
        return <ShieldAlert className="w-5 h-5" />;
      case 'scale':
        return <Scale className="w-5 h-5" />;
      case 'book':
        return <FileSearch className="w-5 h-5" />;
      case 'map':
        return <MapPin className="w-5 h-5" />;
    }
  };

  return (
    <section id="portallar" className="pt-24 pb-12 scroll-mt-24 bg-white/40 dark:bg-[#0B1120]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase flex items-center gap-1.5">
              <Landmark className="w-4 h-4" />
              Rasmiy Davlat Portallari Integratsiya Markazi
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              O‘zbekistonning haqiqiy rasmiy davlat portallari
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300 text-base leading-relaxed">
              Firibgar soxta saytlarga aldanib qolmang. Quyida faqat O‘zbekiston Respublikasining tekshirilgan rasmiy <span className="font-mono font-semibold">.uz</span> davlat portallari, ularning vazifasi va qadamma-qadam foydalanish qo‘llanmasi jamlangan.
            </p>
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Portal yoki xizmat qidirish..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] pl-10 pr-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>
        </div>

        {/* Category Filter */}
        <div className="mt-6 flex flex-wrap gap-1.5 p-1.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl w-fit shadow-sm">
          {PORTAL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCat(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterCat === cat.id
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Portal Cards */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((portal) => {
            const spokenGuide = `${portal.name}, rasmiy manzili ${portal.domain}. Nima uchun kerak: ${portal.purpose} Qanday foydalaniladi: ${portal.howToUse
              .map((s, idx) => `${idx + 1}-qadam: ${s}`)
              .join(' ')}`;

            return (
              <article
                key={portal.id}
                className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-[#0F172A] dark:bg-[#D97706] text-[#D97706] dark:text-white flex items-center justify-center shrink-0 shadow-sm">
                        {renderIcon(portal.icon)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-[#D97706] dark:text-amber-400">{portal.domain}</span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-slate-500 dark:text-slate-400 font-medium">{portal.categoryLabel}</span>
                        </div>
                        <h3 className="mt-1 text-lg font-bold text-[#0F172A] dark:text-white leading-snug">
                          {portal.name}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
                      Nima uchun kerak?
                    </p>
                    <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {portal.purpose}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#0F172A] dark:text-slate-200">
                      Qanday tekshirish / foydalanish kerak:
                    </p>
                    <ol className="mt-2.5 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {portal.howToUse.map((step, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="font-mono font-bold text-[#D97706] dark:text-amber-400 shrink-0">{i + 1}.</span>
                          <span className="leading-relaxed">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <Building2 className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                    {portal.popularServices.map((srv, idx) => (
                      <React.Fragment key={srv}>
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{srv}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <SpeakButton compact speechId={`portal-${portal.id}`} text={spokenGuide} label="Qo‘llanmani eshitish" />
                  <a
                    href={portal.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => reportAction(`${portal.domain} rasmiy portali ochildi`, { speak: false })}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#D97706] hover:bg-slate-800 dark:hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    {portal.domain} saytiga o‘tish
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
