import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ScamCheckResult } from '../types/qonun';
import { SpeakButton } from './SpeakButton';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { reportAction } from '../utils/actionFeedback';
import { postApiJson } from '../utils/apiClient';

interface ProScamCheckerProps {
  userName?: string;
}

const SAMPLE_SCAMS = [
  {
    companyName: '«Mega Invest Kapital» MChJ',
    stir: '309123456',
    suspiciousInput:
      'Telegram kanalda 10 million so‘m sarmoya kiritsangiz har hafta 25% kafolatlangan foyda beramiz, lekin oldin shaxsiy plastik kartaga 100% oldindan to‘lov qiling deyishyapti.',
  },
  {
    companyName: '«Tezkor Evropa Viza» XK',
    stir: '',
    suspiciousInput:
      'Shartnoma bermasdan faqat Telegram orqali pasport rasmingiz va 400 dollar oldindan o‘tkazsangiz 10 kunda ish vizasi tayyor bo‘ladi deb yozishdi.',
  },
];

function buildFullScamSpeech(res: ScamCheckResult): string {
  const flags =
    res.redFlags.length > 0
      ? ` Xavf belgilari: ${res.redFlags.map((f, i) => `${i + 1}. ${f}`).join(' ')}`
      : '';
  const steps =
    res.officialCheckSteps.length > 0
      ? ` Rasmiy tekshirish tartibi: ${res.officialCheckSteps.map((s) => `${s.portal}: ${s.instruction}`).join(' ')}`
      : '';
  return `${res.verdictTitle}. Xavf darajasi: ${res.riskLevel}. ${res.summary}.${flags} Qonuniy asos: ${res.legalBasis}.${steps}`;
}

export const ProScamChecker: React.FC<ProScamCheckerProps> = ({ userName }) => {
  const [companyName, setCompanyName] = useState('');
  const [stir, setStir] = useState('');
  const [suspiciousInput, setSuspiciousInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScamCheckResult | null>(null);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() && !stir.trim() && !suspiciousInput.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const parsed = await postApiJson<ScamCheckResult>('/api/pro-scam-check', {
        companyName: companyName.trim(),
        stir: stir.trim(),
        suspiciousInput: suspiciousInput.trim(),
        userName,
      });
      setResult(parsed);
      reportAction('Hamkor tekshiruvi yakunlandi', { speak: false });
      void speakAutoUzbekText(buildFullScamSpeech(parsed), `pro-scam-${Date.now()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tekshirishda xatolik.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
          <ShieldAlert className="w-4 h-4" />
          Vexora PRO · 10 Soniyada Firibgarlikdan Himoya
        </div>
        <h3 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
          Firibgar va Hamkorni Fosh Qilish
        </h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 max-w-3xl">
          Firma nomi, 9 xonali STIR (INN), shubhali shartnoma yoki Telegram/veb-havolani kiriting — AI firibgarlik tuzoqlarini aniqlaydi va O‘zbekistonning rasmiy davlat reestrlarida (<span className="font-mono">my.gov.uz, mib.uz, sud.uz, my.soliq.uz, fo.birdarcha.uz</span>) tekshirish tartibini beradi.
        </p>
      </div>

      <form onSubmit={handleCheck} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Firma / MChJ yoki Shaxs nomi</label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Masalan: «Baraka Savdo» MChJ"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">9 xonali STIR (INN) raqami (ixtiyoriy)</label>
            <input
              type="text"
              maxLength={12}
              value={stir}
              onChange={(e) => setStir(e.target.value)}
              placeholder="Masalan: 309123456"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Shubhali shartnoma matni, Telegram xabari yoki sayt havolasi
          </label>
          <textarea
            rows={4}
            value={suspiciousInput}
            onChange={(e) => setSuspiciousInput(e.target.value)}
            placeholder="Taklif shartlari, karta raqamga oldindan to‘lov talabi yoki shubhali havolani joylashtiring..."
            className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {SAMPLE_SCAMS.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setCompanyName(s.companyName);
                setStir(s.stir);
                setSuspiciousInput(s.suspiciousInput);
              }}
              className="text-left text-xs bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-slate-600 dark:text-slate-300 rounded-xl px-3 py-1.5 cursor-pointer"
            >
              Namuna {idx + 1}: {s.companyName}
            </button>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || (!companyName.trim() && !stir.trim() && !suspiciousInput.trim())}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {loading ? 'Tekshirilmoqda...' : '10 soniyada tekshirish'}
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-5">
          <div
            className={`rounded-2xl border p-5 space-y-3 ${
              result.riskLevel === 'yuqori'
                ? 'bg-red-50/90 dark:bg-red-950/35 border-red-300 dark:border-red-800'
                : result.riskLevel === 'o‘rta'
                  ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                  : 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-sm font-bold">
                {result.riskLevel === 'yuqori' ? (
                  <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400" />
                ) : result.riskLevel === 'o‘rta' ? (
                  <AlertTriangle className="w-5 h-5 text-[#D97706]" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                )}
                <span className="uppercase">Xavf darajasi: {result.riskLevel}</span>
              </div>
              <SpeakButton compact text={buildFullScamSpeech(result)} />
            </div>

            <h4 className="text-lg font-bold text-slate-900 dark:text-white">{result.verdictTitle}</h4>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{result.summary}</p>
            <p className="text-xs font-semibold text-[#0F172A] dark:text-amber-300 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-[#D97706]" />
              Huquqiy asos: {result.legalBasis}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h5 className="text-sm font-bold text-slate-900 dark:text-white">Aniqlangan xavfli belgilar</h5>
              <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {result.redFlags.map((flag, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono font-bold text-red-600 dark:text-red-400">{idx + 1}.</span>
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h5 className="text-sm font-bold text-slate-900 dark:text-white">Rasmiy O‘zbekiston reestrlarida tekshirish</h5>
              <div className="mt-3 space-y-3">
                {result.officialCheckSteps.map((step, idx) => {
                  const safeUrl = step.url.startsWith('http') ? step.url : `https://${step.url}`;
                  return (
                    <div key={idx} className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#D97706] dark:text-amber-400">{step.portal}</span>
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F172A] dark:text-white hover:text-[#D97706]"
                        >
                          Ochish <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{step.instruction}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
