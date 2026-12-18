import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  ExternalLink,
  Loader2,
  MessageSquare,
  Scale,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { LawRadarAnswer, StoreLawItem } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { SpeakButton } from './SpeakButton';

interface LawUpdatesRadarSectionProps {
  syncedLaws?: StoreLawItem[];
  userName?: string;
}

type LawCategory = 'Barchasi' | 'Mehnat' | 'Yo‘l harakati' | 'Iste’molchi' | 'Kiberxavfsizlik' | 'Konstitutsiya va Mulk';

interface CuratedLawEntry {
  id: string;
  category: Exclude<LawCategory, 'Barchasi'>;
  title: string;
  date: string;
  article: string;
  whatChanged: string;
  whoIsAffected: string;
  whatToDo: string;
  starterQuestions: string[];
}

const CURATED_2026_LAWS: CuratedLawEntry[] = [
  {
    id: 'radar-mk-remote',
    category: 'Mehnat',
    title: 'Masofaviy ish va elektron mehnat shartnomalari kuchaytirildi',
    date: '2026',
    article: 'O‘zR Mehnat kodeksi 452–460-moddalar',
    whatChanged:
      'Elektron mehnat shartnomalari (Yagona milliy mehnat tizimi — my.mehnat.uz orqali) qog‘oz shartnoma bilan teng yuridik kuchga ega ekani va masofadan ishlovchi xodimning ish vaqti, dam olish hamda maosh kafolatlari aniq belgilangan.',
    whoIsAffected:
      'Masofaviy (onlayn) yoki gibrid tartibda ishlovchi xodimlar, IT mutaxassislari hamda xususiy va davlat tashkilotlari ish beruvchilari.',
    whatToDo:
      'Ishga kirishda mehnat shartnomangiz my.mehnat.uz tizimida elektron ro‘yxatdan o‘tganini tekshiring va og‘zaki va’dalarga ishonib shartnomasiz ishlamang.',
    starterQuestions: [
      'Ish beruvchi masofaviy xodimni ogohlantirmasdan ishdan bo‘shata oladimi?',
      'Elektron mehnat shartnomasiz ishlagan oyim uchun maoshni qanday undiraman?',
    ],
  },
  {
    id: 'radar-mjtk-332',
    category: 'Yo‘l harakati',
    title: 'Ma’muriy jarimalarni 15 va 30 kun ichida to‘lashda 50% va 30% chegirma tartibi',
    date: '2026',
    article: 'O‘zR MJtK 332-1-modda',
    whatChanged:
      'Yo‘l harakati va boshqa ma’muriy jarima qarori rasman topshirilgan kundan boshlab 15 kun ichida ixtiyoriy to‘lansa 50% chegirma, 16–30 kun oralig‘ida to‘lansa 30% chegirma qo‘llaniladi (sud qarori bilan solingan alohida jarimalar bundan mustasno).',
    whoIsAffected:
      'Barcha avtomobil haydovchilari, kamera orqali qayd etilgan qoidabuzarliklar va ma’muriy bayonnoma olgan fuqarolar.',
    whatToDo:
      'YHQ jarimasi kelganda qaror sanasini my.gov.uz dan darhol tekshiring; agar xato yozilgan bo‘lsa 10 kun ichida shikoyat bering, to‘g‘ri bo‘lsa 15 kun ichida 50% chegirma bilan to‘lang.',
    starterQuestions: [
      'Jarima menga kech yetib kelsa, 15 kunlik 50% chegirma qaysi kundan hisoblanadi?',
      'Jarima ustidan shikoyat bersam chegirma muddati to‘xtaydimi?',
    ],
  },
  {
    id: 'radar-consumer-18',
    category: 'Iste’molchi',
    title: 'Onlayn va do‘kon xaridlarida sifatsiz tovarni 10 kun ichida qaytarish kafolati',
    date: '2026',
    article: '«Iste’molchilarning huquqlarini himoya qilish to‘g‘risida»gi Qonun 13, 18-moddalar',
    whatChanged:
      'Sotuvchi tomonidan sotilgan nuqsonli tovarni yoki e’lon qilingan tavsifga mos kelmaydigan onlayn buyurtmani 10 kun ichida almashtirish yoxud pulni to‘liq qaytarib berish majburiyati qat’iy mustahkamlangan. «Chek yo‘q» degan bahona bilan rad etish noqonuniy (guvohlar yoki bank o‘tkazmasi ham dalil hisoblanadi).',
    whoIsAffected:
      'Internet-do‘konlardan (Telegram, marketpleys) va savdo markazlaridan mahsulot yoki xizmat sotib oluvchi har bir xaridor.',
    whatToDo:
      'Tovar nuqsonli chiqsa, darhol video-fiksatsiya qiling, bank o‘tkazmasi chekini saqlang va rad etilsa 1159 raqami orqali Raqobat qo‘mitasiga murojaat qiling.',
    starterQuestions: [
      'Do‘kon «chegirmadagi tovar qaytarilmaydi» desa qonunan haqlimi?',
      'Telegram do‘kon sifatsiz tovar pulini qaytarmasa qayerga murojaat qilaman?',
    ],
  },
  {
    id: 'radar-cyber-168',
    category: 'Kiberxavfsizlik',
    title: 'Bank kartalari va onlayn firibgarlik (kiberjinoyatlar) uchun javobgarlik kuchaytirildi',
    date: '2026',
    article: 'O‘zR Jinoyat kodeksi 168, 169 va 278-2-moddalari',
    whatChanged:
      'Axborot texnologiyalari, soxta havolalar (fishing), Telegram botlar va begona karta ma’lumotlari (OTP SMS-kod) orqali pul o‘g‘irlash og‘irlashtiruvchi holat sifatida baholanib, jinoyatchilarga nisbatan jazo choralari kuchaytirilgan.',
    whoIsAffected:
      'Bank kartasi egalari, mobil bank ilovasi foydalanuvchilari va onlayn to‘lov qiluvchi barcha fuqarolar.',
    whatToDo:
      'Hech kimga SMS-kod bermang; agar pul yechilgan bo‘lsa zudlik bilan kartani bloklang, tranzaksiya cheki va yozishma skrinshotlarini saqlab 102 va cyber102.uz ga xabar bering.',
    starterQuestions: [
      'Kartamdan firibgarlar pul yechib olsa, pulni qaytarish imkoniyati bormi?',
      'Soxta havola yuborgan odam ustidan cyber102.uz ga qanday ariza topshiriladi?',
    ],
  },
  {
    id: 'radar-constitution-27',
    category: 'Konstitutsiya va Mulk',
    title: 'Ushlab turishda «Miranda qoidasi» va xususiy mulk daxlsizligi kafolati',
    date: '2026',
    article: 'O‘zR Konstitutsiyasi 27, 28, 65-moddalar',
    whatChanged:
      'Shaxs ushlangan paytdan boshlab unga nima sababdan ushlangani tushunarli tilda aytilishi, o‘ziga qarshi guvohlik bermaslik huquqi va advokat bilan uchrashish huquqi kafolatlanadi. Uy-joy va mulkdan sud qarorisiz mahrum etishga yo‘l qo‘yilmaydi.',
    whoIsAffected:
      'Har bir O‘zbekiston fuqarosi, haydovchilar, tadbirkorlar hamda ko‘chmas mulk egalari.',
    whatToDo:
      'Huquq-tartibot idoralari bilan muloqotda guvohnoma talab qiling, advokat ishtirokisiz ko‘rsatma bermang va qaror/dalolatnoma nusxasini oling.',
    starterQuestions: [
      'IIO xodimi ko‘chada telefonimni tekshirishga haqlimi?',
      'Tuman hokimiyati mulkimni buzmoqchi bo‘lsa sud qarorisiz bunga haqqi bormi?',
    ],
  },
  {
    id: 'radar-utility-consumer',
    category: 'Konstitutsiya va Mulk',
    title: 'Kommunal to‘lovlarda hisoblagich asosida hisob-kitob va asossiz qarzni hisobdan chiqarish',
    date: '2026',
    article: '«Iste’molchilar huquqlari to‘g‘risida»gi Qonun 19, 21-moddalar',
    whatChanged:
      'Elektr, gaz va ichimlik suvi bo‘yicha to‘lovlar faqat belgilangan tartibda qiyoslangan hisoblagich ko‘rsatkichiga asosan hisoblanishi shart; ko‘rsatilmagan xizmat yoki taxminiy yozilgan qarz iste’molchidan undirilishi mumkin emas.',
    whoIsAffected:
      'Xonadon egalari, ijarachilar va kommunal tarmoqlarga ulangan barcha abonentlar.',
    whatToDo:
      'Har oyda hisoblagich rasmini sana bilan saqlang; asossiz qarzdorlik chiqsa, nazorat dalolatnomasi tuzish va qarzni hisobdan chiqarish haqida rasmiy talabnoma bering.',
    starterQuestions: [
      'Elektr yoki gaz idorasi hisoblagich ko‘rsatkichidan ortiq qarz yozsa nima qilaman?',
      'Hisoblagich qiyoslov muddati o‘tgan bo‘lsa idora o‘zboshimchalik bilan jarima yozishi mumkinmi?',
    ],
  },
];

const CATEGORIES: LawCategory[] = [
  'Barchasi',
  'Mehnat',
  'Yo‘l harakati',
  'Iste’molchi',
  'Kiberxavfsizlik',
  'Konstitutsiya va Mulk',
];

function buildLawAnswerSpeech(ans: LawRadarAnswer): string {
  const steps =
    ans.whatToDo.length > 0 ? ` Nima qilish kerak: ${ans.whatToDo.map((s, i) => `${i + 1}. ${s}`).join(' ')}` : '';
  return `${ans.headline}. Nima o‘zgardi: ${ans.whatChanged}. Kimga ta’sir qiladi: ${ans.whoIsAffected}.${steps}`;
}

export const LawUpdatesRadarSection: React.FC<LawUpdatesRadarSectionProps> = ({ syncedLaws = [], userName }) => {
  const [selectedCategory, setSelectedCategory] = useState<LawCategory>('Barchasi');
  const [searchQuery, setSearchQuery] = useState('');

  // AI Q&A modal/drawer state for selected law
  const [activeLaw, setActiveLaw] = useState<CuratedLawEntry | null>(null);
  const [questionInput, setQuestionInput] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askError, setAskError] = useState('');
  const [aiAnswer, setAiAnswer] = useState<LawRadarAnswer | null>(null);

  const combinedLaws = useMemo<CuratedLawEntry[]>(() => {
    const syncedConverted: CuratedLawEntry[] = syncedLaws
      .filter((item) => !CURATED_2026_LAWS.some((c) => c.article === item.article || c.title === item.title))
      .map((item) => ({
        id: `sync-${item.id}`,
        category: 'Konstitutsiya va Mulk',
        title: item.title,
        date: item.date || '2026',
        article: item.article,
        whatChanged: item.summary,
        whoIsAffected: 'O‘zbekiston Respublikasi fuqarolari, xodimlar va tadbirkorlar.',
        whatToDo: 'Ushbu yangilik bo‘yicha huquqiy oqibatlarni bilish uchun pastdagi AI tugmasi orqali savol bering.',
        starterQuestions: [`${item.title} oddiy fuqaro uchun qanday foyda yoki majburiyat beradi?`],
      }));
    return [...syncedConverted, ...CURATED_2026_LAWS];
  }, [syncedLaws]);

  const filteredLaws = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedLaws.filter((item) => {
      if (selectedCategory !== 'Barchasi' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.article.toLowerCase().includes(q) ||
        item.whatChanged.toLowerCase().includes(q) ||
        item.whoIsAffected.toLowerCase().includes(q)
      );
    });
  }, [combinedLaws, selectedCategory, searchQuery]);

  const openLawAsk = (law: CuratedLawEntry, prefillQuestion?: string) => {
    setActiveLaw(law);
    setQuestionInput(prefillQuestion || law.starterQuestions[0] || '');
    setAskError('');
    setAiAnswer(null);
  };

  const handleAskLawAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLaw) return;
    setAskLoading(true);
    setAskError('');
    setAiAnswer(null);

    try {
      const data = await postApiJson<LawRadarAnswer>('/api/law-radar-ask', {
        lawTitle: activeLaw.title,
        lawArticle: activeLaw.article,
        lawSummary: `${activeLaw.whatChanged} ${activeLaw.whoIsAffected} ${activeLaw.whatToDo}`,
        question: questionInput.trim(),
        userName,
      });
      setAiAnswer(data);
      reportAction('Qonun bo‘yicha AI tushuntirish tayyor', { speak: false });
      void speakAutoUzbekText(buildLawAnswerSpeech(data), 'law-radar-answer');
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Qonun tahlilida xatolik yuz berdi.');
    } finally {
      setAskLoading(false);
    }
  };

  return (
    <section id="qonunlar-radari" className="pt-24 pb-12 scroll-mt-24 bg-white/40 dark:bg-[#0B1120]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase">
              Oddiy va PRO Foydalanuvchilar Uchun · Amaldagi Qonunchilik
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              2026 Qonunlardagi So‘nggi O‘zgarishlar Radari
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300 text-base">
              O‘zbekiston Respublikasi qonunchiligidagi eng muhim qoidalar oddiy xalqchil tilda: har bir bandda nima o‘zgargani, kimga ta’sir qilishi va nima qilish kerakligi ko‘rsatilgan. Istalgan yangilik bo‘yicha Vexora Ekspert Tizimidan batafsil so‘rashingiz mumkin.
            </p>
          </div>
          <a
            href="https://lex.uz"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-xs font-semibold text-[#0F172A] dark:text-slate-200 whitespace-nowrap shrink-0 self-start lg:self-end"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#D97706]" />
            Lex.uz rasmiy bazasi
          </a>
        </div>

        {/* Category Filter Tabs + Search */}
        <div className="mt-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0F172A] dark:bg-[#D97706] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Modda yoki mavzu qidirish..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] pl-9 pr-3.5 py-2 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
            />
          </div>
        </div>

        {/* Law Cards Grid */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredLaws.length === 0 ? (
            <div className="lg:col-span-2 p-8 text-center rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Qidiruv bo‘yicha mos qonun o‘zgarishi topilmadi. Filtrni tozalab qayta ko‘ring.
              </p>
            </div>
          ) : (
            filteredLaws.map((law) => (
              <article
                key={law.id}
                className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#D97706] dark:text-amber-400">{law.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{law.article}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{law.date}</span>
                  </div>

                  <h3 className="text-lg font-bold text-[#0F172A] dark:text-white leading-snug">{law.title}</h3>

                  <div className="space-y-3 text-sm">
                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-amber-400">
                        Nima o‘zgardi?
                      </p>
                      <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">{law.whatChanged}</p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-amber-400">
                        Kimga ta’sir qiladi?
                      </p>
                      <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">{law.whoIsAffected}</p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1120] border border-emerald-200/80 dark:border-emerald-900/50">
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        Nima qilish kerak?
                      </p>
                      <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">{law.whatToDo}</p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openLawAsk(law)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    AI dan batafsil so‘rash
                  </button>
                  <a
                    href={`https://lex.uz/search/all?query=${encodeURIComponent(law.article)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#D97706] dark:hover:text-amber-400"
                  >
                    <BookOpenCheck className="w-3.5 h-3.5" />
                    Lex.uz da ko‘rish
                  </a>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Inline Interactive AI Q&A Panel when user clicks "AI dan batafsil so‘rash" */}
        {activeLaw && (
          <div className="mt-8 bg-[#F8FAFC] dark:bg-[#0F172A] border border-amber-300 dark:border-amber-700/60 rounded-2xl shadow-lg p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
                  Tanlangan mavzu · {activeLaw.article}
                </p>
                <h3 className="mt-1 text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white">{activeLaw.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveLaw(null);
                  setAiAnswer(null);
                  setAskError('');
                }}
                className="p-2 rounded-xl text-slate-500 hover:text-[#0F172A] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Yopish"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAskLawAi} className="space-y-3">
              <label htmlFor="law-radar-question" className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                Ushbu qonun bo‘yicha vaziyatingiz yoki savolingizni yozing
              </label>
              <textarea
                id="law-radar-question"
                rows={3}
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder="Masalan: Mening holatimda bu qonun qanday ishlaydi va qaysi hujjat kerak?"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
              />
              {activeLaw.starterQuestions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {activeLaw.starterQuestions.map((sq, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setQuestionInput(sq)}
                      className="text-left text-xs text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] rounded-xl px-3 py-1.5 cursor-pointer"
                    >
                      {sq}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={askLoading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#D97706] hover:bg-slate-800 dark:hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {askLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquare className="w-4 h-4" />}
                  {askLoading ? 'AI tahlil qilmoqda...' : 'Javob olish'}
                </button>
              </div>
            </form>

            {askError && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200">
                {askError}
              </div>
            )}

            {aiAnswer && (
              <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
                    <Scale className="w-4 h-4 text-[#D97706]" />
                    {aiAnswer.headline}
                  </h4>
                  <SpeakButton speechId="law-radar-answer" compact text={buildLawAnswerSpeech(aiAnswer)} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-bold uppercase text-[#D97706] dark:text-amber-400">Nima o‘zgardi / Qoidasi</p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">{aiAnswer.whatChanged}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-bold uppercase text-[#D97706] dark:text-amber-400">Kimga ta’sir qiladi</p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">{aiAnswer.whoIsAffected}</p>
                  </div>
                </div>

                {aiAnswer.whatToDo.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
                      Amaliy qadamlar (Nima qilish kerak?)
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {aiAnswer.whatToDo.map((step, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="font-mono font-bold text-[#D97706]">{i + 1}.</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiAnswer.legalArticles.length > 0 && (
                  <div className="flex flex-wrap gap-2 text-xs font-mono">
                    {aiAnswer.legalArticles.map((art, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-amber-300"
                      >
                        {art}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
