import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Droplets,
  Flame,
  Loader2,
  PhoneCall,
  Printer,
  Scale,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import type { UtilityShieldResult } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { downloadAsWordDoc, printAsPdf } from '../utils/docExport';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { SpeakButton } from './SpeakButton';

interface ProUtilityShieldProps {
  userName?: string;
}

type UtilityKind = 'elektr' | 'gaz' | 'suv';

function buildUtilitySpeech(res: UtilityShieldResult): string {
  const overchargeNote =
    res.unfoundedDebtUzs !== null && res.unfoundedDebtUzs > 0
      ? ` Asossiz ortiqcha qarz: ${res.unfoundedDebtUzs.toLocaleString('uz-UZ')} so‘m.`
      : '';
  return `${res.overchargeVerdict} Haqiqiy iste’mol: ${res.actualUsage} ${res.unitLabel}.${overchargeNote} ${res.legalBasis}`;
}

export const ProUtilityShield: React.FC<ProUtilityShieldProps> = ({ userName }) => {
  const [utilityType, setUtilityType] = useState<UtilityKind>('elektr');
  const [lastReceiptReading, setLastReceiptReading] = useState('');
  const [currentMeterReading, setCurrentMeterReading] = useState('');
  const [claimedDebtUzs, setClaimedDebtUzs] = useState('');
  const [unitTariffUzs, setUnitTariffUzs] = useState('');
  const [fullName, setFullName] = useState(userName || '');
  const [address, setAddress] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [meterSerial, setMeterSerial] = useState('');
  const [notes, setNotes] = useState('');
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [imageName, setImageName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<UtilityShieldResult | null>(null);
  const [copiedLetter, setCopiedLetter] = useState(false);

  const unitLabel = utilityType === 'elektr' ? 'kVt·soat' : 'm³';

  const lastNum = Number(lastReceiptReading);
  const currentNum = Number(currentMeterReading);
  const claimedNum = Number(claimedDebtUzs);
  const tariffNum = Number(unitTariffUzs);

  const previewUsage =
    lastReceiptReading !== '' &&
    currentMeterReading !== '' &&
    Number.isFinite(lastNum) &&
    Number.isFinite(currentNum) &&
    currentNum >= lastNum
      ? Number((currentNum - lastNum).toFixed(2))
      : null;

  const previewFairCost =
    previewUsage !== null && unitTariffUzs !== '' && Number.isFinite(tariffNum) && tariffNum > 0
      ? Math.round(previewUsage * tariffNum)
      : null;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Iltimos, hisoblagich (schetchik) yoki oxirgi to‘lov cheki rasmini (JPG, PNG, WebP) yuklang.');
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
      setImageMime(file.type);
      setImageName(file.name);
      setError('');
      reportAction('Hisoblagich yoki chek rasmi yuklandi', { speak: false });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!lastReceiptReading || !currentMeterReading) && !imageBase64) {
      setError('Oxirgi chek va hozirgi hisoblagich ko‘rsatkichini kiriting yoki rasm yuklang.');
      return;
    }
    if (!claimedDebtUzs || !Number.isFinite(claimedNum) || claimedNum < 0) {
      setError('Idora yozgan qarz summasini (so‘mda) kiriting.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await postApiJson<UtilityShieldResult>('/api/pro-utility-shield', {
        utilityType,
        lastReceiptReading: lastReceiptReading || undefined,
        currentMeterReading: currentMeterReading || undefined,
        claimedDebtUzs,
        unitTariffUzs: unitTariffUzs || undefined,
        fullName: fullName.trim() || undefined,
        address: address.trim() || undefined,
        accountNumber: accountNumber.trim() || undefined,
        meterSerial: meterSerial.trim() || undefined,
        notes: notes.trim() || undefined,
        imageBase64: imageBase64 || undefined,
        mimeType: imageMime || undefined,
        userName,
      });
      setResult(data);
      reportAction('Kommunal qarz tahlili va talabnoma tayyor', { speak: false });
      void speakAutoUzbekText(buildUtilitySpeech(data), 'pro-utility-answer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kommunal qarzni tekshirishda xatolik.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Zap className="w-4 h-4" />
              Vexora PRO Eksklyuziv · Kommunal Himoya
            </div>
            <h3 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
              Kommunal To‘lovlar (Elektr, Gaz, Suv) Asossiz Qarzdorlikka Qarshi Himoya
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
              Oxirgi to‘lov chekidagi ko‘rsatkich, hozirgi hisoblagich (schetchik) raqami yoki rasmi hamda idora yozgan qarz summasini kiriting. Tizim haqiqiy iste’molni hisoblab, ortiqcha yozilgan qarzni hisobdan chiqarish bo‘yicha Hududiy Elektr Tarmoqlari / Hududgaz / Suv ta’minotiga tayyor rasmiy talabnoma tuzib beradi.
            </p>
          </div>
          <a
            href="tel:1159"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
          >
            <PhoneCall className="w-3.5 h-3.5 text-amber-400" />
            1159 Raqobat qo‘mitasi
          </a>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Utility Type Switch */}
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { id: 'elektr' as const, label: 'Elektr energiyasi (HET)', icon: Zap },
              { id: 'gaz' as const, label: 'Tabiiy gaz (Hududgaz)', icon: Flame },
              { id: 'suv' as const, label: 'Ichimlik suvi', icon: Droplets },
            ].map((u) => {
              const Icon = u.icon;
              const active = utilityType === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setUtilityType(u.id)}
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-[#0F172A] dark:border-[#D97706]'
                      : 'bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#D97706]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{u.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Oxirgi chekdagi ko‘rsatkich ({unitLabel})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={lastReceiptReading}
                onChange={(e) => setLastReceiptReading(e.target.value)}
                placeholder="Masalan: 12450"
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Hozirgi hisoblagich ko‘rsatkichi ({unitLabel})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={currentMeterReading}
                onChange={(e) => setCurrentMeterReading(e.target.value)}
                placeholder="Masalan: 12780"
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Idora yozgan qarz summasi (so‘m) *
              </label>
              <input
                type="number"
                min="0"
                required
                value={claimedDebtUzs}
                onChange={(e) => setClaimedDebtUzs(e.target.value)}
                placeholder="Masalan: 2850000"
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Chekdagi tarif narxi (so‘m / {unitLabel}, ixtiyoriy)
              </label>
              <input
                type="number"
                min="0"
                value={unitTariffUzs}
                onChange={(e) => setUnitTariffUzs(e.target.value)}
                placeholder="Aniq tarifni kiriting"
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {previewUsage !== null && (
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-6 text-xs sm:text-sm">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Haqiqiy farq (iste’mol): </span>
                <strong className="font-mono tabular-nums text-[#0F172A] dark:text-white">
                  {previewUsage} {unitLabel}
                </strong>
              </div>
              {previewFairCost !== null && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Hisoblangan summa: </span>
                  <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {previewFairCost.toLocaleString('uz-UZ')} so‘m
                  </strong>
                </div>
              )}
              {previewFairCost !== null && Number.isFinite(claimedNum) && claimedNum > previewFairCost && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Ortiqcha yozilgan qarz: </span>
                  <strong className="font-mono tabular-nums text-red-600 dark:text-red-400">
                    {(claimedNum - previewFairCost).toLocaleString('uz-UZ')} so‘m
                  </strong>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Abonent F.I.Sh.</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Karimov Jasur"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Shaxsiy hisob raqami</label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Masalan: 0123456789"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Yashash manzili</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Tuman, ko‘cha, uy/xonadon"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Hisoblagich zavod raqami</label>
                <input
                  type="text"
                  value={meterSerial}
                  onChange={(e) => setMeterSerial(e.target.value)}
                  placeholder="Masalan: № 00458912"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Qo‘shimcha holat (ixtiyoriy)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Masalan: SMS da katta qarz chiqqan, lekin plomba butun va hisoblagich to‘g‘ri ishlayapti..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between">
              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Hisoblagich yoki chek rasmi (ixtiyoriy)
                </span>
                <label className="mt-1.5 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-6 text-center hover:border-[#D97706] cursor-pointer">
                  <Upload className="w-5 h-5 text-[#D97706]" />
                  <span className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-slate-200">
                    Schetchik / Chek rasmini yuklash
                  </span>
                  <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">JPG, PNG, WebP</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>

                {imageName && (
                  <div className="mt-2 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200">
                    <span className="truncate">{imageName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setImageBase64(null);
                        setImageMime(null);
                        setImageName('');
                      }}
                      className="text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      aria-label="Rasmni o‘chirish"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scale className="w-4 h-4" />}
                {loading ? 'Hisob-kitob va talabnoma tuzilmoqda...' : 'Asossiz qarzni aniqlash va talabnoma tuzish'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-sm font-bold">
                {result.hasOvercharge ? (
                  <>
                    <AlertTriangle className="w-5 h-5 text-[#D97706]" />
                    <span className="text-[#D97706] dark:text-amber-400">Asossiz qarzdorlik / tafovut aniqlandi</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="text-emerald-700 dark:text-emerald-400">Qayta tekshiruv xulosasi tayyor</span>
                  </>
                )}
              </div>
              <SpeakButton speechId="pro-utility-answer" compact text={buildUtilitySpeech(result)} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Haqiqiy iste’mol</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {result.actualUsage} {result.unitLabel}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Hisoblangan summa</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {result.estimatedFairAmountUzs !== null
                    ? `${result.estimatedFairAmountUzs.toLocaleString('uz-UZ')} so‘m`
                    : 'Tarif bo‘yicha aniqlanadi'}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Asossiz ortiqcha qarz</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                  {result.unfoundedDebtUzs !== null
                    ? `${result.unfoundedDebtUzs.toLocaleString('uz-UZ')} so‘m`
                    : 'Nazorat ko‘rigida chiqariladi'}
                </p>
              </div>
            </div>

            <h4 className="text-lg font-bold text-slate-900 dark:text-white">{result.overchargeVerdict}</h4>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">{result.legalBasis}</p>

            {result.inspectionSteps.length > 0 && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-bold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
                  Qarzni hisobdan chiqarish bo‘yicha amaliy qadamlar
                </p>
                <ol className="mt-2.5 space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
                  {result.inspectionSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[#D97706]">{idx + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          {result.demandLetter && (
            <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  Asossiz qarzni hisobdan chiqarish bo‘yicha tayyor rasmiy talabnoma
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(result.demandLetter);
                      setCopiedLetter(true);
                      setTimeout(() => setCopiedLetter(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedLetter ? 'Nusxalandi' : 'Nusxalash'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadAsWordDoc('Kommunal_asossiz_qarz_talabnoma', result.demandLetter);
                      reportAction('Kommunal talabnoma yuklab olindi');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Word (.doc)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      printAsPdf('Kommunal qarzdorlik bo‘yicha rasmiy talabnoma', result.demandLetter);
                      reportAction('Talabnoma chop etishga tayyorlandi');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              </div>
              <pre className="mt-4 whitespace-pre-wrap font-serif text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {result.demandLetter}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
