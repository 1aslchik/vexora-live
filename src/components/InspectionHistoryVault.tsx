import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  FileSearch,
  History,
  Scale,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { InspectionHistoryItem, InspectionHistoryKind } from '../types/qonun';
import {
  clearInspectionHistory,
  deleteInspectionHistoryItem,
  loadInspectionHistory,
} from '../utils/storage';
import { reportAction } from '../utils/actionFeedback';
import { CyberRiskGauge } from './CyberRiskGauge';

type HistoryFilter = 'all' | InspectionHistoryKind;

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} · ${hh}:${min}`;
}

const KIND_META: Record<
  InspectionHistoryKind,
  { label: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  kiber: { label: 'Kiber-Himoya', Icon: ShieldAlert },
  maslahat: { label: 'Huquqiy Tahlil', Icon: Scale },
  shartnoma: { label: 'Shartnoma', Icon: FileSearch },
  yhq: { label: 'YHQ Kamera', Icon: Camera },
};

export const InspectionHistoryVault: React.FC = () => {
  const [items, setItems] = useState<InspectionHistoryItem[]>(() => loadInspectionHistory());
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<InspectionHistoryItem | null>(null);

  useEffect(() => {
    const sync = () => setItems(loadInspectionHistory());
    window.addEventListener('vexora-history-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('vexora-history-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== 'all' && item.kind !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.targetLabel.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [items, filter, searchQuery]);

  const handleDelete = (id: string) => {
    const next = deleteInspectionHistoryItem(id);
    setItems(next);
    if (selectedItem?.id === id) setSelectedItem(null);
    reportAction('Tekshiruv tarixdan o‘chirildi', { speak: false });
  };

  const handleClearAll = () => {
    const next = clearInspectionHistory();
    setItems(next);
    setSelectedItem(null);
    reportAction('Barcha tekshiruvlar tarixi tozalandi', { speak: false });
  };

  return (
    <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 vexora-glass-card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F172A] text-[#D97706] flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
              Mening Seyfim — Tekshiruvlar Tarixi
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tekshirgan havolalar, fayllar, shartnomalar va huquqiy tahlillaringiz sana-vaqti bilan avtomatik saqlanadi
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {items.length} ta yozuv
          </span>
          {items.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Tarixni tozalash
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="mt-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl">
          {(
            [
              { id: 'all', label: 'Barchasi' },
              { id: 'kiber', label: 'Kiber-Himoya' },
              { id: 'maslahat', label: 'Huquqiy Tahlil' },
              { id: 'shartnoma', label: 'Shartnoma' },
              { id: 'yhq', label: 'YHQ Kamera' },
            ] as Array<{ id: HistoryFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tarixdan qidirish..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B1120] pl-9 pr-3.5 py-2 text-xs sm:text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
          />
        </div>
      </div>

      {/* History List */}
      <div className="mt-5 space-y-2.5">
        {filteredItems.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-[#F8FAFC]/60 dark:bg-[#0B1120]/50">
            <History className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="mt-2.5 text-sm font-semibold text-[#0F172A] dark:text-white">
              {items.length === 0 ? 'Tekshiruvlar tarixi hozircha bo‘sh' : 'Qidiruv bo‘yicha natija topilmadi'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Kiber-Himoya, Huquqiy Tahlil, Shartnoma yoki YHQ bo‘limlarida tekshiruv o‘tkazganingizda har bir natija shu yerda avtomatik saqlanadi.
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const meta = KIND_META[item.kind];
            const Icon = meta.Icon;
            const isSelected = selectedItem?.id === item.id;

            let metricLabel = '';
            let metricColor = 'text-slate-600 dark:text-slate-300';
            if (item.kind === 'kiber') {
              metricLabel = `Xavf: ${item.riskPercent}%`;
              metricColor =
                item.riskPercent <= 30
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : item.riskPercent <= 70
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-red-600 dark:text-red-400';
            } else if (item.kind === 'shartnoma') {
              metricLabel =
                item.overallRisk === 'high'
                  ? 'Yuqori xavf'
                  : item.overallRisk === 'medium'
                    ? 'O‘rta xavf'
                    : 'Past xavf';
              metricColor =
                item.overallRisk === 'high'
                  ? 'text-red-600 dark:text-red-400'
                  : item.overallRisk === 'medium'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400';
            } else if (item.kind === 'yhq') {
              metricLabel = `Bekor qilish: ${item.appealChance}`;
              metricColor = 'text-[#D97706] dark:text-amber-400';
            }

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-[#D97706] bg-amber-50/40 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A] dark:text-amber-400">
                        <Icon className="w-3.5 h-3.5" />
                        {meta.label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatTimestamp(item.createdAt)}</span>
                      {metricLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={`font-mono font-bold tabular-nums ${metricColor}`}>
                            {metricLabel}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      Manba: {item.targetLabel}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedItem(isSelected ? null : item)}
                      className="px-3.5 py-2 rounded-xl bg-[#0F172A] dark:bg-[#D97706] hover:bg-slate-800 dark:hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {isSelected ? 'Yopish' : 'Qayta ko‘rish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-600 dark:hover:text-red-400 bg-white dark:bg-[#0F172A] cursor-pointer"
                      aria-label="Yozuvni o‘chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Expanded 1-click saved analysis view */}
                {isSelected && (
                  <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
                        Saqlangan to‘liq natija
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedItem(null)}
                        className="text-slate-400 hover:text-[#0F172A] dark:hover:text-white p-1 cursor-pointer"
                        aria-label="Natijani yopish"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {item.kind === 'kiber' && (
                      <div className="space-y-4">
                        <CyberRiskGauge
                          percent={item.payload.riskPercent}
                          title={item.payload.verdictTitle}
                          category={item.payload.scamCategory}
                        />
                        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                          {item.payload.legalConclusion}
                        </p>
                        {item.payload.immediateActions.length > 0 && (
                          <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                            <p className="font-bold text-[#0F172A] dark:text-white">Himoya choralari:</p>
                            {item.payload.immediateActions.map((act, i) => (
                              <p key={i}>
                                <span className="font-mono font-bold text-[#D97706]">{i + 1}.</span> {act}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {item.kind === 'maslahat' && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                        <div className="p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                          <p className="text-xs font-bold text-[#D97706] dark:text-amber-400">1. Xulosa</p>
                          <p className="mt-1.5 text-slate-700 dark:text-slate-200 leading-relaxed">
                            {item.payload.summary}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                          <p className="text-xs font-bold text-[#D97706] dark:text-amber-400">
                            2. {item.payload.legalProof.codeName} · {item.payload.legalProof.article}
                          </p>
                          <p className="mt-1.5 text-slate-700 dark:text-slate-200 leading-relaxed font-serif">
                            {item.payload.legalProof.explanation}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                          <p className="text-xs font-bold text-[#D97706] dark:text-amber-400">
                            3. {item.payload.dialogueScript.opponentLabel}ga javob
                          </p>
                          <p className="mt-1.5 text-slate-700 dark:text-slate-200 italic leading-relaxed">
                            “{item.payload.dialogueScript.whatToSay}”
                          </p>
                        </div>
                      </div>
                    )}

                    {item.kind === 'shartnoma' && (
                      <div className="space-y-3 text-sm">
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{item.payload.summary}</p>
                        <div className="space-y-2">
                          {item.payload.sentences.slice(0, 8).map((s, i) => (
                            <div
                              key={i}
                              className="p-3 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-xs"
                            >
                              <p className="font-semibold text-[#0F172A] dark:text-white">{s.sentence}</p>
                              <p className="mt-1 text-slate-600 dark:text-slate-300">
                                <span className="font-mono font-bold text-[#D97706]">{s.lawArticle}:</span> {s.explanation}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {item.kind === 'yhq' && (
                      <div className="space-y-2.5 text-sm">
                        <p className="font-semibold text-[#0F172A] dark:text-white">{item.payload.verdictTitle}</p>
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{item.payload.analysis}</p>
                        {item.payload.mjtkArticles.length > 0 && (
                          <p className="text-xs font-mono text-[#D97706] dark:text-amber-400">
                            Moddalar: {item.payload.mjtkArticles.join(' · ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
