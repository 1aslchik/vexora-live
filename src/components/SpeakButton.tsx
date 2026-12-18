import React, { useEffect, useId, useState } from 'react';
import { Volume2, Square, Loader2 } from 'lucide-react';
import { speakUzbekText, stopUzbekSpeech, subscribeSpeechState } from '../utils/uzbekTts';

interface SpeakButtonProps {
  text: string;
  label?: string;
  compact?: boolean;
  className?: string;
  speechId?: string;
}

export const SpeakButton: React.FC<SpeakButtonProps> = ({
  text,
  label = 'Ovozli eshitish',
  compact = false,
  className = '',
  speechId,
}) => {
  const generatedId = useId();
  const id = speechId || generatedId;
  const [loading, setLoading] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const isPlaying = playingId === id;

  useEffect(() => {
    return subscribeSpeechState((current) => {
      setPlayingId(current);
      if (current === id || current === null) {
        setLoading(false);
      }
    });
  }, [id]);

  const handleToggle = async () => {
    if (isPlaying) {
      stopUzbekSpeech();
      return;
    }
    setLoading(true);
    try {
      await speakUzbekText(text, id);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={!text.trim() || loading}
      className={`inline-flex items-center gap-1.5 rounded-xl font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
        compact
          ? 'px-2.5 py-1.5 text-[11px] bg-[#F8FAFC] hover:bg-amber-50 text-[#0F172A] border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-amber-300 dark:border-slate-700'
          : 'px-3.5 py-2 text-xs bg-[#F8FAFC] hover:bg-amber-50 text-[#0F172A] border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-amber-300 dark:border-slate-700'
      } ${className}`}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97706]" />
      ) : isPlaying ? (
        <Square className="w-3.5 h-3.5 text-[#D97706]" />
      ) : (
        <Volume2 className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
      )}
      <span>{loading ? 'Yuklanmoqda...' : isPlaying ? 'To‘xtatish' : label}</span>
    </button>
  );
};
