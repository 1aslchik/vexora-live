import React, { useEffect, useState } from 'react';
import {
  Folder,
  FolderOpen,
  Plus,
  Search,
  Trash2,
  FileText,
  ShieldCheck,
  Car,
  Scale,
  Clock,
} from 'lucide-react';
import type { InspectionHistoryItem } from '../types/qonun';
import {
  deleteInspectionHistoryItem,
  loadInspectionHistory,
} from '../utils/storage';
import { SpeakButton } from './SpeakButton';
import { reportAction } from '../utils/actionFeedback';

type CaseFolderId = 'all' | 'maslahat' | 'shartnoma' | 'yhq' | 'kiber' | 'ariza';

interface CustomCaseNote {
  id: string;
  folder: Exclude<CaseFolderId, 'all'>;
  title: string;
  summary: string;
  createdAt: string;
}

const CUSTOM_CASES_KEY = 'vexora_pro_case_notes_v1';

const FOLDERS: Array<{ id: CaseFolderId; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'all', label: 'Barcha ishlar', icon: FolderOpen },
  { id: 'maslahat', label: 'Huquqiy tahlil', icon: Scale },
  { id: 'shartnoma', label: 'Shartnomalar', icon: FileText },
  { id: 'yhq', label: 'YHQ / Jarima', icon: Car },
  { id: 'kiber', label: 'Kiber-tekshiruv', icon: ShieldCheck },
  { id: 'ariza', label: 'Arizalar / Hujjatlar', icon: Folder },
];

function loadCustomCases(): CustomCaseNote[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CASES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomCaseNote[]) : [];
  } catch {
    return [];
  }
}

function saveCustomCases(items: CustomCaseNote[]): void {
  try {
    localStorage.setItem(CUSTOM_CASES_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // ignore storage errors
  }
}

export const ProCaseMemoryVault: React.FC = () => {
  const [historyItems, setHistoryItems] = useState<InspectionHistoryItem[]>(() =>
    loadInspectionHistory()
  );
  const [customNotes, setCustomNotes] = useState<CustomCaseNote[]>(() => loadCustomCases());
  const [activeFolder, setActiveFolder] = useState<CaseFolderId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [addingNote, setAddingNote] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteFolder, setNoteFolder] = useState<Exclude<CaseFolderId, 'all'>>('maslahat');
  const [noteSummary, setNoteSummary] = useState('');

  useEffect(() => {
    const sync = () => setHistoryItems(loadInspectionHistory());
    window.addEventListener('vexora-history-updated', sync);
    return () => window.removeEventListener('vexora-history-updated', sync);
  }, []);

  const combined = [
    ...customNotes.map((n) => ({
      id: n.id,
      source: 'note' as const,
      folder: n.folder,
      title: n.title,
      targetLabel: 'Shaxsiy qayd',
      summary: n.summary,
      createdAt: n.createdAt,
    })),
    ...historyItems.map((h) => ({
      id: h.id,
      source: 'history' as const,
      folder: h.kind as Exclude<CaseFolderId, 'all'>,
      title: h.title,
      targetLabel: h.targetLabel,
      summary: h.summary,
      createdAt: h.createdAt,
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const filtered = combined.filter((item) => {
    const matchFolder = activeFolder === 'all' || item.folder === activeFolder;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.targetLabel.toLowerCase().includes(q);
    return matchFolder && matchQuery;
  });

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteSummary.trim()) return;
    const created: CustomCaseNote = {
      id: `case-${Date.now()}`,
      folder: noteFolder,
      title: noteTitle.trim(),
      summary: noteSummary.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [created, ...customNotes];
    setCustomNotes(next);
    saveCustomCases(next);
    setNoteTitle('');
    setNoteSummary('');
    setAddingNote(false);
    reportAction('Ish jildiga saqlandi', { speak: false });
  };

  const handleDelete = (id: string, source: 'note' | 'history') => {
    if (source === 'note') {
      const next = customNotes.filter((n) => n.id !== id);
      setCustomNotes(next);
      saveCustomCases(next);
    } else {
      const next = deleteInspectionHistoryItem(id);
      setHistoryItems(next);
    }
    reportAction('Yozuv o‘chirildi', { type: 'info', speak: false });
  };

  const folderLabel = (id: string) => FOLDERS.find((f) => f.id === id)?.label || id;

  return (
    <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5 vexora-glass-card">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
            Vexora PRO · Eksklyuziv Xotira
          </p>
          <h3 className="mt-1 text-xl font-bold text-[#0F172A] dark:text-white">
            Shaxsiy AI Yurist Xotirasi (Mening Ishlarim Tarixi)
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
            Barcha savollaringiz, tahlil natijalaringiz va tayyor hujjatlaringiz papkalarga bo‘lingan holda ushbu qurilmada saqlanadi.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddingNote((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Yangi ish qaydi
        </button>
      </div>

      {addingNote && (
        <form
          onSubmit={handleAddNote}
          className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-amber-300/60 dark:border-amber-600/40 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Ish nomi (masalan: Ijara nizosi)"
              className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3.5 py-2 text-sm text-[#0F172A] dark:text-white"
            />
            <select
              value={noteFolder}
              onChange={(e) => setNoteFolder(e.target.value as Exclude<CaseFolderId, 'all'>)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 text-sm text-[#0F172A] dark:text-white"
            >
              <option value="maslahat">Huquqiy tahlil</option>
              <option value="shartnoma">Shartnomalar</option>
              <option value="yhq">YHQ / Jarima</option>
              <option value="kiber">Kiber-tekshiruv</option>
              <option value="ariza">Arizalar / Hujjatlar</option>
            </select>
          </div>
          <textarea
            rows={2}
            required
            value={noteSummary}
            onChange={(e) => setNoteSummary(e.target.value)}
            placeholder="Muhim xulosa, modda yoki hujjat qaydi..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3.5 py-2 text-sm text-[#0F172A] dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddingNote(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#0F172A] dark:bg-[#D97706] text-white text-xs font-semibold cursor-pointer"
            >
              Saqlash
            </button>
          </div>
        </form>
      )}

      {/* Folder tabs + search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FOLDERS.map((folder) => {
            const Icon = folder.icon;
            const count =
              folder.id === 'all'
                ? combined.length
                : combined.filter((c) => c.folder === folder.id).length;
            const active = activeFolder === folder.id;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setActiveFolder(folder.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-transparent'
                    : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-[#D97706]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{folder.label}</span>
                <span className="font-mono text-[11px] opacity-80">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-64 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ishlar bo‘yicha qidirish..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B1120] pl-9 pr-3 py-2 text-xs text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
          />
        </div>
      </div>

      {/* Saved case cards */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B1120] p-8 text-center">
          <FolderOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="mt-2 text-sm font-semibold text-[#0F172A] dark:text-slate-200">
            Bu papkada hozircha yozuv yo‘q
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Huquqiy tahlil, shartnoma yoki kiber-tekshiruv o‘tkazganingizda ular avtomatik shu yerga saqlanadi.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[420px] overflow-y-auto pr-1">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#D97706] dark:text-amber-400">
                    {folderLabel(item.folder)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <SpeakButton compact text={`${item.title}. ${item.summary}`} />
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id, item.source)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label="O‘chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h4 className="mt-1 text-sm font-bold text-[#0F172A] dark:text-white leading-snug">
                  {item.title}
                </h4>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                  {item.summary}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate">{item.targetLabel}</span>
                <span className="inline-flex items-center gap-1 font-mono shrink-0">
                  <Clock className="w-3 h-3" />
                  {new Date(item.createdAt).toLocaleDateString('uz-UZ')}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
