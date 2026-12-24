// Pure browser direct API client:
// - Never calls /api/* endpoints.
// - Automatically fetches settings.geminiKey from Supabase qonun_store (id=eq.1)
//   using apikey: sb_publishable_NnKZy-zP44xzu4TbFF0YHg_STLhE and sends all AI requests
//   - When key starts with "AQ." (Vertex AI Express key format):
//     https://aiplatform.googleapis.com/v1/publishers/google/models/{model}:generateContent?key={apiKey}
//   - When key starts with "AIza" (Gemini Developer API key format):
//     https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent with header "x-goog-api-key": apiKey
// - Cycles automatically through gemini-2.5-flash -> gemini-2.5-flash-lite -> gemini-2.0-flash.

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

const GEMINI_REST_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const VERTEX_EXPRESS_REST_BASE = 'https://aiplatform.googleapis.com/v1/publishers/google/models';
const DEFAULT_SUPABASE_URL = 'https://xduxxxngzykrgvygcitg.supabase.co';
const DEFAULT_SUPABASE_API_KEY = 'sb_publishable_NnKZy-zP44xzu4TbFF0YHg_STLhE';
const PRIMARY_GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_MODEL_CHAIN = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;
const KEY_CACHE_TTL_MS = 60_000;

let cachedGeminiKey: string | null = null;
let cachedGeminiKeyAt = 0;
const modelCooldownUntil = new Map<string, number>();

const ttsWavBlobCache = new Map<string, Blob>();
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
    const key = cleanKeyString(s.geminiKey ?? s.gemini_key ?? s.apiKey);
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
      nestedSettings?.geminiKey ?? nestedSettings?.gemini_key ?? d.geminiKey ?? d.gemini_key
    );
    if (key) return key;
  }

  return cleanKeyString(rec.geminiKey ?? rec.gemini_key);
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

function parseGeminiRestError(status: number, rawBody: string): ApiError {
  let upstreamMsg = '';
  try {
    const parsed = JSON.parse(rawBody) as { error?: { message?: string; status?: string } };
    upstreamMsg = parsed?.error?.message || parsed?.error?.status || '';
  } catch {
    upstreamMsg = rawBody.slice(0, 200);
  }

  if (
    upstreamMsg.includes('API_KEY_INVALID') ||
    upstreamMsg.includes('PERMISSION_DENIED') ||
    status === 401 ||
    status === 403
  ) {
    clearCachedGeminiKey();
    return new ApiError(
      'AI xizmati bilan ulanish yangilanmoqda. Qayta urinib ko‘ring.',
      status,
      'DIRECT_KEY_FALLBACK'
    );
  }
  if (status === 429 || upstreamMsg.includes('RESOURCE_EXHAUSTED')) {
    return new ApiError(
      'So‘rovlar limiti vaqtincha to‘ldi. Bir necha soniyadan so‘ng qayta urinib ko‘ring.',
      429,
      'RESOURCE_EXHAUSTED'
    );
  }
  if (status === 503 || upstreamMsg.includes('UNAVAILABLE') || upstreamMsg.toLowerCase().includes('high demand')) {
    return new ApiError(
      'AI xizmati hozir yuklama ostida. Bir necha soniyadan so‘ng qayta urinib ko‘ring.',
      503,
      'UNAVAILABLE'
    );
  }
  return new ApiError(
    sanitizeUserErrorMessage(upstreamMsg) || 'AI xizmatida vaqtincha uzilish yuz berdi. Qayta urinib ko‘ring.',
    status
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
    throw new ApiError('AI javobini tahlil qilishda xatolik yuz berdi. Qayta urinib ko‘ring.', 500);
  }
}

function buildGeminiRequestTarget(apiKey: string, model: string): {
  endpoint: string;
  headers: Record<string, string>;
} {
  const baseHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  // Vertex AI Express keys start with "AQ."
  if (apiKey.startsWith('AQ.')) {
    return {
      endpoint: `${VERTEX_EXPRESS_REST_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      headers: baseHeaders,
    };
  }

  // Standard Gemini Developer API keys (AIza...)
  return {
    endpoint: `${GEMINI_REST_BASE}/${encodeURIComponent(model)}:generateContent`,
    headers: {
      ...baseHeaders,
      'x-goog-api-key': apiKey,
    },
  };
}

async function callSingleGeminiModel(
  apiKey: string,
  model: string,
  options: GeminiGenerateOptions,
  timeoutMs = 30000
): Promise<string> {
  const { endpoint, headers } = buildGeminiRequestTarget(apiKey, model);

  const generationConfig: Record<string, unknown> = {};
  if (options.maxOutputTokens) {
    generationConfig.maxOutputTokens = options.maxOutputTokens;
  }
  if (options.responseMimeType) {
    generationConfig.responseMimeType = options.responseMimeType;
  }
  if (options.responseSchema) {
    generationConfig.responseSchema = options.responseSchema;
  }

  const requestBody: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: options.parts,
      },
    ],
  };

  if (options.systemInstruction) {
    requestBody.systemInstruction = {
      parts: [{ text: options.systemInstruction }],
    };
  }
  if (Object.keys(generationConfig).length > 0) {
    requestBody.generationConfig = generationConfig;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    const raw = await res.text();
    if (!res.ok) {
      throw parseGeminiRestError(res.status, raw);
    }

    const parsed = JSON.parse(raw) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const parts = parsed.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return '';
    return parts
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('')
      .trim();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('AI javobi kutish vaqti tugadi. Qayta urinib ko‘ring.', 503, 'TIMEOUT');
    }
    throw new ApiError(
      sanitizeUserErrorMessage(err instanceof Error ? err.message : 'AI xizmati bilan aloqada tarmoq xatoligi yuz berdi.'),
      500
    );
  } finally {
    window.clearTimeout(timer);
  }
}

async function generateGeminiTextWithKey(apiKey: string, options: GeminiGenerateOptions): Promise<string> {
  const now = Date.now();
  const readyModels = GEMINI_MODEL_CHAIN.filter((m) => now >= (modelCooldownUntil.get(m) || 0));
  const cooledModels = GEMINI_MODEL_CHAIN.filter((m) => now < (modelCooldownUntil.get(m) || 0));
  const modelsToTry = [...readyModels, ...cooledModels];

  let lastError: unknown = null;

  for (const model of modelsToTry) {
    try {
      const responseText = await callSingleGeminiModel(
        apiKey,
        model,
        {
          ...options,
          model,
          fallbackModel: undefined,
        },
        22000
      );
      if (responseText && responseText.trim()) {
        modelCooldownUntil.delete(model);
        return responseText;
      }
      lastError = new ApiError('AI javobi bo‘sh qaytdi. Qayta urinib ko‘ring.', 500);
    } catch (err) {
      lastError = err;
      const status = err instanceof ApiError ? err.status : 500;
      const code = err instanceof ApiError ? err.code : undefined;

      // Key invalid / permission denied: stop retrying models so caller refreshes key / falls back
      if (status === 401 || status === 403 || code === 'DIRECT_KEY_FALLBACK') {
        throw err;
      }

      // Briefly cool down busy/unavailable/not-found models so the next request jumps immediately
      if (
        status === 404 ||
        status === 429 ||
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        code === 'TIMEOUT' ||
        code === 'RESOURCE_EXHAUSTED' ||
        code === 'UNAVAILABLE'
      ) {
        const cooldownMs = status === 404 ? 300_000 : status === 429 ? 45_000 : 25_000;
        modelCooldownUntil.set(model, Date.now() + cooldownMs);
        continue;
      }

      // For any other unexpected network/API error, still try the remaining models
      continue;
    }
  }

  if (lastError instanceof ApiError) {
    throw lastError;
  }
  throw new ApiError('AI xizmatida vaqtincha uzilish yuz berdi. Qayta urinib ko‘ring.', 503);
}

function base64ToUint8Array(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function pcmBase64ToWavBytes(rawB64: string): Uint8Array {
  const rawBytes = base64ToUint8Array(rawB64);
  const isRiff =
    rawBytes.length > 44 &&
    rawBytes[0] === 0x52 &&
    rawBytes[1] === 0x49 &&
    rawBytes[2] === 0x46 &&
    rawBytes[3] === 0x46;
  const pcmBytes = isRiff ? rawBytes.subarray(44) : rawBytes;

  const wavBytes = new Uint8Array(44 + pcmBytes.length);
  const view = new DataView(wavBytes.buffer);

  // "RIFF"
  view.setUint8(0, 0x52);
  view.setUint8(1, 0x49);
  view.setUint8(2, 0x46);
  view.setUint8(3, 0x46);
  view.setUint32(4, Math.min(0xffffffff, 36 + pcmBytes.length), true);
  // "WAVE"
  view.setUint8(8, 0x57);
  view.setUint8(9, 0x41);
  view.setUint8(10, 0x56);
  view.setUint8(11, 0x45);
  // "fmt "
  view.setUint8(12, 0x66);
  view.setUint8(13, 0x6d);
  view.setUint8(14, 0x74);
  view.setUint8(15, 0x20);
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, 1, true); // NumChannels = 1 (mono)
  view.setUint32(24, 24000, true); // SampleRate = 24kHz
  view.setUint32(28, 48000, true); // ByteRate = 24000 * 1 * 2
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  // "data"
  view.setUint8(36, 0x64);
  view.setUint8(37, 0x61);
  view.setUint8(38, 0x74);
  view.setUint8(39, 0x61);
  view.setUint32(40, Math.min(0xffffffff, pcmBytes.length), true);

  wavBytes.set(pcmBytes, 44);
  return wavBytes;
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
    const key = cleanKeyString(settings.geminiKey ?? settings.gemini_key ?? settings.apiKey);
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

async function synthesizeGeminiWavBlob(
  text: string,
  voiceName: 'Kore' | 'Charon' = 'Kore',
  _style = 'Natural 1.0x normal speaking pace, clear and calm native Uzbek announcer reading aloud smoothly without speeding up'
): Promise<Blob> {
  void _style;
  const cleaned = text.replace(/vexora/gi, 'Veksora').replace(/[*#`]/g, '').trim().slice(0, 1200);
  if (!cleaned) {
    throw new ApiError('O‘qish uchun matn kiritilmadi.', 400);
  }

  const cacheKey = `${voiceName}:${cleaned}`;
  const cachedBlob = ttsWavBlobCache.get(cacheKey);
  if (cachedBlob) return cachedBlob;

  const apiKey = await resolveGeminiApiKey();

  if (apiKey) {
    const modelsToTry = ['gemini-2.5-flash-preview-tts'] as const;

    for (const model of modelsToTry) {
      try {
        const { endpoint, headers } = buildGeminiRequestTarget(apiKey, model);
        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: cleaned }],
              },
            ],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
            },
          }),
        });

        const raw = await res.text();
        if (!res.ok) {
          throw parseGeminiRestError(res.status, raw);
        }

        const json = JSON.parse(raw) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{ inlineData?: { data?: string } }>;
            };
          }>;
        };
        const rawAudioB64 = json.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (rawAudioB64) {
          const wavBytes = pcmBase64ToWavBytes(rawAudioB64);
          const wavArrayBuffer = new ArrayBuffer(wavBytes.byteLength);
          new Uint8Array(wavArrayBuffer).set(wavBytes);
          const blob = new Blob([wavArrayBuffer], { type: 'audio/wav' });
          if (ttsWavBlobCache.size >= 120) {
            const oldestKey = ttsWavBlobCache.keys().next().value;
            if (oldestKey) {
              ttsWavBlobCache.delete(oldestKey);
              const oldUrl = ttsAudioUrlCache.get(oldestKey);
              if (oldUrl) {
                URL.revokeObjectURL(oldUrl);
                ttsAudioUrlCache.delete(oldestKey);
              }
            }
          }
          ttsWavBlobCache.set(cacheKey, blob);
          return blob;
        }
      } catch {
        // Fall through to backend TTS if browser key failed
      }
    }
  }

  throw new ApiError('Ovoz xizmati vaqtincha mavjud emas.', 503);
}

export async function synthesizeGeminiWavBase64(
  text: string,
  voiceName: 'Kore' | 'Charon' = 'Kore',
  style?: string
): Promise<string> {
  const blob = await synthesizeGeminiWavBlob(text, voiceName, style);
  const buf = new Uint8Array(await blob.arrayBuffer());
  return uint8ArrayToBase64(buf);
}

export async function fetchGeminiTtsBlobUrl(text: string): Promise<string> {
  const cleaned = text.replace(/vexora/gi, 'Veksora').replace(/[*#`]/g, '').trim().slice(0, 300);
  const cacheKey = `Kore:${cleaned}`;
  const existingUrl = ttsAudioUrlCache.get(cacheKey);
  if (existingUrl) return existingUrl;

  const blob = await synthesizeGeminiWavBlob(cleaned, 'Kore');
  const url = URL.createObjectURL(blob);
  ttsAudioUrlCache.set(cacheKey, url);
  return url;
}

export function prefetchGeminiTtsBlobUrl(text: string): void {
  if (!text.trim()) return;
  void fetchGeminiTtsBlobUrl(text).catch(() => {
    // Ignore background prefetch errors
  });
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
    const text = await generateGeminiTextWithKey(apiKey, {
      model: PRIMARY_GEMINI_MODEL,
      systemInstruction:
        'Foydalanuvchining ovozli xabarini aniq o‘zbek (lotin) tilidagi matnga aylantirib faqat matnning o‘zini qaytaring.',
      parts: [
        {
          inlineData: {
            mimeType,
            data: audioBase64,
          },
        },
        { text: 'Ushbu audiodagi nutqni so‘zma-so‘z matnga yozing.' },
      ],
    });
    return text.trim();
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
        generateText: (options) => generateGeminiTextWithKey(apiKey!, options),
        synthesizeSpeechBase64: synthesizeGeminiWavBase64,
        parseJson: parseAiJson,
        createBadRequestError: (message: string) => new ApiError(message, 400, 'BAD_USER_INPUT'),
      });
      return result as T;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'BAD_USER_INPUT') {
        throw err;
      }
      // Refresh Supabase key once and retry directly against Google Gemini REST API
      if (err instanceof ApiError && (err.status === 401 || err.status === 403 || err.code === 'DIRECT_KEY_FALLBACK')) {
        const refreshedKey = await resolveGeminiApiKey(true);
        if (refreshedKey && refreshedKey !== apiKey) {
          const retryResult = await dispatchAiEndpoint(url, body, {
            generateText: (options) => generateGeminiTextWithKey(refreshedKey, options),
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
