import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  Loader2,
  PhoneCall,
  Plane,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import type { MigrationShieldResult } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { downloadAsWordDoc, printAsPdf } from '../utils/docExport';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { SpeakButton } from './SpeakButton';

interface ProMigrationShieldProps {
  userName?: string;
}

const COUNTRIES = [
  'Rossiya Federatsiyasi',
  'Janubiy Koreya',
  'Turkiya',
  'Yevropa (Germaniya / Polsha / Buyuk Britaniya)',
  'BAA (Dubay / Abu-Dabi)',
  'Saudiya Arabistoni / Qatar',
  'Qozog‘iston',
  'Boshqa xorijiy davlat',
];

const PROBLEM_TYPES = [
  'Ish beruvchi oylik maoshni bermayapti',
  'Pasportimni olib qo‘yishdi (qaytarishmayapti)',
  'Deportatsiya yoki kirish taqiqi (zapret) xavfi',
  'Patent / Ish ruxsatnomasi / Viza muddati muammosi',
  'Mehnat shartnomasi shartlari buzildi / Aldashdi',
];

const MIGRATION_SAMPLES = [
  {
    country: 'Rossiya Federatsiyasi',
    problem: 'Ish beruvchi oylikni bermayapti',
    text: 'Moskva viloyatidagi qurilish firmasida 3 oydan beri ishlayman, shartnoma bor lekin oxirgi 2 oylik maoshni bermayapti, ketaman desam patentingni bekor qilaman deb qo‘rqityapti.',
  },
  {
    country: 'Turkiya',
    problem: 'Pasportimni olib qo‘yishdi (qaytarishmayapti)',
    text: 'Istanbuldagi tikuv sexida ish boshlaganimda xo‘jayin pasportimni saqlab qo‘yaman deb olib qoldi, hozir qaytarib bermayapti.',
  },
];

function buildMigrationSpeech(res: MigrationShieldResult): string {
  const plan =
    res.rescuePlan.length > 0
      ? ` Qutulish rejasi: ${res.rescuePlan.map((s, i) => `${i + 1}. ${s}`).join(' ')}`
      : '';
  return `${res.verdictTitle}. ${res.legalBasis}.${plan}`;
}

export const ProMigrationShield: React.FC<ProMigrationShieldProps> = ({ userName }) => {
  const [country, setCountry] = useState(COUNTRIES[0]);
  const [problemType, setProblemType] = useState(PROBLEM_TYPES[0]);
  const [fullName, setFullName] = useState(userName || '');
  const [passportNumber, setPassportNumber] = useState('');
  const [cityAbroad, setCityAbroad] = useState('');
  const [employerName, setEmployerName] = useState('');
  const [phoneOrContact, setPhoneOrContact] = useState('');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<MigrationShieldResult | null>(null);
  const [copiedLetter, setCopiedLetter] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await postApiJson<MigrationShieldResult>('/api/pro-migration-shield', {
        country,
        problemType,
        fullName: fullName.trim() || undefined,
        passportNumber: passportNumber.trim() || undefined,
        cityAbroad: cityAbroad.trim() || undefined,
        employerName: employerName.trim() || undefined,
        phoneOrContact: phoneOrContact.trim() || undefined,
        details: details.trim(),
        userName,
      });
      setResult(data);
      reportAction('Migratsiya himoya rejasi va elchixona xati tayyor', { speak: false });
      void speakAutoUzbekText(buildMigrationSpeech(data), 'pro-migration-answer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Migratsiya himoya rejasini tuzishda xatolik.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Globe2 className="w-4 h-4" />
              Vexora PRO Eksklyuziv · Xalqaro Konsullik Himoyasi
            </div>
            <h3 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
              Xalqaro va O‘zbekiston Mehnat Migratsiyasi Huquqiy Qalqoni
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
              Rossiya, Koreya, Turkiya, Yevropa, BAA va boshqa davlatlarda oylik berilmasa, pasport olib qo‘yilsa yoki deportatsiya/patent muammosi chiqsa — Tashqi mehnat migratsiyasi agentligi (1282 / migration.uz) va O‘zbekiston Elchixonasi orqali qutulish rejasini hamda rasmiy murojaat xatini tuzing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="tel:1282"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              1282 Agentlik
            </a>
            <a
              href="https://migration.uz"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              migration.uz
            </a>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Qaysi davlatdasiz / ketmoqchisiz?</label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Yuzaga kelgan muammo turi</label>
            <select
              value={problemType}
              onChange={(e) => setProblemType(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
            >
              {PROBLEM_TYPES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">F.I.Sh. (elchixona xati uchun)</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Karimov Jasur"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Pasport seriyasi (ixtiyoriy)</label>
            <input
              type="text"
              value={passportNumber}
              onChange={(e) => setPassportNumber(e.target.value)}
              placeholder="FA 1234567"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Shahar / Hudud</label>
            <input
              type="text"
              value={cityAbroad}
              onChange={(e) => setCityAbroad(e.target.value)}
              placeholder="Masalan: Moskva / Seul / Istanbul"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Ish beruvchi / Firma nomi</label>
            <input
              type="text"
              value={employerName}
              onChange={(e) => setEmployerName(e.target.value)}
              placeholder="Kompaniya yoki boshliq nomi"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Siz bilan bog‘lanish raqami / Telegram</label>
            <input
              type="text"
              value={phoneOrContact}
              onChange={(e) => setPhoneOrContact(e.target.value)}
              placeholder="+7 / +82 / +90 / +998..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Vaziyat tafsilotlari</label>
            <textarea
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Qachon ketgansiz, shartnoma bormi, qancha oylik berilmadi yoki hujjatingiz kimda ekanini aniq yozing..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {MIGRATION_SAMPLES.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setCountry(s.country);
                    setProblemType(s.problem);
                    setDetails(s.text);
                  }}
                  className="text-left text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] rounded-xl px-3 py-1.5 cursor-pointer"
                >
                  Namuna: {s.country} — {s.problem}
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={loading || !details.trim()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plane className="w-4 h-4" />}
              {loading ? 'Qutulish rejasi va xat tuzilmoqda...' : 'Himoya rejasi va Elchixona xatini yaratish'}
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-600 dark:text-amber-400">
                {result.urgencyLevel === 'shoshilinch' ? (
                  <ShieldAlert className="w-4 h-4 text-red-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                )}
                Holat darajasi: {result.urgencyLevel}
              </div>
              <SpeakButton speechId="pro-migration-answer" compact text={buildMigrationSpeech(result)} />
            </div>

            <h4 className="text-xl font-bold text-slate-900 dark:text-white">{result.verdictTitle}</h4>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">{result.legalBasis}</p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Bosqichma-bosqich qutulish rejasi
                </p>
                <ol className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-200">
                  {result.rescuePlan.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[#D97706]">{idx + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-bold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
                  To‘plashingiz shart bo‘lgan dalillar
                </p>
                <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-200">
                  {result.evidenceToCollect.map((ev, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[#D97706]">{idx + 1}.</span>
                      <span>{ev}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-wrap gap-2">
                  <a
                    href="tel:1282"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    1282 Migratsiya agentligi
                  </a>
                  <a
                    href="https://gov.uz/mfa"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    TIV Konsullik portali
                  </a>
                </div>
              </div>
            </div>
          </div>

          {result.embassyLetter && (
            <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  O‘zbekiston Elchixonasi va Tashqi mehnat migratsiyasi agentligiga rasmiy murojaat xati
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(result.embassyLetter);
                      setCopiedLetter(true);
                      setTimeout(() => setCopiedLetter(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedLetter ? 'Nusxalandi' : 'Nusxalash'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadAsWordDoc('Elchixona_migratsiya_murojaati', result.embassyLetter);
                      reportAction('Elchixona murojaati yuklab olindi');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Word (.doc)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      printAsPdf('Elchixona va Migratsiya agentligiga murojaat', result.embassyLetter);
                      reportAction('Murojaat chop etishga tayyorlandi');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              </div>
              <pre className="mt-4 whitespace-pre-wrap font-serif text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {result.embassyLetter}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
