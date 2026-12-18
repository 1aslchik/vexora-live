import React, { useEffect, useRef, useState } from 'react';
import { X, Send, Loader2, ExternalLink, Bot, Megaphone, Headphones } from 'lucide-react';
import { SpeakButton } from './SpeakButton';
import { reportAction } from '../utils/actionFeedback';
import { speakAutoUzbekText } from '../utils/uzbekTts';
import { postApiJson } from '../utils/apiClient';
import { TypewriterText } from './TypewriterText';
import { VexoraLogoMark } from './Logo';

interface FloatingHelperProps {
  bhmAmount: number;
  userName?: string;
}

function getFirstName(userName?: string): string {
  return (userName || '').trim().split(/\s+/)[0] || '';
}

function buildWelcomeText(userName?: string): string {
  const first = getFirstName(userName);
  return first
    ? `Assalomu alaykum, ${first}! Vexora Yordam Markaziga xush kelibsiz — huquqiy, kiber-xavfsizlik yoki tizim bo‘yicha savolingizni yozing.`
    : 'Assalomu alaykum! Vexora Yordam Markaziga xush kelibsiz — huquqiy, kiber-xavfsizlik yoki tizim bo‘yicha savolingizni yozing.';
}

export const FloatingHelper: React.FC<FloatingHelperProps> = ({ bhmAmount, userName }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ right: number; bottom: number }>({ right: 20, bottom: 20 });
  const dragRef = useRef<{ startX: number; startY: number; startRight: number; startBottom: number; moved: boolean } | null>(null);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Array<{ id: string; role: 'user' | 'ai'; text: string }>>([
    {
      id: 'quick-welcome',
      role: 'ai',
      text: buildWelcomeText(userName),
    },
  ]);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) => (m.id === 'quick-welcome' ? { ...m, text: buildWelcomeText(userName) } : m))
    );
  }, [userName]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startRight: pos.right,
      startBottom: pos.bottom,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      dragRef.current.moved = true;
    }
    const nextRight = Math.max(12, Math.min(window.innerWidth - 160, dragRef.current.startRight - dx));
    const nextBottom = Math.max(12, Math.min(window.innerHeight - 60, dragRef.current.startBottom - dy));
    setPos({ right: nextRight, bottom: nextBottom });
  };

  const handlePointerUp = () => {
    const moved = dragRef.current?.moved;
    dragRef.current = null;
    if (!moved) {
      setOpen((v) => !v);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const msg = input.trim();
    setInput('');
    const nextHistory = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, { id: `quick-user-${Date.now()}`, role: 'user', text: msg }]);
    setLoading(true);

    try {
      const data = await postApiJson<{ reply: string }>('/api/quick-chat', {
        message: msg,
        bhmAmount,
        userName,
        history: nextHistory,
      });
      const replyId = `quick-ai-${Date.now()}`;
      setMessages((prev) => [...prev, { id: replyId, role: 'ai', text: data.reply }]);
      reportAction('Vexora Ekspert Xulosasi tayyor', { speak: false });
      void speakAutoUzbekText(data.reply, replyId);
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Server bilan aloqada xatolik.';
      setMessages((prev) => [
        ...prev,
        {
          id: `quick-err-${Date.now()}`,
          role: 'ai',
          text: errText,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ right: `${pos.right}px`, bottom: `${pos.bottom}px` }} className="fixed z-40">
      {open && (
        <div className="mb-3 w-80 sm:w-96 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-[#0F172A] dark:text-slate-100">
          <div className="px-4 py-3 bg-[#0F172A] dark:bg-[#0B1120] text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <VexoraLogoMark className="w-8 h-8 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">Vexora Yordam Markazi</p>
                <p className="text-[11px] text-slate-300 truncate">Tezkor huquqiy va kiber-xavfsizlik aloqasi</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Yopish"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Telegram Links */}
          <div className="p-2.5 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2">
            <a
              href="https://t.me/Vexorarasmiykanal"
              target="_blank"
              rel="noreferrer"
              className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 hover:border-[#D97706] text-center transition-colors shadow-xs"
            >
              <Megaphone className="w-4 h-4 text-[#D97706]" />
              <span className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-200 leading-tight">Rasmiy kanal</span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-full">@Vexorarasmiykanal</span>
            </a>

            <a
              href="https://t.me/vexora_rasmiy_bot"
              target="_blank"
              rel="noreferrer"
              className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 hover:border-[#D97706] text-center transition-colors shadow-xs"
            >
              <Bot className="w-4 h-4 text-[#0F172A] dark:text-amber-400" />
              <span className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-200 leading-tight">Rasmiy bot</span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-full">@vexora_rasmiy_bot</span>
            </a>

            <a
              href="https://t.me/vexora_rasmiy_bot"
              target="_blank"
              rel="noreferrer"
              className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 hover:border-[#D97706] text-center transition-colors shadow-xs"
            >
              <Headphones className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-200 leading-tight">Bog‘lanish</span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-0.5">
                Telegram <ExternalLink className="w-2.5 h-2.5" />
              </span>
            </a>
          </div>

          {/* Mini AI Chat */}
          <div className="p-3 h-60 overflow-y-auto space-y-2.5 bg-white dark:bg-[#0F172A]">
            {messages.map((m, idx) => {
              const isLatestAi = m.role === 'ai' && idx === messages.length - 1 && m.id !== 'quick-welcome';
              return (
                <div
                  key={m.id}
                  className={`p-2.5 rounded-xl text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'ml-8 bg-[#0F172A] dark:bg-[#D97706] text-white'
                      : 'mr-4 bg-[#F8FAFC] dark:bg-slate-800/90 text-[#0F172A] dark:text-slate-100 border border-slate-200/80 dark:border-slate-700'
                  }`}
                >
                  <p>{isLatestAi ? <TypewriterText text={m.text} speedMs={10} /> : m.text}</p>
                  {m.role === 'ai' && (
                    <div className="mt-2 pt-1.5 border-t border-slate-200/80 dark:border-slate-700/80 flex justify-end">
                      <SpeakButton speechId={m.id} text={m.text} compact label="Ovozli eshitish" />
                    </div>
                  )}
                </div>
              );
            })}
            {loading && (
              <div className="mr-6 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97706]" />
                Javob yozilmoqda...
              </div>
            )}
          </div>

          <form onSubmit={handleSend} className="p-2.5 border-t border-slate-200 dark:border-slate-800 flex gap-2 bg-[#F8FAFC] dark:bg-[#0B1120]">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tezkor savol yozing..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 text-xs text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white disabled:opacity-50 cursor-pointer"
              aria-label="Yuborish"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Compact Enterprise Yordam Markazi Dock Button */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        title="Vexora Yordam Markazi (surish mumkin)"
        aria-label="Yordam markazi"
        className="ml-auto inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white border border-[#D97706]/60 shadow-[0_10px_25px_-8px_rgba(15,23,42,0.55)] touch-none cursor-grab active:cursor-grabbing transition-all text-xs font-semibold"
      >
        {open ? (
          <>
            <X className="w-4 h-4 text-slate-300 shrink-0" />
            <span>Yopish</span>
          </>
        ) : (
          <>
            <Headphones className="w-4 h-4 text-[#D97706] shrink-0" />
            <span>Yordam markazi</span>
          </>
        )}
      </button>
    </div>
  );
};
