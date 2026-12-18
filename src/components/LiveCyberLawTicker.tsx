import React from 'react';
import { AlertTriangle, BookMarked, ShieldAlert } from 'lucide-react';
import type { StoreLawItem } from '../types/qonun';

interface LiveCyberLawTickerProps {
  syncedLaws: StoreLawItem[];
  onSelectSection: (section: 'kiber' | 'qonunlar') => void;
}

interface TickerItem {
  id: string;
  badge: string;
  text: string;
  kind: 'cyber' | 'law';
  target: 'kiber' | 'qonunlar';
}

const CYBER_URGENT_ITEMS: TickerItem[] = [
  {
    id: 'ticker-cyber-1',
    badge: 'KIBER-XAVF',
    text: 'Click va Payme nomidan soxta chek hamda "kompensatsiya" havolalariga karta va SMS-kod bermang!',
    kind: 'cyber',
    target: 'kiber',
  },
  {
    id: 'ticker-cyber-2',
    badge: 'OGOHLIK',
    text: 'Telegramda kelgan noma’lum .apk, .ahk va .exe fayllarni ochishdan oldin Vexora Kiber-skanerda tekshiring.',
    kind: 'cyber',
    target: 'kiber',
  },
  {
    id: 'ticker-cyber-3',
    badge: 'FISHING',
    text: 'my.gov.uz nomiga o‘xshash soxta saytlarda (my-gov-uz.click va b.) hech qachon bank SMS-kodi so‘ralmaydi.',
    kind: 'cyber',
    target: 'kiber',
  },
  {
    id: 'ticker-cyber-4',
    badge: 'OTP HIMOYA',
    text: 'Bank xodimi yoki "operator" telefon orqali SMS-kod so‘rasa — darhol suhbatni to‘xtating (JK 168-modda).',
    kind: 'cyber',
    target: 'kiber',
  },
];

export const LiveCyberLawTicker: React.FC<LiveCyberLawTickerProps> = ({
  syncedLaws,
  onSelectSection,
}) => {
  const lawItems: TickerItem[] = (syncedLaws || []).map((law) => ({
    id: `ticker-law-${law.id}`,
    badge: law.article || '2026 QONUN',
    text: law.title,
    kind: 'law',
    target: 'qonunlar',
  }));

  // Interleave cyber advisories and new laws cleanly
  const combined: TickerItem[] = [];
  const maxLen = Math.max(CYBER_URGENT_ITEMS.length, lawItems.length);
  for (let i = 0; i < maxLen; i++) {
    if (CYBER_URGENT_ITEMS[i]) combined.push(CYBER_URGENT_ITEMS[i]);
    if (lawItems[i]) combined.push(lawItems[i]);
  }

  const renderGroup = (prefix: string) =>
    combined.map((item) => (
      <button
        key={`${prefix}-${item.id}`}
        type="button"
        onClick={() => onSelectSection(item.target)}
        className="inline-flex items-center gap-2 px-4 py-1.5 text-xs hover:text-[#D97706] dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {item.kind === 'cyber' ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 font-mono text-[10px] font-bold">
            <ShieldAlert className="w-3 h-3" />
            {item.badge}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-[#D97706] dark:text-amber-300 border border-amber-500/30 font-mono text-[10px] font-bold">
            <BookMarked className="w-3 h-3" />
            {item.badge}
          </span>
        )}
        <span className="font-medium text-[#0F172A] dark:text-slate-200">{item.text}</span>
        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 ml-2">
          •
        </span>
      </button>
    ));

  return (
    <div
      aria-label="Jonli kiber-xavf va yangi qonunlar lentasi"
      className="relative z-20 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC]/90 dark:bg-[#0F172A]/90 backdrop-blur-md overflow-hidden"
    >
      <div className="max-w-7xl mx-auto flex items-center">
        <div className="shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-[#0F172A] text-white border-r border-slate-800 text-[11px] font-bold tracking-wider uppercase z-10">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="hidden sm:inline">Jonli Lenta</span>
        </div>

        <div className="vexora-ticker-container flex-1 overflow-hidden">
          <div className="vexora-ticker-track">
            <div className="flex items-center">{renderGroup('a')}</div>
            <div className="flex items-center" aria-hidden="true">
              {renderGroup('b')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
