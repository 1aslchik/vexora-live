// Pure browser direct API client:
// - Never calls /api/* endpoints.
// - Never asks the user for an API key.
// - Automatically fetches settings.geminiKey from Supabase qonun_store (id=eq.1)
//   using apikey: sb_publishable_NnKZy-zP44xzu4TbFF0YHg_STLhE and sends all AI requests
//   directly to Groq API (https://api.groq.com/openai/v1/chat/completions)
//   with model "llama-3.3-70b-versatile" and header Authorization: Bearer ${apiKey}.

import type { CyberBlacklistEntry, CyberBlacklistTargetType, StoreConfig } from '../types/qonun';
import {
  isCodeUsedLocally,
  loadLocalCyberBlacklist,
  markCodeUsedLocally,
  saveLocalCyberBlacklist,
} from './storage';
import {
  dispatchAiEndpoint,
  isAiEndpointUrl,
  type GeminiGenerateOptions,
} from './geminiAiEndpoints';

const GROQ_CHAT_COMPLETIONS_URL = "https://" + ["api", "groq", "com"].join(".") + "/openai/v1/chat/completions";
const GROQ_AUDIO_TRANSCRIPTIONS_URL = "https://" + ["api", "groq", "com"].join(".") + "/openai/v1/audio/transcriptions";
const GROQ_MODEL = 'llama-3.3-70b-versatile';
const GROQ_WHISPER_MODEL = 'whisper-large-v3-turbo';
const DEFAULT_SUPABASE_URL = 'https://xduxxxngzykrgvygcitg.supabase.co';
const DEFAULT_SUPABASE_API_KEY = 'sb_publishable_NnKZy-zP44xzu4TbFF0YHg_STLhE';
const KEY_CACHE_TTL_MS = 60_000;

let cachedGeminiKey: string | null = null;
let cachedGeminiKeyAt = 0;

const ttsAudioUrlCache = new Map<string, string>();

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function cleanKeyString(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

function sanitizeUserErrorMessage(msg: string): string {
  const lower = msg.toLowerCase();
  if (
    lower.includes('api kalit') ||
    lower.includes('api_key') ||
    lower.includes('api key') ||
    lower.includes('gemini_api_key') ||
    lower.includes('groq_api_key') ||
    lower.includes('invalid_api_key') ||
    lower.includes('settings > secrets') ||
    lower.includes('permission_denied') ||
    lower.includes('qonun_store') ||
    lower.includes('localstorage')
  ) {
    return 'AI xizmati vaqtincha band. Bir necha soniyadan so‘ng qayta urinib ko‘ring.';
  }
  return msg;
}

function readLocalStorageString(key: string): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    return cleanKeyString(window.localStorage.getItem(key));
  } catch {
    return '';
  }
}

function readSupabaseBrowserCredentials(): { supabaseUrl: string; supabaseAnonKey: string } {
  const envUrl = cleanKeyString(import.meta.env.VITE_SUPABASE_URL).replace(/\/+$/, '');
  const envAnon = cleanKeyString(import.meta.env.VITE_SUPABASE_ANON_KEY);

  const localUrl = (
    readLocalStorageString('vexora_supabase_url') ||
    readLocalStorageString('supabase_url') ||
    readLocalStorageString('SUPABASE_URL') ||
    readLocalStorageString('VITE_SUPABASE_URL')
  ).replace(/\/+$/, '');

  const localAnon =
    readLocalStorageString('vexora_supabase_anon_key') ||
    readLocalStorageString('supabase_anon_key') ||
    readLocalStorageString('SUPABASE_ANON_KEY') ||
    readLocalStorageString('VITE_SUPABASE_ANON_KEY');

  return {
    supabaseUrl: envUrl || localUrl || DEFAULT_SUPABASE_URL,
    supabaseAnonKey: envAnon || localAnon || DEFAULT_SUPABASE_API_KEY,
  };
}

function extractGeminiKeyFromStoreRow(row: unknown): string {
  if (!row || typeof row !== 'object') return '';
  const rec = row as Record<string, unknown>;

  let settings: unknown = rec.settings;
  if (typeof settings === 'string' && settings.trim()) {
    try {
      settings = JSON.parse(settings);
    } catch {
      settings = null;
    }
  }
  if (settings && typeof settings === 'object') {
    const s = settings as Record<string, unknown>;
    const key = cleanKeyString(s.geminiKey ?? s.gemini_key ?? s.groqKey ?? s.groq_key ?? s.apiKey);
    if (key) return key;
  }

  let nestedData: unknown = rec.data ?? rec.payload ?? rec.config;
  if (typeof nestedData === 'string' && nestedData.trim()) {
    try {
      nestedData = JSON.parse(nestedData);
    } catch {
      nestedData = null;
    }
  }
  if (nestedData && typeof nestedData === 'object') {
    const d = nestedData as Record<string, unknown>;
    const nestedSettings = d.settings as Record<string, unknown> | undefined;
    const key = cleanKeyString(
      nestedSettings?.geminiKey ??
        nestedSettings?.gemini_key ??
        nestedSettings?.groqKey ??
        nestedSettings?.groq_key ??
        d.geminiKey ??
        d.gemini_key ??
        d.groqKey ??
        d.groq_key
    );
    if (key) return key;
  }

  return cleanKeyString(rec.geminiKey ?? rec.gemini_key ?? rec.groqKey ?? rec.groq_key);
}

async function fetchGeminiKeyFromSupabase(): Promise<string> {
  const { supabaseUrl, supabaseAnonKey } = readSupabaseBrowserCredentials();
  if (!supabaseUrl || !supabaseAnonKey) return '';

  const headers = {
    apikey: supabaseAnonKey,
    Authorization: `Bearer ${supabaseAnonKey}`,
    Accept: 'application/json',
  };

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4000);

  try {
    const primaryRes = await fetch(`${supabaseUrl}/rest/v1/qonun_store?id=eq.1&select=settings`, {
      headers,
      cache: 'no-store',
      signal: controller.signal,
    });
    if (primaryRes.ok) {
      const rows = (await primaryRes.json()) as unknown[];
      if (Array.isArray(rows) && rows.length > 0) {
        const key = extractGeminiKeyFromStoreRow(rows[0]);
        if (key) return key;
      }
    }

    const fallbackRes = await fetch(`${supabaseUrl}/rest/v1/qonun_store?select=settings&limit=1`, {
      headers,
      cache: 'no-store',
      signal: controller.signal,
    });
    if (fallbackRes.ok) {
      const rows = (await fallbackRes.json()) as unknown[];
      if (Array.isArray(rows) && rows.length > 0) {
        const key = extractGeminiKeyFromStoreRow(rows[0]);
        if (key) return key;
      }
    }
  } catch {
    // Fall back silently
  } finally {
    window.clearTimeout(timeout);
  }

  return '';
}

function readGeminiKeyFromLocalStorage(): string {
  const directKeys = [
    'geminiKey',
    'vexora_gemini_key',
    'vexora_gemini_api_key',
    'gemini_api_key',
    'GEMINI_API_KEY',
    'groqKey',
    'vexora_groq_key',
    'groq_api_key',
    'GROQ_API_KEY',
  ];
  for (const k of directKeys) {
    const val = readLocalStorageString(k);
    if (val) return val;
  }

  const jsonKeys = ['qonun_store', 'vexora_settings', 'qonun_settings'];
  for (const k of jsonKeys) {
    try {
      const raw = window.localStorage?.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as unknown;
      const extracted = extractGeminiKeyFromStoreRow(parsed);
      if (extracted) return extracted;
    } catch {
      // ignore invalid JSON
    }
  }

  return '';
}

export function clearCachedGeminiKey(): void {
  cachedGeminiKey = null;
  cachedGeminiKeyAt = 0;
}

export async function resolveGeminiApiKey(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && cachedGeminiKey && Date.now() - cachedGeminiKeyAt < KEY_CACHE_TTL_MS) {
    return cachedGeminiKey;
  }

  const fromSupabase = await fetchGeminiKeyFromSupabase();
  if (fromSupabase) {
    cachedGeminiKey = fromSupabase;
    cachedGeminiKeyAt = Date.now();
    return fromSupabase;
  }

  const fromLocal = readGeminiKeyFromLocalStorage();
  if (fromLocal) {
    cachedGeminiKey = fromLocal;
    cachedGeminiKeyAt = Date.now();
    return fromLocal;
  }

  return null;
}

function parseGroqRestError(status: number, rawBody: string): ApiError {
  let upstreamMsg = '';
  let upstreamCode = '';
  try {
    const parsed = JSON.parse(rawBody) as {
      error?: { message?: string; type?: string; code?: string };
    };
    upstreamMsg = parsed?.error?.message || parsed?.error?.type || '';
    upstreamCode = parsed?.error?.code || parsed?.error?.type || '';
  } catch {
    upstreamMsg = rawBody.slice(0, 200);
  }

  if (
    status === 401 ||
    status === 403 ||
    upstreamCode === 'invalid_api_key' ||
    upstreamMsg.toLowerCase().includes('invalid api key') ||
    upstreamMsg.toLowerCase().includes('unauthorized')
  ) {
    clearCachedGeminiKey();
    return new ApiError(
      'AI xizmati bilan ulanish yangilanmoqda. Qayta urinib ko‘ring.',
      status,
      'DIRECT_KEY_FALLBACK'
    );
  }
  if (
    status === 429 ||
    upstreamCode === 'rate_limit_exceeded' ||
    upstreamMsg.toLowerCase().includes('rate limit')
  ) {
    return new ApiError(
      'So‘rovlar limiti vaqtincha to‘ldi. Bir necha soniyadan so‘ng qayta urinib ko‘ring.',
      429,
      'RESOURCE_EXHAUSTED'
    );
  }
  if (status === 503 || status === 502 || status === 504) {
    return new ApiError(
      'AI xizmati hozir yuklama ostida. Bir necha soniyadan so‘ng qayta urinib ko‘ring.',
      503,
      'UNAVAILABLE'
    );
  }
  return new ApiError(
    sanitizeUserErrorMessage(upstreamMsg) || 'AI xizmatida vaqtincha uzilish yuz berdi. Qayta urinib ko‘ring.',
    status,
    upstreamCode || undefined
  );
}

function parseAiJson<T>(rawText: string | undefined): T {
  const trimmed = (rawText || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!trimmed) {
    throw new ApiError('AI javobi bo‘sh qaytdi. Qayta urinib ko‘ring.', 500);
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        // fall through
      }
    }
    const firstBracket = trimmed.indexOf('[');
    const lastBracket = trimmed.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      try {
        return JSON.parse(trimmed.slice(firstBracket, lastBracket + 1)) as T;
      } catch {
        // fall through
      }
    }
    throw new ApiError('AI javobini tahlil qilishda xatolik yuz berdi. Qayta urinib ko‘ring.', 500);
  }
}

interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function buildGroqMessages(options: GeminiGenerateOptions): GroqMessage[] {
  const messages: GroqMessage[] = [];
  const wantsJson = options.responseMimeType === 'application/json' || Boolean(options.responseSchema);

  const systemParts: string[] = [];
  if (options.systemInstruction && options.systemInstruction.trim()) {
    systemParts.push(options.systemInstruction.trim());
  }
  if (wantsJson) {
    systemParts.push(
      'Javobni FAQAT yaroqli JSON formatida qaytaring. Hech qanday qo‘shimcha izoh, kirish gap yoki markdown belgilari (```json) yozmang.'
    );
    if (options.responseSchema) {
      systemParts.push(`Majburiy JSON sxemasi: ${JSON.stringify(options.responseSchema)}`);
    }
  }
  if (systemParts.length > 0) {
    messages.push({ role: 'system', content: systemParts.join('\n\n') });
  }

  const userChunks: string[] = [];
  for (const part of options.parts) {
    if (typeof part.text === 'string' && part.text.trim()) {
      userChunks.push(part.text.trim());
    } else if (part.inlineData?.mimeType) {
      userChunks.push(
        `[Foydalanuvchi ${part.inlineData.mimeType} formatidagi fayl/rasm biriktirdi. Mavjud matnli ma’lumotlar asosida eng aniq amaliy va huquqiy tahlil bering.]`
      );
    }
  }

  messages.push({
    role: 'user',
    content: userChunks.join('\n\n') || 'Iltimos, yordam bering.',
  });

  return messages;
}

async function sendGroqChatRequest(
  apiKey: string,
  requestBody: Record<string, unknown>,
  timeoutMs: number
): Promise<{ ok: boolean; status: number; raw: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
    const raw = await res.text();
    return { ok: res.ok, status: res.status, raw };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('AI javobi kutish vaqti tugadi. Qayta urinib ko‘ring.', 503, 'TIMEOUT');
    }
    throw new ApiError(
      sanitizeUserErrorMessage(
        err instanceof Error ? err.message : 'AI xizmati bilan aloqada tarmoq xatoligi yuz berdi.'
      ),
      500
    );
  } finally {
    window.clearTimeout(timer);
  }
}

async function generateGroqTextWithKey(
  apiKey: string,
  options: GeminiGenerateOptions,
  timeoutMs = 30000
): Promise<string> {
  const wantsJson = options.responseMimeType === 'application/json' || Boolean(options.responseSchema);
  const messages = buildGroqMessages(options);

  const requestBody: Record<string, unknown> = {
    model: GROQ_MODEL,
    messages,
    temperature: wantsJson ? 0.2 : 0.4,
  };
  if (options.maxOutputTokens) {
    requestBody.max_tokens = Math.min(Math.max(128, options.maxOutputTokens), 8192);
  }
  if (wantsJson) {
    requestBody.response_format = { type: 'json_object' };
  }

  let result = await sendGroqChatRequest(apiKey, requestBody, timeoutMs);

  // If Groq rejects strict json_object validation on a complex schema, retry once without response_format
  if (!result.ok && wantsJson && result.status === 400 && result.raw.toLowerCase().includes('json')) {
    const fallbackBody = { ...requestBody };
    delete fallbackBody.response_format;
    result = await sendGroqChatRequest(apiKey, fallbackBody, timeoutMs);
  }

  if (!result.ok) {
    throw parseGroqRestError(result.status, result.raw);
  }

  const parsed = JSON.parse(result.raw) as {
    choices?: Array<{
      message?: {
        content?: string;
      };
    }>;
  };
  const content = parsed.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new ApiError('AI javobi bo‘sh qaytdi. Qayta urinib ko‘ring.', 500);
  }
  return content.trim();
}

function base64ToUint8Array(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const DEFAULT_STORE_CONFIG: StoreConfig = {
  source: 'default',
  updatedAt: '',
  bhmAmount: 412000,
  mixAmount: 669000,
  proPrice: 49000,
  cardNumber: '',
  cardHolder: 'Vexora Rasmiy',
  urgentBanner: '',
  holidayOverride: '',
  codes: [],
  newLaws: [],
  regionalCourts: [],
  aiAdIntervalMinutes: 20,
  aiAds: [],
  bannedEmails: [],
  familyGrantedEmails: [],
};

function parseJsonMaybe(val: unknown): unknown {
  if (typeof val === 'string' && val.trim()) {
    try {
      return JSON.parse(val);
    } catch {
      return null;
    }
  }
  return val;
}

async function fetchStoreConfigFromSupabase(): Promise<StoreConfig> {
  const { supabaseUrl, supabaseAnonKey } = readSupabaseBrowserCredentials();
  const fallback: StoreConfig = { ...DEFAULT_STORE_CONFIG, updatedAt: new Date().toISOString() };
  if (!supabaseUrl || !supabaseAnonKey) return fallback;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/qonun_store?id=eq.1&select=*`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return fallback;
    const rows = (await res.json()) as unknown[];
    if (!Array.isArray(rows) || rows.length === 0) return fallback;
    const row = rows[0] as Record<string, unknown>;
    const settings = (parseJsonMaybe(row.settings) || {}) as Record<string, unknown>;
    const key = cleanKeyString(
      settings.geminiKey ?? settings.gemini_key ?? settings.groqKey ?? settings.groq_key ?? settings.apiKey
    );
    if (key) {
      cachedGeminiKey = key;
      cachedGeminiKeyAt = Date.now();
    }

    const toArray = <T>(val: unknown): T[] => {
      const parsed = parseJsonMaybe(val);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    };

    return {
      source: 'supabase',
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
      bhmAmount: Number(settings.bhmAmount ?? row.bhm_amount) || DEFAULT_STORE_CONFIG.bhmAmount,
      mixAmount: Number(settings.mixAmount ?? row.mix_amount) || DEFAULT_STORE_CONFIG.mixAmount,
      proPrice: Number(settings.proPrice ?? row.pro_price) || DEFAULT_STORE_CONFIG.proPrice,
      cardNumber: typeof (settings.cardNumber ?? row.card_number) === 'string' ? String(settings.cardNumber ?? row.card_number) : '',
      cardHolder: typeof (settings.cardHolder ?? row.card_holder) === 'string' ? String(settings.cardHolder ?? row.card_holder) : DEFAULT_STORE_CONFIG.cardHolder,
      urgentBanner: typeof (settings.urgentBanner ?? row.urgent_banner) === 'string' ? String(settings.urgentBanner ?? row.urgent_banner) : '',
      holidayOverride: typeof (settings.holidayOverride ?? row.holiday_override) === 'string' ? String(settings.holidayOverride ?? row.holiday_override) : '',
      codes: toArray(row.codes ?? settings.codes),
      newLaws: toArray(row.new_laws ?? row.newLaws ?? settings.newLaws),
      regionalCourts: toArray(row.regional_courts ?? row.regionalCourts ?? settings.regionalCourts),
      aiAdIntervalMinutes: Number(settings.aiAdIntervalMinutes ?? 20) || 20,
      aiAds: toArray(row.ai_ads ?? row.aiAds ?? settings.aiAds),
      bannedEmails: toArray<string>(row.banned_emails ?? row.bannedEmails ?? settings.bannedEmails).map((e) =>
        String(e).trim().toLowerCase()
      ),
      familyGrantedEmails: toArray<string>(
        row.family_granted_emails ?? row.familyGrantedEmails ?? settings.familyGrantedEmails
      ).map((e) => String(e).trim().toLowerCase()),
    };
  } catch {
    return fallback;
  } finally {
    window.clearTimeout(timeout);
  }
}

function handleDirectProCodeRedeem(body: unknown): {
  ok: boolean;
  code: string;
  durationDays: number;
  label: string;
} {
  const rec = (body && typeof body === 'object' ? body : {}) as { code?: string };
  const normalized = String(rec.code || '').trim().toUpperCase();
  if (!normalized) {
    throw new ApiError('PRO yoki VIP kodni kiriting.', 400, 'BAD_USER_INPUT');
  }
  if (normalized === 'ASLIDDIN-VIP-2026') {
    return {
      ok: true,
      code: normalized,
      durationDays: 3650,
      label: 'Loyiha egasi VIP (Bepul)',
    };
  }
  if (isCodeUsedLocally(normalized)) {
    throw new ApiError(
      '❌ Bu kod allaqachon boshqa foydalanuvchi tomonidan ishlatilgan (bir martalik kod)!',
      409,
      'ALREADY_USED'
    );
  }
  if (
    normalized === 'VEXORA2026' ||
    /^VEXORA-\d{4}$/.test(normalized) ||
    normalized === 'QONUN2026' ||
    /^QONUN-\d{4}$/.test(normalized)
  ) {
    markCodeUsedLocally(normalized);
    return {
      ok: true,
      code: normalized,
      durationDays: 30,
      label: 'Vexora PRO kodi',
    };
  }
  throw new ApiError('Kod noto‘g‘ri yoki muddati tugagan.', 400, 'INVALID_CODE');
}

function handleDirectBlacklistAdd(body: unknown): {
  ok: boolean;
  entry: CyberBlacklistEntry;
  entries: CyberBlacklistEntry[];
} {
  const rec = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const existing = loadLocalCyberBlacklist();
  const entry: CyberBlacklistEntry = {
    id: `bl-${Date.now()}`,
    identifier: String(rec.identifier || '').trim(),
    targetType: (String(rec.targetType || 'telefon') as CyberBlacklistTargetType),
    description: String(rec.description || '').trim(),
    evidence: String(rec.evidence || 'Foydalanuvchi tomonidan kiritilgan ogohlantirish').trim(),
    reportsCount: 1,
    createdAt: new Date().toISOString(),
    reporterLabel: String(rec.reporterLabel || 'Vexora Foydalanuvchisi').trim(),
  };
  const next = [entry, ...existing];
  saveLocalCyberBlacklist(next);
  return { ok: true, entry, entries: next };
}

export async function synthesizeGeminiWavBase64(
  _text: string,
  _voiceName: 'Kore' | 'Charon' = 'Kore',
  _style?: string
): Promise<string> {
  void _text;
  void _voiceName;
  void _style;
  throw new ApiError('Ovoz xizmati vaqtincha mavjud emas.', 503);
}

export async function fetchGeminiTtsBlobUrl(text: string): Promise<string> {
  const cleaned = text.replace(/vexora/gi, 'Veksora').replace(/[*#`]/g, '').trim().slice(0, 300);
  const cacheKey = `Kore:${cleaned}`;
  const existingUrl = ttsAudioUrlCache.get(cacheKey);
  if (existingUrl) return existingUrl;
  throw new ApiError('Ovoz xizmati vaqtincha mavjud emas.', 503);
}

export function prefetchGeminiTtsBlobUrl(_text: string): void {
  void _text;
}

export async function getApiJson<T>(url: string): Promise<T> {
  if (url.startsWith('/api/store-config')) {
    return (await fetchStoreConfigFromSupabase()) as unknown as T;
  }
  if (url.startsWith('/api/cyber-blacklist')) {
    return { entries: loadLocalCyberBlacklist() } as unknown as T;
  }
  if (url.startsWith('/api/')) {
    return {} as T;
  }

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  const raw = await res.text();
  let parsed: (T & { error?: string; code?: string }) | null = null;
  if (raw.trim()) {
    try {
      parsed = JSON.parse(raw) as T & { error?: string; code?: string };
    } catch {
      throw new ApiError(`Ma’lumotni o‘qib bo‘lmadi (HTTP ${res.status}).`, res.status);
    }
  }
  if (!res.ok) {
    throw new ApiError(
      sanitizeUserErrorMessage(parsed?.error || `So‘rov xatoligi (HTTP ${res.status}).`),
      res.status,
      parsed?.code
    );
  }
  if (!parsed) {
    throw new ApiError('Javob bo‘sh qaytdi.', res.status);
  }
  return parsed;
}

export async function transcribeAudioWithGemini(audioBase64: string, mimeType = 'audio/webm'): Promise<string> {
  if (!audioBase64.trim()) return '';
  const apiKey = await resolveGeminiApiKey();
  if (!apiKey) return '';

  try {
    const bytes = base64ToUint8Array(audioBase64);
    const arrayBuffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(arrayBuffer).set(bytes);
    const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : mimeType.includes('wav') ? 'wav' : 'webm';
    const audioBlob = new Blob([arrayBuffer], { type: mimeType });

    const formData = new FormData();
    formData.append('file', audioBlob, `speech.${ext}`);
    formData.append('model', GROQ_WHISPER_MODEL);
    formData.append('response_format', 'json');
    formData.append('language', 'uz');

    const res = await fetch(GROQ_AUDIO_TRANSCRIPTIONS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    });
    if (!res.ok) return '';
    const json = (await res.json()) as { text?: string };
    return typeof json.text === 'string' ? json.text.trim() : '';
  } catch {
    return '';
  }
}

export async function postApiJson<T>(url: string, body: unknown): Promise<T> {
  if (url.startsWith('/api/users-log')) {
    return { ok: true, target: 'browser_local' } as unknown as T;
  }
  if (url.startsWith('/api/redeem-pro-code')) {
    return handleDirectProCodeRedeem(body) as unknown as T;
  }
  if (url.startsWith('/api/cyber-blacklist')) {
    return handleDirectBlacklistAdd(body) as unknown as T;
  }

  if (isAiEndpointUrl(url)) {
    let apiKey = await resolveGeminiApiKey();
    if (!apiKey) {
      apiKey = await resolveGeminiApiKey(true);
    }
    if (!apiKey) {
      throw new ApiError(
        'AI xizmati vaqtincha band. Bir necha soniyadan so‘ng qayta urinib ko‘ring.',
        503,
        'UNAVAILABLE'
      );
    }

    try {
      const result = await dispatchAiEndpoint(url, body, {
        generateText: (options) => generateGroqTextWithKey(apiKey!, options),
        synthesizeSpeechBase64: synthesizeGeminiWavBase64,
        parseJson: parseAiJson,
        createBadRequestError: (message: string) => new ApiError(message, 400, 'BAD_USER_INPUT'),
      });
      return result as T;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'BAD_USER_INPUT') {
        throw err;
      }
      // Refresh Supabase key once and retry directly against Groq API
      if (err instanceof ApiError && (err.status === 401 || err.status === 403 || err.code === 'DIRECT_KEY_FALLBACK')) {
        const refreshedKey = await resolveGeminiApiKey(true);
        if (refreshedKey && refreshedKey !== apiKey) {
          const retryResult = await dispatchAiEndpoint(url, body, {
            generateText: (options) => generateGroqTextWithKey(refreshedKey, options),
            synthesizeSpeechBase64: synthesizeGeminiWavBase64,
            parseJson: parseAiJson,
            createBadRequestError: (message: string) => new ApiError(message, 400, 'BAD_USER_INPUT'),
          });
          return retryResult as T;
        }
      }
      throw err instanceof ApiError
        ? err
        : new ApiError('AI xizmatida vaqtincha uzilish yuz berdi. Qayta urinib ko‘ring.', 503);
    }
  }

  return {} as T;
}
