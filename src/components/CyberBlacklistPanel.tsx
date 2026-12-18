import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Link2,
  Loader2,
  MessageSquarePlus,
  PhoneCall,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { CyberBlacklistEntry, CyberBlacklistTargetType } from '../types/qonun';
import { getApiJson, postApiJson } from '../utils/apiClient';
import { loadLocalCyberBlacklist, saveLocalCyberBlacklist } from '../utils/storage';
import { reportAction } from '../utils/actionFeedback';

interface CyberBlacklistPanelProps {
  userName?: string;
}

const TARGET_TYPES: Array<{ id: CyberBlacklistTargetType; label: string }> = [
  { id: 'telefon', label: 'Telefon raqami' },
  { id: 'karta', label: 'Karta boshlang‘ich raqami' },
  { id: 'telegram', label: 'Telegram @username' },
  { id: 'havola', label: 'Bot / Kanal havolasi' },
];

function mergeEntries(
  serverItems: CyberBlacklistEntry[],
  localItems: CyberBlacklistEntry[]
): CyberBlacklistEntry[] {
  const map = new Map<string, CyberBlacklistEntry>();
  const upsert = (item: CyberBlacklistEntry) => {
    const key = item.identifier.trim().toLowerCase();
    if (!key) return;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
    } else {
      map.set(key, {
        ...prev,
        reportsCount: Math.max(prev.reportsCount, item.reportsCount),
        description: item.description || prev.description,
        evidence: item.evidence || prev.evidence,
      });
    }
  };
  serverItems.forEach(upsert);
  localItems.forEach(upsert);
  return Array.from(map.values()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
}

export const CyberBlacklistPanel: React.FC<CyberBlacklistPanelProps> = ({ userName }) => {
  const [entries, setEntries] = useState<CyberBlacklistEntry[]>(() => loadLocalCyberBlacklist());
  const [loadingList, setLoadingList] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchedOnce, setSearchedOnce] = useState(false);

  // New warning report form
  const [showReportForm, setShowReportForm] = useState(false);
  const [targetType, setTargetType] = useState<CyberBlacklistTargetType>('telefon');
  const [identifier, setIdentifier] = useState('');
  const [description, setDescription] = useState('');
  const [evidence, setEvidence] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');

  useEffect(() => {
    let active = true;
    const fetchList = async () => {
      try {
        const res = await getApiJson<{ entries: CyberBlacklistEntry[] }>('/api/cyber-blacklist');
        if (!active) return;
        const merged = mergeEntries(res.entries || [], loadLocalCyberBlacklist());
        setEntries(merged);
        saveLocalCyberBlacklist(merged);
      } catch {
        // Keep localStorage entries if offline
      } finally {
        if (active) setLoadingList(false);
      }
    };
    void fetchList();
    return () => {
      active = false;
    };
  }, []);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    const cleanDigits = q.replace(/[^a-z0-9@._/:+-]/g, '');
    return entries.filter((item) => {
      const idNorm = item.identifier.toLowerCase();
      const descNorm = item.description.toLowerCase();
      return (
        idNorm.includes(q) ||
        (cleanDigits.length >= 4 && idNorm.replace(/\s+/g, '').includes(cleanDigits)) ||
        descNorm.includes(q)
      );
    });
  }, [entries, searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchedOnce(true);
  };

  const handleAddWarning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !description.trim()) return;

    setSubmitting(true);
    setSubmitError('');
    setSubmitSuccess('');

    const optimisticEntry: CyberBlacklistEntry = {
      id: `bl-${Date.now()}`,
      identifier: identifier.trim(),
      targetType,
      description: description.trim(),
      evidence: evidence.trim() || 'Foydalanuvchi tomonidan kiritilgan ogohlantirish',
      reportsCount: 1,
      createdAt: new Date().toISOString(),
      reporterLabel: userName || 'Vexora Foydalanuvchisi',
    };

    try {
      const res = await postApiJson<{ ok: boolean; entry: CyberBlacklistEntry; entries: CyberBlacklistEntry[] }>(
        '/api/cyber-blacklist',
        {
          identifier: optimisticEntry.identifier,
          targetType: optimisticEntry.targetType,
          description: optimisticEntry.description,
          evidence: optimisticEntry.evidence,
          reporterLabel: optimisticEntry.reporterLabel,
        }
      );
      const merged = mergeEntries(res.entries || [res.entry], entries);
      setEntries(merged);
      saveLocalCyberBlacklist(merged);
      setSubmitSuccess(`«${optimisticEntry.identifier}» Kiber-Signal qora ro‘yxatiga saqlandi!`);
      setIdentifier('');
      setDescription('');
      setEvidence('');
      setSearchQuery(optimisticEntry.identifier);
      setSearchedOnce(true);
      reportAction('Firibgarlik ogohlantirishi bazaga qo‘shildi');
    } catch {
      // Save locally even if backend is unreachable
      const merged = mergeEntries([optimisticEntry], entries);
      setEntries(merged);
      saveLocalCyberBlacklist(merged);
      setSubmitSuccess(`«${optimisticEntry.identifier}» mahalliy himoya bazasiga saqlandi!`);
      setIdentifier('');
      setDescription('');
      setEvidence('');
      reportAction('Ogohlantirish saqlandi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-10 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6 vexora-glass-card">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold tracking-wider text-red-600 dark:text-red-400 uppercase">
            Vexora Kiber-Signal · Jamoaviy Himoya
          </p>
          <h3 className="mt-1 text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white">
            Firibgarlar Qora Ro‘yxati va Qidiruv
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
            Notanish telefon raqami, karta boshlang‘ich raqami, Telegram @username yoki shubhali bot/kanal havolasini tekshiring — oldin shikoyat tushgan-tushmaganini darhol ko‘ring yoki yangi ogohlantirish qo‘shing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowReportForm((v) => !v);
            setSubmitError('');
            setSubmitSuccess('');
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4" />
          {showReportForm ? 'Formani yopish' : 'Bazaga ogohlantirish qo‘shish'}
        </button>
      </div>

      {/* Add Warning Form */}
      {showReportForm && (
        <form
          onSubmit={handleAddWarning}
          className="p-5 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-amber-300/70 dark:border-amber-500/40 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-white">
              Yangi firibgarlik ogohlantirishini bazaga kiritish
            </h4>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Supabase va mahalliy himoya bazasiga saqlanadi
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {TARGET_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTargetType(t.id)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  targetType === t.id
                    ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-[#0F172A] dark:border-[#D97706]'
                    : 'bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                Raqam, karta boshi, @username yoki havola *
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Masalan: @shubhali_bot, 8600 14** yoki https://..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                Isbot yoki dalil izohi (ixtiyoriy)
              </label>
              <input
                type="text"
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
                placeholder="Masalan: Chek №4512, 16.12.2026 da zaklad so‘radi"
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
              Firibgarlik usuli haqida qisqa tavsif *
            </label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Nima bo‘ldi? Qanday aldov usulidan foydalandi?"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>

          {submitError && (
            <p className="text-xs text-red-600 dark:text-red-400">{submitError}</p>
          )}
          {submitSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{submitSuccess}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !identifier.trim() || !description.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Bazaga ogohlantirish qo‘shish
            </button>
          </div>
        </form>
      )}

      {/* Search Bar */}
      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!e.target.value.trim()) setSearchedOnce(false);
            }}
            placeholder="Telefon raqami, karta boshlang‘ich raqami (8600...), @username yoki havolani qidiring..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B1120] pl-10 pr-4 py-3 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F172A] dark:bg-[#D97706] hover:bg-slate-800 dark:hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Search className="w-4 h-4" />
          Bazadan tekshirish
        </button>
      </form>

      {/* Instant Search Verdict Banner */}
      {(searchedOnce || searchQuery.trim().length > 0) && (
        searchMatches.length > 0 ? (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-red-900 dark:text-red-200">
              <p className="font-bold">
                Diqqat! Qidiruv bo‘yicha bazada {searchMatches.length} ta ogohlantirish topildi!
              </p>
              <p className="mt-0.5">
                Ushbu manba bo‘yicha avval shikoyat kiritilgan. Oldindan pul o‘tkazmang va SMS-kod bermang.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  «{searchQuery.trim()}» bo‘yicha hozircha qora ro‘yxatda shikoyat topilmadi.
                </p>
                <p className="mt-0.5 text-xs">
                  Agar bu raqam yoki havola sizni aldashga uringan bo‘lsa, uni darhol bazaga qo‘shib boshqalarni ogohlantiring.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setIdentifier(searchQuery.trim());
                setShowReportForm(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#0F172A] dark:bg-[#D97706] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Bazaga ogohlantirish qo‘shish
            </button>
          </div>
        )
      )}

      {/* Results List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Jamoaviy qora ro‘yxatdagi faol ogohlantirishlar ({searchMatches.length} ta)
          </span>
          {loadingList && <span className="font-mono">Sinxronlanmoqda...</span>}
        </div>

        {searchMatches.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {searchMatches.slice(0, 12).map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.targetType === 'telefon' && <PhoneCall className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />}
                    {item.targetType === 'karta' && <CreditCard className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />}
                    {(item.targetType === 'telegram' || item.targetType === 'havola') && (
                      <Link2 className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                    )}
                    <p className="text-sm font-bold font-mono text-[#0F172A] dark:text-white truncate">
                      {item.identifier}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-red-600 dark:text-red-400 whitespace-nowrap shrink-0">
                    {item.reportsCount} ta shikoyat
                  </span>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {item.description}
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                  <span className="truncate">Isbot: {item.evidence}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {new Date(item.createdAt).toLocaleDateString('uz-UZ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
