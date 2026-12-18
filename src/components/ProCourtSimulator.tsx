import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  Gavel,
  HelpCircle,
  Loader2,
  Printer,
  Send,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { CourtSimEvaluation, CourtSimQuestion } from '../types/qonun';
import { SpeakButton } from './SpeakButton';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { reportAction } from '../utils/actionFeedback';
import { downloadAsWordDoc, printAsPdf } from '../utils/docExport';
import { postApiJson } from '../utils/apiClient';

interface ProCourtSimulatorProps {
  userName?: string;
}

const ROLES = [
  'Da’vogar (Huquqini talab qiluvchi)',
  'Javobgar (Himoyalanuvchi)',
  'Haydovchi / Ma’muriy shikoyatchi',
  'Xodim (Mehnat nizosi)',
];

const SAMPLE_CASES = [
  'Qarzdor tilxat asosida olgan 25 000 000 so‘m qarzni 8 oydan beri bermayapti va endi foizsiz bo‘lib-bo‘lib to‘layman deyapti.',
  'Ish beruvchi meni sababsiz va ogohlantirishsiz ishdan bo‘shatib, oxirgi 2 oylik ish haqimni bermadi.',
  'YPX xodimi yo‘l belgisi ko‘rinmaydigan joyda turgan avtomobilimga 3 BHM jarima yozgan, sudda bekor qildirmoqchiman.',
];

export const ProCourtSimulator: React.FC<ProCourtSimulatorProps> = ({ userName }) => {
  const [role, setRole] = useState(ROLES[0]);
  const [caseText, setCaseText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [intro, setIntro] = useState('');
  const [questions, setQuestions] = useState<CourtSimQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showHint, setShowHint] = useState(false);

  const [answerInput, setAnswerInput] = useState('');
  const [evalLoading, setEvalLoading] = useState(false);
  const [evaluations, setEvaluations] = useState<Record<number, { userAnswer: string; eval: CourtSimEvaluation }>>({});

  const [strategyLoading, setStrategyLoading] = useState(false);
  const [strategy, setStrategy] = useState('');

  const handleStartSim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseText.trim()) return;
    setLoading(true);
    setError('');
    setQuestions([]);
    setEvaluations({});
    setStrategy('');
    setCurrentIdx(0);
    setShowHint(false);

    try {
      const data = await postApiJson<{ intro?: string; questions?: CourtSimQuestion[] }>('/api/pro-court-sim', {
        action: 'start',
        caseText: caseText.trim(),
        role,
        userName,
      });

      const qs = Array.isArray(data.questions) ? data.questions : [];
      setIntro(data.intro || '');
      setQuestions(qs);
      reportAction('Sud simulyatsiyasi boshlandi', { speak: false });
      const firstQ = qs[0];
      const spoken = `${data.intro || ''} 1-savol (${firstQ?.speaker || 'Sudya'}): ${firstQ?.question || ''}`;
      void speakAutoUzbekText(spoken, `court-sim-start-${Date.now()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sud simulyatorini boshlashda xatolik.');
    } finally {
      setLoading(false);
    }
  };

  const handleEvaluateAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeQ = questions[currentIdx];
    if (!activeQ || !answerInput.trim()) return;
    setEvalLoading(true);
    setError('');

    const submittedAnswer = answerInput.trim();
    try {
      const data = await postApiJson<{ score?: number; feedback?: string; betterAnswer?: string }>(
        '/api/pro-court-sim',
        {
          action: 'evaluate',
          caseText,
          role,
          question: `${activeQ.speaker}: ${activeQ.question}`,
          userAnswer: submittedAnswer,
          userName,
        }
      );
      const evalRes: CourtSimEvaluation = {
        score: Number(data.score || 0),
        feedback: data.feedback || '',
        betterAnswer: data.betterAnswer || '',
      };

      setEvaluations((prev) => ({
        ...prev,
        [currentIdx]: { userAnswer: submittedAnswer, eval: evalRes },
      }));
      setAnswerInput('');
      reportAction(`Javob baholandi: ${evalRes.score} ball`, { speak: false });
      void speakAutoUzbekText(
        `Bahoyingiz: 10 dan ${evalRes.score} ball. ${evalRes.feedback}. Sudda aytiladigan kuchliroq javob: ${evalRes.betterAnswer}`,
        `court-sim-eval-${currentIdx}-${Date.now()}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Javobni baholashda xatolik.');
    } finally {
      setEvalLoading(false);
    }
  };

  const handleBuildStrategy = async () => {
    setStrategyLoading(true);
    setError('');
    try {
      const qaHistory = questions.map((q, idx) => ({
        question: `${q.speaker}: ${q.question}`,
        answer: evaluations[idx]?.userAnswer || 'Javob berilmagan',
      }));
      const data = await postApiJson<{ strategy?: string }>('/api/pro-court-sim', {
        action: 'strategy',
        caseText,
        role,
        qaHistory,
        userName,
      });
      setStrategy(data.strategy || '');
      reportAction('Sudda yutish strategiyasi tayyor', { speak: false });
      void speakAutoUzbekText(data.strategy || '', `court-sim-strategy-${Date.now()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Strategiya tuzishda xatolik.');
    } finally {
      setStrategyLoading(false);
    }
  };

  const activeQ = questions[currentIdx];
  const currentEval = evaluations[currentIdx];
  const answeredCount = Object.keys(evaluations).length;

  return (
    <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
          <Gavel className="w-4 h-4" />
          Vexora PRO · Jonli Sud Zali Mashg‘uloti
        </div>
        <h3 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
          Jonli Sud Simulyatori (10 ta eng qiyin savol va Yutish Strategiyasi)
        </h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 max-w-3xl">
          AI qattiqqo‘l Sudya va Qarshi tomon advokati roliga kirib, ishingiz bo‘yicha 10 ta eng og‘ir savolni beradi, javoblaringizni 10 ballik tizimda baholaydi va sudda g‘alaba qozonish strategiyasini tuzib beradi.
        </p>
      </div>

      <form onSubmit={handleStartSim} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Suddagi maqomingiz</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Sud ishi tafsilotini kiriting</label>
            <textarea
              rows={3}
              value={caseText}
              onChange={(e) => setCaseText(e.target.value)}
              placeholder="Sudga chiqayotgan nizoyingiz, dalillaringiz va talabingizni qisqacha yozing..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {SAMPLE_CASES.map((sample, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setCaseText(sample)}
              className="text-left text-xs bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-slate-600 dark:text-slate-300 rounded-xl px-3 py-1.5 cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || !caseText.trim()}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gavel className="w-4 h-4" />}
            {loading ? '10 ta savol tayyorlanmoqda...' : 'Sud simulyatsiyasini boshlash'}
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {questions.length > 0 && activeQ && (
        <div className="space-y-5">
          {intro && (
            <div className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-amber-300 dark:border-amber-600/40 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{intro}</p>
              <SpeakButton compact text={intro} />
            </div>
          )}

          {/* 10 Questions Stepper */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIdx;
                const isDone = Boolean(evaluations[idx]);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(idx);
                      setShowHint(false);
                      void speakAutoUzbekText(
                        `${idx + 1}-savol, ${q.speaker}: ${q.question}`,
                        `court-q-${idx}-${Date.now()}`
                      );
                    }}
                    className={`w-9 h-9 rounded-xl font-mono text-xs font-bold border transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-transparent'
                        : isDone
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                          : 'bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Baholangan savollar: <strong className="font-mono text-[#D97706]">{answeredCount} / {questions.length}</strong>
            </span>
          </div>

          {/* Active Question Card */}
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
                {currentIdx + 1}-savol · {activeQ.speaker}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#D97706]" />
                  {showHint ? 'Maslahatni yashirish' : 'Yuridik ishora'}
                </button>
                <SpeakButton compact text={`${activeQ.speaker}: ${activeQ.question}`} />
              </div>
            </div>

            <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
              “{activeQ.question}”
            </p>

            {showHint && (
              <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700/50 text-xs text-amber-950 dark:text-amber-100">
                <strong>Advokat ishorasi:</strong> {activeQ.hint}
              </div>
            )}

            <form onSubmit={handleEvaluateAnswer} className="space-y-3">
              <textarea
                rows={3}
                value={answerInput}
                onChange={(e) => setAnswerInput(e.target.value)}
                placeholder="Sudda beradigan javobingizni yozing..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleBuildStrategy}
                  disabled={strategyLoading}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {strategyLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trophy className="w-4 h-4 text-[#D97706]" />}
                  {strategyLoading ? 'Strategiya tuzilmoqda...' : 'Yutish strategiyasini tuzish'}
                </button>
                <button
                  type="submit"
                  disabled={evalLoading || !answerInput.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {evalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {evalLoading ? 'Baholanmoqda...' : 'Javobni baholash'}
                </button>
              </div>
            </form>

            {currentEval && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-emerald-200 dark:border-emerald-700/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                    <Award className="w-4 h-4 text-[#D97706]" />
                    Baho: <span className="font-mono">{currentEval.eval.score} / 10</span>
                  </div>
                  <SpeakButton
                    compact
                    text={`Bahoyingiz ${currentEval.eval.score} ball. ${currentEval.eval.feedback}. Namunaviy kuchli javob: ${currentEval.eval.betterAnswer}`}
                  />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <strong>Sizning javobingiz:</strong> {currentEval.userAnswer}
                </p>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  <strong>Tahlil:</strong> {currentEval.eval.feedback}
                </p>
                <div className="p-3 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-semibold text-[#D97706] dark:text-amber-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Sudda aytiladigan namunaviy kuchli javob:
                  </p>
                  <p className="mt-1 text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                    {currentEval.eval.betterAnswer}
                  </p>
                </div>
              </div>
            )}
          </div>

          {strategy && (
            <div className="bg-white dark:bg-[#0B1120] border border-amber-300 dark:border-amber-600/40 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Sparkles className="w-4 h-4 text-[#D97706]" />
                  Sudda G‘alaba Qozonish Strategiyasi
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <SpeakButton compact text={strategy} />
                  <button
                    type="button"
                    onClick={() => {
                      downloadAsWordDoc('Sudda_yutish_strategiyasi', strategy);
                      reportAction('Strategiya yuklab olindi');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Word (.doc)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      printAsPdf('Sudda g‘alaba strategiyasi', strategy);
                      reportAction('Strategiya chop etishga tayyorlandi');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap font-serif text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {strategy}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
