import { isAutoVoiceEnabled, speakUzbekText } from './uzbekTts';

export interface ActionToast {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning';
}

const toastListeners = new Set<(toasts: ActionToast[]) => void>();
let currentToasts: ActionToast[] = [];
let activeUserFirstName = '';

function emitToasts() {
  toastListeners.forEach((cb) => cb([...currentToasts]));
}

export function setFeedbackUserName(fullName: string): void {
  const first = fullName.trim().split(/\s+/)[0] || '';
  activeUserFirstName = first;
}

export function getFeedbackUserName(): string {
  return activeUserFirstName;
}

export function subscribeActionToasts(cb: (toasts: ActionToast[]) => void): () => void {
  toastListeners.add(cb);
  cb([...currentToasts]);
  return () => {
    toastListeners.delete(cb);
  };
}

export function dismissActionToast(id: string): void {
  currentToasts = currentToasts.filter((t) => t.id !== id);
  emitToasts();
}

export function reportAction(
  message: string,
  options?: {
    type?: 'success' | 'info' | 'warning';
    speak?: boolean;
    spokenText?: string;
  }
): void {
  const cleanMsg = message.trim();
  if (!cleanMsg) return;

  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const type = options?.type || 'success';

  currentToasts = [{ id, message: cleanMsg, type }, ...currentToasts].slice(0, 2);
  emitToasts();

  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      dismissActionToast(id);
    }, 4500);
  }

  const shouldSpeak =
    options?.speak === true || (options?.speak !== false && isAutoVoiceEnabled());
  if (shouldSpeak) {
    const baseSpoken = options?.spokenText || cleanMsg;
    const personalized =
      activeUserFirstName && !baseSpoken.toLowerCase().includes(activeUserFirstName.toLowerCase())
        ? `${activeUserFirstName}, ${baseSpoken.charAt(0).toLowerCase()}${baseSpoken.slice(1)}`
        : baseSpoken;
    void speakUzbekText(personalized, 'action-feedback');
  }
}
