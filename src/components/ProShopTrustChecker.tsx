import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck, ShoppingBag, Upload, X } from 'lucide-react';
import type { ShopTrustResult } from '../types/qonun';
import { postApiJson } from '../utils/apiClient';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { SpeakButton } from './SpeakButton';

interface ProShopTrustCheckerProps {
  userName?: string;
}

export const ProShopTrustChecker: React.FC<ProShopTrustCheckerProps> = ({ userName }) => {
  const [shopLinkOrHandle, setShopLinkOrHandle] = useState('');
  const [offerDetails, setOfferDetails] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ShopTrustResult | null>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Faqat skrinshot rasm (JPG/PNG/WebP) yuklang.');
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
    if (!shopLinkOrHandle.trim() && !offerDetails.trim() && !imageBase64) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await postApiJson<ShopTrustResult>('/api/pro-shop-trust', {
        shopLinkOrHandle: shopLinkOrHandle.trim(),
        offerDetails: offerDetails.trim(),
        imageBase64: imageBase64 || undefined,
        mimeType: mimeType || undefined,
        userName,
      });
      setResult(data);
      reportAction('Do‘kon ishonchlilik reytingi tayyor', { speak: false });
      void speakAutoUzbekText(
        `Do‘kon ishonchlilik reytingi ${data.trustRatingPercent} foiz. ${data.verdictTitle}. ${data.prepaymentAdvice}`,
        'pro-shop-trust-res'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Do‘konni tekshirishda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
          Vexora PRO · Xavfsiz Xarid Radari
        </p>
        <h3 className="mt-1 text-lg font-bold text-[#0F172A] dark:text-white">
          Onlayn Do‘kon va Telegram Kanal Ishonchlilik Reytingi
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          Sotuvchiga oldindan pul o‘tkazishdan avval kanal/do‘kon havolasi, narx taklifi yoki sahifa skrinshotini yuklang.
        </p>

        <form onSubmit={handleAnalyze} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Telegram kanal / do‘kon havolasi yoki @username
            </label>
            <input
              type="text"
              value={shopLinkOrHandle}
              onChange={(e) => setShopLinkOrHandle(e.target.value)}
              placeholder="Masalan: https://t.me/... yoki @elektronika_aksiya"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Taklif shartlari va to‘lov talabi
            </label>
            <textarea
              rows={3}
              value={offerDetails}
              onChange={(e) => setOfferDetails(e.target.value)}
              placeholder="Masalan: Telefon bozor narxidan 2 baravar arzon, lekin avval shaxsiy kartaga 100% to‘lov so‘rayapti, izohlar yopiq..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>

          <div>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B1120] text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:border-[#D97706] cursor-pointer">
              <Upload className="w-4 h-4 text-[#D97706]" />
              Kanal/do‘kon sahifasi skrinshotini biriktirish (ixtiyoriy)
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
            {fileName && (
              <span className="ml-3 inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                {fileName}
                <button
                  type="button"
                  onClick={() => {
                    setImageBase64('');
                    setMimeType('');
                    setFileName('');
                  }}
                  className="text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || (!shopLinkOrHandle.trim() && !offerDetails.trim() && !imageBase64)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingBag className="w-4 h-4" />}
            {loading ? 'Reyting hisoblanmoqda...' : 'Ishonchlilik reytingini tekshirish'}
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
            <h4 className="text-lg font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              {result.verdict === 'ishonchli' ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-red-600" />
              )}
              {result.verdictTitle}
            </h4>
            <div className="flex items-center gap-3">
              <span className="text-xl font-extrabold font-mono tabular-nums text-[#D97706] dark:text-amber-400">
                Ishonchlilik: {result.trustRatingPercent}%
              </span>
              <SpeakButton
                speechId="pro-shop-trust-res"
                compact
                text={`${result.verdictTitle}. Ishonchlilik reytingi ${result.trustRatingPercent} foiz. ${result.prepaymentAdvice}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                Xavfli belgilar (Red Flags)
              </p>
              <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                {result.redFlags.length > 0 ? (
                  result.redFlags.map((r, i) => <li key={i}>{r}</li>)
                ) : (
                  <li>Keskin firibgarlik alomatlari aniqlanmadi.</li>
                )}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Ijobiy belgilar
              </p>
              <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                {result.positiveSignals.length > 0 ? (
                  result.positiveSignals.map((p, i) => <li key={i}>{p}</li>)
                ) : (
                  <li>Sotuvchidan rasmiy STIR, manzil va kassa cheki so‘rang.</li>
                )}
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0F172A] text-slate-200 text-xs sm:text-sm border border-slate-800 space-y-1.5">
            <p className="font-semibold text-amber-400">{result.prepaymentAdvice}</p>
            <p>{result.legalBasis}</p>
          </div>
        </div>
      )}
    </div>
  );
};
