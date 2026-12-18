import React, { useState } from 'react';
import { Lightbulb, Share2, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { SpeakButton } from './SpeakButton';
import { reportAction } from '../utils/actionFeedback';

interface LifehackItem {
  id: string;
  question: string;
  answer: string;
  lawArticle: string;
  explanation: string;
}

const DAILY_LIFEHACKS: LifehackItem[] = [
  {
    id: 'lh-1',
    question: 'Do‘konda tasodifan biror narsa sinib qolsa, pulini to‘lashga majburmisiz?',
    answer: 'Yo‘q, agar qasddan sindirmagan bo‘lsangiz!',
    lawArticle: 'Fuqarolik kodeksi 985-modda',
    explanation:
      'Agar mahsulot o‘tish yo‘lagi torligi, pol sirpanchiqligi yoki noto‘g‘ri terilgani sabab tasodifan tushib sinsa, xaridor aybsiz hisoblanadi. Do‘kon ma’muriyati faqat sud orqali qasddan zarar yetkazilganini isbotlasagina undirishi mumkin.',
  },
  {
    id: 'lh-2',
    question: 'Restoran yoki kafeda menyuda ko‘rsatilmagan «xizmat haqi» (10–15%) talab qilinsa to‘laysizmi?',
    answer: 'Yo‘q, oldindan ogohlantirilmagan to‘lov noqonuniy!',
    lawArticle: 'Iste’molchilar huquqlarini himoya qilish to‘g‘risidagi qonun 6-modda',
    explanation:
      'Iste’molchiga tovar va xizmat narxi haqida oldindan aniq va to‘liq ma’lumot berilishi shart. Menyu yoki kirishda aniq yozilmagan qo‘shimcha foizlarni to‘lashdan bosh tortishingiz mumkin.',
  },
  {
    id: 'lh-3',
    question: 'Sinov muddatida ishlayotgan xodimga oylik maosh kamroq berilishi yoki berilmasligi mumkinmi?',
    answer: 'Yo‘q, to‘liq ish haqi to‘lanishi shart!',
    lawArticle: 'Mehnat kodeksi 129–131-moddalar',
    explanation:
      'Dastlabki sinov davrida xodimga mehnat to‘g‘risidagi qonunchilik va mehnat shartnomasi shartlari to‘liq tatbiq etiladi. Sinov muddatida «tekin stajirovka» qilish qonunga zid.',
  },
  {
    id: 'lh-4',
    question: 'YPX xodimi xizmat guvohnomasini ko‘rsatmasdan hujjatingizni talab qila oladimi?',
    answer: 'Yo‘q, avval o‘zini tanishtirishi va sababini aytishi shart!',
    lawArticle: 'VM 975-son qarori (YPX nizomi)',
    explanation:
      'YPX xodimi to‘xtatgan zahoti o‘zini tanishtirishi, lavozimi va familiyasini aytishi, to‘xtatish sababini tushuntirishi hamda haydovchining talabi bilan xizmat guvohnomasini ochiq holda ko‘rsatishi majburiy.',
  },
  {
    id: 'lh-5',
    question: 'Kafolat muddatidagi texnika buzilsa, do‘kon «servis markaziga o‘zingiz olib boring» deyishi to‘g‘rimi?',
    answer: 'Yo‘q, do‘konning o‘zi mas’ul!',
    lawArticle: 'Iste’molchilar huquqlari to‘g‘risidagi qonun 13–14-moddalar',
    explanation:
      'Sifatsiz tovar sotilganda iste’molchi tanloviga ko‘ra uni almashtirishni, bepul ta’mirlashni yoki pulini to‘liq qaytarishni bevosita sotuvchidan talab qilish huquqiga ega.',
  },
  {
    id: 'lh-6',
    question: 'Uy egasi ijara shartnomasi muddati tugamasdan narxni oshirib, chiqib ketishni talab qila oladimi?',
    answer: 'Yo‘q, shartnoma bir tomonlama o‘zgartirilmaydi!',
    lawArticle: 'Fuqarolik kodeksi 603 va 615-moddalar',
    explanation:
      'Yozma ijara shartnomasi amal qilayotgan davrda narx va muddat faqat ikki tomonning o‘zaro kelishuvi bilan o‘zgartiriladi. Shartnoma shartini buzmagan ijarachini sudsiz chiqarib yuborish mumkin emas.',
  },
  {
    id: 'lh-7',
    question: 'Kamera jarimasi haqida xat kech kelsa, 15 kunlik 50% chegirma kuyadimi?',
    answer: 'Yo‘q, muddat qaror topshirilgan kundan boshlanadi!',
    lawArticle: 'MJtK 332-1-modda',
    explanation:
      'Ma’muriy jarimani 50% chegirma bilan to‘lash uchun 15 kunlik muddat qaror chiqqan kundan emas, balki huquqbuzarga qaror topshirilgan (yoki rasmiy SMS/pochta xabarnomasi yetkazilgan) kundan hisoblanadi.',
  },
];

export const DailyLifehackCard: React.FC = () => {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
  const initialIdx = dayOfYear % DAILY_LIFEHACKS.length;

  const [index, setIndex] = useState(initialIdx);
  const [sharedCopied, setSharedCopied] = useState(false);

  const item = DAILY_LIFEHACKS[index];

  const handleShare = async () => {
    const shareText = `Kundalik Huquqiy Layfxak (Vexora):\n\n❓ ${item.question}\n✅ ${item.answer}\n⚖️ Asos: ${item.lawArticle}\n\n${item.explanation}\n\nBatafsil: https://t.me/Vexorarasmiykanal`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Vexora — Kundalik Huquqiy Layfxak',
          text: shareText,
        });
        reportAction('Layfxak ulashildi');
        return;
      } catch {
        // fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setSharedCopied(true);
      reportAction('Layfxak nusxalandi');
      setTimeout(() => setSharedCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <section className="py-10 bg-[#F8FAFC]/40 dark:bg-[#0B1120]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-md p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 vexora-glass-card">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#D97706] dark:text-amber-400 uppercase tracking-wider">
                <Lightbulb className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                Kundalik Huquqiy Layfxak
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-300">{item.lawArticle}</span>
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white leading-snug">
              {item.question}{' '}
              <span className="text-[#D97706] dark:text-amber-400">{item.answer}</span>
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.explanation}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <SpeakButton
              text={`${item.question} ${item.answer} Qonuniy asos: ${item.lawArticle}. ${item.explanation}`}
            />

            <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev - 1 + DAILY_LIFEHACKS.length) % DAILY_LIFEHACKS.length)}
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Oldingi layfxak"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                {index + 1}/{DAILY_LIFEHACKS.length}
              </span>
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev + 1) % DAILY_LIFEHACKS.length)}
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Keyingi layfxak"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {sharedCopied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {sharedCopied ? 'Nusxalandi!' : 'Ulashish'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
