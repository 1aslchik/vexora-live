import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  ExternalLink,
  FileCode2,
  Link2,
  Loader2,
  MessageSquareWarning,
  PhoneCall,
  Receipt,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { CyberShieldResult, FileForensicReport } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { analyzeFileForensics } from '../utils/fileForensics';
import {
  FREE_CYBER_DAILY_LIMIT,
  addInspectionHistoryItem,
  getCyberDailyUsage,
  incrementCyberDailyUsage,
} from '../utils/storage';
import { SpeakButton } from './SpeakButton';
import { CyberLaserScanner } from './CyberLaserScanner';
import { CyberRiskGauge } from './CyberRiskGauge';
import { TypewriterText } from './TypewriterText';
import { CyberBlacklistPanel } from './CyberBlacklistPanel';
import { VexoraUniversalCyberShield } from './VexoraUniversalCyberShield';
import { VexoraPersonalCyberMonitor } from './VexoraPersonalCyberMonitor';

interface CyberShieldSectionProps {
  userName?: string;
  isPro?: boolean;
  onOpenPro?: () => void;
  onOpenPetition?: () => void;
}

type CyberInputTab = 'sms' | 'havola' | 'fayl' | 'chek';

const INPUT_TABS: Array<{ id: CyberInputTab; label: string; icon: 'sms' | 'link' | 'file' | 'receipt' }> = [
  { id: 'sms', label: 'SMS / Xabar', icon: 'sms' },
  { id: 'havola', label: 'Havola / Telefon', icon: 'link' },
  { id: 'fayl', label: 'Fayl (.apk, .exe, .pdf, .zip)', icon: 'file' },
  { id: 'chek', label: 'Do‘kon / Chek rasmi', icon: 'receipt' },
];

const CYBER_SAMPLES: Array<{
  label: string;
  tab: CyberInputTab;
  url: string;
  phone: string;
  text: string;
}> = [
  {
    label: 'Soxta SMS va fishing havola',
    tab: 'sms',
    url: 'https://my-gov-uz.click/bonus-tasdiq',
    phone: '',
    text: 'Hurmatli mijoz! Davlat tomonidan 2 400 000 so‘m kompensatsiya ajratildi. Pulni olish uchun havolaga kirib karta raqamingiz va SMS-kodni kiriting.',
  },
  {
    label: 'Shubhali onlayn do‘kon (zaklad)',
    tab: 'chek',
    url: 'https://t.me/arzon_texnika_vip_bot',
    phone: '+998 90 123-45-67',
    text: 'Telegram kanalda iPhone 16 Pro 4 500 000 so‘m deb yozilgan. Sotuvchi yetkazib berish uchun avval 8600**** shaxsiy kartaga 50% oldindan to‘lov va chek so‘rayapti.',
  },
  {
    label: 'Rasmiy my.gov.uz xabarnomasi',
    tab: 'havola',
    url: 'https://my.gov.uz',
    phone: '',
    text: 'Sizning my.gov.uz portalidagi arizangiz ko‘rib chiqildi. Natijani shaxsiy kabinetingizdan tekshirishingiz mumkin. Hech qanday karta ma’lumoti yoki SMS-kod so‘ralmagan.',
  },
];

function getRiskVisuals(level: CyberShieldResult['riskLevel']) {
  switch (level) {
    case 'xavfsiz':
      return {
        label: 'Xavfsiz ko‘rsatkich',
        barClass: 'bg-emerald-600',
        badgeClass: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        scoreTextClass: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'shubhali':
      return {
        label: 'Shubhali — tekshirish zarur',
        barClass: 'bg-amber-500',
        badgeClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        scoreTextClass: 'text-[#D97706] dark:text-amber-400',
      };
    case 'yuqori_xavf':
      return {
        label: 'Yuqori firibgarlik xavfi',
        barClass: 'bg-orange-600',
        badgeClass: 'bg-orange-50 dark:bg-orange-950/50 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800',
        scoreTextClass: 'text-orange-600 dark:text-orange-400',
      };
    case 'kritik':
    default:
      return {
        label: 'Kritik xavf — Kiber-firibgarlik!',
        barClass: 'bg-red-600',
        badgeClass: 'bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800',
        scoreTextClass: 'text-red-600 dark:text-red-400',
      };
  }
}

function buildCyberSpeech(res: CyberShieldResult): string {
  const articles = res.jkArticles.length > 0 ? ` Tegishli moddalar: ${res.jkArticles.join(', ')}.` : '';
  const actions =
    res.immediateActions.length > 0
      ? ` Darhol bajariladigan choralar: ${res.immediateActions.map((a, i) => `${i + 1}. ${a}`).join(' ')}`
      : '';
  return `Vexora Kiber-Himoya natijasi: xavf darajasi ${res.riskPercent} foiz. ${res.verdictTitle}. ${res.legalConclusion}.${articles}${actions}`;
}

export const CyberShieldSection: React.FC<CyberShieldSectionProps> = ({
  userName,
  isPro = false,
  onOpenPro,
  onOpenPetition,
}) => {
  const [activeTab, setActiveTab] = useState<CyberInputTab>('sms');
  const [urlInput, setUrlInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [fileReport, setFileReport] = useState<FileForensicReport | null>(null);
  const [uploadedName, setUploadedName] = useState('');
  const [analyzingFile, setAnalyzingFile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CyberShieldResult | null>(null);
  const [usage, setUsage] = useState(() => getCyberDailyUsage());

  useEffect(() => {
    setUsage(getCyberDailyUsage());
  }, [isPro]);

  const limitReached = !isPro && usage.remaining <= 0;

  const clearUpload = () => {
    setImageBase64(null);
    setImageMime(null);
    setFileReport(null);
    setUploadedName('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (file.size > 25 * 1024 * 1024) {
      setError('Fayl hajmi 25 MB dan oshmasligi kerak.');
      return;
    }

    setError('');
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

      reportAction('Fayl/rasm forensik skanerda o‘qildi', { speak: false });
    } catch {
      setError('Faylni o‘qishda xatolik yuz berdi. Boshqa faylni tanlab ko‘ring.');
    } finally {
      setAnalyzingFile(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (limitReached) {
      setError(`Kunlik ${FREE_CYBER_DAILY_LIMIT} ta bepul tekshiruv limiti tugadi. Cheksiz tahlil uchun Vexora PRO ga o‘ting.`);
      return;
    }
    if (!textInput.trim() && !urlInput.trim() && !phoneInput.trim() && !imageBase64 && !fileReport) return;

    setLoading(true);
    setError('');
    setResult(null);

    const tabLabel = INPUT_TABS.find((t) => t.id === activeTab)?.label || 'umumiy';

    try {
      const parsed = await postApiJson<CyberShieldResult>('/api/cyber-shield', {
        inputType: tabLabel,
        text: textInput.trim() || undefined,
        url: urlInput.trim() || undefined,
        phone: phoneInput.trim() || undefined,
        imageBase64: imageBase64 || undefined,
        mimeType: imageMime || undefined,
        fileReport: fileReport || undefined,
        userName,
      });

      if (!isPro) {
        setUsage(incrementCyberDailyUsage());
      }

      setResult(parsed);
      const targetDesc =
        urlInput.trim() ||
        uploadedName ||
        phoneInput.trim() ||
        (textInput.trim().slice(0, 72) + (textInput.trim().length > 72 ? '...' : '')) ||
        tabLabel;
      addInspectionHistoryItem({
        kind: 'kiber',
        title: parsed.verdictTitle,
        targetLabel: targetDesc,
        summary: parsed.legalConclusion,
        riskPercent: parsed.riskPercent,
        riskLevel: parsed.riskLevel,
        payload: parsed,
      });
      reportAction('Kiber-xavf tahlili yakunlandi', { speak: false });
      void speakAutoUzbekText(buildCyberSpeech(parsed), 'cyber-shield-answer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kiber-Himoya tahlilida xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  const riskVisuals = result ? getRiskVisuals(result.riskLevel) : null;

  return (
    <section id="kiber-himoya" className="pt-24 pb-12 scroll-mt-24 bg-white/40 dark:bg-[#0B1120]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase">
              Vexora Kiber-Xavfsizlik Radari
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              Kiber-Himoya va Firibgarlik Radari
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300 text-base">
              Shubhali SMS, telefon raqami, Telegram/veb havola, skrinshot yoki istalgan faylni (.apk, .ahk, .exe, .bat, .pdf, .zip) yuklang. Vexora faylning ichki tuzilmasi, zararli ruxsatlari va skript izlarini chuqur tahlil qilib, Jinoyat kodeksi (168, 169, 278-moddalar) asosida aniq himoya rejasini beradi.
            </p>
          </div>

          {/* Daily Quota Status */}
          <div className="shrink-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0F172A] px-4 py-3 text-xs">
            {isPro ? (
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold">
                <Crown className="w-4 h-4 text-[#D97706]" />
                <span>Vexora PRO: Cheksiz tekshiruv faol</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-4 text-[#0F172A] dark:text-slate-200 font-semibold">
                  <span>Kunlik bepul tekshiruv:</span>
                  <span className="font-mono tabular-nums text-[#D97706] dark:text-amber-400">
                    {usage.remaining} / {usage.limit} qoldi
                  </span>
                </div>
                <div className="h-1.5 w-48 rounded-sm bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${usage.remaining === 0 ? 'bg-red-600' : 'bg-[#D97706]'}`}
                    style={{ width: `${(usage.count / usage.limit) * 100}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Bugun ishlatilgan: {usage.count}/{usage.limit}
                </p>
              </div>
            )}
          </div>
        </div>

        {limitReached && (
          <div className="mt-6 p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                Bugungi {FREE_CYBER_DAILY_LIMIT}/{FREE_CYBER_DAILY_LIMIT} bepul tekshiruv limiti tugadi
              </h3>
              <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                Vexora PRO bilan Kiber-Himoya radari cheksiz ishlaydi hamda Kiber-Detektiv, Soxta Chek Fosh Qiluvchi, Deepfake va Do‘kon Reytingi qurollari ochiladi.
              </p>
            </div>
            {onOpenPro && (
              <button
                type="button"
                onClick={onOpenPro}
                className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Crown className="w-4 h-4" />
                Vexora PRO ga o‘tish
              </button>
            )}
          </div>
        )}

        <form
          onSubmit={handleAnalyze}
          className="mt-6 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6 vexora-glass-card"
        >
          {/* Check category selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Tekshiruv turini tanlang
            </span>
            <div className="mt-2.5 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {INPUT_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-[#0F172A] dark:border-[#D97706]'
                        : 'bg-white dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#D97706]'
                    }`}
                  >
                    {tab.icon === 'sms' && <MessageSquareWarning className="w-4 h-4 shrink-0" />}
                    {tab.icon === 'link' && <Link2 className="w-4 h-4 shrink-0" />}
                    {tab.icon === 'file' && <FileCode2 className="w-4 h-4 shrink-0" />}
                    {tab.icon === 'receipt' && <Receipt className="w-4 h-4 shrink-0" />}
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="cyber-url-input"
                    className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200"
                  >
                    Havola, Telegram @username yoki sayt manzili
                  </label>
                  <input
                    id="cyber-url-input"
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="Masalan: https://my-gov-uz.click/... yoki @shop_bot"
                    className="mt-2 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cyber-phone-input"
                    className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200"
                  >
                    Shubhali telefon raqami (ixtiyoriy)
                  </label>
                  <input
                    id="cyber-phone-input"
                    type="text"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="Masalan: +998 90 123 45 67 yoki +44..."
                    className="mt-2 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cyber-text-input"
                  className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200"
                >
                  SMS matni, yozishma yoki taklif tafsiloti
                </label>
                <textarea
                  id="cyber-text-input"
                  rows={4}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Shubhali SMS, sotuvchi shartlari, fayl qayerdan kelgani yoki karta/SMS-kod so‘ralgan xabarni shu yerga yozing..."
                  className="mt-2 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
                />
              </div>

              <div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Tezkor sinab ko‘rish namunalari:
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CYBER_SAMPLES.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setActiveTab(sample.tab);
                        setUrlInput(sample.url);
                        setPhoneInput(sample.phone);
                        setTextInput(sample.text);
                      }}
                      className="text-left text-xs text-slate-700 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] rounded-xl px-3 py-2 transition-colors cursor-pointer"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between">
              <div>
                <span className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                  Fayl yoki rasm yuklash (ixtiyoriy)
                </span>
                <label className="mt-2 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-6 text-center hover:border-[#D97706] hover:bg-amber-50/40 dark:hover:bg-slate-800/40 transition-colors cursor-pointer">
                  {analyzingFile ? (
                    <Loader2 className="w-6 h-6 text-[#D97706] animate-spin" />
                  ) : (
                    <Upload className="w-6 h-6 text-[#D97706]" />
                  )}
                  <span className="mt-2 text-sm font-medium text-[#0F172A] dark:text-slate-200">
                    {analyzingFile ? 'Fayl tuzilmasi skanerlanmoqda...' : 'Fayl / Chek / Skrinshot yuklash'}
                  </span>
                  <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    .apk, .ahk, .exe, .bat, .pdf, .zip, .ps1, .jpg, .png (25 MB gacha)
                  </span>
                  <input
                    type="file"
                    accept=".apk,.ahk,.exe,.bat,.cmd,.ps1,.vbs,.js,.pdf,.zip,.txt,image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                {uploadedName && fileReport && (
                  <div className="mt-3 p-3 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[#0F172A] dark:text-slate-200">
                      <span className="truncate font-semibold">{uploadedName}</span>
                      <button
                        type="button"
                        onClick={clearUpload}
                        className="text-slate-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                        aria-label="Faylni o‘chirish"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                      Imzo: {fileReport.magicSignature}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                      SHA-256: {fileReport.sha256.slice(0, 22)}...
                    </p>
                    {fileReport.riskSignals.length > 0 && (
                      <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                        Statik skanerda {fileReport.riskSignals.length} ta xavfli iz topildi!
                      </p>
                    )}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={
                  loading ||
                  analyzingFile ||
                  limitReached ||
                  (!textInput.trim() && !urlInput.trim() && !phoneInput.trim() && !imageBase64 && !fileReport)
                }
                className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
                {loading ? 'Chuqur tahlil qilinmoqda...' : limitReached ? 'Kunlik limit tugadi' : 'Xavf darajasini tekshirish'}
              </button>
            </div>
          </div>
        </form>

        {(analyzingFile || loading) && (
          <div className="mt-6">
            <CyberLaserScanner
              active={analyzingFile || loading}
              label={
                analyzingFile
                  ? 'Lazer skaner faylning ichki tuzilmasini o‘qimoqda...'
                  : 'Lazer skaner kiber-xavf va qonuniy belgilarni tahlil qilmoqda...'
              }
            />
          </div>
        )}

        {error && (
          <div className="mt-5 p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200 shadow-sm">
            {error}
          </div>
        )}

        {fileReport && (fileReport.riskSignals.length > 0 || fileReport.permissionsDetected.length > 0) && (
          <div className="mt-6 p-5 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-amber-300 dark:border-amber-800 space-y-2 text-xs">
            <p className="font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-[#D97706]" />
              Dastlabki Binar va Tuzilma Tekshiruvi ({fileReport.fileName})
            </p>
            <p className="text-slate-600 dark:text-slate-300 font-mono break-all">
              SHA-256: {fileReport.sha256} · Imzo: {fileReport.magicSignature}
            </p>
            {fileReport.permissionsDetected.length > 0 && (
              <p className="text-red-700 dark:text-red-300 font-semibold">
                Xavfli tizim ruxsatlari: {fileReport.permissionsDetected.join(', ')}
              </p>
            )}
            {fileReport.riskSignals.length > 0 && (
              <ul className="list-disc pl-5 space-y-1 text-red-700 dark:text-red-300">
                {fileReport.riskSignals.map((sig, i) => (
                  <li key={i}>{sig}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {result && riskVisuals && (
          <div className="mt-8 space-y-6">
            {/* Main Risk Meter + Legal Verdict */}
            <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5 vexora-glass-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${riskVisuals.badgeClass}`}
                  >
                    {result.riskLevel === 'xavfsiz' ? (
                      <ShieldCheck className="w-4 h-4" />
                    ) : (
                      <AlertTriangle className="w-4 h-4" />
                    )}
                    {riskVisuals.label}
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {result.scamCategory}
                  </span>
                </div>
                <SpeakButton speechId="cyber-shield-answer" compact text={buildCyberSpeech(result)} />
              </div>

              {/* Interactive 0-100% Semi-Circular Risk Speedometer Gauge */}
              <CyberRiskGauge
                percent={result.riskPercent}
                title={result.verdictTitle}
                category={result.scamCategory}
              />

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400 flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5" />
                  Huquqiy xulosa (O‘zbekiston Jinoyat kodeksi asosida)
                </p>
                <p className="mt-2 text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                  <TypewriterText text={result.legalConclusion} speedMs={10} />
                </p>
                {result.jkArticles.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {result.jkArticles.map((art, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs font-mono text-[#0F172A] dark:text-amber-300"
                      >
                        {art}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Indicators + Immediate Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
                <h4 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#D97706]" />
                  Aniqlangan texnik va huquqiy belgilar
                </h4>
                <ul className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                  {result.detectedIndicators.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[#D97706] dark:text-amber-400">{idx + 1}.</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
                <h4 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Darhol bajariladigan himoya choralari
                </h4>
                <ul className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                  {result.immediateActions.map((act, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{idx + 1}.</span>
                      <span>{act}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Official Cyber Security Center (102 / cyber102.uz) */}
            <div className="bg-[#0F172A] text-white border border-slate-800 rounded-2xl shadow-md p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    Rasmiy Murojaat Yo‘riqnomasi
                  </p>
                  <h4 className="mt-1 text-lg font-bold">
                    O‘zbekiston IIV Kiberxavfsizlik markaziga murojaat qilish tartibi
                  </h4>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href="tel:102"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    102 ga qo‘ng‘iroq
                  </a>
                  <a
                    href="https://cyber102.uz"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    cyber102.uz portali
                  </a>
                  {onOpenPetition && (
                    <button
                      type="button"
                      onClick={onOpenPetition}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-[#0F172A] text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Scale className="w-3.5 h-3.5 text-[#D97706]" />
                      1 klikda 102 arizasi tuzish
                    </button>
                  )}
                </div>
              </div>
              <ol className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-200">
                {result.cyber102Steps.map((step, idx) => (
                  <li key={idx} className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-start gap-2.5">
                    <span className="font-mono font-bold text-amber-400">{idx + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}

        {/* 🛡️ Vexora Universal Kiber-Qalqon (Guruh + Kanal + Chat) */}
        <VexoraUniversalCyberShield isPro={isPro} onOpenPro={onOpenPro} />

        {/* Vexora Shaxsiy Kiber-Monitor (Yo'nalish Bo'yicha Avtomatik Ogohlantirishlar) */}
        <VexoraPersonalCyberMonitor />

        {/* Vexora Kiber-Signal: Jonli Firibgarlar Qora Ro'yxati (Jamoaviy Himoya) */}
        <CyberBlacklistPanel userName={userName} />
      </div>
    </section>
  );
};
