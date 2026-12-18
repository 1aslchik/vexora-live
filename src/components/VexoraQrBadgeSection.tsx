import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Car, Download, Printer, QrCode, RotateCcw, ShieldCheck, Store, Truck } from 'lucide-react';
import { reportAction } from '../utils/actionFeedback';
import { VexoraLogoMark } from './Logo';

type BadgePreset = 'avto' | 'dokon' | 'yuk';
type BadgeTheme = 'dark' | 'light';

const PRESET_META: Record<BadgePreset, { title: string; subtitle: string; placeholder: string }> = {
  avto: {
    title: 'Avtomobil oynasi uchun',
    subtitle: 'Old yoki yon oyna burchagi uchun',
    placeholder: 'Masalan: 01 A 777 AA (ixtiyoriy)',
  },
  dokon: {
    title: 'Do‘kon / Ofis eshigi uchun',
    subtitle: 'Kirish oynasi yoki kassa oldiga',
    placeholder: 'Masalan: "Baraka Savdo" do‘koni (ixtiyoriy)',
  },
  yuk: {
    title: 'Ombor / Kuryer yuklari uchun',
    subtitle: 'Qadoq va jo‘natmalar himoyasi',
    placeholder: 'Masalan: Buyurtma / Ombor №12 (ixtiyoriy)',
  },
};

function getCurrentSiteUrl(): string {
  if (typeof window !== 'undefined' && window.location) {
    const cleanHref = window.location.href.split('#')[0];
    return cleanHref || window.location.origin;
  }
  return 'https://vexora.uz';
}

function drawVexoraGoldShield(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  size: number,
  _isDark: boolean
) {
  const scale = size / 64;
  const left = centerX - size / 2;

  ctx.save();
  ctx.translate(left, topY);
  ctx.scale(scale, scale);

  // Outer sharp 3D faceted cyber-shield rim (#FBBF24 -> #B45309)
  const rimGrad = ctx.createLinearGradient(8, 6, 56, 58);
  rimGrad.addColorStop(0, '#FDE68A');
  rimGrad.addColorStop(0.35, '#FBBF24');
  rimGrad.addColorStop(0.75, '#D97706');
  rimGrad.addColorStop(1, '#B45309');

  ctx.beginPath();
  ctx.moveTo(32, 3);
  ctx.lineTo(55, 11.5);
  ctx.lineTo(58, 31.5);
  ctx.bezierCurveTo(58, 45.2, 46.8, 54.6, 32, 61);
  ctx.bezierCurveTo(17.2, 54.6, 6, 45.2, 6, 31.5);
  ctx.lineTo(9, 11.5);
  ctx.closePath();
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // Deep midnight blue #0B1120 shield core
  const navyGrad = ctx.createLinearGradient(32, 6, 32, 59);
  navyGrad.addColorStop(0, '#13203B');
  navyGrad.addColorStop(0.55, '#0B1120');
  navyGrad.addColorStop(1, '#050814');

  ctx.beginPath();
  ctx.moveTo(32, 6.2);
  ctx.lineTo(52.2, 13.7);
  ctx.lineTo(54.8, 31.2);
  ctx.bezierCurveTo(54.8, 43.2, 44.8, 51.4, 32, 57.3);
  ctx.bezierCurveTo(19.2, 51.4, 9.2, 43.2, 9.2, 31.2);
  ctx.lineTo(11.8, 13.7);
  ctx.closePath();
  ctx.fillStyle = navyGrad;
  ctx.fill();

  // 3D Right-side architectural bevel shadow
  ctx.beginPath();
  ctx.moveTo(32, 6.2);
  ctx.lineTo(52.2, 13.7);
  ctx.lineTo(54.8, 31.2);
  ctx.bezierCurveTo(54.8, 43.2, 44.8, 51.4, 32, 57.3);
  ctx.closePath();
  ctx.fillStyle = 'rgba(30, 58, 138, 0.24)';
  ctx.fill();

  // Top cyber apex diamond
  ctx.beginPath();
  ctx.moveTo(32, 10.5);
  ctx.lineTo(35.4, 14);
  ctx.lineTo(32, 17.5);
  ctx.lineTo(28.6, 14);
  ctx.closePath();
  ctx.fillStyle = '#FBBF24';
  ctx.fill();

  // Left 3D metallic V-wing
  const goldLight = ctx.createLinearGradient(16, 16, 34, 50);
  goldLight.addColorStop(0, '#FEF3C7');
  goldLight.addColorStop(0.5, '#FBBF24');
  goldLight.addColorStop(1, '#D97706');

  ctx.beginPath();
  ctx.moveTo(17.2, 19.5);
  ctx.lineTo(24.2, 19.5);
  ctx.lineTo(32, 39.4);
  ctx.lineTo(29.1, 47.4);
  ctx.closePath();
  ctx.fillStyle = goldLight;
  ctx.fill();

  // Right 3D metallic V-wing
  ctx.beginPath();
  ctx.moveTo(46.8, 19.5);
  ctx.lineTo(39.8, 19.5);
  ctx.lineTo(32, 39.4);
  ctx.lineTo(32, 49.2);
  ctx.closePath();
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // Center V fusion tip
  ctx.beginPath();
  ctx.moveTo(29.1, 47.4);
  ctx.lineTo(32, 39.4);
  ctx.lineTo(32, 49.2);
  ctx.closePath();
  ctx.fillStyle = '#B45309';
  ctx.fill();

  ctx.restore();
}

export const VexoraQrBadgeSection: React.FC = () => {
  const [preset, setPreset] = useState<BadgePreset>('avto');
  const [theme, setTheme] = useState<BadgeTheme>('dark');
  const [customTitle, setCustomTitle] = useState<string>(PRESET_META.avto.title);
  const [objectLabel, setObjectLabel] = useState('');
  const [targetUrl, setTargetUrl] = useState<string>(() => getCurrentSiteUrl());
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleSelectPreset = (key: BadgePreset) => {
    setPreset(key);
    setCustomTitle(PRESET_META[key].title);
  };

  useEffect(() => {
    let cancelled = false;

    const renderPoster = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = 900;
      const H = 1140;
      canvas.width = W;
      canvas.height = H;

      const isDark = theme === 'dark';
      const bg = isDark ? '#0F172A' : '#FFFFFF';
      const panelBg = isDark ? '#1E293B' : '#F8FAFC';
      const border = isDark ? '#334155' : '#CBD5E1';
      const textMain = isDark ? '#F8FAFC' : '#0F172A';
      const textMuted = isDark ? '#94A3B8' : '#475569';
      const gold = '#D97706';

      // Background
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Outer frame
      ctx.strokeStyle = gold;
      ctx.lineWidth = 8;
      ctx.strokeRect(26, 26, W - 52, H - 52);

      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.strokeRect(42, 42, W - 84, H - 84);

      // Top Header Band
      ctx.fillStyle = gold;
      ctx.fillRect(42, 42, W - 84, 78);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 31px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('VEXORA · RASMIY HIMOYA YORLIG‘I', W / 2, 92);

      // Authentic Golden V-Shield Logo centered below header band
      drawVexoraGoldShield(ctx, W / 2, 138, 88, isDark);

      // Shield headline
      ctx.fillStyle = textMain;
      ctx.font = 'bold 40px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText('Bu obyekt Vexora AI huquqiy', W / 2, 274);
      ctx.fillText('va kiber-himoyasida (vexora.uz)', W / 2, 324);

      // Editable Gold Subtitle
      const resolvedSubtitle = (customTitle.trim() || PRESET_META[preset].title).toUpperCase();
      ctx.fillStyle = isDark ? '#F59E0B' : gold;
      ctx.font = '700 24px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(resolvedSubtitle, W / 2, 374, W - 130);

      // QR White Card
      const qrSize = 434;
      const qrBoxSize = 478;
      const qrBoxX = (W - qrBoxSize) / 2;
      const qrBoxY = 406;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);
      ctx.strokeStyle = border;
      ctx.lineWidth = 3;
      ctx.strokeRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

      const safeUrl = targetUrl.trim() || getCurrentSiteUrl();
      const qrUrl = await QRCode.toDataURL(safeUrl, {
        width: qrSize,
        margin: 1,
        errorCorrectionLevel: 'H',
        color: {
          dark: '#0F172A',
          light: '#FFFFFF',
        },
      });

      const qrImg = new Image();
      await new Promise<void>((resolve, reject) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = () => reject(new Error('QR yuklanmadi'));
        qrImg.src = qrUrl;
      });

      if (cancelled) return;
      ctx.drawImage(qrImg, qrBoxX + 22, qrBoxY + 22, qrSize, qrSize);

      // Object Label Box
      const cleanLabel = objectLabel.trim();
      ctx.fillStyle = panelBg;
      ctx.fillRect(90, 916, W - 180, 88);
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.strokeRect(90, 916, W - 180, 88);

      ctx.fillStyle = cleanLabel ? textMain : textMuted;
      ctx.font = cleanLabel
        ? 'bold 30px "JetBrains Mono", monospace'
        : '500 23px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(
        cleanLabel || 'QR kodni skanerlab rasmiy himoya tekshiruvini oching',
        W / 2,
        970,
        W - 220
      );

      // Footer notice
      ctx.fillStyle = textMuted;
      ctx.font = '500 20px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(
        'Firibgarlik, noqonuniy jarima yoki bosim holatida: 102 · cyber102.uz · @Vexorarasmiykanal',
        W / 2,
        1058,
        W - 120
      );

      setPreviewDataUrl(canvas.toDataURL('image/png'));
    };

    void renderPoster();
    return () => {
      cancelled = true;
    };
  }, [preset, theme, customTitle, objectLabel, targetUrl]);

  const handleDownloadPng = () => {
    if (!previewDataUrl) return;
    const a = document.createElement('a');
    a.href = previewDataUrl;
    a.download = `vexora-himoya-yorligi-${preset}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    reportAction('QR Himoya yorlig‘i yuklab olindi', { speak: false });
  };

  const handlePrintPdf = () => {
    if (!previewDataUrl) return;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return;
    }
    doc.open();
    doc.write(`
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Vexora Rasmiy Himoya Yorlig‘i</title>
          <style>
            @page { size: A5 portrait; margin: 8mm; }
            body { margin: 0; display: flex; align-items: center; justify-content: center; height: 100vh; }
            img { max-width: 100%; max-height: 100%; object-fit: contain; }
          </style>
        </head>
        <body><img src="${previewDataUrl}" alt="Vexora QR Yorliq" /></body>
      </html>
    `);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 2000);
    }, 250);
  };

  return (
    <section id="qr-yorliq" className="pt-24 pb-12 scroll-mt-24 bg-[#F8FAFC]/40 dark:bg-[#0B1120]/45 border-t border-slate-200 dark:border-slate-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase">
            <VexoraLogoMark className="w-5 h-5" />
            Vexora Rasmiy Himoya Yorlig‘i
          </p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            Avtomobil va Do‘kon Uchun QR-Belgi Generatori
          </h2>
          <p className="mt-2 text-slate-600 dark:text-slate-300 text-base">
            «Bu obyekt Vexora AI huquqiy va kiber-himoyasida (vexora.uz)» yozuvi va Vexora V-qalqon logotipi tushirilgan skanerlanadigan QR himoya yorlig‘ini yarating, PNG sifatida yuklab oling yoki chop eting.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5 vexora-glass-card">
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                1. Obyekt turini tanlang
              </span>
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(['avto', 'dokon', 'yuk'] as BadgePreset[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectPreset(key)}
                    className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold text-left cursor-pointer ${
                      preset === key
                        ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-[#0F172A] dark:border-[#D97706]'
                        : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {key === 'avto' && <Car className="w-4 h-4 shrink-0" />}
                    {key === 'dokon' && <Store className="w-4 h-4 shrink-0" />}
                    {key === 'yuk' && <Truck className="w-4 h-4 shrink-0" />}
                    <span>{PRESET_META[key].title}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="qr-custom-title"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                2. Yorliq ichidagi oltinrang sarlavha matni
              </label>
              <input
                id="qr-custom-title"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                maxLength={54}
                placeholder={PRESET_META[preset].title}
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="qr-object-label"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                3. Obyekt nomi yoki davlat raqami (ixtiyoriy)
              </label>
              <input
                id="qr-object-label"
                type="text"
                value={objectLabel}
                onChange={(e) => setObjectLabel(e.target.value)}
                maxLength={48}
                placeholder={PRESET_META[preset].placeholder}
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="qr-target-url"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  4. QR kod ochadigan manzil (joriy sayt manzili)
                </label>
                <button
                  type="button"
                  onClick={() => setTargetUrl(getCurrentSiteUrl())}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D97706] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Joriy saytni tiklash
                </button>
              </div>
              <input
                id="qr-target-url"
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-white font-mono focus:border-[#D97706] focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                5. Yorliq dizayni
              </span>
              <div className="mt-2 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  To‘q ko‘k &amp; Oltin
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    theme === 'light'
                      ? 'bg-[#D97706] text-white border-[#D97706]'
                      : 'bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  Oq klassik (Chop etish uchun)
                </button>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={!previewDataUrl}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                PNG rasm yuklab olish
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                disabled={!previewDataUrl}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Chop etish / PDF (A5)
              </button>
            </div>
          </div>

          {/* Live Poster Preview */}
          <div className="lg:col-span-5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-5 flex flex-col items-center vexora-glass-card">
            <div className="w-full flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-3">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-slate-200">
                <QrCode className="w-4 h-4 text-[#D97706]" /> Jonli ko‘rinish
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" /> Haqiqiy skanerlanuvchi QR
              </span>
            </div>
            <canvas ref={canvasRef} className="hidden" />
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="Vexora QR Himoya Yorlig‘i"
                className="w-full max-w-[340px] rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm"
              />
            ) : (
              <div className="h-80 w-full flex items-center justify-center text-xs text-slate-400">
                QR yorliq tayyorlanmoqda...
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
