import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, FileSearch, Loader2, Upload, X } from 'lucide-react';
import type { FakeReceiptResult } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { SpeakButton } from './SpeakButton';
import { CyberLaserScanner } from './CyberLaserScanner';
import { TypewriterText } from './TypewriterText';

interface ProFakeReceiptDetectorProps {
  userName?: string;
}

export const ProFakeReceiptDetector: React.FC<ProFakeReceiptDetectorProps> = ({ userName }) => {
  const [imageBase64, setImageBase64] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [fileName, setFileName] = useState('');
  const [expectedDetails, setExpectedDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<FakeReceiptResult | null>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Faqat chek skrinshoti (JPG, PNG, WebP) yuklang.');
      return;
    }
    if (file.size > 9 * 1024 * 1024) {
      setError('Rasm hajmi 9 MB dan oshmasligi kerak.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setImageBase64(dataUrl.split(',')[1] || '');
      setMimeType(file.type);
      setFileName(file.name);
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageBase64) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await postApiJson<FakeReceiptResult>('/api/pro-fake-receipt', {
        imageBase64,
        mimeType,
        expectedDetails: expectedDetails.trim(),
        userName,
      });
      setResult(data);
      reportAction('Soxta chek tekshiruvi tugadi', { speak: false });
      void speakAutoUzbekText(
        `Chek tekshiruvi natijasi: soxtalik ehtimoli ${data.fakeProbabilityPercent} foiz. ${data.verdictTitle}. ${data.legalWarning}`,
        'pro-fake-receipt-res'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chek tahlilida xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 vexora-glass-card">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
          Vexora PRO · Moliyaviy Forensika
        </p>
        <h3 className="mt-1 text-lg font-bold text-[#0F172A] dark:text-white">
          Soxta Chek Fosh Qiluvchi (Click / Payme / Uzum / Paynet)
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          To‘lov cheki skrinshotidagi shrift nomuvofiqligi, raqamlar siljishi, vaqt, tranzaksiya raqami va foto-tahrir izlarini tekshiradi.
        </p>

        <form onSubmit={handleAnalyze} className="mt-5 space-y-4">
          <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B1120] px-4 py-8 text-center hover:border-[#D97706] cursor-pointer">
            <Upload className="w-6 h-6 text-[#D97706]" />
            <span className="mt-2 text-sm font-semibold text-[#0F172A] dark:text-slate-200">
              To‘lov cheki skrinshotini yuklang
            </span>
            <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">JPG, PNG, WebP (9 MB gacha)</span>
            <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          </label>

          {fileName && (
            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-xs">
              <span className="font-medium text-[#0F172A] dark:text-slate-200 truncate">{fileName}</span>
              <button
                type="button"
                onClick={() => {
                  setImageBase64('');
                  setMimeType('');
                  setFileName('');
                }}
                className="text-slate-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Kutilayotgan summa va holat haqida izoh (ixtiyoriy)
            </label>
            <input
              type="text"
              value={expectedDetails}
              onChange={(e) => setExpectedDetails(e.target.value)}
              placeholder="Masalan: Mijoz 1 250 000 so‘m Payme dan o‘tkazdim deb skrinshot yubordi..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !imageBase64}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSearch className="w-4 h-4" />}
            {loading ? 'Chek forensik tekshirilmoqda...' : 'Chekni tekshirish'}
          </button>
        </form>
      </div>

      <CyberLaserScanner
        active={loading}
        label="Lazer skaner to‘lov chekini pikselma-piksel tekshirmoqda..."
        sublabel="Shrift, sana, karta raqami va foto-montaj izlari tahlili"
      />

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200">
          {error}
        </div>
      )}

      {result && (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Aniqlangan tizim: {result.providerDetected}
              </p>
              <h4 className="mt-1 text-lg font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
                {result.authenticityVerdict === 'soxta_ehtimoli_yuqori' ? (
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                )}
                {result.verdictTitle ? <TypewriterText text={result.verdictTitle} /> : null}
              </h4>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xl font-extrabold font-mono tabular-nums text-[#D97706] dark:text-amber-400">
                Soxtalik ehtimoli: {result.fakeProbabilityPercent}%
              </span>
              <SpeakButton
                speechId="pro-fake-receipt-res"
                compact
                text={`${result.verdictTitle}. Soxtalik ehtimoli ${result.fakeProbabilityPercent} foiz. ${result.legalWarning}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                Shubhali va tahrir izlari
              </p>
              <ul className="mt-2.5 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                {result.visualAnomalies.length > 0 ? (
                  result.visualAnomalies.map((v, i) => <li key={i}>{v}</li>)
                ) : (
                  <li>Keskin foto-montaj izi ko‘rinmadi.</li>
                )}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                To‘g‘ri ko‘ringan elementlar
              </p>
              <ul className="mt-2.5 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                {result.verifiedElements.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0F172A] text-slate-200 text-xs sm:text-sm border border-slate-800 space-y-2">
            <p className="font-semibold text-amber-400">{result.legalWarning}</p>
            <ol className="list-decimal pl-5 space-y-1">
              {result.nextSteps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
