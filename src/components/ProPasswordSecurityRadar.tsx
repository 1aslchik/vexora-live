import React, { useMemo, useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, Loader2, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { PasswordIncidentResult } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { reportAction } from '../utils/actionFeedback';
import { generateStrongPassword, localPasswordAudit } from '../utils/fileForensics';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { SpeakButton } from './SpeakButton';

interface ProPasswordSecurityRadarProps {
  userName?: string;
}

const STRENGTH_LABELS: Record<string, { text: string; color: string; bar: string }> = {
  juda_zaif: { text: 'Juda zaif (Darhol buziladi)', color: 'text-red-600 dark:text-red-400', bar: 'bg-red-600' },
  zaif: { text: 'Zaif', color: 'text-orange-600 dark:text-orange-400', bar: 'bg-orange-500' },
  'o‘rta': { text: 'O‘rta', color: 'text-amber-600 dark:text-amber-400', bar: 'bg-amber-500' },
  kuchli: { text: 'Kuchli', color: 'text-emerald-600 dark:text-emerald-400', bar: 'bg-emerald-500' },
  buzilmas: { text: 'Buzilmas darajada kuchli', color: 'text-emerald-700 dark:text-emerald-300', bar: 'bg-emerald-600' },
};

export const ProPasswordSecurityRadar: React.FC<ProPasswordSecurityRadarProps> = ({ userName }) => {
  const [passwordInput, setPasswordInput] = useState('');
  const [emailHint, setEmailHint] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  const [genLength, setGenLength] = useState(18);
  const [generatedPwd, setGeneratedPwd] = useState(() => generateStrongPassword(18));
  const [copiedGen, setCopiedGen] = useState(false);

  // Separate AI incident guide (never receives any password!)
  const [serviceDomain, setServiceDomain] = useState('Gmail / Email');
  const [incidentDetails, setIncidentDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [incidentResult, setIncidentResult] = useState<PasswordIncidentResult | null>(null);

  const audit = useMemo(
    () => (passwordInput ? localPasswordAudit(passwordInput, emailHint) : null),
    [passwordInput, emailHint]
  );

  const handleGenerate = (len = genLength) => {
    setGenLength(len);
    setGeneratedPwd(generateStrongPassword(len));
    setCopiedGen(false);
  };

  const handleCopyGenerated = async () => {
    try {
      await navigator.clipboard.writeText(generatedPwd);
      setCopiedGen(true);
      reportAction('Kuchli parol nusxalandi', { speak: false });
      setTimeout(() => setCopiedGen(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleIncidentGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incidentDetails.trim()) return;
    setLoading(true);
    setError('');
    setIncidentResult(null);

    try {
      const data = await postApiJson<PasswordIncidentResult>('/api/pro-password-incident', {
        serviceOrEmailDomain: serviceDomain,
        incidentType: 'Akkaunt xavfsizligi / ruxsatsiz kirish',
        details: incidentDetails.trim(),
        userName,
      });
      setIncidentResult(data);
      reportAction('Akkaunt himoya yo‘riqnomasi tayyor', { speak: false });
      void speakAutoUzbekText(
        `${data.verdictTitle}. ${data.officialReportGuide}`,
        'pro-password-incident-res'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yo‘riqnoma tuzishda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. 100% Client-Side Password Strength & Crack-Time Calculator */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
            100% Mahalliy Brauzer Hisobi (Serverga Yuborilmaydi!)
          </p>
          <h3 className="mt-1 text-lg font-bold text-[#0F172A] dark:text-white">
            Email va Parol Xavfsizlik Radari + Buzilmas Parol Generatori
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Kiritilgan parol faqat qurilmangiz xotirasida entropiya va xakerlar buzish vaqti bo‘yicha hisoblanadi — internetga yoki serverga hech qachon uzatilmaydi.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Email nomi (o‘xshashlikni tekshirish uchun, ixtiyoriy)
            </label>
            <input
              type="email"
              value={emailHint}
              onChange={(e) => setEmailHint(e.target.value)}
              placeholder="Masalan: nomingiz@gmail.com"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tekshiriladigan parol
            </label>
            <div className="mt-1.5 relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                autoComplete="off"
                placeholder="Parolingizni sinab ko‘ring..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] pl-4 pr-11 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                aria-label="Parolni ko‘rsatish"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {audit && (
          <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`text-sm font-bold ${STRENGTH_LABELS[audit.strengthLabel].color}`}>
                {STRENGTH_LABELS[audit.strengthLabel].text}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                Uzunlik: {audit.length} belgi · Entropiya: {audit.entropyBits} bit ({audit.scorePercent}%)
              </span>
            </div>

            <div className="h-2.5 w-full rounded-lg bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${STRENGTH_LABELS[audit.strengthLabel].bar}`}
                style={{ width: `${audit.scorePercent}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-400">Oflayn GPU klasterda buzilish vaqti (sizib chiqqan baza):</p>
                <p className="mt-1 font-bold font-mono text-[#0F172A] dark:text-white">{audit.offlineCrackTime}</p>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-400">Onlayn kirish oynasida taxminiy buzish vaqti:</p>
                <p className="mt-1 font-bold font-mono text-[#0F172A] dark:text-white">{audit.onlineCrackTime}</p>
              </div>
            </div>

            {audit.weaknesses.length > 0 && (
              <ul className="list-disc pl-5 space-y-1 text-xs text-red-700 dark:text-red-300">
                {audit.weaknesses.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}

            <ul className="list-disc pl-5 space-y-1 text-xs text-emerald-700 dark:text-emerald-300">
              {audit.improvements.map((imp, i) => (
                <li key={i}>{imp}</li>
              ))}
            </ul>
          </div>
        )}

        {/* CSPRNG Generator */}
        <div className="p-4 rounded-xl bg-[#0F172A] text-white border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4" /> Buzilmas Parol Generatori (CSPRNG)
            </span>
            <div className="flex items-center gap-1.5 text-xs">
              {[14, 18, 22].map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => handleGenerate(len)}
                  className={`px-2.5 py-1 rounded-lg border font-mono cursor-pointer ${
                    genLength === len
                      ? 'bg-[#D97706] text-white border-[#D97706]'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  {len} belgi
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <code className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-sm text-amber-300 break-all">
              {generatedPwd}
            </code>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleGenerate(genLength)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Yangilash
              </button>
              <button
                type="button"
                onClick={handleCopyGenerated}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-xs font-semibold cursor-pointer"
              >
                {copiedGen ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedGen ? 'Nusxalandi' : 'Nusxalash'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Akkaunt o'g'irlanganda JK 278-modda himoya yo'riqnomasi */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-4">
        <div>
          <h4 className="text-base font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#D97706]" />
            Akkaunt buzilganda O‘zbekiston JK 278-moddalari bo‘yicha himoya rejasi
          </h4>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Email, Telegram yoki Instagram akkauntingizga begona kirib olgan bo‘lsa, hodisani yozing (bu yerga parol kiritmang!).
          </p>
        </div>

        <form onSubmit={handleIncidentGuide} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={serviceDomain}
              onChange={(e) => setServiceDomain(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            >
              <option value="Gmail / Email">Gmail / Email</option>
              <option value="Telegram">Telegram</option>
              <option value="Instagram / Facebook">Instagram / Facebook</option>
              <option value="Bank ilovasi / Karta">Bank ilovasi / Karta</option>
            </select>
            <input
              type="text"
              value={incidentDetails}
              onChange={(e) => setIncidentDetails(e.target.value)}
              placeholder="Masalan: Telegramimga boshqa davlatdan kirishdi va kontaktlarimga pul so‘rab xabar yozishyapti..."
              className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !incidentDetails.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#D97706] hover:bg-slate-800 dark:hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {loading ? 'Himoya rejasi tuzilmoqda...' : 'JK 278 bo‘yicha himoya rejasini olish'}
          </button>
        </form>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-900 dark:text-red-200">
            {error}
          </div>
        )}

        {incidentResult && (
          <div className="p-5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-base font-bold text-[#0F172A] dark:text-white">{incidentResult.verdictTitle}</h5>
              <SpeakButton
                speechId="pro-password-incident-res"
                compact
                text={`${incidentResult.verdictTitle}. ${incidentResult.officialReportGuide}`}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {incidentResult.jkArticles.map((art, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-xs font-mono text-[#D97706] dark:text-amber-400"
                >
                  {art}
                </span>
              ))}
            </div>

            <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              {incidentResult.containmentSteps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>

            <div className="p-3.5 rounded-xl bg-[#0F172A] text-slate-200 text-xs sm:text-sm">
              <span className="font-semibold text-amber-400">102 / cyber102.uz murojaat tartibi: </span>
              {incidentResult.officialReportGuide}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
