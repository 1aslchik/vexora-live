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

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore synthesis cancel errors
    }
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
  return text
    .replace(/vexora/gi, 'Veksora')
    .replace(/[‘’ʻʼ`]/g, "'")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[*#_~`<>[\]{}|\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitIntoShortSentences(text: string, maxLen = 140): string[] {
  const normalized = normalizeUzbekTtsPronunciation(text);
  if (!normalized) return [];

  const rawSentences = normalized
    .split(/(?<=[.!?;\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];

  const pushOversized = (sentence: string) => {
    let remaining = sentence.trim();
    while (remaining.length > maxLen) {
      let cut = remaining.lastIndexOf(', ', maxLen);
      if (cut < 40) cut = remaining.lastIndexOf(' ', maxLen);
      if (cut < 25) cut = maxLen;
      chunks.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).replace(/^[,\s]+/, '').trim();
    }
    if (remaining) chunks.push(remaining);
  };

  for (const sentence of rawSentences) {
    if (sentence.length > maxLen) {
      pushOversized(sentence);
    } else {
      chunks.push(sentence);
    }
  }

  return chunks;
}

function pickBestVoice(): { voice: SpeechSynthesisVoice | null; lang: string } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { voice: null, lang: 'uz-UZ' };
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) {
    return { voice: null, lang: 'uz-UZ' };
  }

  const uzVoice = voices.find((v) => v.lang.toLowerCase().startsWith('uz'));
  if (uzVoice) return { voice: uzVoice, lang: uzVoice.lang };

  const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
  if (trVoice) return { voice: trVoice, lang: trVoice.lang };

  const ruVoice = voices.find(
    (v) =>
      v.lang.toLowerCase().startsWith('ru') &&
      /google|microsoft|yandex|natural|enhanced/i.test(v.name)
  ) || voices.find((v) => v.lang.toLowerCase().startsWith('ru'));
  if (ruVoice) return { voice: ruVoice, lang: ruVoice.lang };

  return { voice: voices[0] || null, lang: voices[0]?.lang || 'uz-UZ' };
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

function speakSentenceQueue(
  chunks: string[],
  index: number,
  id: string,
  myToken: number
): void {
  if (myToken !== speechToken || index >= chunks.length) {
    if (myToken === speechToken) {
      notifyListeners(null);
    }
    return;
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    notifyListeners(null);
    return;
  }

  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(chunks[index]);
  const { voice, lang } = pickBestVoice();
  if (voice) {
    utterance.voice = voice;
  }
  utterance.lang = lang;
  utterance.rate = 0.98;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  let finished = false;
  const finishAndNext = () => {
    if (finished || myToken !== speechToken) return;
    finished = true;
    if (index + 1 < chunks.length) {
      window.setTimeout(() => {
        speakSentenceQueue(chunks, index + 1, id, myToken);
      }, 65);
    } else {
      notifyListeners(null);
    }
  };

  utterance.onend = finishAndNext;
  utterance.onerror = finishAndNext;

  try {
    if (synth.paused) {
      synth.resume();
    }
    notifyListeners(id);
    synth.speak(utterance);
  } catch {
    if (myToken === speechToken) {
      notifyListeners(null);
    }
  }
}

export async function speakUzbekText(text: string, id: string): Promise<void> {
  const chunks = splitIntoShortSentences(text, 140);
  if (chunks.length === 0) return;

  // Strictly cancel every previous audio stream & speech utterance so nothing overlaps or crackles
  stopUzbekSpeech();
  const myToken = speechToken;

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    notifyListeners(null);
    return;
  }

  // Wait a brief tick after cancel() so browser audio engine resets cleanly
  window.setTimeout(() => {
    if (myToken !== speechToken) return;
    speakSentenceQueue(chunks, 0, id, myToken);
  }, 40);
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
