import React, { useState } from 'react';
import { FileSearch, Upload, AlertTriangle, ShieldAlert, CheckCircle2, Loader2, X } from 'lucide-react';
import type { ContractAnalysisResponse } from '../types/qonun';
import { SpeakButton } from './SpeakButton';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { postApiJson } from '../utils/apiClient';
import { addInspectionHistoryItem } from '../utils/storage';
import { CyberLaserScanner } from './CyberLaserScanner';
import { TypewriterText } from './TypewriterText';

const SAMPLE_CONTRACT = `1. Ijarachi har oyning 5-sanasigacha 4 000 000 so‘m ijara haqini to‘laydi.
2. Agar to‘lov 1 kun kechiksa, ijarachi har bir kechikkan kun uchun umumiy yillik summaning 10 foizi miqdorida penya to‘laydi va ijaraga beruvchi sud qarorisiz narsalarni ushlab qolishga haqli.
3. Ijaraga beruvchi xohlagan paytda 24 soat ichida ogohlantirishsiz shartnomani bekor qilib, ijarachini chiqarib yuborishi mumkin.
4. Tomonlar o‘rtasidagi nizolar O‘zbekiston Respublikasi Fuqarolik kodeksi asosida hal etiladi.`;

interface ContractAnalyzerProps {
  userName?: string;
}

function buildFullContractSpeech(parsed: ContractAnalysisResponse): string {
  const bandsText = parsed.sentences
    .map((s, idx) => {
      const label = s.status === 'danger' ? 'Xavfli band' : s.status === 'warning' ? 'Ogohlantirish' : 'Qonuniy band';
      return `${idx + 1}-band (${label}, ${s.lawArticle}): ${s.explanation}`;
    })
    .join(' ');
  return `${parsed.summary}. ${bandsText}`;
}

export const ContractAnalyzer: React.FC<ContractAnalyzerProps> = ({ userName }) => {
  const [text, setText] = useState('');
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ContractAnalysisResponse | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('text/')) {
      const reader = new FileReader();
      reader.onload = () => {
        setText(String(reader.result || ''));
        setImageBase64(null);
        setImageMime(null);
        setImageName('');
        reportAction('Hujjat matni yuklandi', { speak: false });
      };
      reader.readAsText(file);
      return;
    }

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const base64 = dataUrl.split(',')[1] || '';
        setImageBase64(base64);
        setImageMime(file.type);
        setImageName(file.name);
        reportAction('Hujjat rasmi yuklandi', { speak: false });
      };
      reader.readAsDataURL(file);
    } else {
      setError('Iltimos, hujjat rasmi (JPG, PNG) yoki matn (.txt) faylini yuklang.');
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !imageBase64) return;

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const parsed = await postApiJson<ContractAnalysisResponse>('/api/analyze-contract', {
        text: text.trim() || undefined,
        imageBase64: imageBase64 || undefined,
        mimeType: imageMime || undefined,
        userName,
      });
      setResult(parsed);
      addInspectionHistoryItem({
        kind: 'shartnoma',
        title:
          parsed.overallRisk === 'high'
            ? 'Yuqori xavfli shartnoma'
            : parsed.overallRisk === 'medium'
              ? 'O‘rta xavfli shartnoma'
              : 'Xavfsizga yaqin shartnoma',
        targetLabel: imageName || (text.trim().slice(0, 72) + (text.trim().length > 72 ? '...' : '')),
        summary: parsed.summary,
        overallRisk: parsed.overallRisk,
        payload: parsed,
      });
      reportAction('Shartnoma tahlili yakunlandi', { speak: false });
      void speakAutoUzbekText(buildFullContractSpeech(parsed), 'contract-main-answer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Shartnomani tahlil qilishda xatolik.');
    } finally {
      setLoading(false);
    }
  };

  const dangerCount = result?.sentences.filter((s) => s.status === 'danger').length || 0;
  const warningCount = result?.sentences.filter((s) => s.status === 'warning').length || 0;

  return (
    <section id="shartnoma" className="pt-24 pb-12 scroll-mt-24 bg-white/40 dark:bg-[#0B1120]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase">02. Shartnoma Tekshiruvi</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              Gapma-gap Shartnoma Tahlili
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300 text-base">
              Shartnoma matnini joylashtiring yoki hujjat rasmini yuklang — AI har bir gapni alohida tekshirib, qonunga zid va xavfli bandlarni qizil rangda aniq modda bilan ajratib ko‘rsatadi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setText(SAMPLE_CONTRACT)}
            className="text-sm font-semibold text-[#D97706] dark:text-amber-400 hover:text-amber-700 underline underline-offset-4 self-start lg:self-end cursor-pointer whitespace-nowrap shrink-0"
          >
            Namuna shartnomani yuklash
          </button>
        </div>

        <form onSubmit={handleAnalyze} className="mt-8 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 vexora-glass-card">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <label htmlFor="contract-text" className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                Shartnoma matni
              </label>
              <textarea
                id="contract-text"
                rows={7}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Ijara, mehnat, qarz yoki oldi-sotdi shartnomasi matnini shu yerga qo‘ying..."
                className="mt-2 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
              />
            </div>

            <div className="flex flex-col justify-between">
              <div>
                <span className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200">Yoki hujjat rasmini yuklang</span>
                <label className="mt-2 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-8 text-center hover:border-[#D97706] hover:bg-amber-50/40 dark:hover:bg-slate-800/40 transition-colors cursor-pointer">
                  <Upload className="w-6 h-6 text-[#D97706]" />
                  <span className="mt-2 text-sm font-medium text-[#0F172A] dark:text-slate-200">Rasm yoki matn fayl tanlash</span>
                  <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">JPG, PNG, WebP yoki TXT</span>
                  <input type="file" accept="image/*,.txt" onChange={handleFileUpload} className="hidden" />
                </label>

                {imageName && (
                  <div className="mt-3 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-xs text-[#0F172A] dark:text-slate-200">
                    <span className="truncate font-medium">{imageName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setImageBase64(null);
                        setImageMime(null);
                        setImageName('');
                      }}
                      className="text-slate-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                      aria-label="Faylni o‘chirish"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || (!text.trim() && !imageBase64)}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSearch className="w-4 h-4" />}
                {loading ? 'Gapma-gap tekshirilmoqda...' : 'Gapma-gap tahlil qilish'}
              </button>
            </div>
          </div>
        </form>

        {loading && (
          <div className="mt-6">
            <CyberLaserScanner
              active={loading}
              label="Lazer skaner shartnomani gapma-gap tekshirmoqda..."
              sublabel="Fuqarolik va Mehnat kodeksiga zid yashirin bandlar tahlili"
            />
          </div>
        )}

        {error && (
          <div className="mt-5 p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200 shadow-sm">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-8 space-y-5">
            <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 vexora-glass-card">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>Jami gaplar: <strong className="font-mono tabular-nums text-[#0F172A] dark:text-white">{result.sentences.length}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-700 dark:text-red-400 font-semibold">Xavfli bandlar: <span className="font-mono tabular-nums">{dangerCount}</span></span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#D97706] dark:text-amber-400 font-semibold">E’tibor talab: <span className="font-mono tabular-nums">{warningCount}</span></span>
                </div>
                <p className="mt-2 text-[#0F172A] dark:text-slate-200 text-sm sm:text-base leading-relaxed">
                  <TypewriterText text={result.summary} speedMs={10} />
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <SpeakButton
                  speechId="contract-main-answer"
                  text={buildFullContractSpeech(result)}
                />
                <div className="text-sm font-semibold px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-[#0F172A] dark:text-white">
                  Xavf darajasi:{' '}
                  <span className={result.overallRisk === 'high' ? 'text-red-700 dark:text-red-400' : result.overallRisk === 'medium' ? 'text-[#D97706] dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}>
                    {result.overallRisk === 'high' ? 'Yuqori' : result.overallRisk === 'medium' ? 'O‘rta' : 'Past'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {result.sentences.map((item, idx) => {
                const isDanger = item.status === 'danger';
                const isWarning = item.status === 'warning';

                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border p-5 shadow-sm transition-colors ${
                      isDanger
                        ? 'bg-red-50/90 dark:bg-red-950/35 border-red-300 dark:border-red-800 text-red-950 dark:text-red-100'
                        : isWarning
                        ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800 text-[#0F172A] dark:text-amber-50'
                        : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-800 text-[#0F172A] dark:text-slate-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-xs font-semibold">
                        {isDanger ? (
                          <>
                            <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400" />
                            <span className="text-red-700 dark:text-red-300">Xavfli · Qonunga zid</span>
                          </>
                        ) : isWarning ? (
                          <>
                            <AlertTriangle className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                            <span className="text-amber-800 dark:text-amber-300">Ehtiyot bo‘ling · Ogohlantirish</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-emerald-700 dark:text-emerald-300">Qonuniy band</span>
                          </>
                        )}
                      </div>
                      <span className={`text-xs font-mono ${isDanger ? 'text-red-800 dark:text-red-300 font-semibold' : 'text-slate-500 dark:text-slate-400'}`}>
                        {item.lawArticle}
                      </span>
                    </div>

                    <p className={`mt-2.5 text-sm sm:text-base font-medium leading-relaxed ${isDanger ? 'text-red-950 dark:text-red-100' : 'text-[#0F172A] dark:text-white'}`}>
                      “{item.sentence}”
                    </p>
                    <p className={`mt-1.5 text-sm leading-relaxed ${isDanger ? 'text-red-900 dark:text-red-200' : 'text-slate-600 dark:text-slate-300'}`}>
                      {item.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
