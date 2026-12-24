import React, { useRef, useState } from 'react';
import { Loader2, Mic, MicOff } from 'lucide-react';
import { postApiJson } from '../utils/apiClient';
import { reportAction } from '../utils/actionFeedback';
import { speakUzbekText } from '../utils/uzbekTts';

export type VoiceCommandAction =
  | 'kiber'
  | 'pro'
  | 'sos'
  | 'qr'
  | 'maslahat'
  | 'yhq'
  | 'shartnoma'
  | 'qonunlar'
  | 'kalkulyatorlar'
  | 'portallar'
  | 'kabinet'
  | 'home'
  | 'theme_dark'
  | 'theme_light'
  | 'auto_voice_on'
  | 'auto_voice_off';

interface VoiceCommandControlProps {
  onCommand: (action: VoiceCommandAction) => void;
}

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

function matchVoiceTranscriptLocally(raw: string): { action: VoiceCommandAction; spokenFeedback: string } | null {
  const lower = raw.toLowerCase().trim();
  if (!lower) return null;
  if (/kiber|kibr|firib|skener|radar|xavf|virus/.test(lower)) {
    return { action: 'kiber', spokenFeedback: 'Kiber-Himoya bo‘limi ochildi' };
  }
  if (/\bpro\b|vip|obuna|tarif/.test(lower)) {
    return { action: 'pro', spokenFeedback: 'Vexora PRO bo‘limiga o‘tildi' };
  }
  if (/\bsos\b|102|103|101|yordam|favqulodda|qutqar/.test(lower)) {
    return { action: 'sos', spokenFeedback: 'SOS favqulodda yordam bo‘limi ochildi' };
  }
  if (/yorliq|qr|stiker/.test(lower)) {
    return { action: 'qr', spokenFeedback: 'QR Himoya Yorlig‘i ochildi' };
  }
  if (/tungi|kechki|qorong|dark/.test(lower)) {
    return { action: 'theme_dark', spokenFeedback: 'Tungi rejim yoqildi' };
  }
  if (/kunduz|yorug|oq rejim|light/.test(lower)) {
    return { action: 'theme_light', spokenFeedback: 'Kunduzgi rejim yoqildi' };
  }
  if (/avto.?ovoz.*(yoq|och|qo‘sh|qosh)/.test(lower)) {
    return { action: 'auto_voice_on', spokenFeedback: 'Avto-ovoz yoqildi' };
  }
  if (/avto.?ovoz.*(o‘ch|ochir|to‘xta|toxta)/.test(lower)) {
    return { action: 'auto_voice_off', spokenFeedback: 'Avto-ovoz o‘chirildi' };
  }
  if (/maslahat|tahlil|savol|yurist|advokat/.test(lower)) {
    return { action: 'maslahat', spokenFeedback: 'Huquqiy Tahlil va Yechim bo‘limi ochildi' };
  }
  if (/yhq|kamera|yo‘l|yol|haydovchi|ypx/.test(lower)) {
    return { action: 'yhq', spokenFeedback: 'YHQ Kamera tahlili ochildi' };
  }
  if (/shartnoma|hujjat|ijara/.test(lower)) {
    return { action: 'shartnoma', spokenFeedback: 'Shartnoma tahlili ochildi' };
  }
  if (/qonun|yangilik|2026/.test(lower)) {
    return { action: 'qonunlar', spokenFeedback: '2026 Qonunlar Radari ochildi' };
  }
  if (/jarima|kalkulyator|bhm|aliment/.test(lower)) {
    return { action: 'kalkulyatorlar', spokenFeedback: 'Jarimalar kalkulyatori ochildi' };
  }
  if (/portal|davlat|my\.gov|lex/.test(lower)) {
    return { action: 'portallar', spokenFeedback: 'Davlat portallari ochildi' };
  }
  if (/kabinet|profil|diktofon|seyf/.test(lower)) {
    return { action: 'kabinet', spokenFeedback: 'Shaxsiy kabinet ochildi' };
  }
  if (/bosh sahifa|asosiy|uyga|home/.test(lower)) {
    return { action: 'home', spokenFeedback: 'Bosh sahifaga qaytildi' };
  }
  return null;
}

export const VoiceCommandControl: React.FC<VoiceCommandControlProps> = ({ onCommand }) => {
  const [status, setStatus] = useState<'idle' | 'listening' | 'processing'>('idle');
  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<number | null>(null);

  const cleanupRecording = () => {
    if (recordTimerRef.current !== null) {
      window.clearTimeout(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const handleResolvedAction = (action: string, spokenFeedback: string) => {
    if (action !== 'unknown') {
      onCommand(action as VoiceCommandAction);
      reportAction(spokenFeedback, { speak: false });
      void speakUzbekText(spokenFeedback, 'voice-cmd-feedback');
    } else {
      reportAction(spokenFeedback || 'Buyruq aniqlanmadi. Masalan: "Kiber-himoyani och"', {
        type: 'info',
        speak: false,
      });
    }
  };

  const processTranscript = async (transcript: string) => {
    const localMatch = matchVoiceTranscriptLocally(transcript);
    if (localMatch) {
      handleResolvedAction(localMatch.action, localMatch.spokenFeedback);
      setStatus('idle');
      return;
    }
    setStatus('processing');
    try {
      const res = await postApiJson<{ action: string; spokenFeedback: string }>('/api/voice-command', {
        transcript,
      });
      handleResolvedAction(res.action, res.spokenFeedback);
    } catch (err) {
      reportAction(err instanceof Error ? err.message : 'Ovozli buyruq bajarilmadi', {
        type: 'info',
        speak: false,
      });
    } finally {
      setStatus('idle');
    }
  };

  const startMediaRecorderFallback = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('idle');
      reportAction('Brauzerda mikrofon ruxsati mavjud emas', { type: 'info', speak: false });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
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
          const res = await postApiJson<{ action: string; spokenFeedback: string }>('/api/voice-command', {
            audioBase64: base64,
            mimeType: blob.type || 'audio/webm',
          });
          handleResolvedAction(res.action, res.spokenFeedback);
        } catch {
          reportAction('Ovozli buyruqni aniqlab bo‘lmadi', { type: 'info', speak: false });
        } finally {
          setStatus('idle');
        }
      };

      setStatus('listening');
      recorder.start();
      recordTimerRef.current = window.setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, 4000);
    } catch {
      setStatus('idle');
      reportAction('Mikrofonga ruxsat berilmadi', { type: 'info', speak: false });
    }
  };

  const handleToggle = () => {
    if (status === 'listening') {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      cleanupRecording();
      setStatus('idle');
      return;
    }
    if (status === 'processing') return;

    const SpeechCtor = (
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
      const startWithLang = (lang: 'uz-UZ' | 'ru-RU', allowFallback: boolean) => {
        try {
          const rec = new SpeechCtor();
          recognitionRef.current = rec;
          rec.lang = lang;
          rec.interimResults = false;
          rec.maxAlternatives = 1;
          let resolved = false;

          rec.onresult = (ev) => {
            resolved = true;
            const text = ev.results?.[0]?.[0]?.transcript || '';
            if (text.trim()) {
              void processTranscript(text);
            } else if (allowFallback) {
              startWithLang('ru-RU', false);
            } else {
              setStatus('idle');
            }
          };

          rec.onerror = (ev) => {
            if (resolved) return;
            const code = ev?.error || '';
            if (allowFallback && (code === 'language-not-supported' || code === 'no-speech' || code === 'service-not-allowed')) {
              startWithLang('ru-RU', false);
              return;
            }
            void startMediaRecorderFallback();
          };

          rec.onend = () => {
            if (!resolved) {
              setStatus((prev) => (prev === 'listening' ? 'idle' : prev));
            }
          };

          setStatus('listening');
          rec.start();
        } catch {
          if (allowFallback) {
            startWithLang('ru-RU', false);
          } else {
            void startMediaRecorderFallback();
          }
        }
      };

      startWithLang('uz-UZ', true);
      return;
    }

    void startMediaRecorderFallback();
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={status === 'processing'}
      title='Ovozli boshqaruv: "Kiber-himoyani och", "PRO bo‘limga o‘t", "SOS yordam", "Yorliq yasash", "Tungi rejim"'
      aria-label="Ovozli boshqaruv"
      className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        status === 'listening'
          ? 'bg-red-600 border-red-600 text-white animate-pulse'
          : status === 'processing'
            ? 'bg-amber-50 dark:bg-amber-950/50 border-[#D97706] text-[#D97706] dark:text-amber-300'
            : 'bg-[#F8FAFC] dark:bg-[#0F172A] border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-[#0F172A] dark:text-slate-200'
      }`}
    >
      {status === 'processing' ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97706]" />
      ) : status === 'listening' ? (
        <MicOff className="w-3.5 h-3.5" />
      ) : (
        <Mic className="w-3.5 h-3.5 text-[#D97706]" />
      )}
      <span>
        {status === 'listening' ? 'Eshit...' : status === 'processing' ? 'Yuklan...' : 'Ovoz'}
      </span>
    </button>
  );
};
