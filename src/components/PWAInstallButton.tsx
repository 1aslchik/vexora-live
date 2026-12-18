import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { reportAction } from '../utils/actionFeedback';

export const PWAInstallButton: React.FC = () => {
  const { isInstalled, isIOS, install } = usePWAInstall();
  const [hintText, setHintText] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!hintText) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setHintText(null);
      }
    };
    const timer = window.setTimeout(() => setHintText(null), 9000);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [hintText]);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    const outcome = await install();
    if (outcome === 'accepted') {
      setHintText(null);
      reportAction('Vexora ilovasi o‘rnatildi');
      return;
    }
    if (outcome === 'dismissed') {
      return;
    }

    if (isIOS) {
      setHintText('Safari pastidagi Ulashish (⬆) → «Asosiy ekranga qo‘shish»ni bosing.');
    } else {
      setHintText('Brauzer manzil satridagi O‘rnatish (⊕) belgisini bosing yoki menyudan «Ilovani o‘rnatish»ni tanlang.');
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={handleInstallClick}
        title="Vexora ilovasini qurilmaga o‘rnatish"
        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-[#D97706]/60 bg-amber-50/90 hover:bg-amber-100 dark:bg-amber-950/50 dark:border-amber-500/60 dark:hover:bg-amber-900/60 text-[#0F172A] dark:text-amber-300 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <span>📲 Yuklab olish</span>
      </button>

      {hintText && (
        <div
          role="status"
          className="absolute right-0 mt-2 w-72 sm:w-80 rounded-xl bg-[#0F172A] text-white border border-amber-500/50 shadow-xl px-3.5 py-2.5 text-xs leading-snug z-50 flex items-center justify-between gap-2"
        >
          <span>{hintText}</span>
          <button
            type="button"
            onClick={() => setHintText(null)}
            className="text-slate-400 hover:text-white p-0.5 shrink-0 cursor-pointer"
            aria-label="Yopish"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
