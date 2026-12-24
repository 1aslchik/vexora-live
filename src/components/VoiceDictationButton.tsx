import React, { useRef, useState } from 'react';
import { Loader2, Mic, MicOff } from 'lucide-react';
import { reportAction } from '../utils/actionFeedback';

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceDictationButtonProps {
  onTranscript: (text: string) => void;
  className?: string;
}

export const VoiceDictationButton: React.FC<VoiceDictationButtonProps> = ({
  onTranscript,
  className = '',
}) => {
  const [status, setStatus] = useState<'idle' | 'listening' | 'processing'>('idle');
  const recRef = useRef<SpeechRecLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopAll = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const startRecorderFallback = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('idle');
      reportAction('Brauzerda mikrofon mavjud emas', { type: 'info', speak: false });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 400) {
          setStatus('idle');
          return;
        }
        setStatus('processing');
        try {
          const base64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(blob);
          });
          const { transcribeAudioWithGemini } = await import('../utils/apiClient');
          const spoken = (await transcribeAudioWithGemini(base64, blob.type || 'audio/webm')).trim();
          if (spoken) {
            onTranscript(spoken);
            reportAction('Ovoz matnga aylantirildi', { type: 'success', speak: false });
          } else {
            reportAction('Ovoz aniqlanmadi, qayta urinib ko‘ring', { type: 'info', speak: false });
          }
        } catch {
          reportAction('Ovozni matnga aylantirib bo‘lmadi', { type: 'info', speak: false });
        } finally {
          setStatus('idle');
        }
      };

      setStatus('listening');
      recorder.start();
      timerRef.current = window.setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, 9000);
    } catch {
      setStatus('idle');
      reportAction('Mikrofonga ruxsat berilmadi', { type: 'info', speak: false });
    }
  };

  const handleToggle = () => {
    if (status === 'listening') {
      stopAll();
      setStatus('idle');
      return;
    }
    if (status === 'processing') return;

    const SpeechCtor =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRecLike;
          webkitSpeechRecognition?: new () => SpeechRecLike;
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecLike;
        }
      ).webkitSpeechRecognition;

    if (SpeechCtor) {
      const startLang = (lang: 'uz-UZ' | 'ru-RU', allowFallback: boolean) => {
        try {
          const rec = new SpeechCtor();
          recRef.current = rec;
          rec.lang = lang;
          rec.interimResults = false;
          rec.maxAlternatives = 1;
          let gotResult = false;

          rec.onresult = (ev) => {
            gotResult = true;
            const transcript = (ev.results?.[0]?.[0]?.transcript || '').trim();
            if (transcript) {
              onTranscript(transcript);
              reportAction('Ovoz matnga yozildi', { type: 'success', speak: false });
              setStatus('idle');
            } else if (allowFallback) {
              startLang('ru-RU', false);
            } else {
              setStatus('idle');
            }
          };

          rec.onerror = (ev) => {
            if (gotResult) return;
            const code = ev?.error || '';
            if (
              allowFallback &&
              (code === 'language-not-supported' || code === 'no-speech' || code === 'service-not-allowed')
            ) {
              startLang('ru-RU', false);
              return;
            }
            void startRecorderFallback();
          };

          rec.onend = () => {
            if (!gotResult) {
              setStatus((prev) => (prev === 'listening' ? 'idle' : prev));
            }
          };

          setStatus('listening');
          rec.start();
        } catch {
          if (allowFallback) {
            startLang('ru-RU', false);
          } else {
            void startRecorderFallback();
          }
        }
      };

      startLang('uz-UZ', true);
      return;
    }

    void startRecorderFallback();
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={status === 'processing'}
      title="Ovoz orqali o‘zbek tilida yozish (uz-UZ / ru-RU)"
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
        status === 'listening'
          ? 'bg-red-600 border-red-600 text-white animate-pulse'
          : status === 'processing'
            ? 'bg-amber-50 dark:bg-amber-950/50 border-[#D97706] text-[#D97706] dark:text-amber-300'
            : 'bg-white dark:bg-[#0B1120] border-slate-300 dark:border-slate-700 hover:border-[#D97706] text-[#0F172A] dark:text-slate-200'
      } ${className}`}
    >
      {status === 'processing' ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97706]" />
      ) : status === 'listening' ? (
        <MicOff className="w-3.5 h-3.5" />
      ) : (
        <Mic className="w-3.5 h-3.5 text-[#D97706]" />
      )}
      <span>
        {status === 'listening'
          ? 'Gapiring...'
          : status === 'processing'
            ? 'Matnga o‘girilmoqda...'
            : 'Ovoz bilan yozish'}
      </span>
    </button>
  );
};
