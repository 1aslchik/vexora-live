import React, { useState } from 'react';
import { Scale, BookOpen, MessageSquareQuote, FileText, Download, Printer, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import type { AiAdviceResponse, RegionalCourt } from '../types/qonun';
import { downloadAsWordDoc, printAsPdf } from '../utils/docExport';
import { SpeakButton } from './SpeakButton';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { postApiJson } from '../utils/apiClient';
import { addInspectionHistoryItem } from '../utils/storage';
import { TypewriterText } from './TypewriterText';
import { QuickPetitionBuilder } from './QuickPetitionBuilder';
import { VoiceDictationButton } from './VoiceDictationButton';

interface AdviceSectionProps {
  bhmAmount: number;
  regionalCourts: RegionalCourt[];
  userName?: string;
  onPrefillProDoc?: (docTitle: string, text: string) => void;
  defaultTab?: 'analysis' | 'petition';
}

const CATEGORIES = [
  { id: 'Umumiy huquq', label: 'Umumiy huquq' },
  { id: 'Mehnat huquqi', label: 'Mehnat huquqi' },
  { id: 'YPX va yo‘l harakati', label: 'YPX va yo‘l' },
  { id: 'Oila va aliment', label: 'Oila va aliment' },
  { id: 'Iste’molchi huquqi', label: 'Iste’molchi' },
  { id: 'Uy-joy va ijara', label: 'Uy-joy va ijara' },
];

const QUICK_PROMPTS = [
  'Ish beruvchi 2 oylik maoshimni bermayapti va ariza yozmasdan ishdan bo‘shatmoqchi. Nima qilay?',
  'YPX xodimi sababsiz mashinamni jarima maydonchasiga qo‘ymoqchi, qanday huquqlarim bor?',
  'Ijaraga beruvchi shartnoma muddati tugamasdan 3 kun ichida uydan chiqishimni talab qilyapti.',
];

function buildFullAdviceSpeech(parsed: AiAdviceResponse): string {
  const stepsText =
    parsed.dialogueScript.nextSteps?.length > 0
      ? ` Keyingi qadamlar: ${parsed.dialogueScript.nextSteps.map((s, idx) => `${idx + 1}. ${s}`).join(' ')}`
      : '';
  return `Xulosa: ${parsed.summary}. Qonuniy isbot: ${parsed.legalProof.codeName}, ${parsed.legalProof.article}. ${parsed.legalProof.explanation}. ${parsed.dialogueScript.opponentLabel}ga nima deyish kerak: ${parsed.dialogueScript.whatToSay}.${stepsText}`;
}

export const AdviceSection: React.FC<AdviceSectionProps> = ({
  bhmAmount,
  regionalCourts,
  userName,
  defaultTab = 'analysis',
}) => {
  const [sectionTab, setSectionTab] = useState<'analysis' | 'petition'>(defaultTab);
  const [category, setCategory] = useState(CATEGORIES[0].id);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [advice, setAdvice] = useState<AiAdviceResponse | null>(null);

  // Application drafting state
  const [showDraftForm, setShowDraftForm] = useState(false);
  const [selectedCourtId, setSelectedCourtId] = useState(regionalCourts[0]?.id || '');
  const [fullName, setFullName] = useState(userName || '');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [draftedDoc, setDraftedDoc] = useState('');

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    setError('');
    setAdvice(null);
    setDraftedDoc('');
    setShowDraftForm(false);

    try {
      const parsed = await postApiJson<AiAdviceResponse>('/api/ai-advice', {
        question,
        category,
        bhmAmount,
        userName,
      });
      setAdvice(parsed);
      addInspectionHistoryItem({
        kind: 'maslahat',
        title: `${parsed.legalProof.codeName} · ${parsed.legalProof.article}`,
        targetLabel: question.trim().slice(0, 80) + (question.trim().length > 80 ? '...' : ''),
        summary: parsed.summary,
        payload: parsed,
      });
      if (regionalCourts.length > 0 && !selectedCourtId) {
        setSelectedCourtId(regionalCourts[0].id);
      }
      if (userName && !fullName) {
        setFullName(userName);
      }
      reportAction('Huquqiy maslahat tayyor', { speak: false });
      void speakAutoUzbekText(buildFullAdviceSpeech(parsed), 'advice-main-answer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Server bilan aloqada xatolik.');
    } finally {
      setLoading(false);
    }
  };

  const handleDraftApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advice) return;
    const court = regionalCourts.find((c) => c.id === selectedCourtId) || regionalCourts[0];
    setDraftLoading(true);
    setDraftError('');

    try {
      const data = await postApiJson<{ documentText: string }>('/api/draft-application', {
        fullName,
        address,
        phone,
        courtName: court?.name || 'Tegishli tumanlararo sud',
        courtAddress: court?.address || '',
        situation: question,
        legalProof: `${advice.legalProof.codeName}, ${advice.legalProof.article}: ${advice.legalProof.explanation}`,
        documentType: advice.suggestedDocumentType,
      });
      setDraftedDoc(data.documentText || '');
      reportAction('Ariza tuzildi');
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : 'Ariza tuzishda xatolik.');
    } finally {
      setDraftLoading(false);
    }
  };

  return (
    <section id="maslahat" className="pt-24 pb-12 scroll-mt-24 bg-white/40 dark:bg-[#0B1120]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase">01. Huquqiy Tahlil va Ariza Markazi</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              Huquqiy Tahlil va Tezkor Ariza Konstruktori
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300 text-base leading-relaxed">
              Vaziyatingizni oddiy so‘zlar bilan yozib 3 blokli yuridik xulosa oling yoki 4 ta oddiy qadamda davlat idorasiga rasmiy ariza tuzib Word/PDF formatida yuklab oling.
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shrink-0 w-fit">
            <button
              type="button"
              onClick={() => setSectionTab('analysis')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                sectionTab === 'analysis'
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              3 Blokli Tahlil
            </button>
            <button
              type="button"
              onClick={() => setSectionTab('petition')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                sectionTab === 'petition'
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              4 Qadamli Ariza (Word)
            </button>
          </div>
        </div>

        {sectionTab === 'petition' ? (
          <div className="mt-8">
            <QuickPetitionBuilder userName={userName} />
          </div>
        ) : (
          <>
            {/* Category segmented control */}
            <div className="mt-8 flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl w-fit shadow-sm">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3.5 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    category === cat.id
                      ? 'bg-[#0F172A] dark:bg-[#D97706] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

        <form onSubmit={handleAsk} className="mt-6 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="legal-question" className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200">
              Huquqiy vaziyatingizni tasvirlang
            </label>
            <VoiceDictationButton
              onTranscript={(spoken) =>
                setQuestion((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />
          </div>
          <textarea
            id="legal-question"
            rows={4}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Masalan: Ish beruvchi meni ogohlantirishsiz bo‘shatmoqchi yoki YPX xodimi asossiz jarima yozdi..."
            className="mt-2.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-base"
          />

          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((sample, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setQuestion(sample)}
                className="text-left text-xs text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 hover:border-[#D97706] rounded-xl px-3 py-2 transition-colors cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Amaldagi BHM: <strong className="font-mono tabular-nums text-[#0F172A] dark:text-slate-200">{bhmAmount.toLocaleString('uz-UZ')} so‘m</strong>
            </span>
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white font-semibold text-sm shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scale className="w-4 h-4" />}
              {loading ? 'Tahlil qilinmoqda...' : 'Huquqiy tahlil olish'}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-6 flex items-start gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200 text-sm shadow-sm">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {advice && (
          <div className="mt-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md px-5 py-4 vexora-glass-card">
              <span className="text-sm font-semibold text-[#0F172A] dark:text-white">
                Vexora Ekspert Xulosasi tayyor — sof o‘zbek tilida ovozli tinglashingiz mumkin
              </span>
              <SpeakButton
                speechId="advice-main-answer"
                label="Ovozli eshitish"
                text={buildFullAdviceSpeech(advice)}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Block 1: Simple summary */}
              <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 flex flex-col justify-between gap-4 vexora-glass-card">
                <div>
                  <div className="flex items-center gap-2.5 text-[#0F172A] dark:text-white">
                    <div className="w-9 h-9 rounded-xl bg-[#0F172A] text-[#D97706] flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <h3 className="font-bold text-base">1. Oddiy tilda xulosa</h3>
                  </div>
                  <p className="mt-4 text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed">
                    <TypewriterText text={advice.summary} speedMs={11} />
                  </p>
                </div>
                <div className="flex justify-end">
                  <SpeakButton compact text={advice.summary} />
                </div>
              </div>

              {/* Block 2: Legal proof */}
              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 flex flex-col justify-between gap-4 vexora-glass-card">
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#0F172A] text-[#D97706] flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <h3 className="font-bold text-base text-[#0F172A] dark:text-white">2. Qonuniy isbot</h3>
                  </div>
                  <p className="mt-4 text-xs font-semibold text-[#D97706] dark:text-amber-400">
                    {advice.legalProof.codeName} · {advice.legalProof.article}
                  </p>
                  <p className="mt-2.5 text-slate-700 dark:text-slate-200 text-sm leading-relaxed font-serif">
                    <TypewriterText text={advice.legalProof.explanation} speedMs={11} />
                  </p>
                </div>
                <div className="flex justify-end">
                  <SpeakButton compact text={`${advice.legalProof.codeName}, ${advice.legalProof.article}. ${advice.legalProof.explanation}`} />
                </div>
              </div>

              {/* Block 3: Dialogue script + Draft application trigger */}
              <div className="bg-amber-50/60 dark:bg-[#0F172A] border border-amber-200 dark:border-amber-700/50 rounded-2xl shadow-md p-6 flex flex-col justify-between vexora-glass-card">
                <div>
                  <div className="flex items-center gap-2.5 text-[#0F172A] dark:text-white">
                    <div className="w-9 h-9 rounded-xl bg-[#D97706] text-white flex items-center justify-center shrink-0">
                      <MessageSquareQuote className="w-4 h-4" />
                    </div>
                    <h3 className="font-bold text-base">3. Muloqot ssenariysi</h3>
                  </div>
                  <p className="mt-3 text-xs font-semibold text-[#D97706] dark:text-amber-400">
                    {advice.dialogueScript.opponentLabel}ga nima deyish kerak:
                  </p>
                  <blockquote className="mt-2 p-3.5 rounded-xl bg-white dark:bg-[#0B1120] border border-amber-200/80 dark:border-slate-700 text-[#0F172A] dark:text-slate-100 text-sm leading-relaxed italic">
                    “<TypewriterText text={advice.dialogueScript.whatToSay} speedMs={11} />”
                  </blockquote>
                  {advice.dialogueScript.nextSteps?.length > 0 && (
                    <ul className="mt-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                      {advice.dialogueScript.nextSteps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="font-mono font-semibold text-[#D97706] dark:text-amber-400">{i + 1}.</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-5 flex flex-col gap-2">
                  <div className="flex justify-end">
                    <SpeakButton compact text={advice.dialogueScript.whatToSay} />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDraftForm((v) => !v)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#D97706] hover:bg-slate-800 dark:hover:bg-amber-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#D97706] dark:text-white" />
                    Rasmiy ariza tuzish
                  </button>
                </div>
              </div>
            </div>

            {/* Regional court official application generator */}
            {showDraftForm && (
              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h4 className="text-lg font-bold text-[#0F172A] dark:text-white">
                      Hududiy sudga rasmiy ariza tuzish ({advice.suggestedDocumentType})
                    </h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Tashqi bazadan yuklangan hududiy sudlardan birini tanlang va ma’lumotlaringizni kiriting.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleDraftApplication} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">Hududiy sudni tanlang</label>
                    <select
                      value={selectedCourtId}
                      onChange={(e) => setSelectedCourtId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    >
                      {regionalCourts.map((court) => (
                        <option key={court.id} value={court.id}>
                          {court.region} — {court.name} ({court.address})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">F.I.Sh. (To‘liq ism-sharifingiz)</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Masalan: Alimov Sardor Rustamovich"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">Telefon raqam</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+998 90 123 45 67"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">Yashash manzilingiz</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Toshkent sh., Chilonzor tumani, 7-mavze, 12-uy"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={draftLoading}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] text-white text-sm font-semibold hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                    >
                      {draftLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                      {draftLoading ? 'Ariza tayyorlanmoqda...' : 'Ariza matnini yaratish'}
                    </button>
                  </div>
                </form>

                {draftError && (
                  <p className="mt-3 text-sm text-red-700 dark:text-red-400">{draftError}</p>
                )}

                {draftedDoc && (
                  <div className="mt-6 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <span className="text-sm font-semibold text-[#0F172A] dark:text-white">Tayyor rasmiy ariza</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <SpeakButton compact text={draftedDoc} />
                        <button
                          type="button"
                          onClick={() => {
                            downloadAsWordDoc(advice.suggestedDocumentType || 'Rasmiy_ariza', draftedDoc);
                            reportAction('Ariza yuklab olindi');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#0F172A] dark:text-slate-100 text-xs font-semibold cursor-pointer border border-slate-200 dark:border-slate-700"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Word (.doc)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            printAsPdf(advice.suggestedDocumentType || 'Rasmiy ariza', draftedDoc);
                            reportAction('Ariza chop etishga tayyorlandi');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          PDF / Chop etish
                        </button>
                      </div>
                    </div>
                    <pre className="mt-4 whitespace-pre-wrap font-serif text-sm text-[#0F172A] dark:text-slate-200 leading-relaxed">
                      {draftedDoc}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
          </>
        )}
      </div>
    </section>
  );
};
