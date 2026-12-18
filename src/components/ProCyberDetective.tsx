import React, { useState } from 'react';
import { AlertTriangle, AtSign, CreditCard, Loader2, Phone, SearchCheck, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { CyberDetectiveResult } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { SpeakButton } from './SpeakButton';

interface ProCyberDetectiveProps {
  userName?: string;
}

type TargetMode = 'telefon' | 'karta' | 'telegram';

export const ProCyberDetective: React.FC<ProCyberDetectiveProps> = ({ userName }) => {
  const [targetType, setTargetType] = useState<TargetMode>('telefon');
  const [query, setQuery] = useState('');
  const [context, setContext] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CyberDetectiveResult | null>(null);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await postApiJson<CyberDetectiveResult>('/api/pro-cyber-detective', {
        targetType,
        query: query.trim(),
        context: context.trim(),
        userName,
      });
      setResult(data);
      reportAction('Vexora Kiber-Detektiv tahlili tayyor', { speak: false });
      void speakAutoUzbekText(
        `Kiber-Detektiv xulosasi: ishonchlilik darajasi ${data.trustScore} ball. ${data.verdictTitle}. ${data.identityAnalysis}`,
        'pro-cyber-detective-res'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kiber-Detektiv tekshiruvida xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
          Vexora PRO · Kiber-Detektiv
        </p>
        <h3 className="mt-1 text-lg font-bold text-[#0F172A] dark:text-white">
          Telefon raqami, Karta BIN yoki Telegram @username tekshiruvi
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          Shubhali qo‘ng‘iroq raqami, karta boshlang‘ich raqamlari (BIN) yoki Telegram foydalanuvchi nomi bo‘yicha firibgarlik sxemalarini chuqur tahlil qiling.
        </p>

        <form onSubmit={handleCheck} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setTargetType('telefon')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                targetType === 'telefon'
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-[#0F172A] dark:border-[#D97706]'
                  : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Phone className="w-4 h-4" />
              Telefon raqami
            </button>
            <button
              type="button"
              onClick={() => setTargetType('karta')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                targetType === 'karta'
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-[#0F172A] dark:border-[#D97706]'
                  : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <CreditCard className="w-4 h-4" />
              Karta boshlang‘ich raqami
            </button>
            <button
              type="button"
              onClick={() => setTargetType('telegram')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                targetType === 'telegram'
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-[#0F172A] dark:border-[#D97706]'
                  : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <AtSign className="w-4 h-4" />
              Telegram @username
            </button>
          </div>

          {targetType === 'karta' && (
            <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl px-3.5 py-2">
              Xavfsizlik eslatmasi: faqat kartaning boshlang‘ich 6–8 raqamini (masalan, 8600 12** yoki 9860 08**) kiriting. Hech qachon CVV, PIN yoki amal qilish muddatini yozmang!
            </p>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {targetType === 'telefon'
                ? 'Telefon raqami'
                : targetType === 'karta'
                  ? 'Karta boshlang‘ich 6–8 raqami (BIN)'
                  : 'Telegram @username yoki bot manzili'}
            </label>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                targetType === 'telefon'
                  ? '+998 90 ... yoki +44 7...'
                  : targetType === 'karta'
                    ? 'Masalan: 8600 06** yoki 9860 12**'
                    : 'Masalan: @click_support_uz_bot'
              }
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Ular sizga nima deyishdi yoki nima so‘rashdi? (ixtiyoriy)
            </label>
            <textarea
              rows={3}
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Masalan: O‘zini Markaziy bank xodimi deb tanishtirib, SMS-kodni aytishni so‘radi..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <SearchCheck className="w-4 h-4" />}
            {loading ? 'Kiber-Detektiv tekshirmoqda...' : 'Detektiv tekshiruvini boshlash'}
          </button>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200">
          {error}
        </div>
      )}

      {result && (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {result.riskLevel === 'xavfsiz' ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-red-600" />
              )}
              <h4 className="text-lg font-bold text-[#0F172A] dark:text-white">{result.verdictTitle}</h4>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-mono tabular-nums font-bold text-[#D97706] dark:text-amber-400">
                Ishonchlilik: {result.trustScore}/100
              </span>
              <SpeakButton
                speechId="pro-cyber-detective-res"
                compact
                text={`${result.verdictTitle}. Ishonchlilik ${result.trustScore} ball. ${result.identityAnalysis}`}
              />
            </div>
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{result.identityAnalysis}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" /> Aniqlangan sxema va belgilar
              </p>
              <ul className="mt-2.5 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                {result.scamPatterns.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Tavsiya etiladigan himoya qadamlari
              </p>
              <ul className="mt-2.5 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                {result.recommendedActions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0F172A] text-slate-200 text-xs sm:text-sm border border-slate-800">
            <span className="font-semibold text-amber-400">Huquqiy asos: </span>
            {result.legalGuidance}
          </div>
        </div>
      )}
    </div>
  );
};
