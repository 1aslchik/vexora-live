import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  FileText,
  Landmark,
  Loader2,
  Printer,
  Scale,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import type { PetitionAgencyId, QuickPetitionResponse } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { downloadOfficialPetitionDoc, printOfficialPetition } from '../utils/docExport';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { SpeakButton } from './SpeakButton';

interface QuickPetitionBuilderProps {
  userName?: string;
}

const AGENCIES: Array<{
  id: PetitionAgencyId;
  shortTitle: string;
  fullTitle: string;
  badge: string;
}> = [
  {
    id: 'iiv',
    shortTitle: 'IIV (102)',
    fullTitle: 'Ichki ishlar vazirligi / IIB (102 · Kiberxavfsizlik)',
    badge: '102 / JK',
  },
  {
    id: 'prokuratura',
    shortTitle: 'Prokuratura',
    fullTitle: 'O‘zbekiston Respublikasi Bosh prokuraturasi (1007)',
    badge: 'Nazorat',
  },
  {
    id: 'sud',
    shortTitle: 'Sud',
    fullTitle: 'Fuqarolik / Ma’muriy ishlar bo‘yicha hududiy sud',
    badge: 'Da’vo',
  },
  {
    id: 'mib',
    shortTitle: 'MIB',
    fullTitle: 'Majburiy ijro byurosi (1107 · Aliment va qarzdorlik)',
    badge: 'Ijro',
  },
  {
    id: 'soliq',
    shortTitle: 'Soliq',
    fullTitle: 'Davlat soliq qo‘mitasi (1198 · Chek va huquqbuzarlik)',
    badge: 'Soliq',
  },
  {
    id: 'istemolchi',
    shortTitle: 'Iste’molchilar huquqi',
    fullTitle: 'Iste’molchilar huquqlarini himoya qilish qo‘mitasi (1159)',
    badge: 'Savdo',
  },
];

const QUICK_SCENARIOS: Array<{
  label: string;
  agencyId: PetitionAgencyId;
  incident: string;
  demand: string;
}> = [
  {
    label: 'Onlayn firibgarlik (IIV 102)',
    agencyId: 'iiv',
    incident:
      'Noma’lum shaxs Telegram orqali arzon mahsulot sotishini aytib, oldindan to‘lov sifatida karta orqali pul o‘tkazdirib oldi va aloqani uzib qo‘ydi. Yozishmalar va to‘lov cheki saqlangan.',
    demand:
      'Holat yuzasidan tergovga qadar tekshiruv o‘tkazish, firibgarni aniqlab Jinoyat kodeksi 168-moddasi asosida javobgarlikka tortish hamda yetkazilgan moddiy zararni undirib berishni so‘rayman.',
  },
  {
    label: 'Maoshni bermaslik (Prokuratura)',
    agencyId: 'prokuratura',
    incident:
      'Ish beruvchi mehnat shartnomasi asosida ishlagan oxirgi 2 oylik ish haqimni hech qanday qonuniy sababsiz to‘lab bermayapti va hisob-kitobni kechiktirmoqda.',
    demand:
      'Mehnat qonunchiligi buzilishini bartaraf etish, to‘lanmagan ish haqi va kechiktirilgan kunlar uchun kompensatsiyani undirishda amaliy chora ko‘rishni talab qilaman.',
  },
  {
    label: 'Sifatsiz tovar / kafolat (Iste’molchi)',
    agencyId: 'istemolchi',
    incident:
      'Do‘kondan xarid qilingan maishiy texnika 5 kun ichida nosoz bo‘lib qoldi, sotuvchi esa chek va kafolat taloni bo‘lishiga qaramay uni almashtirish yoki pulni qaytarishdan bosh tortmoqda.',
    demand:
      'Iste’molchilar huquqlarini himoya qilish to‘g‘risidagi qonunga asosan nuqsonli tovarni sifatlisiga almashtirish yoki to‘langan summani to‘liq qaytarib berilishini ta’minlashni so‘rayman.',
  },
];

export const QuickPetitionBuilder: React.FC<QuickPetitionBuilderProps> = ({ userName }) => {
  const [agencyId, setAgencyId] = useState<PetitionAgencyId>('iiv');
  const [fullName, setFullName] = useState(userName || '');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [incidentSummary, setIncidentSummary] = useState('');
  const [demand, setDemand] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<QuickPetitionResponse | null>(null);

  useEffect(() => {
    if (userName && !fullName) {
      setFullName(userName);
    }
  }, [userName, fullName]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !incidentSummary.trim() || !demand.trim()) return;

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await postApiJson<QuickPetitionResponse>('/api/quick-petition', {
        agencyId,
        fullName: fullName.trim(),
        address: address.trim(),
        phone: phone.trim(),
        incidentSummary: incidentSummary.trim(),
        demand: demand.trim(),
      });
      setResult(data);
      reportAction('Rasmiy ariza tayyorlandi', { speak: false });
      void speakAutoUzbekText(
        `${data.agencyName} nomiga rasmiy ${data.documentTitle} hujjati tayyorlandi. Endi uni Word formatida yuklab olishingiz yoki chop etishingiz mumkin.`,
        'quick-petition-ready'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ariza tuzishda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="tezkor-ariza" className="space-y-6">
      <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6 vexora-glass-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
              Vexora Tezkor Tergov va Ariza Konstruktori
            </p>
            <h3 className="mt-1 text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white">
              4 qadamda davlat idorasiga rasmiy ariza tayyorlang
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Idora, shaxsiy ma’lumotlar, voqea tafsiloti va talabingizni kiriting — tizim O‘zbekiston qonun moddalari va tepa o‘ng burchakdagi rasmiy rekvizitlari bilan tayyor hujjat tuzadi.
            </p>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 text-xs font-semibold text-[#D97706] dark:text-amber-300 whitespace-nowrap">
            <Scale className="w-3.5 h-3.5" />
            1 klikda Word / Print
          </span>
        </div>

        {/* Quick-fill sample scenarios */}
        <div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Namuna vaziyatni bir bosishda to‘ldirish:
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_SCENARIOS.map((sc) => (
              <button
                key={sc.label}
                type="button"
                onClick={() => {
                  setAgencyId(sc.agencyId);
                  setIncidentSummary(sc.incident);
                  setDemand(sc.demand);
                }}
                className="text-xs px-3 py-2 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-slate-700 dark:text-slate-200 font-medium transition-colors cursor-pointer"
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleGenerate} className="space-y-6">
          {/* Step 1: Target Agency */}
          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
              <span className="w-6 h-6 rounded-lg bg-[#0F172A] dark:bg-[#D97706] text-white text-xs font-mono flex items-center justify-center shrink-0">
                1
              </span>
              Qaysi davlat idorasiga murojaat qilasiz?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {AGENCIES.map((ag) => {
                const selected = agencyId === ag.id;
                return (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => setAgencyId(ag.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-[#0F172A] dark:border-[#D97706] shadow-sm'
                        : 'bg-white dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#D97706]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                        <Landmark className="w-4 h-4 shrink-0 text-[#D97706] dark:text-amber-300" />
                        <span className={selected ? 'text-white' : ''}>{ag.shortTitle}</span>
                      </span>
                      <span
                        className={`text-[11px] font-mono px-2 py-0.5 rounded-md ${
                          selected
                            ? 'bg-white/15 text-amber-200 dark:text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {ag.badge}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-xs leading-snug ${
                        selected ? 'text-slate-200 dark:text-amber-50' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {ag.fullTitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Applicant Details */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
              <span className="w-6 h-6 rounded-lg bg-[#0F172A] dark:bg-[#D97706] text-white text-xs font-mono flex items-center justify-center shrink-0">
                2
              </span>
              Kimdan (Ariza beruvchi ma’lumotlari)
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="qp-fullname" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  F.I.Sh. (To‘liq ism-sharifingiz) *
                </label>
                <div className="relative mt-1.5">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="qp-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Masalan: Karimov Jasur Alisherovich"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] pl-9 pr-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="qp-address" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Yashash manzilingiz
                </label>
                <input
                  id="qp-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Shahar/tuman, mahalla, ko‘cha, uy"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="qp-phone" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Telefon raqamingiz
                </label>
                <input
                  id="qp-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998 90 ..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Step 3 & Step 4 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="qp-incident" className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
                <span className="w-6 h-6 rounded-lg bg-[#0F172A] dark:bg-[#D97706] text-white text-xs font-mono flex items-center justify-center shrink-0">
                  3
                </span>
                Nima bo‘ldi? (Qisqa tafsilot) *
              </label>
              <textarea
                id="qp-incident"
                rows={4}
                required
                value={incidentSummary}
                onChange={(e) => setIncidentSummary(e.target.value)}
                placeholder="Sana, joy, qarshi tomon va sodir bo‘lgan voqeani qisqacha yozing..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="qp-demand" className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
                <span className="w-6 h-6 rounded-lg bg-[#0F172A] dark:bg-[#D97706] text-white text-xs font-mono flex items-center justify-center shrink-0">
                  4
                </span>
                Nimani talab qilasiz? *
              </label>
              <textarea
                id="qp-demand"
                rows={4}
                required
                value={demand}
                onChange={(e) => setDemand(e.target.value)}
                placeholder="Masalan: Aybdorni qonuniy javobgarlikka tortish, zararni undirish yoki buzilgan huquqimni tiklash..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#D97706] shrink-0" />
              Hujjat O‘zbekiston davlat idoralari ish yuritish standartida shakllantiriladi.
            </p>
            <button
              type="submit"
              disabled={loading || !fullName.trim() || !incidentSummary.trim() || !demand.trim()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loading ? 'Rasmiy ariza tuzilmoqda...' : 'Rasmiy ariza tuzish'}
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200 flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          {/* Action Toolbar */}
          <div className="bg-[#0F172A] text-white border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <p className="text-sm font-bold">Rasmiy {result.documentTitle} hujjati tayyor</p>
                <p className="text-xs text-slate-300">{result.agencyName}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SpeakButton
                compact
                speechId="quick-petition-ready"
                text={`${result.topRightBlock}. ${result.documentTitle}. ${result.bodyText}`}
              />
              <button
                type="button"
                onClick={() => {
                  downloadOfficialPetitionDoc(
                    result.documentTitle || 'ARIZA',
                    result.topRightBlock,
                    result.bodyText,
                    result.signatureBlock
                  );
                  reportAction('Word hujjati yuklab olindi');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-[#0F172A] text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#D97706]" />
                Word (.doc) yuklab olish
              </button>
              <button
                type="button"
                onClick={() => {
                  printOfficialPetition(
                    result.documentTitle || 'ARIZA',
                    result.topRightBlock,
                    result.bodyText,
                    result.signatureBlock
                  );
                  reportAction('Ariza chop etishga tayyorlandi');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Chop etish (Print)
              </button>
            </div>
          </div>

          {/* Applied Law Articles Strip */}
          {result.appliedArticles.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5 mr-1">
                <FileText className="w-3.5 h-3.5 text-[#D97706]" />
                Hujjatga kiritilgan qonun moddalari:
              </span>
              {result.appliedArticles.map((art, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs font-mono font-semibold text-[#D97706] dark:text-amber-300"
                >
                  {art}
                </span>
              ))}
            </div>
          )}

          {/* Authentic A4 Official Document Preview (Always crisp white paper style) */}
          <div className="bg-white text-[#0F172A] border border-slate-300 dark:border-slate-700 rounded-2xl shadow-lg p-6 sm:p-10 font-serif">
            {/* Top-right aligned Agency Name & Address + Applicant */}
            <div className="flex justify-end">
              <div className="w-full sm:w-3/5 whitespace-pre-wrap text-left text-xs sm:text-sm leading-relaxed text-[#0F172A] border-l-2 border-slate-200 sm:border-l-0 pl-3 sm:pl-0">
                {result.topRightBlock}
              </div>
            </div>

            {/* Centered Document Title */}
            <h4 className="mt-8 mb-6 text-center text-base sm:text-lg font-bold tracking-widest uppercase">
              {result.documentTitle}
            </h4>

            {/* Body Text */}
            <div className="whitespace-pre-wrap text-sm sm:text-[15px] leading-relaxed text-justify text-[#0F172A]">
              {result.bodyText}
            </div>

            {/* Signature Block */}
            <div className="mt-8 pt-4 border-t border-slate-200 whitespace-pre-wrap text-xs sm:text-sm font-semibold text-[#0F172A]">
              {result.signatureBlock}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
