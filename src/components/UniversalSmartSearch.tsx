import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Crown,
  FileCode2,
  Link2,
  Loader2,
  Scale,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { AiAdviceResponse, CyberShieldResult, FileForensicReport } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { analyzeFileForensics } from '../utils/fileForensics';
import { FREE_CYBER_DAILY_LIMIT, getCyberDailyUsage, incrementCyberDailyUsage } from '../utils/storage';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { CyberLaserScanner } from './CyberLaserScanner';
import { TypewriterText } from './TypewriterText';

interface UniversalSmartSearchProps {
  bhmAmount: number;
  userName?: string;
  isPro: boolean;
  onNavigate: (section: 'kiber' | 'maslahat' | 'pro') => void;
}

type DetectedKind = 'file' | 'image' | 'url' | 'legal';

function detectInputMode(
  text: string,
  fileReport: FileForensicReport | null,
  imageBase64: string | null
): DetectedKind {
  if (imageBase64) return 'image';
  if (fileReport) return 'file';
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  if (
    /https?:\/\/|www\.|\.(uz|ru|com|net|org|click|xyz|top|tk|ml|bot)\b|@[a-z0-9_]{3,}|t\.me\/|\+998\d{7,}|8600|9860|4000|5614|\b(otp|sms.?kod|karta raqam|klik|payme|uzum|yutuq|kompensatsiya|firibgar)\b/i.test(
      lower
    )
  ) {
    return 'url';
  }
  return 'legal';
}

const MODE_LABELS: Record<DetectedKind, { badge: string; actionLabel: string }> = {
  file: { badge: 'Fayl Forensik Skaneri', actionLabel: 'Faylni skanerlash' },
  image: { badge: 'Chek / Skrinshot Kiber-Tahlili', actionLabel: 'Rasmni tekshirish' },
  url: { badge: 'Havola / SMS Kiber-Radari', actionLabel: 'Kiber-xavfni tekshirish' },
  legal: { badge: 'Huquqiy Tahlil va Yechim', actionLabel: 'Huquqiy yechim olish' },
};

export const UniversalSmartSearch: React.FC<UniversalSmartSearchProps> = ({
  bhmAmount,
  userName,
  isPro,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [fileReport, setFileReport] = useState<FileForensicReport | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState('');
  const [analyzingFile, setAnalyzingFile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [cyberResult, setCyberResult] = useState<CyberShieldResult | null>(null);
  const [legalResult, setLegalResult] = useState<AiAdviceResponse | null>(null);

  const detectedMode = useMemo(
    () => detectInputMode(query, fileReport, imageBase64),
    [query, fileReport, imageBase64]
  );

  const clearUpload = () => {
    setFileReport(null);
    setImageBase64(null);
    setImageMime(null);
    setUploadedName('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (file.size > 25 * 1024 * 1024) {
      setError('Fayl hajmi 25 MB dan oshmasligi kerak.');
      return;
    }

    setError('');
    setCyberResult(null);
    setLegalResult(null);
    setAnalyzingFile(true);
    clearUpload();

    try {
      const report = await analyzeFileForensics(file);
      setFileReport(report);
      setUploadedName(file.name);

      if (file.type.startsWith('image/') && file.size <= 9 * 1024 * 1024) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        if (dataUrl) {
          setImageBase64(dataUrl.split(',')[1] || '');
          setImageMime(file.type);
        }
      }
      reportAction('Fayl skanerga tayyorlandi', { speak: false });
    } catch {
      setError('Faylni o‘qishda xatolik yuz berdi.');
    } finally {
      setAnalyzingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() && !fileReport && !imageBase64) return;

    setError('');
    setCyberResult(null);
    setLegalResult(null);

    if (detectedMode === 'legal') {
      setLoading(true);
      try {
        const parsed = await postApiJson<AiAdviceResponse>('/api/ai-advice', {
          question: query.trim(),
          category: 'Umumiy huquq',
          bhmAmount,
          userName,
        });
        setLegalResult(parsed);
        reportAction('Tezkor huquqiy tahlil tayyor', { speak: false });
        void speakAutoUzbekText(
          `${parsed.summary}. ${parsed.legalProof.codeName} ${parsed.legalProof.article}.`,
          'smart-search-legal'
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Huquqiy tahlilda xatolik yuz berdi.');
      } finally {
        setLoading(false);
      }
      return;
    }

    const usage = getCyberDailyUsage();
    if (!isPro && usage.remaining <= 0) {
      setError(
        `Bugungi ${FREE_CYBER_DAILY_LIMIT} ta bepul kiber-tekshiruv limiti tugadi. Cheksiz skanerlash uchun Vexora PRO ga o‘ting.`
      );
      return;
    }

    setLoading(true);
    try {
      const trimmed = query.trim();
      const urlMatch = trimmed.match(/https?:\/\/[^\s]+|@[a-zA-Z0-9_]{3,}|t\.me\/[^\s]+/);
      const phoneMatch = trimmed.match(/\+?\d[\d\s-]{7,}\d/);

      const parsed = await postApiJson<CyberShieldResult>('/api/cyber-shield', {
        inputType: MODE_LABELS[detectedMode].badge,
        text: trimmed || undefined,
        url: urlMatch ? urlMatch[0] : undefined,
        phone: phoneMatch ? phoneMatch[0] : undefined,
        imageBase64: imageBase64 || undefined,
        mimeType: imageMime || undefined,
        fileReport: fileReport || undefined,
        userName,
      });

      if (!isPro) {
        incrementCyberDailyUsage();
      }
      setCyberResult(parsed);
      reportAction('Smart-Skaner tahlili tugadi', { speak: false });
      void speakAutoUzbekText(
        `Xavf darajasi ${parsed.riskPercent} foiz. ${parsed.verdictTitle}. ${parsed.legalConclusion}`,
        'smart-search-cyber'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kiber-skanerlashda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  const modeMeta = MODE_LABELS[detectedMode];

  return (
    <div className="mt-6 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 vexora-glass-card p-4 sm:p-5 shadow-md space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
          <Search className="w-3.5 h-3.5" />
          <span>Vexora Universal Smart-Qidiruv</span>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-[#0F172A] dark:text-slate-200">
          {detectedMode === 'file' && <FileCode2 className="w-3.5 h-3.5 text-[#D97706]" />}
          {detectedMode === 'url' && <Link2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
          {detectedMode === 'image' && <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />}
          {detectedMode === 'legal' && <Scale className="w-3.5 h-3.5 text-[#D97706]" />}
          <span>Avto-rejim: {modeMeta.badge}</span>
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Savol yozing, shubhali SMS/havola qo‘ying yoki .apk/.pdf/rasm yuklang..."
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
          />

          <label
            title="Fayl (.apk, .ahk, .exe, .pdf, .zip) yoki chek rasmi yuklash"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B1120] hover:border-[#D97706] text-xs font-semibold text-[#0F172A] dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4 text-[#D97706]" />
            <span>Fayl / Rasm</span>
            <input
              type="file"
              accept=".apk,.ahk,.exe,.bat,.cmd,.ps1,.vbs,.js,.pdf,.zip,.txt,image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <button
            type="submit"
            disabled={loading || analyzingFile || (!query.trim() && !fileReport && !imageBase64)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            <span>{loading ? 'Skaner...' : modeMeta.actionLabel}</span>
          </button>
        </div>

        {uploadedName && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs">
            <span className="truncate font-semibold text-[#0F172A] dark:text-slate-200">
              Yuklandi: {uploadedName}
              {fileReport?.riskSignals.length ? ` (${fileReport.riskSignals.length} ta xavf signali)` : ''}
            </span>
            <button
              type="button"
              onClick={clearUpload}
              className="text-slate-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
              aria-label="Faylni o‘chirish"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </form>

      <CyberLaserScanner
        active={loading || analyzingFile}
        label={
          detectedMode === 'legal'
            ? 'Vexora Ekspert Xulosasi va moddalar tahlil qilinmoqda...'
            : 'Lazer skaner fayl, havola va xavf izlarini tekshirmoqda...'
        }
      />

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs sm:text-sm text-red-900 dark:text-red-200 flex flex-wrap items-center justify-between gap-2">
          <span>{error}</span>
          {error.includes('PRO') && (
            <button
              type="button"
              onClick={() => onNavigate('pro')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#D97706] text-white text-xs font-semibold cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              Vexora PRO
            </button>
          )}
        </div>
      )}

      {cyberResult && (
        <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {cyberResult.riskLevel === 'xavfsiz' ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
              )}
              <span className="font-bold text-sm text-[#0F172A] dark:text-white">
                <TypewriterText text={cyberResult.verdictTitle} />
              </span>
            </div>
            <span className="font-mono font-extrabold text-base text-[#D97706] dark:text-amber-400">
              Xavf: {cyberResult.riskPercent}%
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <TypewriterText text={cyberResult.legalConclusion} speedMs={10} />
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-1.5">
              {cyberResult.jkArticles.slice(0, 3).map((art, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-[#0F172A] dark:text-amber-300"
                >
                  {art}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kiber')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] dark:text-amber-400 hover:underline cursor-pointer"
            >
              To‘liq bo‘limda ochish →
            </button>
          </div>
        </div>
      )}

      {legalResult && (
        <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#D97706] dark:text-amber-400">
              {legalResult.legalProof.codeName} · {legalResult.legalProof.article}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('maslahat')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] dark:text-amber-400 hover:underline cursor-pointer"
            >
              To‘liq bo‘limda ochish →
            </button>
          </div>
          <p className="text-xs sm:text-sm text-[#0F172A] dark:text-slate-200 leading-relaxed">
            <TypewriterText text={legalResult.summary} speedMs={10} />
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-[#0F172A] dark:text-slate-300">Qonuniy asos: </span>
            <TypewriterText text={legalResult.legalProof.explanation} speedMs={10} />
          </p>
        </div>
      )}
    </div>
  );
};
