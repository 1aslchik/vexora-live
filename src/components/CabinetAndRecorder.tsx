import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  Mic,
  Square,
  Download,
  Trash2,
  Plus,
  UserCheck,
  Gift,
  Crown,
  EyeOff,
  Eye,
  ShieldCheck,
  LogOut,
  Lock,
} from 'lucide-react';
import type { DeadlineItem, UserAccount } from '../types/qonun';
import { daysUntilDate, isProActive, isUserBirthdayToday } from '../utils/holidays';
import { reportAction } from '../utils/actionFeedback';
import { InspectionHistoryVault } from './InspectionHistoryVault';
import { VexoraPersonalCyberMonitor } from './VexoraPersonalCyberMonitor';

interface CabinetAndRecorderProps {
  account: UserAccount | null;
  familyGrantedEmails?: string[];
  onOpenAuth: () => void;
  onLogout: () => void;
  deadlines: DeadlineItem[];
  onAddDeadline: (item: Omit<DeadlineItem, 'id'>) => void;
  onDeleteDeadline: (id: string) => void;
  onSaveRecordingToVault?: (blob: Blob, fileName: string) => Promise<boolean>;
  onOpenPro?: () => void;
}

const DEADLINE_PRESETS: Array<{ title: string; category: DeadlineItem['category'] }> = [
  { title: 'Jarima 50% chegirma tugash sanasi', category: 'jarima' },
  { title: 'Ijara shartnomasi tugash kuni', category: 'ijara' },
  { title: 'OSAGO sug‘urta muddati', category: 'sugurta' },
];

export const CabinetAndRecorder: React.FC<CabinetAndRecorderProps> = ({
  account,
  familyGrantedEmails = [],
  onOpenAuth,
  onLogout,
  deadlines,
  onAddDeadline,
  onDeleteDeadline,
  onSaveRecordingToVault,
  onOpenPro,
}) => {
  // Deadline form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DeadlineItem['category']>('ijara');
  const [dueDate, setDueDate] = useState('');

  // Recorder state
  const [recording, setRecording] = useState(false);
  const [discreetMode, setDiscreetMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recorderError, setRecorderError] = useState('');
  const [vaultSavedMsg, setVaultSavedMsg] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  useEffect(() => {
    return () => {
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [recordedUrl]);

  const handleAddDeadlineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;
    onAddDeadline({ title: title.trim(), category, dueDate });
    setTitle('');
    setDueDate('');
  };

  const startRecording = async () => {
    setRecorderError('');
    setVaultSavedMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg';
      const recorder = new MediaRecorder(stream, MediaRecorder.isTypeSupported(mimeType) ? { mimeType } : undefined);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorderRef.current = recorder;
      reportAction('Ovoz yozish boshlandi');
      // Brief delay so the 1.0x spoken report finishes cleanly before mic capture begins
      window.setTimeout(() => {
        if (mediaRecorderRef.current === recorder && recorder.state === 'inactive') {
          recorder.start();
          setElapsedSec(0);
          setRecording(true);
        }
      }, 900);
    } catch {
      setRecorderError('Mikrofonga ruxsat berilmadi. Brauzer sozlamalaridan mikrofon ruxsatini yoqing.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
    setDiscreetMode(false);
    reportAction('Ovoz yozish to‘xtatildi');
  };

  const downloadRecording = () => {
    if (!recordedUrl) return;
    const a = document.createElement('a');
    a.href = recordedUrl;
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    a.download = `Vexora_dalil_${stamp}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    reportAction('Audio dalil yuklab olindi');
  };

  const handleSaveToVault = async () => {
    if (!recordedBlob || !onSaveRecordingToVault) return;
    const stamp = new Date().toISOString().slice(0, 16).replace('T', '_');
    const ok = await onSaveRecordingToVault(recordedBlob, `Diktofon_dalil_${stamp}.webm`);
    if (ok) {
      setVaultSavedMsg('Yozuv PRO Yuridik Seyfga saqlandi.');
      reportAction('Ovozli yozuv seyfga saqlandi');
    }
  };

  const proInfo = isProActive(account, new Date(), familyGrantedEmails);
  const birthdayToday = isUserBirthdayToday(account);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <section id="kabinet" className="pt-24 pb-12 scroll-mt-24 bg-[#F8FAFC]/40 dark:bg-[#0B1120]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Account & Birthday Gift Strip */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          {account ? (
            <>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#0F172A] text-[#D97706] flex items-center justify-center font-bold text-sm">
                    {account.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">{account.name}</h3>
                      {proInfo.active && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700/60 rounded-lg px-2 py-0.5">
                          <Crown className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
                          VIP Himoyalangan
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                      <span>{account.email} · Tug‘ilgan kun: <span className="font-mono">{account.birthday || 'Kiritilmagan'}</span></span>
                      {account.birthday && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                          <Lock className="w-3 h-3" />
                          Qulflangan
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {birthdayToday && (
                  <div className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl px-3.5 py-2">
                    <Gift className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    Tug‘ilgan kuningiz muborak! Bugun 00:00–23:59:59 oralig‘ida sizga 1 kunlik bepul Vexora PRO avtomatik yoqildi.
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 text-sm font-medium text-[#0F172A] dark:text-slate-200 cursor-pointer"
                >
                  Profil ma’lumotlari
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-700 dark:hover:text-red-300 text-sm font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Chiqish
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="max-w-xl">
                <p className="text-xs font-semibold text-[#D97706] dark:text-amber-400 uppercase tracking-wider">Shaxsiy Profil va Sovg‘a</p>
                <h3 className="mt-1 text-xl font-bold text-[#0F172A] dark:text-white">Google / Email bilan kiring va tug‘ilgan kun sovg‘asini oling</h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                  Profilingizga tug‘ilgan kuningizni kiritsangiz, har yili tug‘ilgan kuningizda (00:00–23:59:59) 1 kunlik bepul Vexora PRO avtomatik faollashadi.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] text-white text-sm font-semibold hover:bg-amber-700 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                >
                  <UserCheck className="w-4 h-4" />
                  Google / Email bilan kirish
                </button>
              </div>
            </>
          )}
        </div>

        {/* 2-Column Split: Mening Huquqlarim Kabineti & Yashirin Diktofon */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Left: Deadline Reminder Cabinet */}
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0F172A] text-[#D97706] flex items-center justify-center shrink-0">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">Shaxsiy «Mening Huquqlarim» Kabineti</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Muddat yaqinlashganda sayt tepasida avtomatik ogohlantirish chiqadi</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {DEADLINE_PRESETS.map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => {
                      setTitle(p.title);
                      setCategory(p.category);
                    }}
                    className="text-xs px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-amber-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                  >
                    + {p.title}
                  </button>
                ))}
              </div>

              <form onSubmit={handleAddDeadlineSubmit} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Ijara shartnomasi tugashi"
                  className="sm:col-span-6 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
                />
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="sm:col-span-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3 py-2 text-sm font-mono text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!title.trim() || !dueDate}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#D97706] text-white text-sm font-semibold hover:bg-amber-700 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Qo‘shish
                </button>
              </form>

              <div className="mt-5 space-y-2.5">
                {deadlines.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                    Hozircha muhim sanalar kiritilmagan. Yuqoridan qo‘shing.
                  </p>
                ) : (
                  deadlines.map((item) => {
                    const left = daysUntilDate(item.dueDate);
                    const urgent = left <= 3;

                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border ${
                          urgent
                            ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/60'
                            : 'bg-[#F8FAFC] dark:bg-[#0B1120] border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">{item.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                            Muddat: {item.dueDate} ·{' '}
                            <span className={urgent ? 'text-red-700 dark:text-red-400 font-semibold' : 'text-slate-700 dark:text-slate-300'}>
                              {left < 0 ? `${Math.abs(left)} kun o‘tgan` : left === 0 ? 'Bugun oxirgi kun!' : `${left} kun qoldi`}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteDeadline(item.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                          aria-label="O‘chirish"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right: Discreet Audio Evidence Recorder */}
          <div
            className={`rounded-2xl shadow-md p-6 border flex flex-col justify-between transition-colors ${
              discreetMode
                ? 'bg-[#0B1120] border-slate-800 text-slate-300'
                : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-800 text-[#0F172A] dark:text-slate-100'
            }`}
          >
            {discreetMode ? (
              <div className="flex flex-col items-center justify-center py-12 text-center space-y-5">
                <p className="text-xs text-slate-500 font-mono tabular-nums">{formatDuration(elapsedSec)}</p>
                <p className="text-sm text-slate-400">Ovoz yozib olish fonda davom etmoqda</p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDiscreetMode(false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Ekranni ochish
                  </button>
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" />
                    To‘xtatish
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#D97706] text-white flex items-center justify-center shrink-0">
                        <Mic className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">Yashirin Kamera / Diktofon Rejimi</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">YPX xodimi yoki ish beruvchi bilan muloqotda 1 tugmali dalil yig‘ish</p>
                      </div>
                    </div>

                    {recording && (
                      <button
                        type="button"
                        onClick={() => setDiscreetMode(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs text-[#0F172A] dark:text-slate-200 cursor-pointer shrink-0 border border-slate-200 dark:border-slate-700"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        Yashirin ekran
                      </button>
                    )}
                  </div>

                  {/* Legal right notice right next to recorder */}
                  <div className="mt-5 p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-[#D97706] dark:text-amber-400 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      O‘zbekiston qonunchiligiga ko‘ra, o‘z huquqingizni himoya qilish uchun ochiq suhbatni yozib olish qonuniy.
                    </p>
                  </div>

                  <div className="mt-6 flex flex-col items-center justify-center py-6 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                    <span className="text-3xl font-mono tabular-nums font-bold text-[#0F172A] dark:text-white">
                      {formatDuration(elapsedSec)}
                    </span>
                    <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {recording ? 'Ovoz yozib olinmoqda...' : recordedUrl ? 'Yozuv tayyor — qurilmaga saqlashingiz mumkin' : 'Yozishni boshlash uchun tugmani bosing'}
                    </span>

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                      {!recording ? (
                        <button
                          type="button"
                          onClick={startRecording}
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                        >
                          <Mic className="w-4 h-4" />
                          1 tugma bilan yozishni boshlash
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={stopRecording}
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                        >
                          <Square className="w-4 h-4" />
                          Yozishni to‘xtatish va saqlash
                        </button>
                      )}
                    </div>
                  </div>

                  {recorderError && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{recorderError}</p>}
                </div>

                {recordedUrl && (
                  <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <audio controls src={recordedUrl} className="w-full h-10" />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={downloadRecording}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Telefonga saqlash (.webm)
                      </button>
                      {proInfo.active ? (
                        <button
                          type="button"
                          onClick={handleSaveToVault}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97706] text-white text-xs font-semibold hover:bg-amber-700 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          PRO Seyfga saqlash
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenPro?.()}
                          className="text-xs font-medium text-[#D97706] dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 underline underline-offset-4 cursor-pointer"
                        >
                          PRO Seyfga saqlash uchun PRO ni yoqing
                        </button>
                      )}
                    </div>
                    {vaultSavedMsg && <p className="text-xs text-emerald-700 dark:text-emerald-400">{vaultSavedMsg}</p>}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Vexora Shaxsiy Kiber-Monitor */}
        <VexoraPersonalCyberMonitor />

        {/* Mening Seyfim / Tekshiruvlar Tarixi */}
        <InspectionHistoryVault />
      </div>
    </section>
  );
};
