import React, { useState } from 'react';
import { AlertTriangle, Eye, Loader2, ShieldCheck, Upload, X } from 'lucide-react';
import type { DeepfakeResult } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { reportAction } from '../utils/actionFeedback';
import { extractVideoFrames } from '../utils/fileForensics';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { SpeakButton } from './SpeakButton';
import { CyberLaserScanner } from './CyberLaserScanner';
import { TypewriterText } from './TypewriterText';

interface ProDeepfakeDetectorProps {
  userName?: string;
}

export const ProDeepfakeDetector: React.FC<ProDeepfakeDetectorProps> = ({ userName }) => {
  const [frames, setFrames] = useState<Array<{ base64: string; mimeType: string }>>([]);
  const [mediaKind, setMediaKind] = useState<'image' | 'video'>('image');
  const [fileName, setFileName] = useState('');
  const [contextNote, setContextNote] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DeepfakeResult | null>(null);

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setError('');
    setResult(null);

    if (file.size > 40 * 1024 * 1024) {
      setError('Fayl hajmi 40 MB dan oshmasligi kerak.');
      return;
    }

    setPreparing(true);
    try {
      if (file.type.startsWith('video/')) {
        const extracted = await extractVideoFrames(file, 2);
        setFrames(extracted);
        setMediaKind('video');
        setFileName(`${file.name} (2 ta kadr ajratildi)`);
      } else if (file.type.startsWith('image/')) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Rasmni o‘qib bo‘lmadi.'));
          reader.readAsDataURL(file);
        });
        const base64 = dataUrl.split(',')[1] || '';
        setFrames([{ base64, mimeType: file.type }]);
        setMediaKind('image');
        setFileName(file.name);
      } else {
        setError('Faqat rasm (JPG/PNG/WebP) yoki video (MP4/WebM/MOV) fayllari qabul qilinadi.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Media faylni tayyorlashda xatolik yuz berdi.');
    } finally {
      setPreparing(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (frames.length === 0) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await postApiJson<DeepfakeResult>('/api/pro-deepfake', {
        frames,
        mediaKind,
        contextNote: contextNote.trim(),
        userName,
      });
      setResult(data);
      reportAction('Deepfake tekshiruvi tugadi', { speak: false });
      void speakAutoUzbekText(
        `Deepfake tahlili: sun’iy o‘zgartirish ehtimoli ${data.fakeProbabilityPercent} foiz. ${data.verdictTitle}. ${data.legalProtection}`,
        'pro-deepfake-res'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deepfake tekshiruvida xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 vexora-glass-card">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
          Vexora PRO · Media-Forensika
        </p>
        <h3 className="mt-1 text-lg font-bold text-[#0F172A] dark:text-white">
          Deepfake va Soxta Video / Rasm Aniqlovchisi
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          Rasm yoki video yuklang — tizim yuz chiziqlari, ko‘z qorachig‘i, yorug‘lik yo‘nalishi va AI generatsiya izlarini tekshiradi hamda JK 139/141-3/168-moddalar bo‘yicha himoya choralarini beradi.
        </p>

        <form onSubmit={handleAnalyze} className="mt-5 space-y-4">
          <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B1120] px-4 py-8 text-center hover:border-[#D97706] cursor-pointer">
            {preparing ? <Loader2 className="w-6 h-6 text-[#D97706] animate-spin" /> : <Upload className="w-6 h-6 text-[#D97706]" />}
            <span className="mt-2 text-sm font-semibold text-[#0F172A] dark:text-slate-200">
              {preparing ? 'Video kadrlar ajratilmoqda...' : 'Rasm yoki video yuklash'}
            </span>
            <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">JPG, PNG, WebP, MP4, WebM, MOV</span>
            <input type="file" accept="image/*,video/*" onChange={handleMediaUpload} className="hidden" />
          </label>

          {fileName && frames.length > 0 && (
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F172A] dark:text-slate-200 truncate">{fileName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFrames([]);
                    setFileName('');
                  }}
                  className="text-slate-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto">
                {frames.map((f, idx) => (
                  <img
                    key={idx}
                    src={`data:${f.mimeType};base64,${f.base64}`}
                    alt={`Kadr ${idx + 1}`}
                    className="h-20 w-auto rounded-lg border border-slate-200 dark:border-slate-700 object-cover"
                  />
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Qayerdan kelgani yoki shubha sababi (ixtiyoriy)
            </label>
            <input
              type="text"
              value={contextNote}
              onChange={(e) => setContextNote(e.target.value)}
              placeholder="Masalan: Yaqin tanishim qiyofasida videoxabar kelib, qarzga pul so‘radi..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading || preparing || frames.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
            {loading ? 'Kadrlar tekshirilmoqda...' : 'Deepfake tekshiruvini boshlash'}
          </button>
        </form>
      </div>

      <CyberLaserScanner
        active={preparing || loading}
        label={preparing ? 'Video kadrlar ajratilmoqda...' : 'Lazer skaner yuz, ko‘z va yorug‘lik izlarini tekshirmoqda...'}
        sublabel="AI deepfake va sun’iy generatsiya belgilari tahlili"
      />

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200">
          {error}
        </div>
      )}

      {result && (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-lg font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              {result.verdict === 'tabiiy_kadr' ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-red-600" />
              )}
              <TypewriterText text={result.verdictTitle} />
            </h4>
            <div className="flex items-center gap-3">
              <span className="text-xl font-extrabold font-mono tabular-nums text-[#D97706] dark:text-amber-400">
                Deepfake ehtimoli: {result.fakeProbabilityPercent}%
              </span>
              <SpeakButton
                speechId="pro-deepfake-res"
                compact
                text={`${result.verdictTitle}. Deepfake ehtimoli ${result.fakeProbabilityPercent} foiz. ${result.legalProtection}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
                Yuz va yorug‘lik tahlili
              </p>
              <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                {result.facialAndLightingFindings.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Himoya va harakatlar rejasi
              </p>
              <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                {result.recommendedActions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0F172A] text-slate-200 text-xs sm:text-sm border border-slate-800">
            <span className="font-semibold text-amber-400">Huquqiy himoya: </span>
            {result.legalProtection}
          </div>
        </div>
      )}
    </div>
  );
};
