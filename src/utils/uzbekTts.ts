// Shared Single-Voice Uzbek Speech Controller (strictly 1.0x speed, <=160 char chunks chained via onended until the very last word, ZERO speechSynthesis)
import { loadAutoVoice, saveAutoVoice } from './storage';

let activeAudio: HTMLAudioElement | null = null;
let speechToken = 0;
let autoVoiceEnabled = typeof window !== 'undefined' ? loadAutoVoice() : true;
let lastAiSpeech: { text: string; id: string } | null = null;

const listeners = new Set<(playingId: string | null) => void>();
const autoVoiceListeners = new Set<(enabled: boolean) => void>();

function notifyListeners(id: string | null) {
  listeners.forEach((cb) => cb(id));
}

export function isAutoVoiceEnabled(): boolean {
  return autoVoiceEnabled;
}

export function setAutoVoiceEnabled(enabled: boolean): void {
  autoVoiceEnabled = enabled;
  saveAutoVoice(enabled);
  if (!enabled) {
    stopUzbekSpeech();
  }
  autoVoiceListeners.forEach((cb) => cb(enabled));
}

export function subscribeAutoVoice(cb: (enabled: boolean) => void): () => void {
  autoVoiceListeners.add(cb);
  return () => {
    autoVoiceListeners.delete(cb);
  };
}

function clearActiveAudioElement() {
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    try {
      activeAudio.src = '';
    } catch {
      // ignore stream cleanup errors
    }
    activeAudio = null;
  }
}

export function stopUzbekSpeech(): void {
  speechToken += 1;
  clearActiveAudioElement();

  // Silence any legacy browser speech only — never invoke .speak()
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  notifyListeners(null);
}

export function subscribeSpeechState(cb: (playingId: string | null) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function normalizeUzbekTtsPronunciation(text: string): string {
  return text.replace(/vexora/gi, 'Veksora');
}

export function splitInto160CharChunks(text: string): string[] {
  const MAX_LEN = 160;
  const normalized = normalizeUzbekTtsPronunciation(text)
    .replace(/[*#`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return [];

  const rawSentences = normalized
    .split(/(?<=[.!?;:\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';

  const pushOversizedSentence = (sentence: string) => {
    let remaining = sentence.trim();
    while (remaining.length > MAX_LEN) {
      let cut = remaining.lastIndexOf(', ', MAX_LEN);
      if (cut < 50) {
        cut = remaining.lastIndexOf(' ', MAX_LEN);
      }
      if (cut < 30) {
        cut = MAX_LEN;
      }
      chunks.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).replace(/^[,\s]+/, '').trim();
    }
    if (remaining) {
      chunks.push(remaining);
    }
  };

  for (const sentence of rawSentences) {
    if (sentence.length > MAX_LEN) {
      if (buffer) {
        chunks.push(buffer);
        buffer = '';
      }
      pushOversizedSentence(sentence);
      continue;
    }

    const candidate = buffer ? `${buffer} ${sentence}` : sentence;
    if (candidate.length <= MAX_LEN) {
      buffer = candidate;
    } else {
      if (buffer) chunks.push(buffer);
      buffer = sentence;
    }
  }

  if (buffer) {
    chunks.push(buffer);
  }

  // Return ALL chunks without truncation so every single word is read to the end
  return chunks;
}

export async function playExclusiveAudioUrl(url: string, id = 'voice-judge-audio'): Promise<boolean> {
  stopUzbekSpeech();
  const myToken = speechToken;

  return new Promise((resolve) => {
    const audio = new Audio(url);
    audio.defaultPlaybackRate = 1.0;
    audio.playbackRate = 1.0;
    activeAudio = audio;
    notifyListeners(id);

    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      if (myToken === speechToken) notifyListeners(null);
      resolve(myToken === speechToken);
    };

    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      if (myToken === speechToken) notifyListeners(null);
      resolve(false);
    };

    audio.play().catch(() => {
      if (activeAudio === audio) activeAudio = null;
      if (myToken === speechToken) notifyListeners(null);
      resolve(false);
    });
  });
}

function playStreamedSentence(chunks: string[], index: number, id: string, myToken: number): void {
  if (myToken !== speechToken || index >= chunks.length) {
    if (myToken === speechToken) {
      clearActiveAudioElement();
      notifyListeners(null);
    }
    return;
  }

  clearActiveAudioElement();

  const streamUrl = `/api/tts-stream?text=${encodeURIComponent(chunks[index])}`;
  const audio = new Audio(streamUrl);
  audio.defaultPlaybackRate = 1.0;
  audio.playbackRate = 1.0;
  activeAudio = audio;
  notifyListeners(id);

  audio.onended = () => {
    if (myToken !== speechToken) return;
    if (index + 1 < chunks.length) {
      playStreamedSentence(chunks, index + 1, id, myToken);
    } else {
      clearActiveAudioElement();
      notifyListeners(null);
    }
  };

  audio.onerror = () => {
    if (myToken !== speechToken) return;
    if (index + 1 < chunks.length) {
      playStreamedSentence(chunks, index + 1, id, myToken);
    } else {
      if (activeAudio === audio) activeAudio = null;
      notifyListeners(null);
    }
  };

  void audio.play().catch(() => {
    if (activeAudio === audio) {
      activeAudio = null;
    }
    if (myToken === speechToken) {
      notifyListeners(null);
    }
  });
}

export async function speakUzbekText(text: string, id: string): Promise<void> {
  const spokenText = normalizeUzbekTtsPronunciation(text);
  const chunks = splitInto160CharChunks(spokenText);
  if (chunks.length === 0) return;

  stopUzbekSpeech();
  const myToken = speechToken;
  playStreamedSentence(chunks, 0, id, myToken);
}

export async function speakAutoUzbekText(text: string, id: string): Promise<void> {
  if (text.trim()) {
    lastAiSpeech = { text, id };
  }
  if (!autoVoiceEnabled) return;
  await speakUzbekText(text, id);
}

export function replayLastAiSpeech(): boolean {
  if (!autoVoiceEnabled || !lastAiSpeech || !lastAiSpeech.text.trim()) {
    return false;
  }
  void speakUzbekText(lastAiSpeech.text, lastAiSpeech.id);
  return true;
}
