import React, { useState } from 'react';
import { Camera, Upload, CheckCircle2, AlertTriangle, Download, Printer, Loader2, X, Scale } from 'lucide-react';
import type { YhqAnalysisResponse } from '../types/qonun';
import { downloadAsWordDoc, printAsPdf } from '../utils/docExport';
import { SpeakButton } from './SpeakButton';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { postApiJson } from '../utils/apiClient';
import { addInspectionHistoryItem } from '../utils/storage';
import { CyberLaserScanner } from './CyberLaserScanner';
import { TypewriterText } from './TypewriterText';

interface YhqCameraAnalyzerProps {
  bhmAmount: number;
  userName?: string;
}

const SAMPLE_YHQ_CASES = [
  'Svetofor yashildan sariqqa o‘tgan paytda to‘xtash chizig‘iga 3 metr qolgan edi, keskin tormoz bersam orqamdagi mashina urib yuborardi — kamera jarima yozdi.',
  'Ko‘chada daraxt shoxlari 3.27 «To‘xtash taqiqlangan» yo‘l belgisini butunlay to‘sib qo‘ygan ekan, jarima bekor qilinadimi?',
  'Kamera fotosida mening mashinam yonida tez ketayotgan boshqa avtomobil ham bor, jarima menga keldi.',
];

function buildFullYhqSpeech(parsed: YhqAnalysisResponse): string {
  const articlesText =
    parsed.mjtkArticles?.length > 0 ? ` Tegishli moddalar: ${parsed.mjtkArticles.join(', ')}.` : '';
  const evidenceText =
    parsed.evidenceChecklist?.length > 0
      ? ` Kerakli dalillar ro‘yxati: ${parsed.evidenceChecklist.map((ev, i) => `${i + 1}. ${ev}`).join(' ')}`
      : '';
  return `${parsed.verdictTitle}. Bekor qilish ehtimoli: ${parsed.appealChance}.${articlesText} ${parsed.analysis}.${evidenceText}`;
}

export const YhqCameraAnalyzer: React.FC<YhqCameraAnalyzerProps> = ({ bhmAmount, userName }) => {
  const [situation, setSituation] = useState('');
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [imageName, setImageName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<YhqAnalysisResponse | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Iltimos, chorraha chizmasi, kamera fotosi yoki qaror skrinshotini (JPG/PNG) yuklang.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setImageBase64(dataUrl.split(',')[1] || '');
      setImageMime(file.type);
      setImageName(file.name);
      setError('');
      reportAction('Rasm yuklandi', { speak: false });
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!situation.trim() && !imageBase64) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const parsed = await postApiJson<YhqAnalysisResponse>('/api/analyze-yhq', {
        situation: situation.trim() || undefined,
        imageBase64: imageBase64 || undefined,
        mimeType: imageMime || undefined,
        bhmAmount,
        userName,
      });
      setResult(parsed);
      addInspectionHistoryItem({
        kind: 'yhq',
        title: parsed.verdictTitle,
        targetLabel: imageName || (situation.trim().slice(0, 72) + (situation.trim().length > 72 ? '...' : '')),
        summary: parsed.analysis,
        appealChance: parsed.appealChance,
        payload: parsed,
      });
      reportAction('YHQ tahlili tayyor', { speak: false });
      void speakAutoUzbekText(buildFullYhqSpeech(parsed), 'yhq-main-answer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'YHQ tahlilida xatolik.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="yhq-kamera" className="pt-24 pb-12 scroll-mt-24 bg-white/40 dark:bg-[#0B1120]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase">Haydovchilar Himoyasi</p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            YHQ — Kamera va Jarima Tahlilchisi
          </h2>
          <p className="mt-2 text-slate-600 dark:text-slate-300 text-base">
            Chorrahadagi holatni yozing yoki chizma/kamera rasmini yuklang. Tizim MJtK moddalari va YHQ bandlari asosida jarimani bekor qilish (shikoyat yozish) imkoniyatini tekshirib, tayyor shikoyat matnini tuzib beradi.
          </p>
        </div>

        <form onSubmit={handleAnalyze} className="mt-8 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 vexora-glass-card">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <label htmlFor="yhq-situation" className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                Chorrahadagi vaziyatni tasvirlang
              </label>
              <textarea
                id="yhq-situation"
                rows={5}
                value={situation}
                onChange={(e) => setSituation(e.target.value)}
                placeholder="Masalan: Svetofor sariq yonganda to‘xtash chizig‘idan o‘tishga majbur bo‘ldim yoki yo‘l belgisini daraxt to‘sib qo‘ygan..."
                className="mt-2 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {SAMPLE_YHQ_CASES.map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSituation(sample)}
                    className="text-left text-xs text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 hover:border-[#D97706] rounded-xl px-3 py-2 transition-colors cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between">
              <div>
                <span className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200">Chizma yoki kamera fotosi (ixtiyoriy)</span>
                <label className="mt-2 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-8 text-center hover:border-[#D97706] hover:bg-amber-50/40 dark:hover:bg-slate-800/40 transition-colors cursor-pointer">
                  <Upload className="w-6 h-6 text-[#D97706]" />
                  <span className="mt-2 text-sm font-medium text-[#0F172A] dark:text-slate-200">Rasm / Chizma yuklash</span>
                  <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">JPG, PNG, WebP</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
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
                      aria-label="O‘chirish"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || (!situation.trim() && !imageBase64)}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                {loading ? 'MJtK bo‘yicha tekshirilmoqda...' : 'Jarimani tahlil qilish'}
              </button>
            </div>
          </div>
        </form>

        {loading && (
          <div className="mt-6">
            <CyberLaserScanner
              active={loading}
              label="Lazer skaner chorraha tasviri va MJtK moddalarini tekshirmoqda..."
              sublabel="Kamera dalillari va jarimani bekor qilish asoslari tahlili"
            />
          </div>
        )}

        {error && (
          <div className="mt-5 p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200 shadow-sm">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-8 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-4 vexora-glass-card">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 text-sm font-bold">
                    {result.canAppeal ? (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-800 dark:text-emerald-300">Shikoyat berish asosi mavjud</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-5 h-5 text-[#D97706] dark:text-amber-400" />
                        <span className="text-amber-800 dark:text-amber-300">Bekor qilish ehtimoli cheklangan</span>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Bekor qilish ehtimoli: <strong className="text-[#0F172A] dark:text-white uppercase">{result.appealChance}</strong>
                    </span>
                    <SpeakButton speechId="yhq-main-answer" compact text={buildFullYhqSpeech(result)} />
                  </div>
                </div>

                <h3 className="text-xl font-bold text-[#0F172A] dark:text-white">
                  <TypewriterText text={result.verdictTitle} />
                </h3>
                <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                  <TypewriterText text={result.analysis} speedMs={10} />
                </p>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Tegishli MJtK va YHQ moddalari</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs font-mono text-[#0F172A] dark:text-amber-300">
                    {result.mjtkArticles.map((art, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700">
                        {art}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
                <div className="flex items-center gap-2 text-[#0F172A] dark:text-amber-400 font-bold text-sm">
                  <Scale className="w-4 h-4 text-[#D97706]" />
                  Kerakli dalillar ro‘yxati
                </div>
                <ul className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                  {result.evidenceChecklist.map((ev, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-[#D97706] dark:text-amber-400 font-bold">{idx + 1}.</span>
                      <span>{ev}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {result.complaintDraft && (
              <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-sm font-bold text-[#0F172A] dark:text-white">YHXBB / Ma’muriy sudga tayyor shikoyat namunasi</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <SpeakButton compact text={result.complaintDraft} />
                    <button
                      type="button"
                      onClick={() => {
                        downloadAsWordDoc('YHQ_jarima_shikoyati', result.complaintDraft);
                        reportAction('Shikoyat yuklab olindi');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#0F172A] dark:text-slate-100 text-xs font-semibold cursor-pointer border border-slate-200 dark:border-slate-700"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Word (.doc)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        printAsPdf('YHQ jarima shikoyati', result.complaintDraft);
                        reportAction('Shikoyat chop etishga tayyorlandi');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      PDF / Chop etish
                    </button>
                  </div>
                </div>
                <pre className="mt-4 whitespace-pre-wrap font-serif text-sm text-[#0F172A] dark:text-slate-200 leading-relaxed">
                  {result.complaintDraft}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
