import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileX2,
  Loader2,
  Printer,
  Scale,
  Upload,
  X,
} from 'lucide-react';
import type { AnnulmentResult, RegionalCourt } from '../types/qonun';
import { SpeakButton } from './SpeakButton';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { reportAction } from '../utils/actionFeedback';
import { downloadAsWordDoc, printAsPdf } from '../utils/docExport';
import { postApiJson } from '../utils/apiClient';

interface ProAnnulmentWizardProps {
  regionalCourts: RegionalCourt[];
  userName?: string;
}

const SAMPLE_NOTICES = [
  '2025-yil 14-fevralda kamera menga jarima yozgan, lekin SMS yoki xat kelmagan, oradan 1 yildan ko‘p vaqt o‘tgandan keyin MIB xatlov qo‘ydi.',
  'YPX inspektori bayonnomada mening tushuntirishimni yozishga ruxsat bermadi va xolislarsiz qaror chiqardi.',
  '4 yil oldingi kredit/kommunal qarz bo‘yicha da’vo muddati o‘tgan bo‘lsa ham undirish xati keldi (FK 150-modda).',
];

function buildFullAnnulmentSpeech(res: AnnulmentResult): string {
  const errs =
    res.proceduralErrors.length > 0
      ? ` Aniqlangan protsessual xatolar: ${res.proceduralErrors.map((e, i) => `${i + 1}. ${e}`).join(' ')}`
      : '';
  const arts = res.legalArticles.length > 0 ? ` Tegishli moddalar: ${res.legalArticles.join(', ')}.` : '';
  return `${res.verdictTitle}. Bekor qilish ehtimoli: ${res.likelihood}.${errs}${arts}`;
}

export const ProAnnulmentWizard: React.FC<ProAnnulmentWizardProps> = ({ regionalCourts, userName }) => {
  const [docText, setDocText] = useState('');
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [imageName, setImageName] = useState('');
  const [fullName, setFullName] = useState(userName || '');
  const [address, setAddress] = useState('');
  const [courtId, setCourtId] = useState(regionalCourts[0]?.id || '');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AnnulmentResult | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Iltimos, jarima qarori yoki talabnoma rasmini (JPG, PNG, WebP) yuklang.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setImageBase64(dataUrl.split(',')[1] || '');
      setImageMime(file.type);
      setImageName(file.name);
      setError('');
      reportAction('Qaror rasmi yuklandi', { speak: false });
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docText.trim() && !imageBase64) return;
    setLoading(true);
    setError('');
    setResult(null);

    const court = regionalCourts.find((c) => c.id === courtId);

    try {
      const parsed = await postApiJson<AnnulmentResult>('/api/pro-annulment', {
        docText: docText.trim() || undefined,
        imageBase64: imageBase64 || undefined,
        mimeType: imageMime || undefined,
        fullName: fullName.trim() || userName || undefined,
        address: address.trim() || undefined,
        courtName: court ? `${court.region} — ${court.name}` : undefined,
        userName,
      });
      setResult(parsed);
      reportAction('Bekor qilish shikoyati tayyor', { speak: false });
      void speakAutoUzbekText(buildFullAnnulmentSpeech(parsed), `pro-annulment-${Date.now()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hujjatni tahlil qilishda xatolik.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
          <FileX2 className="w-4 h-4" />
          Vexora PRO · Protsessual Xatolarni Aniqlash Ustasi
        </div>
        <h3 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
          Jarima va Qarzlarni Qonuniy Bekor Qilish
        </h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 max-w-3xl">
          Jarima qarori, bayonnoma yoki MIB qarz talabnomasining rasmini/matnini yuklang — AI MJtK (17, 18, 36, 271, 281, 309, 315-moddalar) va FK 150-modda bo‘yicha protsessual xatolarni topib, sudga tayyor bekor qilish shikoyatini tuzib beradi.
        </p>
      </div>

      <form onSubmit={handleAnalyze} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Jarima qarori yoki qarz talabnomasi matni / tafsiloti
            </label>
            <textarea
              rows={5}
              value={docText}
              onChange={(e) => setDocText(e.target.value)}
              placeholder="Qaror sanasi, raqami, qanday holatda yozilgani va qaysi muddatlar buzilganini yozing..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              {SAMPLE_NOTICES.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setDocText(s)}
                  className="text-left text-xs bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-slate-600 dark:text-slate-300 rounded-xl px-3 py-1.5 cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Qaror rasmi / skrinshot (ixtiyoriy)
            </label>
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-7 text-center hover:border-[#D97706] cursor-pointer">
              <Upload className="w-6 h-6 text-[#D97706]" />
              <span className="mt-2 text-xs font-semibold text-slate-900 dark:text-white">Rasm yuklash (JPG/PNG)</span>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
            {imageName && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-xs">
                <span className="truncate font-medium text-slate-800 dark:text-slate-200">{imageName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setImageBase64(null);
                    setImageMime(null);
                    setImageName('');
                  }}
                  className="text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  aria-label="O‘chirish"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">F.I.Sh. (shikoyatchi)</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Karimov Jasur"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Yashash manzilingiz</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Qashqadaryo, Nishon tumani..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Hududiy sud</label>
            <select
              value={courtId}
              onChange={(e) => setCourtId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            >
              {regionalCourts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.region} — {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || (!docText.trim() && !imageBase64)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileX2 className="w-4 h-4" />}
            {loading ? 'Xatolar izlanmoqda...' : 'Protsessual xatolarni tekshirish'}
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
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-sm font-bold">
                  {result.canCancel ? (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-emerald-800 dark:text-emerald-300">Bekor qilish asosi aniqlandi</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-5 h-5 text-[#D97706]" />
                      <span className="text-amber-800 dark:text-amber-300">Bekor qilish ehtimoli: {result.likelihood}</span>
                    </>
                  )}
                </div>
                <SpeakButton compact text={buildFullAnnulmentSpeech(result)} />
              </div>

              <h4 className="text-lg font-bold text-slate-900 dark:text-white">{result.verdictTitle}</h4>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Aniqlangan protsessual xatolar
                </p>
                <ul className="mt-2 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                  {result.proceduralErrors.map((errItem, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[#D97706]">{idx + 1}.</span>
                      <span>{errItem}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#D97706] flex items-center gap-1.5">
                <Scale className="w-4 h-4" />
                Qonuniy moddalar
              </p>
              <div className="flex flex-wrap gap-2">
                {result.legalArticles.map((art, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-amber-300"
                  >
                    {art}
                  </span>
                ))}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
                Bekor qilish ehtimoli: <strong className="uppercase text-slate-900 dark:text-white">{result.likelihood}</strong>
              </p>
            </div>
          </div>

          {result.complaintLetter && (
            <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Sudga topshirish uchun tayyor bekor qilish shikoyati
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <SpeakButton compact text={result.complaintLetter} />
                  <button
                    type="button"
                    onClick={() => {
                      downloadAsWordDoc('Jarima_qarz_bekor_qilish_shikoyati', result.complaintLetter);
                      reportAction('Shikoyat yuklab olindi');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Word (.doc)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      printAsPdf('Jarima va qarzni bekor qilish shikoyati', result.complaintLetter);
                      reportAction('Shikoyat chop etishga tayyorlandi');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D97706] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap font-serif text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {result.complaintLetter}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
