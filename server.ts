import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared Gemini client with required User-Agent telemetry header
const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY muhit o‘zgaruvchisi topilmadi. Settings > Secrets bo‘limidan kalitni tekshiring.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

// Dedicated v1beta client for Gemini 3.8 TTS (module-scoped singleton)
let cachedTtsClient: GoogleGenAI | null = null;
const getTtsAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY muhit o‘zgaruvchisi topilmadi.');
  }
  if (!cachedTtsClient) {
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsClient;
};

const ttsWavCache = new Map<string, Buffer>();

function createWavHeader(dataLength: number): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(Math.min(0xffffffff, 36 + dataLength), 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(24000, 24); // 24kHz
  header.writeUInt32LE(48000, 28); // byteRate
  header.writeUInt16LE(2, 32); // blockAlign
  header.writeUInt16LE(16, 34); // bitsPerSample
  header.write('data', 36);
  header.writeUInt32LE(Math.min(0xffffffff, dataLength), 40);
  return header;
}

function extractPcmPayload(chunkBuf: Buffer): Buffer {
  if (chunkBuf.length > 44 && chunkBuf.slice(0, 4).toString('ascii') === 'RIFF') {
    return chunkBuf.slice(44);
  }
  return chunkBuf;
}

function buildTtsRequestParams(
  model: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts',
  text: string,
  voiceName: 'Kore' | 'Charon',
  style: string
) {
  return {
    model,
    contents: [
      {
        role: 'user',
        parts: [{ text, speechMetadata: { style } }],
      },
    ],
    config: {
      responseModalities: ['AUDIO'] as string[],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
    },
  };
}

async function synthesizeUzbekAudio(
  text: string,
  voiceName: 'Kore' | 'Charon' = 'Kore',
  style = 'Clear, natural 1.0x native Uzbek announcer reading Uzbek words with pure Uzbek pronunciation without rushing'
): Promise<string> {
  const cacheKey = `${voiceName}:${text}`;
  const cached = ttsWavCache.get(cacheKey);
  if (cached) return cached.toString('base64');

  const ttsAi = getTtsAiClient();
  const modelsToTry = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'] as const;
  let lastErr: unknown = null;

  for (const model of modelsToTry) {
    try {
      const ttsResp = await ttsAi.models.generateContent(buildTtsRequestParams(model, text, voiceName, style));
      const rawB64 = ttsResp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? null;
      if (rawB64) {
        const rawBuf = Buffer.from(rawB64, 'base64');
        const pcmBuf = extractPcmPayload(rawBuf);
        const wavBuf = Buffer.concat([createWavHeader(pcmBuf.length), pcmBuf]);
        if (ttsWavCache.size >= 120) {
          const oldestKey = ttsWavCache.keys().next().value;
          if (oldestKey) ttsWavCache.delete(oldestKey);
        }
        ttsWavCache.set(cacheKey, wavBuf);
        return wavBuf.toString('base64');
      }
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error('Ovoz yaratib bo‘lmadi.');
}

export interface StoreLawItem {
  id: string;
  title: string;
  date: string;
  article: string;
  summary: string;
}

export interface RegionalCourt {
  id: string;
  region: string;
  name: string;
  address: string;
  phone: string;
}

export interface AiAdItem {
  id: string;
  title: string;
  subtitle: string;
  videoUrl: string;
  ctaText: string;
  ctaHref: string;
}

export interface StoreCodeItem {
  id: string;
  title: string;
  article: string;
  description: string;
}

export interface StoreConfig {
  source: 'supabase' | 'default';
  updatedAt: string;
  bhmAmount: number;
  mixAmount: number;
  proPrice: number;
  cardNumber: string;
  cardHolder: string;
  urgentBanner: string;
  holidayOverride: string;
  codes: StoreCodeItem[];
  newLaws: StoreLawItem[];
  regionalCourts: RegionalCourt[];
  aiAdIntervalMinutes: number;
  aiAds: AiAdItem[];
  bannedEmails: string[];
  familyGrantedEmails: string[];
}

const DEFAULT_STORE_CONFIG: StoreConfig = {
  source: 'default',
  updatedAt: new Date().toISOString(),
  bhmAmount: 412000,
  mixAmount: 669000,
  proPrice: 49000,
  cardNumber: '',
  cardHolder: 'Vexora Rasmiy',
  urgentBanner: '',
  holidayOverride: '',
  codes: [
    {
      id: 'code-fk-985',
      title: 'Fuqarolik kodeksi 985-modda',
      article: 'FK 985-modda',
      description: 'Zarar yetkazishda ayb bo‘lmasa (masalan, do‘konda o‘tish joyi torligi sabab tasodifan tovar sinsa), fuqaro javobgarlikdan ozod etiladi.',
    },
    {
      id: 'code-mjtk-332',
      title: 'Ma’muriy javobgarlik to‘g‘risidagi kodeks',
      article: 'MJtK 332-1-modda',
      description: 'Jarima qarori topshirilgan kundan 15 kun ichida to‘langanda 50%, 30 kun ichida 30% chegirma qo‘llaniladi.',
    },
  ],
  aiAdIntervalMinutes: 20,
  newLaws: [
    {
      id: 'law-1',
      title: 'Mehnat kodeksiga masofaviy ish va elektron shartnoma bo‘yicha qo‘shimchalar',
      date: '2026-11-15',
      article: 'Mehnat kodeksi 452–460-moddalar',
      summary: 'Ish beruvchi bilan xodim o‘rtasidagi elektron mehnat shartnomalari qog‘oz shartnoma bilan teng yuridik kuchga ega.',
    },
    {
      id: 'law-2',
      title: 'Yo‘l harakati qoidabuzarliklari bo‘yicha jarima ballari va chegirma tartibi',
      date: '2026-10-01',
      article: 'MJtK 332-1-modda',
      summary: 'Jarima solish to‘g‘risidagi qaror topshirilgan kundan boshlab 15 kun ichida to‘langanda 50%, 30 kun ichida 30% chegirma qo‘llaniladi.',
    },
    {
      id: 'law-3',
      title: 'Iste’molchilar huquqlarini himoya qilish va onlayn xaridlarni qaytarish',
      date: '2026-09-12',
      article: 'Iste’molchilar to‘g‘risidagi qonun 18-modda',
      summary: 'Sifatsiz yoki tavsifga mos kelmagan tovarni 10 kun ichida qaytarish va to‘liq pulni talab qilish huquqi kafolatlangan.',
    },
  ],
  regionalCourts: [
    { id: 'tashkent-city', region: 'Toshkent shahri', name: 'Fuqarolik ishlari bo‘yicha Mirobod tumanlararo sudi', address: 'Toshkent sh., Amir Temur shoh ko‘chasi, 42', phone: '+998 71 233-45-10' },
    { id: 'tashkent-vil', region: 'Toshkent viloyati', name: 'Fuqarolik ishlari bo‘yicha Nurafshon tumanlararo sudi', address: 'Nurafshon sh., Toshkent yo‘li ko‘chasi, 18', phone: '+998 70 762-14-22' },
    { id: 'samarkand', region: 'Samarqand viloyati', name: 'Fuqarolik ishlari bo‘yicha Samarqand shahar sudi', address: 'Samarqand sh., Bo‘stonsaroy ko‘chasi, 12', phone: '+998 66 233-19-08' },
    { id: 'bukhara', region: 'Buxoro viloyati', name: 'Fuqarolik ishlari bo‘yicha Buxoro tumanlararo sudi', address: 'Buxoro sh., I. Mo‘minov ko‘chasi, 7', phone: '+998 65 224-11-30' },
    { id: 'andijan', region: 'Andijon viloyati', name: 'Fuqarolik ishlari bo‘yicha Andijon tumanlararo sudi', address: 'Andijon sh., Bobur shoh ko‘chasi, 54', phone: '+998 74 223-41-19' },
    { id: 'fergana', region: 'Farg‘ona viloyati', name: 'Fuqarolik ishlari bo‘yicha Farg‘ona tumanlararo sudi', address: 'Farg‘ona sh., Al-Farg‘oniy ko‘chasi, 21', phone: '+998 73 244-09-12' },
    { id: 'namangan', region: 'Namangan viloyati', name: 'Fuqarolik ishlari bo‘yicha Namangan tumanlararo sudi', address: 'Namangan sh., Uychi ko‘chasi, 31', phone: '+998 69 227-16-40' },
    { id: 'kashkadarya', region: 'Qashqadaryo viloyati', name: 'Fuqarolik ishlari bo‘yicha Qarshi tumanlararo sudi', address: 'Qarshi sh., Mustaqillik ko‘chasi, 15', phone: '+998 75 221-18-05' },
    { id: 'surkhandarya', region: 'Surxondaryo viloyati', name: 'Fuqarolik ishlari bo‘yicha Termiz tumanlararo sudi', address: 'Termiz sh., At-Termiziy ko‘chasi, 9', phone: '+998 76 223-32-11' },
    { id: 'khorezm', region: 'Xorazm viloyati', name: 'Fuqarolik ishlari bo‘yicha Urganch tumanlararo sudi', address: 'Urganch sh., Al-Xorazmiy ko‘chasi, 27', phone: '+998 62 224-52-09' },
    { id: 'navoi', region: 'Navoiy viloyati', name: 'Fuqarolik ishlari bo‘yicha Navoiy shahar sudi', address: 'Navoiy sh., Navoiy ko‘chasi, 14', phone: '+998 79 223-44-18' },
    { id: 'jizzakh', region: 'Jizzax viloyati', name: 'Fuqarolik ishlari bo‘yicha Jizzax tumanlararo sudi', address: 'Jizzax sh., Sh. Rashidov ko‘chasi, 19', phone: '+998 72 226-10-44' },
    { id: 'syrdarya', region: 'Sirdaryo viloyati', name: 'Fuqarolik ishlari bo‘yicha Guliston tumanlararo sudi', address: 'Guliston sh., O‘zbekiston shoh ko‘chasi, 6', phone: '+998 67 225-17-20' },
    { id: 'karakalpakstan', region: 'Qoraqalpog‘iston Respublikasi', name: 'Fuqarolik ishlari bo‘yicha Nukus tumanlararo sudi', address: 'Nukus sh., Do‘stlik guzari, 11', phone: '+998 61 222-39-14' },
  ],
  aiAds: [
    {
      id: 'ad-1',
      title: 'Vexora PRO: Ovozli Sudya va Kiber-Detektiv',
      subtitle: 'Jonli ovozli huquqiy suhbat, 15 xil rasmiy hujjat shabloni, soxta chek/deepfake radari va 24/7 SOS himoya.',
      videoUrl: '',
      ctaText: 'Vexora PRO ni faollashtirish',
      ctaHref: '#pro',
    },
    {
      id: 'ad-2',
      title: 'Vexora rasmiy Telegram kanaliga qo‘shiling',
      subtitle: 'Har kuni yangi qonunlar tahlili, kiber-himoya ogohlantirishlari va tayyor maslahatlar.',
      videoUrl: '',
      ctaText: '@Vexorarasmiykanal ga o‘tish',
      ctaHref: 'https://t.me/Vexorarasmiykanal',
    },
  ],
  bannedEmails: [],
  familyGrantedEmails: [],
};

// Local fallback store log when external Supabase is not configured
const localUsersLog: Array<Record<string, unknown>> = [];

// Persistent single-use PRO code tracker (synced with Supabase qonun_store id=1)
const USED_CODES_FILE = path.join(os.tmpdir(), 'vexora_used_single_codes.json');
function loadUsedCodesFromDisk(): Set<string> {
  try {
    if (fs.existsSync(USED_CODES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(USED_CODES_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        return new Set(parsed.map((c) => String(c).trim().toUpperCase()).filter(Boolean));
      }
    }
  } catch {
    // ignore disk read errors
  }
  return new Set<string>();
}
const usedSingleUseCodes = loadUsedCodesFromDisk();
function persistUsedCodeToDisk(code: string) {
  usedSingleUseCodes.add(code);
  try {
    fs.writeFileSync(USED_CODES_FILE, JSON.stringify(Array.from(usedSingleUseCodes)), 'utf8');
  } catch {
    // ignore disk write errors
  }
}

interface ServerCyberBlacklistEntry {
  id: string;
  identifier: string;
  targetType: 'telefon' | 'karta' | 'telegram' | 'havola';
  description: string;
  evidence: string;
  reportsCount: number;
  createdAt: string;
  reporterLabel?: string;
}

const localCyberBlacklist: ServerCyberBlacklistEntry[] = [
  {
    id: 'seed-phish-1',
    identifier: 'https://my-gov-uz.click',
    targetType: 'havola',
    description: 'Rasmiy my.gov.uz portalini nusxalovchi soxta kompensatsiya va SMS-kod o‘g‘irlovchi fishing domeni.',
    evidence: 'Rasmiy davlat sayti faqat .uz zonasida (my.gov.uz) ishlaydi; .click domeni soxta.',
    reportsCount: 18,
    createdAt: '2026-12-10T09:30:00.000Z',
    reporterLabel: 'Vexora Kiber-Monitoring',
  },
  {
    id: 'seed-phish-2',
    identifier: '@tez_yutuq_admin_bot',
    targetType: 'telegram',
    description: '«Yutuq chiqdi, komissiya uchun kartaga oldindan pul tashlang» mazmunidagi soxta Telegram bot namunasi.',
    evidence: 'Oldindan komissiya yoki karta CVV/SMS-kod so‘rash firibgarlik belgisi (JK 168-modda).',
    reportsCount: 12,
    createdAt: '2026-12-12T14:15:00.000Z',
    reporterLabel: 'Vexora Kiber-Monitoring',
  },
  {
    id: 'seed-phish-3',
    identifier: 'https://uzcard-bonus-2026.xyz',
    targetType: 'havola',
    description: 'Karta ma’lumotlari va tasdiqlash kodini qo‘lga kiritishga qaratilgan soxta aksiya sahifasi.',
    evidence: 'Shubhali .xyz domeni va karta raqami bilan SMS-kod kiritish shakli.',
    reportsCount: 9,
    createdAt: '2026-12-14T11:00:00.000Z',
    reporterLabel: 'Vexora Kiber-Monitoring',
  },
];

// In-memory store for 1-month PRO codes issued after verified receipt upload
const issuedReceiptCodes = new Map<string, { durationDays: number; createdAt: string }>();

const OWNER_VIP_CODE = 'ASLIDDIN-VIP-2026';

function parseJsonSafe<T>(value: unknown, fallback: T): T {
  let current: unknown = value;
  for (let depth = 0; depth < 2; depth++) {
    if (Array.isArray(current) || (current && typeof current === 'object')) {
      return current as T;
    }
    if (typeof current === 'string' && current.trim()) {
      try {
        current = JSON.parse(current);
      } catch {
        return fallback;
      }
    } else {
      break;
    }
  }
  return Array.isArray(current) || (current && typeof current === 'object') ? (current as T) : fallback;
}

function getSupabaseCreds() {
  const rawUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const cleanUrl = rawUrl.trim().replace(/\/+$/, '');
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  return { supabaseUrl: cleanUrl, supabaseKey };
}

function normalizeRegions(rawRegions: unknown): RegionalCourt[] {
  const parsed = parseJsonSafe<unknown[]>(rawRegions, []);
  if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_STORE_CONFIG.regionalCourts;

  const mapped: RegionalCourt[] = parsed
    .map((item, idx) => {
      if (typeof item === 'string') {
        return {
          id: `region-${idx}`,
          region: item,
          name: `${item} fuqarolik ishlari sudi`,
          address: `${item} markaziy sud binosi`,
          phone: '1008',
        };
      }
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        return {
          id: String(obj.id || `region-${idx}`),
          region: String(obj.region || obj.viloyat || obj.name || `Hudud ${idx + 1}`),
          name: String(obj.name || obj.court || obj.sud || `${obj.region || 'Hududiy'} sudi`),
          address: String(obj.address || obj.manzil || ''),
          phone: String(obj.phone || obj.telefon || ''),
        };
      }
      return null;
    })
    .filter((v): v is RegionalCourt => v !== null);

  return mapped.length > 0 ? mapped : DEFAULT_STORE_CONFIG.regionalCourts;
}

function extractLegalCodeItems(rawCodes: unknown): StoreCodeItem[] {
  const parsed = parseJsonSafe<unknown[]>(rawCodes, []);
  if (!Array.isArray(parsed)) return DEFAULT_STORE_CONFIG.codes;
  const legalItems = parsed
    .filter((item): item is Record<string, unknown> => {
      if (!item || typeof item !== 'object') return false;
      const obj = item as Record<string, unknown>;
      // Never expose admin promo/PRO code objects in public store-config
      if ('code' in obj || 'promo_code' in obj || 'vip_code' in obj) return false;
      return Boolean(obj.title && obj.article && obj.description);
    })
    .map((obj, idx) => ({
      id: String(obj.id || `code-${idx}`),
      title: String(obj.title),
      article: String(obj.article),
      description: String(obj.description),
    }));
  return legalItems.length > 0 ? legalItems : DEFAULT_STORE_CONFIG.codes;
}

interface AdminPromoCode {
  code: string;
  durationDays: number;
  label: string;
}

function parsePromoDurationDays(obj: Record<string, unknown>): number {
  const rawDays = Number(obj.days ?? obj.durationDays ?? obj.duration_days ?? obj.duration ?? obj.kun);
  if (Number.isFinite(rawDays) && rawDays > 0) return rawDays;

  const rawMonths = Number(obj.months ?? obj.oy ?? obj.durationMonths);
  if (Number.isFinite(rawMonths) && rawMonths > 0) return Math.round(rawMonths * 30);

  const periodStr = String(obj.muddat ?? obj.period ?? obj.plan ?? obj.type ?? '').toLowerCase();
  if (periodStr.includes('yil') || periodStr.includes('year')) return 365;
  if (periodStr.includes('hafta') || periodStr.includes('week')) return 7;
  if (periodStr.includes('6 oy')) return 180;
  if (periodStr.includes('3 oy')) return 90;
  return 30;
}

function isPromoObjectActive(obj: Record<string, unknown>): boolean {
  if (obj.active === false || obj.active === 'false' || obj.isActive === false || obj.enabled === false) return false;
  if (obj.used === true || obj.isUsed === true || obj.is_used === true) return false;
  const status = String(obj.status ?? '').trim().toLowerCase();
  if (status && ['inactive', 'disabled', 'used', 'expired', 'bekor', 'ishlatilgan'].includes(status)) {
    return false;
  }
  const exp = obj.expiresAt ?? obj.expires_at ?? obj.validUntil;
  if (typeof exp === 'string' && exp.trim()) {
    const expTime = Date.parse(exp);
    if (!Number.isNaN(expTime) && expTime < Date.now()) return false;
  }
  return true;
}

function collectPromoCodesFromSource(source: unknown, target: Map<string, AdminPromoCode>) {
  if (!source) return;
  if (typeof source === 'string') {
    const trimmed = source.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('[') || trimmed.startsWith('{') || trimmed.startsWith('"')) {
      const parsed = parseJsonSafe<unknown>(trimmed, null);
      if (parsed !== null) {
        collectPromoCodesFromSource(parsed, target);
        return;
      }
    }
    trimmed
      .split(/[\n,;]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .forEach((code) => {
        target.set(code, { code, durationDays: 30, label: 'Admin PRO kodi' });
      });
    return;
  }
  if (Array.isArray(source)) {
    for (const item of source) {
      if (typeof item === 'string') {
        const norm = item.trim().toUpperCase();
        if (norm) target.set(norm, { code: norm, durationDays: 30, label: 'Admin PRO kodi' });
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        // Skip legal article entries (title + article + description without any code key)
        const rawCode =
          obj.code ??
          obj.promo_code ??
          obj.promoCode ??
          obj.pro_code ??
          obj.proCode ??
          obj.vip_code ??
          obj.vipCode ??
          obj.kod ??
          obj.key ??
          obj.token ??
          obj.value;
        if (rawCode && typeof rawCode !== 'object') {
          if (isPromoObjectActive(obj)) {
            const norm = String(rawCode).trim().toUpperCase();
            if (norm) {
              target.set(norm, {
                code: norm,
                durationDays: parsePromoDurationDays(obj),
                label: String(obj.label || obj.note || obj.title || 'Admin PRO kodi'),
              });
            }
          }
        }
      }
    }
    return;
  }
  if (typeof source === 'object') {
    const obj = source as Record<string, unknown>;
    const nestedArray = obj.codes ?? obj.proCodes ?? obj.promoCodes ?? obj.items ?? obj.list;
    if (nestedArray !== undefined) {
      collectPromoCodesFromSource(nestedArray, target);
      return;
    }
    // Single promo code object or key-value map { "KOD1": true | { days: 30, active: true } }
    const directCode = obj.code ?? obj.promo_code ?? obj.pro_code ?? obj.vip_code ?? obj.kod;
    if (directCode && typeof directCode !== 'object') {
      if (isPromoObjectActive(obj)) {
        const norm = String(directCode).trim().toUpperCase();
        if (norm) {
          target.set(norm, {
            code: norm,
            durationDays: parsePromoDurationDays(obj),
            label: String(obj.label || obj.note || 'Admin PRO kodi'),
          });
        }
      }
      return;
    }
    for (const [k, v] of Object.entries(obj)) {
      const normKey = k.trim().toUpperCase();
      if (!normKey) continue;
      if (v === true || typeof v === 'string' || typeof v === 'number') {
        const days = typeof v === 'number' && v > 0 ? v : 30;
        target.set(normKey, { code: normKey, durationDays: days, label: 'Admin PRO kodi' });
      } else if (v && typeof v === 'object' && isPromoObjectActive(v as Record<string, unknown>)) {
        const vObj = v as Record<string, unknown>;
        target.set(normKey, {
          code: normKey,
          durationDays: parsePromoDurationDays(vObj),
          label: String(vObj.label || vObj.note || 'Admin PRO kodi'),
        });
      }
    }
  }
}

async function fetchExternalSupabaseRow(): Promise<Record<string, unknown> | null> {
  const { supabaseUrl, supabaseKey } = getSupabaseCreds();
  if (!supabaseUrl || !supabaseKey) return null;

  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    Accept: 'application/json',
  };

  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/qonun_store?id=eq.1&select=*`, {
      headers,
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const rows = (await res.json()) as Record<string, unknown>[];
      if (Array.isArray(rows) && rows.length > 0) return rows[0];
    }

    // Fallback: if row exists with another id, read first row from qonun_store
    const fallbackRes = await fetch(`${supabaseUrl}/rest/v1/qonun_store?select=*&limit=1`, {
      headers,
      signal: AbortSignal.timeout(4500),
    });
    if (!fallbackRes.ok) return null;
    const fallbackRows = (await fallbackRes.json()) as Record<string, unknown>[];
    return Array.isArray(fallbackRows) && fallbackRows.length > 0 ? fallbackRows[0] : null;
  } catch {
    return null;
  }
}

async function appendUsersLog(entry: {
  email?: string;
  name?: string;
  action?: string;
  familyEmails?: string[];
  details?: string;
}): Promise<'supabase' | 'local' | 'local_fallback'> {
  const normalizedEntry = {
    email: (entry.email || '').trim().toLowerCase(),
    name: (entry.name || '').trim(),
    action: entry.action || 'login',
    familyEmails: Array.isArray(entry.familyEmails)
      ? entry.familyEmails.map((e) => e.trim().toLowerCase()).filter(Boolean)
      : [],
    details: entry.details || '',
    timestamp: new Date().toISOString(),
  };

  localUsersLog.unshift(normalizedEntry);
  if (localUsersLog.length > 200) localUsersLog.length = 200;

  const { supabaseUrl, supabaseKey } = getSupabaseCreds();
  if (!supabaseUrl || !supabaseKey) return 'local';

  try {
    const getRes = await fetch(`${supabaseUrl}/rest/v1/qonun_store?id=eq.1&select=users_log`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(4000),
    });

    if (getRes.ok) {
      const rows = (await getRes.json()) as Array<{ users_log?: unknown }>;
      if (Array.isArray(rows) && rows.length > 0) {
        const existing = parseJsonSafe<Array<Record<string, unknown>>>(rows[0].users_log, []);
        const nextLog = [normalizedEntry, ...(Array.isArray(existing) ? existing : [])].slice(0, 500);
        await fetch(`${supabaseUrl}/rest/v1/qonun_store?id=eq.1`, {
          method: 'PATCH',
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({ users_log: nextLog }),
          signal: AbortSignal.timeout(4000),
        });
      }
    }
    return 'supabase';
  } catch {
    return 'local_fallback';
  }
}

async function fetchAdminPromoCodes(): Promise<Map<string, AdminPromoCode>> {
  const promoMap = new Map<string, AdminPromoCode>();
  try {
    const row = await fetchExternalSupabaseRow();
    if (!row) return promoMap;

    const nestedData = parseJsonSafe<Record<string, unknown>>(row.data ?? row.payload ?? row.config, {});
    const settingsObj = parseJsonSafe<Record<string, unknown>>(row.settings ?? nestedData.settings, {});

    collectPromoCodesFromSource(row.codes, promoMap);
    collectPromoCodesFromSource(row.promo_codes, promoMap);
    collectPromoCodesFromSource(row.pro_codes, promoMap);
    collectPromoCodesFromSource(nestedData.codes, promoMap);
    collectPromoCodesFromSource(nestedData.promo_codes, promoMap);
    collectPromoCodesFromSource(nestedData.pro_codes, promoMap);
    collectPromoCodesFromSource(settingsObj.codes, promoMap);
    collectPromoCodesFromSource(settingsObj.proCodes, promoMap);
    collectPromoCodesFromSource(settingsObj.promoCodes, promoMap);
  } catch {
    // Fallback gracefully to local code rules if Supabase fails
  }
  return promoMap;
}

function getPromoCodeKey(obj: Record<string, unknown>): string {
  const raw =
    obj.code ??
    obj.promo_code ??
    obj.promoCode ??
    obj.pro_code ??
    obj.proCode ??
    obj.vip_code ??
    obj.vipCode ??
    obj.kod ??
    obj.key ??
    obj.token ??
    obj.value;
  return raw && typeof raw !== 'object' ? String(raw).trim().toUpperCase() : '';
}

function checkCodeUsedInSource(source: unknown, targetCode: string): boolean {
  if (!source) return false;
  if (typeof source === 'string') {
    const trimmed = source.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{') || trimmed.startsWith('"')) {
      const parsed = parseJsonSafe<unknown>(trimmed, null);
      if (parsed !== null) return checkCodeUsedInSource(parsed, targetCode);
    }
    return false;
  }
  if (Array.isArray(source)) {
    for (const item of source) {
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        if (getPromoCodeKey(obj) === targetCode && !isPromoObjectActive(obj)) {
          return true;
        }
      }
    }
    return false;
  }
  if (typeof source === 'object') {
    const obj = source as Record<string, unknown>;
    const nestedArray = obj.codes ?? obj.proCodes ?? obj.promoCodes ?? obj.items ?? obj.list;
    if (nestedArray !== undefined) return checkCodeUsedInSource(nestedArray, targetCode);
    if (getPromoCodeKey(obj) === targetCode && !isPromoObjectActive(obj)) return true;
    const directVal = obj[targetCode];
    if (directVal && typeof directVal === 'object' && !isPromoObjectActive(directVal as Record<string, unknown>)) {
      return true;
    }
  }
  return false;
}

function isSingleUseCodeAlreadyUsedInRow(row: Record<string, unknown> | null, targetCode: string): boolean {
  if (!row) return false;
  const nestedData = parseJsonSafe<Record<string, unknown>>(row.data ?? row.payload ?? row.config, {});
  const settingsObj = parseJsonSafe<Record<string, unknown>>(row.settings ?? nestedData.settings, {});
  const sources = [
    row.codes,
    row.promo_codes,
    row.pro_codes,
    nestedData.codes,
    nestedData.promo_codes,
    nestedData.pro_codes,
    settingsObj.codes,
    settingsObj.proCodes,
    settingsObj.promoCodes,
  ];
  if (sources.some((src) => checkCodeUsedInSource(src, targetCode))) return true;

  const rawUsersLog = parseJsonSafe<Array<Record<string, unknown>>>(row.users_log ?? nestedData.users_log, []);
  if (Array.isArray(rawUsersLog)) {
    const foundInLog = rawUsersLog.some((entry) => {
      const action = String(entry.action || '');
      const details = String(entry.details || '').toUpperCase();
      return (
        (action === 'single_use_code_redeemed' ||
          action === 'admin_code_redeemed' ||
          action === 'admin_pattern_code_redeemed' ||
          action === 'receipt_code_redeemed') &&
        details.includes(targetCode)
      );
    });
    if (foundInLog) return true;
  }
  return false;
}

function patchCodeListUsed(
  rawList: unknown,
  targetCode: string,
  usedAt: string,
  durationDays: number,
  usedBy: string,
  appendIfMissing: boolean
): { changed: boolean; nextValue: unknown } {
  const parsed = parseJsonSafe<unknown>(rawList, rawList);

  if (Array.isArray(parsed)) {
    let found = false;
    const nextArr = parsed.map((item) => {
      if (typeof item === 'string' && item.trim().toUpperCase() === targetCode) {
        found = true;
        return {
          code: targetCode,
          used: true,
          status: 'Ishlatilgan',
          active: false,
          days: durationDays,
          usedAt,
          usedBy,
        };
      }
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        if (getPromoCodeKey(obj) === targetCode) {
          found = true;
          return {
            ...obj,
            used: true,
            status: 'Ishlatilgan',
            active: false,
            usedAt,
            usedBy,
          };
        }
      }
      return item;
    });

    if (!found && appendIfMissing) {
      nextArr.push({
        code: targetCode,
        used: true,
        status: 'Ishlatilgan',
        active: false,
        days: durationDays,
        usedAt,
        usedBy,
      });
      found = true;
    }
    return { changed: found, nextValue: nextArr };
  }

  if (parsed && typeof parsed === 'object') {
    const obj = { ...(parsed as Record<string, unknown>) };
    if (targetCode in obj || appendIfMissing) {
      obj[targetCode] = {
        code: targetCode,
        used: true,
        status: 'Ishlatilgan',
        active: false,
        days: durationDays,
        usedAt,
        usedBy,
      };
      return { changed: true, nextValue: obj };
    }
    return { changed: false, nextValue: parsed };
  }

  if (appendIfMissing) {
    return {
      changed: true,
      nextValue: [
        {
          code: targetCode,
          used: true,
          status: 'Ishlatilgan',
          active: false,
          days: durationDays,
          usedAt,
          usedBy,
        },
      ],
    };
  }
  return { changed: false, nextValue: rawList };
}

async function markCodeUsedInSupabase(
  targetCode: string,
  durationDays: number,
  usedBy: string
): Promise<string> {
  const usedAt = new Date().toISOString();
  persistUsedCodeToDisk(targetCode);

  const { supabaseUrl, supabaseKey } = getSupabaseCreds();
  if (!supabaseUrl || !supabaseKey) return usedAt;

  try {
    const row = await fetchExternalSupabaseRow();
    if (!row) return usedAt;

    const patchBody: Record<string, unknown> = {};
    if ('codes' in row) {
      const patched = patchCodeListUsed(row.codes, targetCode, usedAt, durationDays, usedBy, true);
      if (patched.changed) patchBody.codes = patched.nextValue;
    }
    if ('promo_codes' in row) {
      const patched = patchCodeListUsed(row.promo_codes, targetCode, usedAt, durationDays, usedBy, false);
      if (patched.changed) patchBody.promo_codes = patched.nextValue;
    }
    if ('pro_codes' in row) {
      const patched = patchCodeListUsed(row.pro_codes, targetCode, usedAt, durationDays, usedBy, false);
      if (patched.changed) patchBody.pro_codes = patched.nextValue;
    }
    if ('settings' in row) {
      const settingsObj = parseJsonSafe<Record<string, unknown>>(row.settings, {});
      if (settingsObj && typeof settingsObj === 'object') {
        const sPatched = patchCodeListUsed(
          settingsObj.codes ?? settingsObj.proCodes ?? [],
          targetCode,
          usedAt,
          durationDays,
          usedBy,
          !('codes' in row)
        );
        if (sPatched.changed) {
          patchBody.settings = { ...settingsObj, codes: sPatched.nextValue };
        }
      }
    }

    if (Object.keys(patchBody).length > 0) {
      const rowId = row.id ?? 1;
      await fetch(`${supabaseUrl}/rest/v1/qonun_store?id=eq.${rowId}`, {
        method: 'PATCH',
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(patchBody),
        signal: AbortSignal.timeout(4500),
      });
    }
  } catch {
    // Local disk + memory lock still enforces single-use even if Supabase patch fails
  }
  return usedAt;
}

async function fetchCyberBlacklistFromStore(): Promise<ServerCyberBlacklistEntry[]> {
  const merged = new Map<string, ServerCyberBlacklistEntry>();
  const addEntry = (item: ServerCyberBlacklistEntry) => {
    const key = item.identifier.trim().toLowerCase();
    if (!key) return;
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, item);
    } else {
      merged.set(key, {
        ...existing,
        reportsCount: Math.max(existing.reportsCount, item.reportsCount),
        description: item.description || existing.description,
        evidence: item.evidence || existing.evidence,
      });
    }
  };

  localCyberBlacklist.forEach(addEntry);

  try {
    const row = await fetchExternalSupabaseRow();
    if (row) {
      const settingsObj = parseJsonSafe<Record<string, unknown>>(row.settings, {});
      const directList = parseJsonSafe<ServerCyberBlacklistEntry[]>(
        row.cyber_blacklist ?? settingsObj.cyberBlacklist,
        []
      );
      if (Array.isArray(directList)) {
        directList.forEach((e) => {
          if (e && typeof e === 'object' && e.identifier) addEntry(e);
        });
      }
      const rawLog = parseJsonSafe<Array<Record<string, unknown>>>(row.users_log, []);
      if (Array.isArray(rawLog)) {
        for (const entry of rawLog) {
          if (entry && entry.action === 'cyber_blacklist_report' && typeof entry.details === 'string') {
            try {
              const parsed = JSON.parse(entry.details) as ServerCyberBlacklistEntry;
              if (parsed?.identifier) addEntry(parsed);
            } catch {
              // ignore non-JSON log
            }
          }
        }
      }
    }
  } catch {
    // Fallback gracefully to localCyberBlacklist
  }

  return Array.from(merged.values()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
}

async function fetchExternalSupabaseStore(): Promise<StoreConfig> {
  const row = await fetchExternalSupabaseRow();

  if (!row) {
    const localFamilyEmails = localUsersLog
      .flatMap((entry) => (Array.isArray(entry.familyEmails) ? entry.familyEmails : []))
      .map((e) => String(e).toLowerCase());
    return {
      ...DEFAULT_STORE_CONFIG,
      updatedAt: new Date().toISOString(),
      familyGrantedEmails: Array.from(new Set(localFamilyEmails)),
    };
  }

  try {
    const nestedData = parseJsonSafe<Record<string, unknown>>(row.data ?? row.payload ?? row.config, {});
    const settingsObj = parseJsonSafe<Record<string, unknown>>(row.settings ?? nestedData.settings, {});
    const merged: Record<string, unknown> = { ...nestedData, ...settingsObj, ...row };

    const bhmRaw = Number(settingsObj.bhm ?? settingsObj.bhm_amount ?? merged.bhm_amount ?? merged.bhm ?? merged.bhmAmount ?? DEFAULT_STORE_CONFIG.bhmAmount);
    const mixRaw = Number(settingsObj.mix ?? settingsObj.mix_amount ?? merged.mix_amount ?? merged.mix ?? merged.mixAmount ?? DEFAULT_STORE_CONFIG.mixAmount);
    const proRaw = Number(settingsObj.proPrice ?? settingsObj.pro_price ?? merged.pro_price ?? merged.pro_narxi ?? merged.proPrice ?? DEFAULT_STORE_CONFIG.proPrice);
    const intervalRaw = Number(settingsObj.adInterval ?? settingsObj.ai_ad_interval_minutes ?? merged.ai_ad_interval_minutes ?? merged.ad_interval ?? DEFAULT_STORE_CONFIG.aiAdIntervalMinutes);

    const rawCard = settingsObj.card ?? settingsObj.card_number ?? merged.card_number ?? merged.karta_raqami ?? merged.cardNumber ?? '';
    const cardNumber = typeof rawCard === 'string' ? rawCard.trim() : String(rawCard || '').trim();
    const cardHolder = String(settingsObj.cardHolder ?? settingsObj.card_holder ?? merged.card_holder ?? merged.karta_egasi ?? merged.cardHolder ?? DEFAULT_STORE_CONFIG.cardHolder);
    const urgentBanner = String(settingsObj.banner ?? settingsObj.urgent_banner ?? merged.urgent_banner ?? merged.shoshilinch_banner ?? merged.urgentBanner ?? '').trim();
    const holidayOverride = String(settingsObj.holiday ?? settingsObj.holiday_override ?? merged.holiday_override ?? merged.bayram ?? '');

    const codes = extractLegalCodeItems(row.codes ?? merged.codes);
    const rawLaws = parseJsonSafe<StoreLawItem[]>(row.laws ?? merged.new_laws ?? merged.yangi_qonunlar ?? merged.newLaws, DEFAULT_STORE_CONFIG.newLaws);
    const regionalCourts = normalizeRegions(row.regions ?? merged.regional_courts ?? merged.hududiy_sudlar ?? merged.regionalCourts);
    const rawAds = parseJsonSafe<AiAdItem[]>(row.ads ?? merged.ai_ads ?? merged.ai_ad_video ?? merged.reklama_video ?? merged.aiAds, DEFAULT_STORE_CONFIG.aiAds);

    const rawBans = parseJsonSafe<unknown[]>(row.bans ?? merged.bans, []);
    const bannedEmails = Array.isArray(rawBans)
      ? rawBans
          .map((b) => (typeof b === 'string' ? b : b && typeof b === 'object' ? String((b as Record<string, unknown>).email || '') : ''))
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean)
      : [];

    const rawUsersLog = parseJsonSafe<Array<Record<string, unknown>>>(row.users_log ?? merged.users_log, []);
    const familyGrantedEmails = Array.isArray(rawUsersLog)
      ? Array.from(
          new Set(
            rawUsersLog
              .flatMap((entry) => (Array.isArray(entry.familyEmails) ? entry.familyEmails : []))
              .map((e) => String(e).trim().toLowerCase())
              .filter(Boolean)
          )
        )
      : [];

    return {
      source: 'supabase',
      updatedAt: new Date().toISOString(),
      bhmAmount: Number.isFinite(bhmRaw) && bhmRaw > 0 ? bhmRaw : DEFAULT_STORE_CONFIG.bhmAmount,
      mixAmount: Number.isFinite(mixRaw) && mixRaw > 0 ? mixRaw : DEFAULT_STORE_CONFIG.mixAmount,
      proPrice: Number.isFinite(proRaw) && proRaw > 0 ? proRaw : DEFAULT_STORE_CONFIG.proPrice,
      cardNumber,
      cardHolder,
      urgentBanner,
      holidayOverride,
      codes,
      newLaws: Array.isArray(rawLaws) && rawLaws.length > 0 ? rawLaws : DEFAULT_STORE_CONFIG.newLaws,
      regionalCourts,
      aiAdIntervalMinutes: Number.isFinite(intervalRaw) && intervalRaw > 0 ? intervalRaw : 20,
      aiAds: Array.isArray(rawAds) && rawAds.length > 0 ? rawAds : DEFAULT_STORE_CONFIG.aiAds,
      bannedEmails,
      familyGrantedEmails,
    };
  } catch {
    return { ...DEFAULT_STORE_CONFIG, updatedAt: new Date().toISOString() };
  }
}

function getNameInstruction(userName?: string): string {
  const first = (userName || '').trim().split(/\s+/)[0];
  if (!first) return '';
  return ` Foydalanuvchining ismi: ${first}. Javobda albatta «${first}» yoki «Hurmatli ${first}» deb o'z ismi bilan murojaat qiling.`;
}

function parseAiJson<T>(rawText: string | undefined): T {
  const trimmed = (rawText || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!trimmed) {
    throw new Error('AI javobi bo‘sh qaytdi. Qayta urinib ko‘ring.');
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error('AI javobini tahlil qilishda xatolik yuz berdi. Qayta urinib ko‘ring.');
  }
}

function getGeminiErrorStatus(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403') || msg.includes('400')) {
    return { status: 400, message: 'Gemini API kaliti noto‘g‘ri yoki ruxsat etilmagan. Settings > Secrets panelidan tekshiring.' };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return { status: 429, message: 'So‘rovlar limiti vaqtincha to‘ldi. Bir necha soniyadan so‘ng qayta urinib ko‘ring.' };
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.toLowerCase().includes('high demand')) {
    return { status: 503, message: 'AI xizmati hozir yuklama ostida. Bir necha soniyadan so‘ng qayta urinib ko‘ring.' };
  }
  return { status: 500, message: msg || 'AI xizmatida kutilmagan xatolik yuz berdi.' };
}

interface VexoraInteractionParams {
  model?: string;
  input: unknown;
  system_instruction?: string;
  generation_config?: Record<string, unknown>;
  response_format?: {
    type: string;
    mime_type?: string;
    schema?: Record<string, unknown>;
  };
  store?: boolean;
}

let primaryDegradedUntil = 0;

async function runInteractionWithFallback(
  ai: GoogleGenAI,
  params: VexoraInteractionParams
): Promise<{ output_text?: string }> {
  const primaryModel = params.model || 'gemini-4-hydrogen';
  const createInteraction = ai.interactions.create.bind(ai.interactions) as unknown as (
    req: Record<string, unknown>
  ) => Promise<{ output_text?: string }>;

  const usePrimary = primaryModel !== 'gemini-3.5-flash-lite' && Date.now() >= primaryDegradedUntil;

  if (usePrimary) {
    try {
      return await Promise.race([
        createInteraction({ ...params, model: primaryModel, stream: false }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('503 Primary model timeout')), 7000)
        ),
      ]);
    } catch (primaryErr) {
      const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      const shouldFallback =
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.toLowerCase().includes('high demand') ||
        msg.toLowerCase().includes('timeout');
      if (!shouldFallback) {
        throw primaryErr;
      }
      primaryDegradedUntil = Date.now() + 60_000;
    }
  }

  try {
    const fallbackReq: Record<string, unknown> = {
      ...params,
      model: 'gemini-3.5-flash-lite',
      stream: false,
    };
    delete fallbackReq.generation_config;
    return await Promise.race([
      createInteraction(fallbackReq),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('503 Fallback interaction timeout')), 6000)
      ),
    ]);
  } catch {
      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
      if (typeof params.input === 'string') {
        parts.push({ text: params.input });
      } else if (Array.isArray(params.input)) {
        for (const item of params.input) {
          if (item && typeof item === 'object') {
            const rec = item as Record<string, unknown>;
            if (rec.type === 'text' && typeof rec.text === 'string') {
              parts.push({ text: rec.text });
            } else if (rec.type === 'image' && typeof rec.mime_type === 'string' && typeof rec.data === 'string') {
              parts.push({ inlineData: { mimeType: rec.mime_type, data: rec.data } });
            }
          }
        }
      }
      const genConfig: Record<string, unknown> = {};
      if (params.system_instruction) {
        genConfig.systemInstruction = params.system_instruction;
      }
      if (params.response_format?.mime_type === 'application/json') {
        genConfig.responseMimeType = 'application/json';
        if (params.response_format.schema) {
          genConfig.responseSchema = params.response_format.schema;
        }
      }
      const resp = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: { parts },
        config: genConfig,
      });
      return { output_text: resp.text };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  // 1. External Supabase qonun_store (id=1) sync endpoint with resilient fallback
  app.get('/api/store-config', async (_req, res) => {
    try {
      const config = await fetchExternalSupabaseStore();
      res.json(config);
    } catch {
      res.json({
        ...DEFAULT_STORE_CONFIG,
        updatedAt: new Date().toISOString(),
      });
    }
  });

  // 1b. Write user login / PRO activation / Family PRO invite to Supabase users_log
  app.post('/api/users-log', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const target = await appendUsersLog({
        email: typeof body.email === 'string' ? body.email.slice(0, 160) : undefined,
        name: typeof body.name === 'string' ? body.name.slice(0, 120) : undefined,
        action: typeof body.action === 'string' ? body.action.slice(0, 80) : undefined,
        familyEmails: Array.isArray(body.familyEmails)
          ? body.familyEmails.filter((e): e is string => typeof e === 'string').slice(0, 5)
          : undefined,
        details: typeof body.details === 'string' ? body.details.slice(0, 300) : undefined,
      });
      res.json({ ok: true, target });
    } catch {
      res.json({ ok: true, target: 'local_fallback' });
    }
  });

  // 2. AI Maslahat (3-block structured Uzbek legal response)
  app.post('/api/ai-advice', async (req, res) => {
    try {
      const { question, category, bhmAmount, userName } = req.body as {
        question?: string;
        category?: string;
        bhmAmount?: number;
        userName?: string;
      };

      if (!question || !question.trim()) {
        res.status(400).json({ error: 'Iltimos, huquqiy savolingizni kiriting.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `Toifa: ${category || 'Umumiy huquq'}. BHM: ${bhmAmount || 412000} so'm.\nSavol: ${question.trim()}`,
        config: {
          maxOutputTokens: 900,
          systemInstruction:
            "Siz O'zbekiston qonunchiligi bo'yicha Vexora (vexora.uz) huquqiy maslahatchisisiz. Faqat sof o'zbek tilida, juda qisqa, lo'nda va maksimal tezlikda javob bering. Konstitutsiya yoki tegishli kodeksning aniq moddasini ko'rsating." +
            getNameInstruction(userName),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: '1-blok: Oddiy tilda 1-2 ta qisqa va aniq xulosa gapi.',
              },
              legalProof: {
                type: Type.OBJECT,
                properties: {
                  codeName: { type: Type.STRING, description: "Kodeks/qonun nomi (masalan: Mehnat kodeksi)" },
                  article: { type: Type.STRING, description: 'Aniq modda va bandi (masalan: 154-modda)' },
                  explanation: { type: Type.STRING, description: 'Moddaning 1 ta qisqa gapi.' },
                },
                required: ['codeName', 'article', 'explanation'],
              },
              dialogueScript: {
                type: Type.OBJECT,
                properties: {
                  opponentLabel: { type: Type.STRING, description: 'Kimga murojaat qilinmoqda (masalan: Ish beruvchiga)' },
                  whatToSay: { type: Type.STRING, description: "Qarshi tomonga aytish uchun 1 ta qisqa, qat'iy gap." },
                  nextSteps: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: '3 ta juda qisqa amaliy qadam.',
                  },
                },
                required: ['opponentLabel', 'whatToSay', 'nextSteps'],
              },
              suggestedDocumentType: {
                type: Type.STRING,
                description: "Ushbu holatga mos rasmiy ariza turi (masalan: Da'vo arizasi, Ma'muriy shikoyat).",
              },
            },
            required: ['summary', 'legalProof', 'dialogueScript', 'suggestedDocumentType'],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(response.text);
      res.json(parsed);
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Official application generator for regional court
  app.post('/api/draft-application', async (req, res) => {
    try {
      const { fullName, address, phone, courtName, courtAddress, situation, legalProof, documentType } = req.body as {
        fullName?: string;
        address?: string;
        phone?: string;
        courtName?: string;
        courtAddress?: string;
        situation?: string;
        legalProof?: string;
        documentType?: string;
      };

      if (!situation || !courtName) {
        res.status(400).json({ error: 'Ariza tuzish uchun vaziyat va hududiy sudni tanlang.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `Hujjat turi: ${documentType || 'Rasmiy ariza'}\nSud/Idora: ${courtName} (${courtAddress || ''})\nArizachi: ${fullName || '[F.I.Sh.]'}\nManzil: ${address || '[Yashash manzili]'}\nTelefon: ${phone || '[Telefon raqami]'}\nVaziyat: ${situation}\nQonuniy asos: ${legalProof || ''}`,
        config: {
          systemInstruction:
            "O'zbekiston Respublikasi sudlari va davlat idoralariga topshiriladigan rasmiy ish yuritish standartlari (F.I.Sh., manzil, sarlavha, asosiy qism, qonuniy asoslar, SO'RAYMAN qismi, ilovalar, sana va imzo) asosida lo'nda va aniq ariza matnini sof o'zbek tilida tuzib bering. Ortiqcha markdown yulduzchalarisiz yozing.",
        },
      });

      res.json({ documentText: response.text ?? '' });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Gapma-gap Shartnoma Tahlili (Text or Uploaded Document Image)
  app.post('/api/analyze-contract', async (req, res) => {
    try {
      const { text, imageBase64, mimeType, userName } = req.body as {
        text?: string;
        imageBase64?: string;
        mimeType?: string;
        userName?: string;
      };

      if ((!text || !text.trim()) && !imageBase64) {
        res.status(400).json({ error: 'Shartnoma matnini kiriting yoki hujjat rasmini yuklang.' });
        return;
      }

      const ai = getAiClient();
      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];

      if (imageBase64 && mimeType) {
        parts.push({
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        });
      }

      parts.push({
        text:
          text && text.trim()
            ? `Quyidagi shartnoma yoki hujjatning HAR BIR GAPINI alohida tekshirib tahlil qiling:\n\n${text.trim()}`
            : `Yuklangan hujjat rasmidagi barcha matnni o'qing va HAR BIR GAPINI (yoki bandini) alohida tekshirib, O'zbekiston qonunchiligiga mosligi va xavfli joylarini aniqlang.`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: { parts },
        config: {
          systemInstruction:
            "Siz O'zbekiston shartnoma huquqi bo'yicha ekspert-yuristsiz. Berilgan shartnoma matni yoki rasmidagi har bir gapni alohida ajratib tez va aniq tekshiring. Fuqarolik, Mehnat, Uy-joy kodekslari va Iste'molchilar qonuniga zid, nohaq penya, bir tomonlama bekor qilish yoki yashirin xavf soluvchi bandlarni 'danger', e'tibor talab qiladigan joylarni 'warning', xavfsiz gaplarni 'safe' deb belgilang. Har bir gap uchun qisqa izoh va tegishli kodeks moddasini yozing." +
            getNameInstruction(userName),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallRisk: { type: Type.STRING, description: "Umumiy xavf darajasi: 'low', 'medium', yoki 'high'" },
              summary: { type: Type.STRING, description: "Shartnoma bo'yicha qisqa umumiy xulosa (o'zbek tilida)." },
              sentences: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    sentence: { type: Type.STRING, description: 'Hujjatdagi aynan bitta gap yoki band.' },
                    status: { type: Type.STRING, description: "'safe', 'warning', yoki 'danger'" },
                    explanation: { type: Type.STRING, description: "Nima uchun xavfli, ogohlantiruvchi yoki xavfsiz ekanligi." },
                    lawArticle: { type: Type.STRING, description: "O'zbekiston qonuni/kodeksi moddasi (xavfsiz bo'lsa 'Qonuniy' yoki tegishli modda)." },
                  },
                  required: ['sentence', 'status', 'explanation', 'lawArticle'],
                },
              },
            },
            required: ['overallRisk', 'summary', 'sentences'],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(response.text);
      res.json(parsed);
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. PRO: Ovozli Sudya / Jonli Huquqiy Suhbat (Audio -> Transcribe -> Legal Reply -> Uzbek WAV TTS)
  app.post('/api/voice-judge', async (req, res) => {
    try {
      const { audioBase64, mimeType, transcriptText, history, userName } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        transcriptText?: string;
        history?: Array<{ role: string; text: string }>;
        userName?: string;
      };

      const ai = getAiClient();
      let userTranscript = (transcriptText || '').trim();

      if (!userTranscript && audioBase64 && mimeType) {
        const transcribeResp = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              { inlineData: { mimeType, data: audioBase64 } },
              { text: "Ushbu o'zbek tilidagi audio savolni so'zma-so'z aniq matnga o'giring. Faqat aytilgan matnni qaytaring." },
            ],
          },
        });
        userTranscript = (transcribeResp.text || '').trim();
      }

      if (!userTranscript) {
        res.status(400).json({ error: 'Ovoz aniqlanmadi. Iltimos, mikrofon orqali aniqroq gapiring yoki matn kiriting.' });
        return;
      }

      const historyContext = (history || [])
        .slice(-6)
        .map((h) => `${h.role === 'user' ? 'Fuqaro' : 'Ovozli Sudya'}: ${h.text}`)
        .join('\n');

      const replyResp = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `${historyContext ? `Oldingi suhbat:\n${historyContext}\n\n` : ''}Fuqaroning yangi savoli: ${userTranscript}`,
        config: {
          systemInstruction:
            "Siz Vexora PRO (vexora.uz) tizimidagi 'Ovozli Sudya' — O'zbekistonning tajribali advokati va sudya maslahatchisisiz. Fuqaroga jonli muloqotda gaplashayotgandek tabiiy, sof va ravon o'zbek tilida 2-3 ta aniq gap bilan javob bering, tegishli O'zbekiston kodeksi moddasini ayting. Markdown belgilarini (*, #, **) ishlatmang." +
            getNameInstruction(userName),
        },
      });

      const replyText = (replyResp.text || '').replace(/[*#`]/g, '').trim();

      let outAudioBase64: string | null = null;
      try {
        outAudioBase64 = await synthesizeUzbekAudio(
          replyText,
          'Charon',
          'Natural 1.0x normal speaking pace, calm, clear native Uzbek legal advisor speaking smoothly without rushing'
        );
      } catch {
        outAudioBase64 = null;
      }

      res.json({
        userTranscript,
        replyText,
        audioBase64: outAudioBase64,
        audioMimeType: outAudioBase64 ? 'audio/wav' : null,
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. PRO: 1–5 Soniyalik Avtomatik Chek Tekshiruvi + 1 oylik PRO kod berish
  app.post('/api/verify-receipt', async (req, res) => {
    try {
      const { imageBase64, mimeType, expectedAmount, cardNumber, email, name } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        expectedAmount?: number;
        cardNumber?: string;
        email?: string;
        name?: string;
      };

      if (!imageBase64 || !mimeType || !mimeType.startsWith('image/')) {
        res.status(400).json({ error: 'To‘lov cheki rasmini (JPG/PNG/WebP) yuklang.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: {
          parts: [
            { inlineData: { mimeType, data: imageBase64 } },
            {
              text: `Ushbu rasm O'zbekiston to'lov tizimi (Click, Payme, Uzum, Humo, Uzcard yoki bank) to'lov cheki ekanligini tekshiring. Kutilayotgan PRO narxi: ${expectedAmount || 49000} so'm. Qabul qiluvchi karta: ${cardNumber || ''}. Agar rasm haqiqiy to'lov cheki yoki o'tkazma skrinshoti bo'lsa (karta yoki summa mos kelsa yoxud muvaffaqiyatli o'tkazma ko'rinsa), isValidReceipt: true deb qaytaring. Agar bu umuman chek bo'lmasa (masalan, bo'sh rasm, selfi, manzara), isValidReceipt: false deb qaytaring.`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isValidReceipt: { type: Type.BOOLEAN },
              detectedAmount: { type: Type.STRING },
              detectedDate: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ['isValidReceipt', 'detectedAmount', 'detectedDate', 'reason'],
          },
        },
      });

      const parsed = parseAiJson<{
        isValidReceipt: boolean;
        detectedAmount: string;
        detectedDate: string;
        reason: string;
      }>(response.text);

      let issuedProCode: string | null = null;
      if (parsed.isValidReceipt) {
        issuedProCode = `VEXORA-PRO-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        issuedReceiptCodes.set(issuedProCode, {
          durationDays: 30,
          createdAt: new Date().toISOString(),
        });
        await appendUsersLog({
          email,
          name,
          action: 'receipt_pro_issued',
          details: `${issuedProCode} · ${parsed.detectedAmount || expectedAmount || 49000}`,
        });
      }

      res.json({
        ...parsed,
        issuedProCode,
        durationDays: parsed.isValidReceipt ? 30 : 0,
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 6b. Bir Martalik (Odnorazoviy) Vexora PRO Kodini Tekshirish va Supabase qonun_store (id=1) da used:true belgilash
  app.post('/api/redeem-pro-code', async (req, res) => {
    const { code, email, name } = (req.body || {}) as {
      code?: string;
      email?: string;
      name?: string;
    };

    const normalized = (code || '').trim().toUpperCase();
    if (!normalized) {
      res.status(400).json({ error: 'Iltimos, PRO yoki VIP kodni kiriting.' });
      return;
    }

    const logSafely = (action: string, details: string, fallbackEmail?: string, fallbackName?: string) => {
      void appendUsersLog({
        email: email || fallbackEmail,
        name: name || fallbackName,
        action,
        details,
      }).catch(() => {
        // Never block PRO activation if Supabase users_log fails
      });
    };

    // Loyiha egasi VIP kodi (doimiy VIP ruxsat)
    if (normalized === OWNER_VIP_CODE) {
      logSafely('owner_vip_activated', OWNER_VIP_CODE, 'asliddin-vip@vexora.uz', 'Loyiha egasi (VIP)');
      res.json({
        ok: true,
        code: normalized,
        durationDays: 3650,
        label: 'Loyiha egasi VIP (Bepul)',
      });
      return;
    }

    // Bir martalik kod oldin ishlatilganligini tekshirish (lokal kesh + Supabase qonun_store id=1)
    let supabaseRow: Record<string, unknown> | null = null;
    try {
      supabaseRow = await fetchExternalSupabaseRow();
    } catch {
      supabaseRow = null;
    }

    if (usedSingleUseCodes.has(normalized) || isSingleUseCodeAlreadyUsedInRow(supabaseRow, normalized)) {
      persistUsedCodeToDisk(normalized);
      res.status(409).json({
        code: 'ALREADY_USED',
        error: '❌ Bu kod allaqachon boshqa foydalanuvchi tomonidan ishlatilgan (bir martalik kod)!',
      });
      return;
    }

    let durationDays = 0;
    let label = '';

    if (normalized === 'VEXORA2026' || /^VEXORA-\d{4}$/.test(normalized)) {
      durationDays = 30;
      label = normalized === 'VEXORA2026' ? 'Vexora PRO kodi (VEXORA2026)' : 'Vexora PRO kodi (30 kun)';
    } else if (normalized === 'QONUN2026' || /^QONUN-\d{4}$/.test(normalized)) {
      durationDays = 30;
      label = normalized === 'QONUN2026' ? 'Vexora PRO kodi (QONUN2026)' : 'Vexora PRO kodi (30 kun)';
    } else if (issuedReceiptCodes.has(normalized)) {
      const receiptEntry = issuedReceiptCodes.get(normalized)!;
      durationDays = receiptEntry.durationDays;
      label = '1 oylik Vexora PRO kodi';
    } else {
      let matchedAdminCode: AdminPromoCode | undefined;
      try {
        const adminCodes = await fetchAdminPromoCodes();
        matchedAdminCode = adminCodes.get(normalized);
      } catch {
        matchedAdminCode = undefined;
      }
      if (matchedAdminCode) {
        durationDays = matchedAdminCode.durationDays;
        label = matchedAdminCode.label;
      }
    }

    if (durationDays > 0) {
      const usedBy = (email || name || 'Foydalanuvchi').trim();
      const usedAt = await markCodeUsedInSupabase(normalized, durationDays, usedBy);
      logSafely('single_use_code_redeemed', `${normalized} (${durationDays} kun) · ${usedAt}`);
      res.json({
        ok: true,
        code: normalized,
        durationDays,
        label,
        usedAt,
      });
      return;
    }

    res.status(400).json({
      error: 'Kiritilgan PRO kod topilmadi yoki faol emas. Kodni tekshirib qayta urinib ko‘ring.',
    });
  });

  // 7. PRO: 15 xil Rasmiy Hujjat Konstruktori
  app.post('/api/pro-document', async (req, res) => {
    try {
      const { templateName, fullName, passportInfo, address, phone, opponentName, courtName, amount, details } = req.body as {
        templateName?: string;
        fullName?: string;
        passportInfo?: string;
        address?: string;
        phone?: string;
        opponentName?: string;
        courtName?: string;
        amount?: string;
        details?: string;
      };

      if (!templateName) {
        res.status(400).json({ error: 'Hujjat turini tanlang.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `Hujjat turi: ${templateName}
Hududiy sud / Idora: ${courtName || 'Tegishli tumanlararo sud'}
Tuzuvchi (F.I.Sh.): ${fullName || '[F.I.Sh.]'}
Pasport / JSHSHIR: ${passportInfo || '[Kiritilmagan]'}
Manzil: ${address || '[Manzil]'}
Telefon: ${phone || '[Telefon]'}
Ikkinchi tomon / Javobgar: ${opponentName || '[Ikkinchi tomon F.I.Sh. / Tashkilot]'}
Summa (agar tegishli bo‘lsa): ${amount || '[Ko‘rsatilmagan]'}
Qo‘shimcha tafsilotlar: ${details || 'Standart qonuniy shartlar asosida'}`,
        config: {
          systemInstruction:
            "O'zbekiston Respublikasi qonunchiligi va rasmiy ish yuritish qoidalariga to'liq mos keladigan yuridik hujjat matnini tuzib bering. Tegishli kodeks moddalarini aniq ko'rsating. Hech qanday markdown belgilari (**, ##, *) ishlatmang — faqat toza rasmiy matn va bo'lim sarlavhalarini yozing.",
        },
      });

      res.json({ content: response.text ?? '' });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 8. YHQ — Kamera va Jarima Tahlilchisi
  app.post('/api/analyze-yhq', async (req, res) => {
    try {
      const { situation, imageBase64, mimeType, bhmAmount, userName } = req.body as {
        situation?: string;
        imageBase64?: string;
        mimeType?: string;
        bhmAmount?: number;
        userName?: string;
      };

      if ((!situation || !situation.trim()) && !imageBase64) {
        res.status(400).json({ error: 'Chorrahadagi vaziyatni yozing yoki rasm/chizma yuklang.' });
        return;
      }

      const ai = getAiClient();
      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
      if (imageBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }
      parts.push({
        text: `Hozirgi BHM: ${bhmAmount || 412000} so'm.\nHaydovchi vaziyati: ${situation?.trim() || 'Yuklangan chorraha/jarima rasmi asosida tahlil qiling.'}`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: { parts },
        config: {
          systemInstruction:
            "Siz O'zbekiston Yo'l harakati qoidalari (YHQ) va MJtK bo'yicha ekspertsiz. Chorrahadagi vaziyat yoki rasm bo'yicha jarimani qaysi MJtK moddalari va YHQ bandlari asosida bekor qilish mumkinligini qisqa va aniq tahlil qiling (svetofor sariq signali YHQ 34-band, ko'rinmaydigan belgi MJtK 17, 271-moddalar, oxirgi zarurat MJtK 18-modda). Tayyor shikoyat matni (complaintDraft) tuzib bering." +
            getNameInstruction(userName),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              canAppeal: { type: Type.BOOLEAN, description: 'Jarima ustidan shikoyat berib bekor qilish asosi bormi' },
              appealChance: { type: Type.STRING, description: "'yuqori', 'o‘rta', yoki 'past'" },
              verdictTitle: { type: Type.STRING, description: 'Qisqa huquqiy xulosa sarlavhasi' },
              mjtkArticles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'MJtK moddalari va YHQ bandlari',
              },
              analysis: { type: Type.STRING, description: 'Batafsil tahlil (o‘zbek tilida)' },
              evidenceChecklist: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Jarimani bekor qilish uchun to‘planishi kerak bo‘lgan dalillar (videoregistrator, foto va h.k.)',
              },
              complaintDraft: { type: Type.STRING, description: 'YHXBB yoki ma’muriy sudga topshiriladigan tayyor shikoyat matni (markdown belgilarisiz)' },
            },
            required: ['canAppeal', 'appealChance', 'verdictTitle', 'mjtkArticles', 'analysis', 'evidenceChecklist', 'complaintDraft'],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(response.text);
      res.json(parsed);
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 9. PRO: Rasmiy Ogohlantirish Xati (Pretenziya) Generatori
  app.post('/api/pro-pretenziya', async (req, res) => {
    try {
      const { recipientType, senderName, senderPhone, recipientName, amount, deadlineDays, details } = req.body as {
        recipientType?: string;
        senderName?: string;
        senderPhone?: string;
        recipientName?: string;
        amount?: string;
        deadlineDays?: string;
        details?: string;
      };

      if (!details || !details.trim()) {
        res.status(400).json({ error: 'Ogohlantirish xati uchun holat tafsilotlarini kiriting.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `Qabul qiluvchi toifa: ${recipientType || 'Qarzdor / Tashkilot'}
Yuboruvchi (F.I.Sh.): ${senderName || '[F.I.Sh.]'}
Telefon: ${senderPhone || '[Telefon]'}
Qabul qiluvchi (F.I.Sh. / Tashkilot nomi): ${recipientName || '[Qabul qiluvchi]'}
Talab summasi / Nizo predmeti: ${amount || '[Ko‘rsatilmagan]'}
Ixtiyoriy bajarish muddati: ${deadlineDays || '10 kun'}
Holat tafsiloti: ${details.trim()}`,
        config: {
          systemInstruction:
            "O'zbekiston Respublikasi qonunchiligi (Fuqarolik kodeksi, Mehnat kodeksi, Iste'molchilar huquqlarini himoya qilish to'g'risidagi qonun) asosida sudgacha yuboriladigan qat'iy yuridik tildagi RASMIY OGOHLANTIRISH XATI (PRETENZIYA / TALABNOMA) matnini tuzib bering. Belgilangan muddatda talab bajarilmasa sudga murojaat qilinishi, davlat boji, penya va advokatlik xarajatlari ham undirilishi qat'iy ko'rsatilsin. Markdown belgilarini (**, ##, *) ishlatmang.",
        },
      });

      res.json({ content: response.text ?? '' });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 9b. Instant Streaming Uzbek WAV Endpoint (for zero-wait new Audio(url).play())
  app.get('/api/tts-stream', async (req, res) => {
    const rawText = typeof req.query.text === 'string' ? req.query.text : '';
    const cleaned = rawText.replace(/[*#`]/g, '').trim().slice(0, 300);
    if (!cleaned) {
      res.status(400).end();
      return;
    }

    const cacheKey = `Kore:${cleaned}`;
    const cachedWav = ttsWavCache.get(cacheKey);
    if (cachedWav) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(cachedWav.length));
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(cachedWav);
      return;
    }

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    let ttsAi: GoogleGenAI;
    try {
      ttsAi = getTtsAiClient();
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
      return;
    }
    const modelsToTry = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'] as const;
    const style =
      'Natural 1.0x normal speaking pace, clear and calm native Uzbek announcer reading aloud smoothly without speeding up';

    let headerSent = false;
    let lastErr: unknown = null;

    for (const model of modelsToTry) {
      if (clientClosed) return;
      const pcmParts: Buffer[] = [];
      let isFirstChunk = true;

      try {
        const stream = await ttsAi.models.generateContentStream(
          buildTtsRequestParams(model, cleaned, 'Kore', style)
        );

        for await (const chunk of stream) {
          if (clientClosed) return;
          const b64 = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (!b64) continue;

          const rawBuf = Buffer.from(b64, 'base64');
          const pcm = isFirstChunk ? extractPcmPayload(rawBuf) : rawBuf;
          isFirstChunk = false;
          if (pcm.length === 0) continue;

          pcmParts.push(pcm);

          if (!headerSent) {
            headerSent = true;
            res.setHeader('Content-Type', 'audio/wav');
            res.setHeader('Cache-Control', 'no-store');
            res.flushHeaders?.();
            res.write(createWavHeader(0x7ffff000));
          }

          res.write(pcm);
        }

        if (headerSent && pcmParts.length > 0) {
          const fullPcm = Buffer.concat(pcmParts);
          const fullWav = Buffer.concat([createWavHeader(fullPcm.length), fullPcm]);
          if (ttsWavCache.size >= 120) {
            const oldestKey = ttsWavCache.keys().next().value;
            if (oldestKey) ttsWavCache.delete(oldestKey);
          }
          ttsWavCache.set(cacheKey, fullWav);
          res.end();
          return;
        }
      } catch (err) {
        lastErr = err;
        if (headerSent) {
          res.end();
          return;
        }
      }
    }

    if (!headerSent) {
      const { status, message } = getGeminiErrorStatus(lastErr || new Error('Ovoz yaratib bo‘lmadi.'));
      res.status(status).json({ error: message });
    }
  });

  // 9c. Universal Uzbek TTS POST Endpoint
  app.post('/api/tts', async (req, res) => {
    try {
      const { text } = req.body as { text?: string };
      const cleaned = (text || '').replace(/[*#`]/g, '').trim();
      if (!cleaned) {
        res.status(400).json({ error: 'O‘qish uchun matn kiritilmadi.' });
        return;
      }

      const clipped = cleaned.slice(0, 1200);
      const audioBase64 = await synthesizeUzbekAudio(
        clipped,
        'Kore',
        'Natural 1.0x normal speaking pace, clear and calm native Uzbek announcer reading aloud smoothly without speeding up'
      );

      res.json({
        audioBase64,
        audioMimeType: 'audio/wav',
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 10. Floating Mini-Helper Natural Live Chat (supports multi-turn history & general + legal/cyber conversation)
  app.post('/api/quick-chat', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
      const bhmAmount = Number(body.bhmAmount) || 412000;
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;
      const rawHistory = Array.isArray(body.history) ? body.history : [];

      if (!message) {
        res.status(400).json({ error: 'Xabar matnini kiriting.' });
        return;
      }

      const historyText = rawHistory
        .slice(-6)
        .map((h) => {
          if (!h || typeof h !== 'object') return '';
          const rec = h as Record<string, unknown>;
          const speaker = rec.role === 'user' ? 'Foydalanuvchi' : 'Vexora';
          const text = typeof rec.text === 'string' ? rec.text.trim().slice(0, 500) : '';
          return text ? `${speaker}: ${text}` : '';
        })
        .filter(Boolean)
        .join('\n');

      const ai = getAiClient();
      const interaction = await runInteractionWithFallback(ai, {
        model: 'gemini-4-hydrogen',
        input: `${historyText ? `Oldingi suhbat:\n${historyText}\n\n` : ''}Foydalanuvchi xabari: ${message}\n(Ma’lumot uchun: hozirgi BHM = ${bhmAmount.toLocaleString('uz-UZ')} so‘m.)`,
        system_instruction:
          "Siz Vexora (vexora.uz) platformasining jonli, samimiy va aqlli o'zbekcha suhbatdosh yordamchisisiz.\n" +
          "MUHIM QOIDALAR:\n" +
          "1. Suhbat tabiiy va tirik insondek bo'lsin! Agar foydalanuvchi salomlashsa ('Salom', 'Assalomu alaykum', 'Qalaysiz'), kundalik savol bersa yoki texnik/umumiy narsa so'rasa — majburlab qonun moddalari tiqmang, samimiy, qisqa va aniq javob bering.\n" +
          "2. Agar foydalanuvchi huquq, jarima, shartnoma, mehnat, kiber-firibgarlik yoki xavfsizlik haqida so'rasa — O'zbekiston Respublikasi amaldagi qonunchiligi va tegishli kodeks moddalariga tayangan holda lo'nda (2-4 gapda) aniq yechim bering.\n" +
          "3. Vexora haqida ma'lumotlar: rasmiy Telegram kanalimiz @Vexorarasmiykanal (https://t.me/Vexorarasmiykanal), rasmiy botimiz @vexora_rasmiy_bot (https://t.me/vexora_rasmiy_bot), sayt vexora.uz. Vexora PRO kodlari VEXORA-XXXX (masalan VEXORA-2026) formatida.\n" +
          "4. Markdown belgilarini (*, #, **) ishlatmang. O'zbek tilida sof va tushunarli yozing." +
          getNameInstruction(userName),
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = (interaction.output_text || '').replace(/[*#`]/g, '').trim();
      res.json({ reply: reply || 'Savolingizni biroz aniqroq yozsangiz, jon deb yordam beraman.' });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 11. PRO: Jonli Sud Simulyatori (10 toughest questions + evaluation + winning strategy)
  app.post('/api/pro-court-sim', async (req, res) => {
    try {
      const { action, caseText, role, question, userAnswer, qaHistory, userName } = req.body as {
        action?: 'start' | 'evaluate' | 'strategy';
        caseText?: string;
        role?: string;
        question?: string;
        userAnswer?: string;
        qaHistory?: Array<{ question: string; answer: string }>;
        userName?: string;
      };

      if (action !== 'start' && action !== 'evaluate' && action !== 'strategy') {
        res.status(400).json({ error: 'Noto‘g‘ri simulyator amali ko‘rsatildi.' });
        return;
      }

      const ai = getAiClient();
      const nameNote = getNameInstruction(userName);

      if (action === 'start') {
        if (!caseText || !caseText.trim()) {
          res.status(400).json({ error: 'Sud ishi tafsilotini kiriting.' });
          return;
        }
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: `Rol: ${role || 'Da’vogar'}. Sud ishi: ${caseText.trim()}`,
          config: {
            systemInstruction:
              "Siz O'zbekiston sudyasi va qarshi tomon advokati rolining eng qat'iy simulyatorisiz. Berilgan sud ishi bo'yicha sudda beriladigan 10 ta eng qiyin, chalg'ituvchi va hal qiluvchi savolni tuzing (ba'zisini 'Sudya', ba'zisini 'Qarshi tomon advokati' bersin). Har bir savolga qisqa yuridik maslahat (hint) ham yozing." +
              nameNote,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                intro: { type: Type.STRING, description: 'Simulyatsiya boshlanishi bo‘yicha 1 gaplik murojaat' },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      index: { type: Type.INTEGER },
                      speaker: { type: Type.STRING, description: "'Sudya' yoki 'Qarshi tomon advokati'" },
                      question: { type: Type.STRING },
                      hint: { type: Type.STRING },
                    },
                    required: ['index', 'speaker', 'question', 'hint'],
                  },
                },
              },
              required: ['intro', 'questions'],
            },
          },
        });
        res.json(parseAiJson<Record<string, unknown>>(response.text));
        return;
      }

      if (action === 'evaluate') {
        if (!question?.trim() || !userAnswer?.trim()) {
          res.status(400).json({ error: 'Baholash uchun savol va javob matnini kiriting.' });
          return;
        }
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: `Ish: ${caseText || ''}\nSavol: ${question}\nFoydalanuvchi javobi: ${userAnswer}`,
          config: {
            systemInstruction:
              "Siz O'zbekiston sud amaliyoti bo'yicha ekspertsiz. Sudda berilgan savolga foydalanuvchi bergan javobni 10 ballik tizimda baholang, kamchiliklarini ko'rsating va O'zbekiston FPK/MJtK/FK bo'yicha eng to'g'ri, g'alaba keltiradigan namunaviy javobni yozing." +
              nameNote,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.INTEGER },
                feedback: { type: Type.STRING },
                betterAnswer: { type: Type.STRING },
              },
              required: ['score', 'feedback', 'betterAnswer'],
            },
          },
        });
        res.json(parseAiJson<Record<string, unknown>>(response.text));
        return;
      }

      const historyText = (qaHistory || [])
        .map((item, idx) => `${idx + 1}) ${item.question}\nJavob: ${item.answer}`)
        .join('\n\n');
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `Ish: ${caseText || ''}\nRol: ${role || 'Da’vogar'}\nSavol-javoblar:\n${historyText || 'Barcha 10 ta savol asosida'}`,
        config: {
          systemInstruction:
            "O'zbekiston FPK va sud amaliyotiga tayanib, fuqaroning sudda g'alaba qozonishi uchun aniq, qadam-baqadam YUTISH STRATEGIYASINI (dalillar tartibi, rad etilishi kerak bo'lgan qarshi dalillar, kodeks moddalari, yakuniy nutq formulasi) sof o'zbek tilida tuzib bering. Markdown yulduzchalarisiz yozing." +
            nameNote,
        },
      });
      res.json({ strategy: response.text ?? '' });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 12. PRO: Firibgar va Hamkorni 10 Soniyada Fosh Qilish
  app.post('/api/pro-scam-check', async (req, res) => {
    try {
      const { companyName, stir, suspiciousInput, userName } = req.body as {
        companyName?: string;
        stir?: string;
        suspiciousInput?: string;
        userName?: string;
      };

      if (!companyName?.trim() && !stir?.trim() && !suspiciousInput?.trim()) {
        res.status(400).json({ error: 'Firma nomi, STIR (INN) yoki shubhali shartnoma/havolani kiriting.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `Firma/shaxs: ${companyName || 'Kiritilmagan'}\nSTIR (INN): ${stir || 'Kiritilmagan'}\nShartnoma matni yoki havola: ${suspiciousInput || 'Kiritilmagan'}`,
        config: {
          systemInstruction:
            "Siz O'zbekistondagi moliyaviy va yuridik xavfsizlik ekspertisiz. Berilgan firma nomi, 9 xonali STIR (INN) tuzilishi, shartnoma matni yoki Telegram/veb havoladagi firibgarlik alomatlarini (JK 168-modda, 100% oldindan to'lov tuzoqlari, litsenziyasiz faoliyat, domen/rekvizit soxtaligi) tahlil qiling. Eslatma: jonli davlat bazasiga kirishimiz yo'q, shuning uchun xavf omillarini aniq ko'rsatib, foydalanuvchi aynan qaysi rasmiy O'zbekiston reestrlaridan (my.gov.uz, mib.uz, sud.uz, my.soliq.uz, fo.birdarcha.uz) qanday tekshirishi kerakligini qadam-baqadam yozing." +
            getNameInstruction(userName),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              riskLevel: { type: Type.STRING, description: "'yuqori', 'o‘rta', yoki 'past'" },
              verdictTitle: { type: Type.STRING },
              summary: { type: Type.STRING },
              redFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
              legalBasis: { type: Type.STRING },
              officialCheckSteps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    portal: { type: Type.STRING },
                    url: { type: Type.STRING },
                    instruction: { type: Type.STRING },
                  },
                  required: ['portal', 'url', 'instruction'],
                },
              },
            },
            required: ['riskLevel', 'verdictTitle', 'summary', 'redFlags', 'legalBasis', 'officialCheckSteps'],
          },
        },
      });

      res.json(parseAiJson<Record<string, unknown>>(response.text));
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 13. PRO: Jarima va Qarzlarni Qonuniy Bekor Qilish (Shikoyat Ustasi)
  app.post('/api/pro-annulment', async (req, res) => {
    try {
      const {
        docText,
        imageBase64,
        mimeType,
        fullName,
        address,
        courtName,
        userName,
      } = req.body as {
        docText?: string;
        imageBase64?: string;
        mimeType?: string;
        fullName?: string;
        address?: string;
        courtName?: string;
        userName?: string;
      };

      if (!docText?.trim() && !imageBase64) {
        res.status(400).json({ error: 'Jarima qarori yoki qarz hujjati matni/rasmini yuklang.' });
        return;
      }

      const ai = getAiClient();
      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
      if (imageBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }
      parts.push({
        text: `Sud: ${courtName || 'Tegishli tumanlararo ma’muriy / fuqarolik sudi'}\nArizachi: ${fullName || '[F.I.Sh.]'}\nManzil: ${address || '[Manzil]'}\nHujjat/vaziyat: ${docText?.trim() || 'Yuklangan qaror/qarz hujjati rasmini o‘qib tahlil qiling.'}`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: { parts },
        config: {
          systemInstruction:
            "Siz O'zbekiston ma'muriy va fuqarolik protsessual huquqi bo'yicha advokatsiz. Yuklangan jarima qarori yoki qarz/MIB talabnomasi matni/rasmidagi protsessual xatolarni (MJtK 17, 18, 36, 271, 281, 309, 315-moddalar; FK 150-modda 3 yillik da'vo muddati; xabardor qilinmaslik, dalil yetishmasligi) toping va jarima/qarzni bekor qilish uchun sudga tayyor rasmiy SHIKOYAT ARIZASINI tuzing (markdown belgilarisiz)." +
            getNameInstruction(userName),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              canCancel: { type: Type.BOOLEAN },
              likelihood: { type: Type.STRING, description: "'yuqori', 'o‘rta', yoki 'past'" },
              verdictTitle: { type: Type.STRING },
              proceduralErrors: { type: Type.ARRAY, items: { type: Type.STRING } },
              legalArticles: { type: Type.ARRAY, items: { type: Type.STRING } },
              complaintLetter: { type: Type.STRING },
            },
            required: ['canCancel', 'likelihood', 'verdictTitle', 'proceduralErrors', 'legalArticles', 'complaintLetter'],
          },
        },
      });

      res.json(parseAiJson<Record<string, unknown>>(response.text));
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 15. Kiber-Himoya va Firibgarlik Radari (Matn, Havola, Telefon, Rasm va Chuqur Fayl Forensikasi)
  app.post('/api/cyber-shield', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const rawInputType = typeof body.inputType === 'string' ? body.inputType.trim().slice(0, 80) : 'umumiy';
      const rawText = typeof body.text === 'string' ? body.text.trim().slice(0, 6000) : '';
      const rawUrl = typeof body.url === 'string' ? body.url.trim().slice(0, 1000) : '';
      const rawPhone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 60) : '';
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;
      const rawFileReport =
        body.fileReport && typeof body.fileReport === 'object' ? (body.fileReport as Record<string, unknown>) : null;

      if (!rawText && !rawUrl && !rawPhone && !imageBase64 && !rawFileReport) {
        res.status(400).json({
          error: 'Tahlil qilish uchun shubhali SMS/matn, havola, telefon raqami, rasm yoki fayl (.apk, .ahk, .exe, .bat, .pdf, .zip) kiriting.',
        });
        return;
      }

      if (imageBase64) {
        if (!mimeType.startsWith('image/')) {
          res.status(400).json({ error: 'Faqat rasm fayllari (JPG, PNG, WebP, GIF) multimodal ko‘rishga qabul qilinadi.' });
          return;
        }
        if (imageBase64.length > 14_000_000) {
          res.status(400).json({ error: 'Yuklangan rasm hajmi juda katta (maksimum 10 MB).' });
          return;
        }
      }

      let fileSummaryBlock = '';
      if (rawFileReport) {
        const safeName = typeof rawFileReport.fileName === 'string' ? rawFileReport.fileName.slice(0, 200) : 'fayl';
        const safeExt = typeof rawFileReport.extension === 'string' ? rawFileReport.extension.slice(0, 30) : '';
        const safeSize = Number(rawFileReport.sizeBytes) || 0;
        const safeSha = typeof rawFileReport.sha256 === 'string' ? rawFileReport.sha256.slice(0, 100) : '';
        const safeMagic = typeof rawFileReport.magicSignature === 'string' ? rawFileReport.magicSignature.slice(0, 140) : '';
        const isSpoofed = Boolean(rawFileReport.isSpoofedExtension);
        const signals = Array.isArray(rawFileReport.riskSignals)
          ? rawFileReport.riskSignals.map((s) => String(s).slice(0, 240)).slice(0, 20)
          : [];
        const entries = Array.isArray(rawFileReport.archiveEntries)
          ? rawFileReport.archiveEntries.map((s) => String(s).slice(0, 160)).slice(0, 25)
          : [];
        const perms = Array.isArray(rawFileReport.permissionsDetected)
          ? rawFileReport.permissionsDetected.map((s) => String(s).slice(0, 80)).slice(0, 20)
          : [];
        const urls = Array.isArray(rawFileReport.extractedUrls)
          ? rawFileReport.extractedUrls.map((s) => String(s).slice(0, 200)).slice(0, 12)
          : [];
        const snippet = typeof rawFileReport.scriptSnippet === 'string' ? rawFileReport.scriptSnippet.slice(0, 1800) : '';

        fileSummaryBlock = [
          `FAYL STATIK FORENSIK HISOBOTI (fayl bajarilmagan, faqat binar/sarlavha tahlili):`,
          `- Fayl nomi: ${safeName} (Kengaytmasi: ${safeExt}, Hajmi: ${safeSize} bayt)`,
          `- SHA-256: ${safeSha}`,
          `- Haqiqiy fayl imzosi (Magic Bytes): ${safeMagic}`,
          `- Kengaytma soxtalashtirilganmi: ${isSpoofed ? 'HA — JIDDIY XAVF' : 'Yo‘q'}`,
          signals.length > 0 ? `- Aniqlangan xavfli signallar:\n  * ${signals.join('\n  * ')}` : '- Statik signallar: maxsus troyan imzosi topilmadi',
          perms.length > 0 ? `- Android/Tizim ruxsatlari: ${perms.join(', ')}` : '',
          entries.length > 0 ? `- Arxiv/APK ichidagi fayllar (namuna): ${entries.join(', ')}` : '',
          urls.length > 0 ? `- Fayl ichidan ajratilgan havolalar:\n  * ${urls.join('\n  * ')}` : '',
          snippet ? `- Skript / matn kodi parchasi:\n${snippet}` : '',
        ]
          .filter(Boolean)
          .join('\n');
      }

      const promptSegments = [
        `Tekshiruv turi: ${rawInputType || 'umumiy'}`,
        rawPhone ? `Tekshirilayotgan telefon raqami: ${rawPhone}` : '',
        rawUrl ? `Tekshirilayotgan havola/domen (tahlil uchun matn sifatida): ${rawUrl}` : '',
        rawText ? `Matn / SMS / Taklif mazmuni:\n${rawText}` : '',
        fileSummaryBlock,
        imageBase64 && !rawText && !rawUrl && !fileSummaryBlock
          ? 'Yuklangan to‘lov cheki, yozishma yoki sayt skrinshotini sinchiklab o‘qib, soxtalik va firibgarlik belgilarini aniqlang.'
          : '',
      ].filter(Boolean);

      const inputPayload: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
      > = [];

      if (imageBase64 && mimeType) {
        inputPayload.push({ type: 'image', mime_type: mimeType, data: imageBase64 });
      }
      inputPayload.push({ type: 'text', text: promptSegments.join('\n\n') });

      const ai = getAiClient();
      const interaction = await runInteractionWithFallback(ai, {
        model: 'gemini-4-hydrogen',
        input: inputPayload,
        system_instruction:
          "Siz Vexora Kiber-Himoya markazining bosh kiberxavfsizlik tahlilchisi va O'zbekiston jinoyat huquqi bo'yicha katta ekspertisiz.\n" +
          "VAZIFA: Foydalanuvchi yuborgan SMS, Telegram/veb-havola, telefon raqami, rasm/chek yoki fayl (.apk, .ahk, .exe, .bat, .pdf, .zip) forensik hisobotini CHUQUR, MANTIQIY VA 100% OB'EKTIV tahlil qiling.\n" +
          "FAYL VA SKRIPT TAHLILI QOIDALARI:\n" +
          "- Agar faylda kengaytma soxtalashtirilgan bo'lsa (masalan .pdf niqobidagi .exe yoki qo'shaloq kengaytma .pdf.exe), yoki .apk ichida READ_SMS, RECEIVE_SMS, BIND_ACCESSIBILITY_SERVICE, REQUEST_INSTALL_PACKAGES ruxsatlari bo'lsa, yoki .ahk/.bat/.ps1/.exe ichida klaviatura tutish (keylogger), Telegram bot API ga ma'lumot jo'natish, powershell -enc, PDF /JavaScript chiqsa — bularning har birini batafsil tushuntiring va riskPercent 80-99% ('kritik' yoki 'yuqori_xavf') qo'ying.\n" +
          "- Agar fayl oddiy toza .pdf yoki xavfli ruxsat/buyruqsiz fayl bo'lsa — buni xolis ayting (yolg'on vahima qilmang), ammo noma'lum .apk/.exe/.bat/.ahk fayllarni tekshirilmagan manbadan ochmaslik bo'yicha oqilona ehtiyot choralarini yozing.\n" +
          "HAVOLA VA SMS TAHLILI:\n" +
          "- Rasmiy O'zbekiston davlat portallari (my.gov.uz, lex.uz, sud.uz, soliq.uz, cyber102.uz) va rasmiy domenlar soxta emas — agar ularda OTP so'rash yoki typosquatting (my-gov-uz.click, uzum-bonus.xyz) bo'lmasa riskPercent 5-18% ('xavfsiz').\n" +
          "- Agar OTP/SMS kod, karta CVV, 100% oldindan shaxsiy kartaga to'lov yoki soxta domen bo'lsa — riskPercent 75-100%.\n" +
          "HUQUQIY ASOS: O'zbekiston Jinoyat kodeksining 168-moddasi (Firibgarlik), 169-moddasi (O'g'irlik — AT orqali mablag' o'g'irlash), 278-1–278-7-moddalari (Kompyuter axborotidan qonunga xilof foydalanish, zararli dasturlar yaratish va tarqatish) ga aniq tayaning.\n" +
          "MUROJAAT TARTIBI: 102 va cyber102.uz Kiberxavfsizlik markaziga murojaat qilish hamda dalillarni (SHA-256, skrinshot, havola) saqlash qadamlarini bering. Markdown belgilarisiz sof o'zbek tilida yozing." +
          getNameInstruction(userName),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              riskPercent: { type: 'integer', description: '0 dan 100 gacha xavf foizi' },
              riskLevel: { type: 'string', description: "'xavfsiz', 'shubhali', 'yuqori_xavf', yoki 'kritik'" },
              scamCategory: { type: 'string' },
              verdictTitle: { type: 'string' },
              legalConclusion: { type: 'string' },
              jkArticles: { type: 'array', items: { type: 'string' } },
              detectedIndicators: { type: 'array', items: { type: 'string' } },
              immediateActions: { type: 'array', items: { type: 'string' } },
              cyber102Steps: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'riskPercent',
              'riskLevel',
              'scamCategory',
              'verdictTitle',
              'legalConclusion',
              'jkArticles',
              'detectedIndicators',
              'immediateActions',
              'cyber102Steps',
            ],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(interaction.output_text);
      const rawPercent = Number(parsed.riskPercent);
      const clampedPercent = Number.isFinite(rawPercent) ? Math.max(0, Math.min(100, Math.round(rawPercent))) : 50;
      const validLevels = new Set(['xavfsiz', 'shubhali', 'yuqori_xavf', 'kritik']);
      const normalizedLevel =
        typeof parsed.riskLevel === 'string' && validLevels.has(parsed.riskLevel)
          ? parsed.riskLevel
          : clampedPercent >= 80
            ? 'kritik'
            : clampedPercent >= 60
              ? 'yuqori_xavf'
              : clampedPercent >= 30
                ? 'shubhali'
                : 'xavfsiz';

      res.json({
        riskPercent: clampedPercent,
        riskLevel: normalizedLevel,
        scamCategory: typeof parsed.scamCategory === 'string' ? parsed.scamCategory : 'Kiber-xavfsizlik tekshiruvi',
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Tekshiruv xulosasi',
        legalConclusion: typeof parsed.legalConclusion === 'string' ? parsed.legalConclusion : '',
        jkArticles: Array.isArray(parsed.jkArticles) ? parsed.jkArticles.map(String) : [],
        detectedIndicators: Array.isArray(parsed.detectedIndicators) ? parsed.detectedIndicators.map(String) : [],
        immediateActions: Array.isArray(parsed.immediateActions) ? parsed.immediateActions.map(String) : [],
        cyber102Steps: Array.isArray(parsed.cyber102Steps) ? parsed.cyber102Steps.map(String) : [],
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 16. 2026 Qonunlardagi O‘zgarishlar Radari — AI savol-javob (barcha foydalanuvchilar uchun)
  app.post('/api/law-radar-ask', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const lawTitle = typeof body.lawTitle === 'string' ? body.lawTitle.trim().slice(0, 300) : '';
      const lawArticle = typeof body.lawArticle === 'string' ? body.lawArticle.trim().slice(0, 200) : '';
      const lawSummary = typeof body.lawSummary === 'string' ? body.lawSummary.trim().slice(0, 1500) : '';
      const question = typeof body.question === 'string' ? body.question.trim().slice(0, 2000) : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!question && !lawTitle) {
        res.status(400).json({ error: 'Qonun mavzusi yoki savolingizni kiriting.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `Qonun/o‘zgarish: ${lawTitle}\nModda/Hujjat: ${lawArticle}\nQisqa mazmuni: ${lawSummary}\nFoydalanuvchi savoli: ${question || 'Ushbu qonun o‘zgarishini oddiy tilda tushuntirib bering: nima o‘zgardi, kimga ta’sir qiladi va fuqaro nima qilishi kerak?'}`,
        config: {
          systemInstruction:
            "Siz O'zbekiston Respublikasi qonunchiligi bo'yicha huquqshunossiz. Faqat haqiqiy, amaldagi O'zbekiston Respublikasi kodekslari va qonunlariga (Konstitutsiya, MJtK, FK, MK, JK, Iste'molchilar huquqlari to'g'risidagi qonun) asoslanib javob bering. Hech qanday to'qima raqam, to'qima telefon yoki tasdiqlanmagan qaror raqamini o'ylab topmang; agar aniq mahalliy tarif yoki hujjat matnini tekshirish zarur bo'lsa, rasmiy lex.uz portali orqali ko'rishni tavsiya qiling. Javobni oddiy xalqchil o'zbek tilida, markdown belgilarisiz bering." +
            getNameInstruction(userName),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              whatChanged: { type: Type.STRING },
              whoIsAffected: { type: Type.STRING },
              whatToDo: { type: Type.ARRAY, items: { type: Type.STRING } },
              legalArticles: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['headline', 'whatChanged', 'whoIsAffected', 'whatToDo', 'legalArticles'],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(response.text);
      res.json({
        headline: typeof parsed.headline === 'string' ? parsed.headline : lawTitle || 'Huquqiy tushuntirish',
        whatChanged: typeof parsed.whatChanged === 'string' ? parsed.whatChanged : '',
        whoIsAffected: typeof parsed.whoIsAffected === 'string' ? parsed.whoIsAffected : '',
        whatToDo: Array.isArray(parsed.whatToDo) ? parsed.whatToDo.map(String) : [],
        legalArticles: Array.isArray(parsed.legalArticles) ? parsed.legalArticles.map(String) : [],
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 17. PRO: Xalqaro va O‘zbekiston Mehnat Migratsiyasi Huquqiy Qalqoni
  app.post('/api/pro-migration-shield', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const country = typeof body.country === 'string' ? body.country.trim().slice(0, 120) : '';
      const problemType = typeof body.problemType === 'string' ? body.problemType.trim().slice(0, 160) : '';
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 150) : '';
      const passportNumber = typeof body.passportNumber === 'string' ? body.passportNumber.trim().slice(0, 60) : '';
      const cityAbroad = typeof body.cityAbroad === 'string' ? body.cityAbroad.trim().slice(0, 150) : '';
      const employerName = typeof body.employerName === 'string' ? body.employerName.trim().slice(0, 200) : '';
      const phoneOrContact = typeof body.phoneOrContact === 'string' ? body.phoneOrContact.trim().slice(0, 100) : '';
      const details = typeof body.details === 'string' ? body.details.trim().slice(0, 6000) : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!country || !details) {
        res.status(400).json({ error: 'Davlatni tanlang va yuzaga kelgan muammo tafsilotini yozing.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [
          `Davlat: ${country}`,
          `Muammo turi: ${problemType || 'Mehnat migratsiyasi nizosi'}`,
          `Fuqaro F.I.Sh.: ${fullName || '[F.I.Sh.]'}`,
          `Pasport seriyasi/raqami: ${passportNumber || '[Pasport ma’lumoti]'}`,
          `Chet eldagi shahar/hudud: ${cityAbroad || '[Shahar/hudud]'}`,
          `Ish beruvchi / Tashkilot: ${employerName || '[Ish beruvchi nomi]'}`,
          `Aloqa telefoni: ${phoneOrContact || '[Telefon raqam]'}`,
          `Vaziyat tafsiloti:\n${details}`,
        ].join('\n'),
        config: {
          systemInstruction:
            "Siz O'zbekiston Respublikasining mehnat migratsiyasi, konsullik huquqi va xalqaro mehnat standartlari bo'yicha yuqori malakali yuristisiz.\n" +
            "QAT'IY QOIDALAR:\n" +
            "1. Faqat haqiqiy O'zbekiston qonunchiligi va rasmiy idoralarga tayaning: O'zbekiston Respublikasi Konstitutsiyasi (23-modda — chet eldagi fuqarolarni davlat tomonidan himoya qilish va homiylik), O'zbekiston Tashqi mehnat migratsiyasi agentligi (rasmiy 1282 ishonch telefoni va migration.uz portali), O'zbekiston Tashqi ishlar vazirligi (gov.uz/mfa) va tegishli davlatdagi O'zbekiston Elchixonasi / Bosh konsulxonasi.\n" +
            "2. Hech qanday to'qima telefon raqam, to'qima ko'cha manzili yoki soxta qonun raqami yozmang. Elchixona mahalliy manzilini bilmasangiz, aniq manzil va konsul raqamini migration.uz yoki gov.uz/mfa orqali olishni ko'rsating.\n" +
            "3. Agar pasport olib qo'yilgan bo'lsa, pasport fuqaroning va davlatning mulki ekanligi hamda uni ushlab turish noqonuniyligi haqida aniq huquqiy tayanch bering.\n" +
            "4. 'embassyLetter' maydonida O'zbekiston Respublikasining ushbu davlatdagi Elchixonasi (Konsullik bo'limi) hamda Tashqi mehnat migratsiyasi agentligi nomiga yuborish uchun to'liq rasmiy murojaat xatini tuzing (markdown belgilarisiz).\n" +
            getNameInstruction(userName),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              urgencyLevel: { type: Type.STRING, description: "'shoshilinch', 'yuqori', yoki 'o‘rta'" },
              verdictTitle: { type: Type.STRING },
              legalBasis: { type: Type.STRING },
              rescuePlan: { type: Type.ARRAY, items: { type: Type.STRING } },
              evidenceToCollect: { type: Type.ARRAY, items: { type: Type.STRING } },
              embassyLetter: { type: Type.STRING },
            },
            required: ['urgencyLevel', 'verdictTitle', 'legalBasis', 'rescuePlan', 'evidenceToCollect', 'embassyLetter'],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(response.text);
      const validUrgency = new Set(['shoshilinch', 'yuqori', 'o‘rta']);
      const urgencyLevel =
        typeof parsed.urgencyLevel === 'string' && validUrgency.has(parsed.urgencyLevel)
          ? parsed.urgencyLevel
          : 'yuqori';

      res.json({
        urgencyLevel,
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Mehnat migratsiyasi himoya rejasi',
        legalBasis: typeof parsed.legalBasis === 'string' ? parsed.legalBasis : '',
        rescuePlan: Array.isArray(parsed.rescuePlan) ? parsed.rescuePlan.map(String) : [],
        evidenceToCollect: Array.isArray(parsed.evidenceToCollect) ? parsed.evidenceToCollect.map(String) : [],
        embassyLetter: typeof parsed.embassyLetter === 'string' ? parsed.embassyLetter : '',
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 18. PRO: Kommunal To‘lovlar (Elektr, Gaz, Suv) Asossiz Qarzdorlikka Qarshi Himoya
  app.post('/api/pro-utility-shield', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const utilityType = body.utilityType === 'gaz' || body.utilityType === 'suv' ? body.utilityType : 'elektr';
      const lastReceiptReading =
        body.lastReceiptReading !== undefined && body.lastReceiptReading !== '' ? Number(body.lastReceiptReading) : NaN;
      const currentMeterReading =
        body.currentMeterReading !== undefined && body.currentMeterReading !== '' ? Number(body.currentMeterReading) : NaN;
      const claimedDebtUzs =
        body.claimedDebtUzs !== undefined && body.claimedDebtUzs !== '' ? Number(body.claimedDebtUzs) : NaN;
      const unitTariffUzs =
        body.unitTariffUzs !== undefined && body.unitTariffUzs !== '' ? Number(body.unitTariffUzs) : NaN;

      const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 150) : '';
      const address = typeof body.address === 'string' ? body.address.trim().slice(0, 250) : '';
      const accountNumber = typeof body.accountNumber === 'string' ? body.accountNumber.trim().slice(0, 80) : '';
      const meterSerial = typeof body.meterSerial === 'string' ? body.meterSerial.trim().slice(0, 80) : '';
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 3000) : '';
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      const hasValidReadings =
        Number.isFinite(lastReceiptReading) &&
        Number.isFinite(currentMeterReading) &&
        lastReceiptReading >= 0 &&
        currentMeterReading >= 0;

      if (!hasValidReadings && !imageBase64) {
        res.status(400).json({
          error: 'Oxirgi chek ko‘rsatkichi va hozirgi hisoblagich raqamini kiriting yoki hisoblagich/chek rasmini yuklang.',
        });
        return;
      }
      if (!Number.isFinite(claimedDebtUzs) || claimedDebtUzs < 0) {
        res.status(400).json({ error: 'Idora yozgan qarz summasini (so‘mda) to‘g‘ri kiriting.' });
        return;
      }
      if (imageBase64) {
        if (!mimeType.startsWith('image/')) {
          res.status(400).json({ error: 'Faqat rasm fayllari (JPG, PNG, WebP) qabul qilinadi.' });
          return;
        }
        if (imageBase64.length > 14_000_000) {
          res.status(400).json({ error: 'Yuklangan rasm hajmi juda katta (maksimum 10 MB).' });
          return;
        }
      }

      const unitLabel = utilityType === 'elektr' ? 'kVt·soat' : 'm³';
      const providerTitle =
        utilityType === 'elektr'
          ? '«Hududiy elektr tarmoqlari» AJ (tuman/shahar ETK filiali)'
          : utilityType === 'gaz'
            ? '«Hududgazta’minot» AJ (tuman/shahar gaz ta’minoti bo‘limi)'
            : '«O‘zsuvta’minot» AJ (hududiy suv ta’minoti korxonasi)';

      const actualUsage = hasValidReadings ? Math.max(0, Number((currentMeterReading - lastReceiptReading).toFixed(2))) : 0;
      const hasTariff = Number.isFinite(unitTariffUzs) && unitTariffUzs > 0;
      const computedFairAmount = hasValidReadings && hasTariff ? Math.round(actualUsage * unitTariffUzs) : null;
      const computedUnfounded =
        computedFairAmount !== null ? Math.max(0, Math.round(claimedDebtUzs - computedFairAmount)) : null;

      const ai = getAiClient();
      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
      if (imageBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }

      parts.push({
        text: [
          `Xizmat turi: ${providerTitle}`,
          `Abonent F.I.Sh.: ${fullName || '[F.I.Sh.]'}`,
          `Manzil: ${address || '[Yashash manzili]'}`,
          `Shaxsiy hisob raqami: ${accountNumber || '[Abonent hisob raqami]'}`,
          `Hisoblagich raqami: ${meterSerial || '[Hisoblagich raqami]'}`,
          hasValidReadings
            ? `Oxirgi to‘lov cheki ko‘rsatkichi: ${lastReceiptReading} ${unitLabel}\nHozirgi hisoblagich ko‘rsatkichi: ${currentMeterReading} ${unitLabel}\nHaqiqiy farq (iste’mol): ${actualUsage} ${unitLabel}`
            : 'Ko‘rsatkichlar yuklangan hisoblagich/chek rasmida ko‘rsatilgan.',
          `Idora yozgan qarz summasi: ${Math.round(claimedDebtUzs).toLocaleString('uz-UZ')} so‘m`,
          hasTariff
            ? `Foydalanuvchi ko‘rsatgan tarif: ${unitTariffUzs} so‘m / ${unitLabel}. Hisoblangan haqiqiy summa: ${computedFairAmount?.toLocaleString('uz-UZ')} so‘m. Asossiz ortiqcha qarz: ${computedUnfounded?.toLocaleString('uz-UZ')} so‘m.`
            : 'Aniq tarif foydalanuvchi tomonidan kiritilmagan — rasm/raqamlar asosida haqiqiy iste’molni tahlil qiling, to‘qima tarif yozmang.',
          notes ? `Qo‘shimcha izoh: ${notes}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: { parts },
        config: {
          systemInstruction:
            "Siz O'zbekiston kommunal xo'jalik va iste'molchilar huquqini himoya qilish bo'yicha advokatsiz.\n" +
            "QAT'IY QOIDALAR:\n" +
            "1. O'zbekiston Respublikasining «Iste'molchilarning huquqlarini himoya qilish to'g'risida»gi Qonuni (xususan 4, 19, 21 va 29-moddalar — ko'rsatilmagan xizmat uchun haq undirish taqiqlanishi, hisoblagich ko'rsatkichlari asosida qayta hisob-kitob qilish), hamda elektr/gaz/suv ta'minoti qoidalariga tayaning.\n" +
            "2. Agar yuklangan rasm bo'lsa, undagi hisoblagich ko'rsatkichi yoki chek raqamlarini tekshiring. Hech qachon to'qima tarif stavkalari yoki to'qima telefon raqamlarini o'ylab topmang (faqat rasmiy Raqobat qo'mitasi ishonch raqami 1159 ni shikoyat zaxirasi sifatida keltirish mumkin).\n" +
            "3. 'demandLetter' maydonida tegishli idoraga (" +
            providerTitle +
            ") hisoblagichni nazorat ko'rigidan o'tkazish dalolatnomasini tuzish va asossiz yozilgan qarzdorlikni hisobdan chiqarish bo'yicha to'liq rasmiy TALABNOMA (pretenziya) xatini yozing (markdown belgilarisiz).\n" +
            getNameInstruction(userName),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              actualUsage: { type: Type.NUMBER },
              hasOvercharge: { type: Type.BOOLEAN },
              overchargeVerdict: { type: Type.STRING },
              legalBasis: { type: Type.STRING },
              inspectionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              demandLetter: { type: Type.STRING },
            },
            required: ['actualUsage', 'hasOvercharge', 'overchargeVerdict', 'legalBasis', 'inspectionSteps', 'demandLetter'],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(response.text);
      const finalUsage = hasValidReadings
        ? actualUsage
        : Number.isFinite(Number(parsed.actualUsage))
          ? Math.max(0, Number(parsed.actualUsage))
          : 0;

      res.json({
        actualUsage: finalUsage,
        unitLabel,
        hasOvercharge: typeof parsed.hasOvercharge === 'boolean' ? parsed.hasOvercharge : (computedUnfounded ?? 1) > 0,
        overchargeVerdict: typeof parsed.overchargeVerdict === 'string' ? parsed.overchargeVerdict : 'Qayta hisob-kitob talabnomasi tayyor.',
        estimatedFairAmountUzs: computedFairAmount,
        unfoundedDebtUzs: computedUnfounded,
        legalBasis: typeof parsed.legalBasis === 'string' ? parsed.legalBasis : '',
        inspectionSteps: Array.isArray(parsed.inspectionSteps) ? parsed.inspectionSteps.map(String) : [],
        demandLetter: typeof parsed.demandLetter === 'string' ? parsed.demandLetter : '',
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 19. Vexora PRO: Kiber-Detektiv (Telefon, Karta BIN, Telegram @username)
  app.post('/api/pro-cyber-detective', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const targetType = typeof body.targetType === 'string' ? body.targetType.trim().slice(0, 60) : 'telefon';
      const rawQuery = typeof body.query === 'string' ? body.query.trim().slice(0, 300) : '';
      const context = typeof body.context === 'string' ? body.context.trim().slice(0, 2000) : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!rawQuery) {
        res.status(400).json({ error: 'Tekshirish uchun telefon raqami, karta boshlang‘ich 6–8 raqami yoki Telegram @username kiriting.' });
        return;
      }

      // Never store or forward full 16-digit PANs in full — mask middle digits if a full card was pasted
      const safeQuery = rawQuery.replace(/\b(\d{6})\d{6,8}(\d{2,4})\b/g, '$1******$2');

      const ai = getAiClient();
      const interaction = await runInteractionWithFallback(ai, {
        model: 'gemini-4-hydrogen',
        input: `Tekshiruv turi: ${targetType}\nKiritilgan identifikator: ${safeQuery}\nQo‘shimcha vaziyat: ${context || 'Ko‘rsatilmagan'}`,
        system_instruction:
          "Siz Vexora PRO tizimidagi 'Vexora Kiber-Detektiv' — O'zbekiston kiberxavfsizlik va moliyaviy firibgarlik sxemalarini tekshiruvchi ekspertsiz.\n" +
          "QAT'IY QOIDALAR:\n" +
          "1. TELEFON RAQAMI: O'zbekiston (+998 90/91 Beeline, 93/94/50 Ucell, 99/95 Uzmobile, 97/88 Mobiuz, 71/78 shahar) hamda xalqaro VoIP/xorijiy (+44, +1, +7, +371, +90 va h.k.) prefikslarini tekshiring. O'zbekiston banklari nomidan xorijiy yoki oddiy mobil raqamlardan qo'ng'iroq qilib SMS-kod (OTP) so'rash klassik vishing/social engineering firibgarligidir. Shuningdek, tasdiqlanmagan qora ro'yxat da'volarini to'qib chiqarmang — tuzilma, operator prefiksi va xatti-harakat alomatlari bo'yicha xolis xulosa bering.\n" +
          "2. KARTA RAQAMI (BIN): 8600/5614 (Uzcard), 9860/4073 (Humo), 4xxx (Visa), 5xxx (Mastercard) tuzilmasini tushuntiring; hech qachon karta CVV, amal qilish muddati yoki SMS-kod bermaslikni ogohlantiring. Agar begonaga 100% oldindan pul o'tkazish so'ralayotgan bo'lsa xavfni aniq ko'rsating.\n" +
          "3. TELEGRAM @USERNAME: Typosquatting (_support, _admin, _bot_official, bonus, p2p_kassa), yashirin profil, shaxsiy kartaga pul so'rash sxemalarini chuqur tahlil qiling.\n" +
          "4. O'zbekiston JK 168-modda (Firibgarlik), 169-modda va IIV Kiberxavfsizlik markazi (102 / cyber102.uz) tartibini bering. Markdown belgilarisiz sof o'zbek tilida yozing." +
          getNameInstruction(userName),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              trustScore: { type: 'integer', description: '0 dan 100 gacha ishonchlilik balli (100 = eng ishonchli)' },
              riskLevel: { type: 'string', description: "'xavfsiz', 'shubhali', 'yuqori_xavf', yoki 'kritik'" },
              targetType: { type: 'string' },
              verdictTitle: { type: 'string' },
              identityAnalysis: { type: 'string' },
              scamPatterns: { type: 'array', items: { type: 'string' } },
              legalGuidance: { type: 'string' },
              recommendedActions: { type: 'array', items: { type: 'string' } },
            },
            required: ['trustScore', 'riskLevel', 'targetType', 'verdictTitle', 'identityAnalysis', 'scamPatterns', 'legalGuidance', 'recommendedActions'],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(interaction.output_text);
      const trustScore = Math.max(0, Math.min(100, Math.round(Number(parsed.trustScore) || 50)));
      const validLevels = new Set(['xavfsiz', 'shubhali', 'yuqori_xavf', 'kritik']);
      const riskLevel = typeof parsed.riskLevel === 'string' && validLevels.has(parsed.riskLevel) ? parsed.riskLevel : 'shubhali';

      res.json({
        trustScore,
        riskLevel,
        targetType: typeof parsed.targetType === 'string' ? parsed.targetType : targetType,
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Kiber-Detektiv xulosasi',
        identityAnalysis: typeof parsed.identityAnalysis === 'string' ? parsed.identityAnalysis : '',
        scamPatterns: Array.isArray(parsed.scamPatterns) ? parsed.scamPatterns.map(String) : [],
        legalGuidance: typeof parsed.legalGuidance === 'string' ? parsed.legalGuidance : '',
        recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions.map(String) : [],
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 20. Vexora PRO: Soxta Chek Fosh Qiluvchi (Click / Payme / Uzum / Paynet)
  app.post('/api/pro-fake-receipt', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const expectedDetails = typeof body.expectedDetails === 'string' ? body.expectedDetails.trim().slice(0, 1000) : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!imageBase64 || !mimeType.startsWith('image/')) {
        res.status(400).json({ error: 'Tekshirish uchun to‘lov cheki skrinshotini (JPG, PNG, WebP) yuklang.' });
        return;
      }
      if (imageBase64.length > 14_000_000) {
        res.status(400).json({ error: 'Rasm hajmi juda katta (maksimum 10 MB).' });
        return;
      }

      const ai = getAiClient();
      const interaction = await runInteractionWithFallback(ai, {
        model: 'gemini-4-hydrogen',
        input: [
          { type: 'image', mime_type: mimeType, data: imageBase64 },
          {
            type: 'text',
            text: `Ushbu Click / Payme / Uzum / Paynet / Humo / Uzcard to'lov cheki skrinshotini forensik tahlil qiling.\nFoydalanuvchi izohi / kutilgan summa: ${expectedDetails || 'Ko‘rsatilmagan'}`,
          },
        ],
        system_instruction:
          "Siz Vexora PRO 'Soxta Chek Fosh Qiluvchi' moliyaviy forensika ekspertisiz.\n" +
          "Rasmni sinchiklab tekshiring: (1) Shrift turi, qalinligi (bold/regular), raqamlar orasidagi masofa (kerning) va tekislanish (alignment) buzilishlari; (2) Summa, komissiya va sana-vaqt orasidagi nomuvofiqlik (masalan, 24 soatlik vaqt xatosi, bo'shliqlar, nuqta/vergul farqlari); (3) Tranzaksiya ID/fiskal chek raqami va QR-kod tiniqligi (qirqib yopishtirilgan bloklar, fon rangi farqi, Photoshop/Telegram tahrir izlari); (4) Click, Payme, Uzum Bank yoki Paynet interfeysining rasmiy elementlari.\n" +
          "MUHIM: Agar chekda tahrir izlari bo'lmasa va vizual jihatdan toza ko'rinsa ham, foydalanuvchiga yakuniy haqiqiylikni faqat o'z bank ilovasi/SMS-xabarnomasida pul tushganini ko'rish orqali tasdiqlashni eslating. Huquqiy asos: O'zbekiston JK 168-modda (Firibgarlik) va 228-modda (Hujjatlarni qalbakilashtirish). Markdown belgilarisiz sof o'zbek tilida javob bering." +
          getNameInstruction(userName),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              authenticityVerdict: {
                type: 'string',
                description: "'haqiqiyga_o‘xshaydi', 'shubhali', yoki 'soxta_ehtimoli_yuqori'",
              },
              fakeProbabilityPercent: { type: 'integer', description: '0 dan 100 gacha soxtalik ehtimoli' },
              providerDetected: { type: 'string' },
              verdictTitle: { type: 'string' },
              visualAnomalies: { type: 'array', items: { type: 'string' } },
              verifiedElements: { type: 'array', items: { type: 'string' } },
              legalWarning: { type: 'string' },
              nextSteps: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'authenticityVerdict',
              'fakeProbabilityPercent',
              'providerDetected',
              'verdictTitle',
              'visualAnomalies',
              'verifiedElements',
              'legalWarning',
              'nextSteps',
            ],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(interaction.output_text);
      const fakeProbabilityPercent = Math.max(0, Math.min(100, Math.round(Number(parsed.fakeProbabilityPercent) || 50)));
      const validVerdicts = new Set(['haqiqiyga_o‘xshaydi', 'shubhali', 'soxta_ehtimoli_yuqori']);
      const authenticityVerdict =
        typeof parsed.authenticityVerdict === 'string' && validVerdicts.has(parsed.authenticityVerdict)
          ? parsed.authenticityVerdict
          : fakeProbabilityPercent >= 65
            ? 'soxta_ehtimoli_yuqori'
            : fakeProbabilityPercent >= 30
              ? 'shubhali'
              : 'haqiqiyga_o‘xshaydi';

      res.json({
        authenticityVerdict,
        fakeProbabilityPercent,
        providerDetected: typeof parsed.providerDetected === 'string' ? parsed.providerDetected : 'Aniqlanmadi',
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Chek tahlili xulosasi',
        visualAnomalies: Array.isArray(parsed.visualAnomalies) ? parsed.visualAnomalies.map(String) : [],
        verifiedElements: Array.isArray(parsed.verifiedElements) ? parsed.verifiedElements.map(String) : [],
        legalWarning: typeof parsed.legalWarning === 'string' ? parsed.legalWarning : '',
        nextSteps: Array.isArray(parsed.nextSteps) ? parsed.nextSteps.map(String) : [],
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 21. Vexora PRO: Deepfake va Soxta Video/Rasm Aniqlovchisi
  app.post('/api/pro-deepfake', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const rawFrames = Array.isArray(body.frames) ? body.frames : [];
      const contextNote = typeof body.contextNote === 'string' ? body.contextNote.trim().slice(0, 1200) : '';
      const mediaKind = body.mediaKind === 'video' ? 'video kadrlar' : 'rasm';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      const validFrames = rawFrames
        .slice(0, 3)
        .filter((f): f is { base64: string; mimeType: string } => {
          if (!f || typeof f !== 'object') return false;
          const rec = f as Record<string, unknown>;
          return (
            typeof rec.base64 === 'string' &&
            rec.base64.length > 0 &&
            rec.base64.length <= 12_000_000 &&
            typeof rec.mimeType === 'string' &&
            rec.mimeType.startsWith('image/')
          );
        });

      if (validFrames.length === 0) {
        res.status(400).json({ error: 'Tahlil qilish uchun rasm yoki video fayl yuklang.' });
        return;
      }

      const inputPayload: Array<{ type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }> =
        validFrames.map((f) => ({
          type: 'image',
          mime_type: f.mimeType,
          data: f.base64,
        }));

      inputPayload.push({
        type: 'text',
        text: `Yuklangan media turi: ${mediaKind} (${validFrames.length} ta kadr).\nFoydalanuvchi izohi: ${contextNote || 'Ko‘rsatilmagan'}\nUshbu rasm/kadr(lar)ni deepfake, AI-generatsiya va yuz almashtirish (face-swap) izlari bo‘yicha tekshiring.`,
      });

      const ai = getAiClient();
      const interaction = await runInteractionWithFallback(ai, {
        model: 'gemini-4-hydrogen',
        input: inputPayload,
        system_instruction:
          "Siz Vexora PRO 'Deepfake va Soxta Video/Rasm Aniqlovchisi' media-forensika ekspertisiz.\n" +
          "TAHLIL MEZONLARI:\n" +
          "- Yuz chiziqlari, quloqlar, barmoqlar, tishlar va ko'z qorachig'idagi aks-sado (reflection) simmetriyasi;\n" +
          "- Yuz va bo'yin/soch chegarasidagi xiralashish (blending halo), terining sun'iy silliqligi;\n" +
          "- Yorug'lik yo'nalishi va soya nomuvofiqligi, fonda buzilgan matnlar;\n" +
          "- Agar bir nechta video kadr berilgan bo'lsa, kadrlar orasida yuz shakli yoki yoritilishdagi keskin o'zgarish.\n" +
          "Xolislik: Oddiy kamera siqilishi (Telegram/WhatsApp siqishi) bilan haqiqiy AI deepfake izlarini adashtirmang. Agar tasvir tabiiy ko'rinsa ham, shubhali videoqo'ng'iroq/shantaj holatida O'zbekiston JK 139 (Tuhmat), 140 (Haqorat), 141-3 (Shaxsiy ma'lumotlarni qonunga xilof tarqatish) va 168-moddalari asosida 102 / cyber102.uz ga murojaat qilish bo'yicha maslahat bering. Markdown belgilarisiz sof o'zbek tilida yozing." +
          getNameInstruction(userName),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              fakeProbabilityPercent: { type: 'integer', description: '0 dan 100 gacha AI/Deepfake ehtimoli' },
              verdict: {
                type: 'string',
                description: "'tabiiy_kadr', 'shubhali_tahrir', yoki 'deepfake_ehtimoli_yuqori'",
              },
              verdictTitle: { type: 'string' },
              facialAndLightingFindings: { type: 'array', items: { type: 'string' } },
              metadataAndArtifactNotes: { type: 'array', items: { type: 'string' } },
              legalProtection: { type: 'string' },
              recommendedActions: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'fakeProbabilityPercent',
              'verdict',
              'verdictTitle',
              'facialAndLightingFindings',
              'metadataAndArtifactNotes',
              'legalProtection',
              'recommendedActions',
            ],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(interaction.output_text);
      const fakeProbabilityPercent = Math.max(0, Math.min(100, Math.round(Number(parsed.fakeProbabilityPercent) || 40)));
      const validVerdicts = new Set(['tabiiy_kadr', 'shubhali_tahrir', 'deepfake_ehtimoli_yuqori']);
      const verdict =
        typeof parsed.verdict === 'string' && validVerdicts.has(parsed.verdict)
          ? parsed.verdict
          : fakeProbabilityPercent >= 65
            ? 'deepfake_ehtimoli_yuqori'
            : fakeProbabilityPercent >= 30
              ? 'shubhali_tahrir'
              : 'tabiiy_kadr';

      res.json({
        fakeProbabilityPercent,
        verdict,
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Deepfake tekshiruvi xulosasi',
        facialAndLightingFindings: Array.isArray(parsed.facialAndLightingFindings)
          ? parsed.facialAndLightingFindings.map(String)
          : [],
        metadataAndArtifactNotes: Array.isArray(parsed.metadataAndArtifactNotes)
          ? parsed.metadataAndArtifactNotes.map(String)
          : [],
        legalProtection: typeof parsed.legalProtection === 'string' ? parsed.legalProtection : '',
        recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions.map(String) : [],
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 22. Vexora PRO: Onlayn Do‘kon va Telegram Kanal Ishonchlilik Reytingi
  app.post('/api/pro-shop-trust', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const shopLinkOrHandle = typeof body.shopLinkOrHandle === 'string' ? body.shopLinkOrHandle.trim().slice(0, 500) : '';
      const offerDetails = typeof body.offerDetails === 'string' ? body.offerDetails.trim().slice(0, 3000) : '';
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!shopLinkOrHandle && !offerDetails && !imageBase64) {
        res.status(400).json({ error: 'Do‘kon havolasi/Telegram manzili, taklif matni yoki sahifa skrinshotini kiriting.' });
        return;
      }
      if (imageBase64 && (!mimeType.startsWith('image/') || imageBase64.length > 14_000_000)) {
        res.status(400).json({ error: 'Skrinshot rasm formati (JPG/PNG/WebP) va 10 MB gacha bo‘lishi kerak.' });
        return;
      }

      const inputPayload: Array<{ type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }> = [];
      if (imageBase64 && mimeType) {
        inputPayload.push({ type: 'image', mime_type: mimeType, data: imageBase64 });
      }
      inputPayload.push({
        type: 'text',
        text: `Do‘kon/Kanal manzili: ${shopLinkOrHandle || 'Ko‘rsatilmagan'}\nTaklif, narx va to‘lov shartlari: ${offerDetails || 'Skrinshotdan o‘qing'}`,
      });

      const ai = getAiClient();
      const interaction = await runInteractionWithFallback(ai, {
        model: 'gemini-4-hydrogen',
        input: inputPayload,
        system_instruction:
          "Siz Vexora PRO 'Onlayn Do'kon va Telegram Kanal Ishonchlilik Reytingi' ekspertisiz.\n" +
          "Tahlil qiling: (1) Bozor narxidan 40-70% arzon 'super aksiya' yoki 'iPhone/avto yutuq' tuzoqlari; (2) 100% oldindan shaxsiy jismoniy shaxs kartasiga pul o'tkazish talabi; (3) O'chirilgan izohlar (kommentariya yopiq), STIR/MChJ/YaTT ma'lumoti va manzil yo'qligi, soxta sharhlar; (4) Domen/Telegram username soxtalashtirilishi.\n" +
          "Huquqiy asos: O'zbekiston 'Iste'molchilarning huquqlarini himoya qilish to'g'risida'gi Qonuni (4, 6, 18-moddalar — sotuvchi haqida to'liq ma'lumot berish, elektron savdo cheki) va JK 168-modda. Markdown belgilarisiz sof o'zbek tilida yozing." +
          getNameInstruction(userName),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              trustRatingPercent: { type: 'integer', description: '0 dan 100 gacha ishonchlilik reytingi' },
              verdict: {
                type: 'string',
                description: "'ishonchli', 'ehtiyotkorlik_zarur', yoki 'xavfli_oldindan_tolamang'",
              },
              verdictTitle: { type: 'string' },
              positiveSignals: { type: 'array', items: { type: 'string' } },
              redFlags: { type: 'array', items: { type: 'string' } },
              prepaymentAdvice: { type: 'string' },
              legalBasis: { type: 'string' },
            },
            required: [
              'trustRatingPercent',
              'verdict',
              'verdictTitle',
              'positiveSignals',
              'redFlags',
              'prepaymentAdvice',
              'legalBasis',
            ],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(interaction.output_text);
      const trustRatingPercent = Math.max(0, Math.min(100, Math.round(Number(parsed.trustRatingPercent) || 40)));
      const validVerdicts = new Set(['ishonchli', 'ehtiyotkorlik_zarur', 'xavfli_oldindan_tolamang']);
      const verdict =
        typeof parsed.verdict === 'string' && validVerdicts.has(parsed.verdict)
          ? parsed.verdict
          : trustRatingPercent >= 70
            ? 'ishonchli'
            : trustRatingPercent >= 40
              ? 'ehtiyotkorlik_zarur'
              : 'xavfli_oldindan_tolamang';

      res.json({
        trustRatingPercent,
        verdict,
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Do‘kon ishonchlilik reytingi',
        positiveSignals: Array.isArray(parsed.positiveSignals) ? parsed.positiveSignals.map(String) : [],
        redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags.map(String) : [],
        prepaymentAdvice: typeof parsed.prepaymentAdvice === 'string' ? parsed.prepaymentAdvice : '',
        legalBasis: typeof parsed.legalBasis === 'string' ? parsed.legalBasis : '',
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 23. Vexora PRO: Akkaunt Buzilgan / Email Xavfsizlik Hodisasi Yo‘riqnomasi (Hech qachon parol qabul qilmaydi!)
  app.post('/api/pro-password-incident', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      // Explicitly ignore any password-like field so secrets are never processed/logged
      const serviceOrEmailDomain =
        typeof body.serviceOrEmailDomain === 'string' ? body.serviceOrEmailDomain.trim().slice(0, 120) : 'Email / Telegram';
      const incidentType = typeof body.incidentType === 'string' ? body.incidentType.trim().slice(0, 160) : 'Akkauntga begona kirishi';
      const details = typeof body.details === 'string' ? body.details.trim().slice(0, 2000) : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!details) {
        res.status(400).json({ error: 'Hodisa tafsilotini qisqacha yozing (masalan, begona qurilmadan kirish xabari keldi).' });
        return;
      }

      const ai = getAiClient();
      const interaction = await runInteractionWithFallback(ai, {
        model: 'gemini-4-hydrogen',
        input: `Servis / Domen: ${serviceOrEmailDomain}\nHodisa turi: ${incidentType}\nTafsilotlar:\n${details}`,
        system_instruction:
          "Siz Vexora PRO kiberxavfsizlik va O'zbekiston jinoyat huquqi (JK 278-1–278-7-moddalari) bo'yicha mutaxassissiz.\n" +
          "Akkaunt (email, Telegram, Instagram, bank ilovasi) o'g'irlanganda yoki ruxsatsiz kirish kuzatilganda darhol bajariladigan texnik himoya qadamlarini (sessiyalarni tugatish, parolni o'zgartirish, 2FA/Passkey yoqish, bank kartalarini vaqtincha bloklash) hamda O'zbekiston Jinoyat kodeksining 278-1, 278-2, 278-4 va 278-7-moddalari asosida 102 / cyber102.uz ga ariza berish yo'riqnomasini bering. Markdown belgilarisiz sof o'zbek tilida yozing." +
          getNameInstruction(userName),
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              urgencyLevel: { type: 'string', description: "'shoshilinch', 'yuqori', yoki 'profilaktik'" },
              verdictTitle: { type: 'string' },
              jkArticles: { type: 'array', items: { type: 'string' } },
              containmentSteps: { type: 'array', items: { type: 'string' } },
              officialReportGuide: { type: 'string' },
              preventionTips: { type: 'array', items: { type: 'string' } },
            },
            required: ['urgencyLevel', 'verdictTitle', 'jkArticles', 'containmentSteps', 'officialReportGuide', 'preventionTips'],
          },
        },
      });

      const parsed = parseAiJson<Record<string, unknown>>(interaction.output_text);
      const validUrgency = new Set(['shoshilinch', 'yuqori', 'profilaktik']);
      const urgencyLevel =
        typeof parsed.urgencyLevel === 'string' && validUrgency.has(parsed.urgencyLevel) ? parsed.urgencyLevel : 'yuqori';

      res.json({
        urgencyLevel,
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Akkauntni himoya qilish rejasi',
        jkArticles: Array.isArray(parsed.jkArticles) ? parsed.jkArticles.map(String) : [],
        containmentSteps: Array.isArray(parsed.containmentSteps) ? parsed.containmentSteps.map(String) : [],
        officialReportGuide: typeof parsed.officialReportGuide === 'string' ? parsed.officialReportGuide : '',
        preventionTips: Array.isArray(parsed.preventionTips) ? parsed.preventionTips.map(String) : [],
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 24. Vexora Ovozli Boshqaruv (Speech transcript or audio -> intent routing)
  app.post('/api/voice-command', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const rawTranscript = typeof body.transcript === 'string' ? body.transcript.trim().slice(0, 500) : '';
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';

      const ai = getAiClient();
      let transcript = rawTranscript;

      if (!transcript && audioBase64 && mimeType) {
        if (audioBase64.length > 8_000_000) {
          res.status(400).json({ error: 'Audio fayl hajmi juda katta.' });
          return;
        }
        const transcribeResp = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              { inlineData: { mimeType, data: audioBase64 } },
              {
                text: "Ushbu o'zbek yoki rus tilidagi qisqa ovozli buyruqni so'zma-so'z aniq matnga o'giring. Faqat aytilgan matnni qaytaring.",
              },
            ],
          },
        });
        transcript = (transcribeResp.text || '').trim();
      }

      if (!transcript) {
        res.status(400).json({ error: 'Ovozli buyruq eshitilmadi. Qaytadan gapirib ko‘ring.' });
        return;
      }

      const lower = transcript.toLowerCase();
      const matchLocal = (): { action: string; spokenFeedback: string } | null => {
        if (/kiber|kibr|firib|skener|radar|xavf|virus/.test(lower)) {
          return { action: 'kiber', spokenFeedback: 'Kiber-Himoya bo‘limi ochildi.' };
        }
        if (/\bpro\b|vip|obuna|tarif/.test(lower)) {
          return { action: 'pro', spokenFeedback: 'Vexora PRO bo‘limiga o‘tildi.' };
        }
        if (/\bsos\b|102|103|101|yordam|favqulodda|qutqar/.test(lower)) {
          return { action: 'sos', spokenFeedback: 'SOS favqulodda yordam bo‘limi ochildi.' };
        }
        if (/yorliq|qr|kuyr|stiker/.test(lower)) {
          return { action: 'qr', spokenFeedback: 'QR Himoya Yorlig‘i bo‘limi ochildi.' };
        }
        if (/tungi|kechki|qorong|dark/.test(lower)) {
          return { action: 'theme_dark', spokenFeedback: 'Tungi rejim yoqildi.' };
        }
        if (/kunduz|yorug|oq rejim|light/.test(lower)) {
          return { action: 'theme_light', spokenFeedback: 'Kunduzgi rejim yoqildi.' };
        }
        if (/avto.?ovoz.*(yoq|och|qo‘sh|qosh)/.test(lower)) {
          return { action: 'auto_voice_on', spokenFeedback: 'Avto-ovoz yoqildi.' };
        }
        if (/avto.?ovoz.*(o‘ch|ochir|to‘xta|toxta)/.test(lower)) {
          return { action: 'auto_voice_off', spokenFeedback: 'Avto-ovoz o‘chirildi.' };
        }
        if (/maslahat|tahlil|savol|yurist|advokat/.test(lower)) {
          return { action: 'maslahat', spokenFeedback: 'Huquqiy Tahlil va Yechim bo‘limi ochildi.' };
        }
        if (/yhq|kamera|yo‘l|yol|haydovchi|ypx/.test(lower)) {
          return { action: 'yhq', spokenFeedback: 'YHQ Kamera tahlili ochildi.' };
        }
        if (/shartnoma|hujjat|ijara/.test(lower)) {
          return { action: 'shartnoma', spokenFeedback: 'Shartnoma tahlili ochildi.' };
        }
        if (/qonun|yangilik|2026/.test(lower)) {
          return { action: 'qonunlar', spokenFeedback: '2026 Qonunlar Radari ochildi.' };
        }
        if (/jarima|kalkulyator|bhm|aliment/.test(lower)) {
          return { action: 'kalkulyatorlar', spokenFeedback: 'Jarima va kalkulyatorlar bo‘limi ochildi.' };
        }
        if (/portal|davlat|my\.gov|lex/.test(lower)) {
          return { action: 'portallar', spokenFeedback: 'Davlat portallari bo‘limi ochildi.' };
        }
        if (/kabinet|profil|diktofon|seif|seyf/.test(lower)) {
          return { action: 'kabinet', spokenFeedback: 'Shaxsiy kabinet ochildi.' };
        }
        if (/bosh sahifa|asosiy|uyga|home/.test(lower)) {
          return { action: 'home', spokenFeedback: 'Bosh sahifaga qaytildi.' };
        }
        return null;
      };

      const deterministic = matchLocal();
      if (deterministic) {
        res.json({ transcript, ...deterministic });
        return;
      }

      const allowedActions = [
        'kiber',
        'pro',
        'sos',
        'qr',
        'maslahat',
        'yhq',
        'shartnoma',
        'qonunlar',
        'kalkulyatorlar',
        'portallar',
        'kabinet',
        'home',
        'theme_dark',
        'theme_light',
        'auto_voice_on',
        'auto_voice_off',
        'unknown',
      ];

      const interaction = await runInteractionWithFallback(ai, {
        model: 'gemini-4-hydrogen',
        input: `Foydalanuvchi ovozli buyrug‘i: "${transcript}"`,
        system_instruction:
          "Siz Vexora platformasining ovozli navigatsiya boshqaruvchisisiz. Foydalanuvchining o'zbek yoki rus tilidagi buyrug'ini quyidagi ruxsat etilgan amallardan BIRIGA moslang:\n" +
          allowedActions.join(', ') +
          "\nAgar hech biriga mos kelmasa 'unknown' qaytaring. spokenFeedback maydoniga 1 ta qisqa sof o'zbekcha tasdiq gapi yozing.",
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              action: { type: 'string' },
              spokenFeedback: { type: 'string' },
            },
            required: ['action', 'spokenFeedback'],
          },
        },
      });

      const parsed = parseAiJson<{ action?: string; spokenFeedback?: string }>(interaction.output_text);
      const action = parsed.action && allowedActions.includes(parsed.action) ? parsed.action : 'unknown';
      const spokenFeedback =
        typeof parsed.spokenFeedback === 'string' && parsed.spokenFeedback.trim()
          ? parsed.spokenFeedback.trim()
          : action === 'unknown'
            ? 'Buyruq tushunilmadi. Masalan: "Kiber-himoyani och" deb ayting.'
            : 'Buyruq bajarildi.';

      res.json({ transcript, action, spokenFeedback });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 17. Vexora Kiber-Signal: Jonli Firibgarlar Qora Ro'yxati (GET & POST)
  app.get('/api/cyber-blacklist', async (_req, res) => {
    try {
      const entries = await fetchCyberBlacklistFromStore();
      res.json({ entries });
    } catch {
      res.json({ entries: localCyberBlacklist });
    }
  });

  app.post('/api/cyber-blacklist', async (req, res) => {
    try {
      const { identifier, targetType, description, evidence, reporterLabel } = (req.body || {}) as {
        identifier?: string;
        targetType?: 'telefon' | 'karta' | 'telegram' | 'havola';
        description?: string;
        evidence?: string;
        reporterLabel?: string;
      };

      const cleanId = (identifier || '').trim();
      const cleanDesc = (description || '').trim();
      if (!cleanId || !cleanDesc) {
        res.status(400).json({ error: 'Iltimos, firibgar raqami/@username yoki havola hamda qisqa tavsifni kiriting.' });
        return;
      }

      const validType =
        targetType === 'telefon' || targetType === 'karta' || targetType === 'telegram' || targetType === 'havola'
          ? targetType
          : 'havola';

      const normKey = cleanId.toLowerCase();
      const existingIdx = localCyberBlacklist.findIndex(
        (item) => item.identifier.trim().toLowerCase() === normKey
      );

      let savedEntry: ServerCyberBlacklistEntry;
      if (existingIdx >= 0) {
        const prev = localCyberBlacklist[existingIdx];
        savedEntry = {
          ...prev,
          description: cleanDesc,
          evidence: (evidence || '').trim() || prev.evidence,
          reportsCount: prev.reportsCount + 1,
          createdAt: new Date().toISOString(),
          reporterLabel: (reporterLabel || '').trim() || prev.reporterLabel || 'Foydalanuvchi',
        };
        localCyberBlacklist[existingIdx] = savedEntry;
      } else {
        savedEntry = {
          id: `bl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          identifier: cleanId,
          targetType: validType,
          description: cleanDesc,
          evidence: (evidence || '').trim() || 'Foydalanuvchi tomonidan kiritilgan ogohlantirish',
          reportsCount: 1,
          createdAt: new Date().toISOString(),
          reporterLabel: (reporterLabel || '').trim() || 'Vexora Foydalanuvchisi',
        };
        localCyberBlacklist.unshift(savedEntry);
      }

      // Sync to Supabase qonun_store (settings.cyberBlacklist / cyber_blacklist & users_log)
      const { supabaseUrl, supabaseKey } = getSupabaseCreds();
      if (supabaseUrl && supabaseKey) {
        void (async () => {
          try {
            const row = await fetchExternalSupabaseRow();
            if (row) {
              const rowId = row.id ?? 1;
              const patchBody: Record<string, unknown> = {};
              if ('cyber_blacklist' in row) {
                patchBody.cyber_blacklist = localCyberBlacklist.slice(0, 200);
              } else if ('settings' in row) {
                const settingsObj = parseJsonSafe<Record<string, unknown>>(row.settings, {});
                patchBody.settings = {
                  ...settingsObj,
                  cyberBlacklist: localCyberBlacklist.slice(0, 200),
                };
              }
              if (Object.keys(patchBody).length > 0) {
                await fetch(`${supabaseUrl}/rest/v1/qonun_store?id=eq.${rowId}`, {
                  method: 'PATCH',
                  headers: {
                    apikey: supabaseKey,
                    Authorization: `Bearer ${supabaseKey}`,
                    'Content-Type': 'application/json',
                    Prefer: 'return=minimal',
                  },
                  body: JSON.stringify(patchBody),
                  signal: AbortSignal.timeout(4000),
                });
              }
            }
            await appendUsersLog({
              name: savedEntry.reporterLabel,
              action: 'cyber_blacklist_report',
              details: JSON.stringify(savedEntry),
            });
          } catch {
            // Keep local list even if Supabase fails
          }
        })();
      }

      const entries = await fetchCyberBlacklistFromStore();
      res.json({ ok: true, entry: savedEntry, entries });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi.' });
    }
  });

  // 18. Vexora Tezkor Tergov va Ariza Konstruktori (4 qadam -> Rasmiy Hujjat)
  app.post('/api/quick-petition', async (req, res) => {
    try {
      const { agencyId, fullName, address, phone, incidentSummary, demand } = (req.body || {}) as {
        agencyId?: 'iiv' | 'prokuratura' | 'sud' | 'mib' | 'soliq' | 'istemolchi';
        fullName?: string;
        address?: string;
        phone?: string;
        incidentSummary?: string;
        demand?: string;
      };

      const cleanName = (fullName || '').trim();
      const cleanAddr = (address || '').trim();
      const cleanPhone = (phone || '').trim();
      const cleanIncident = (incidentSummary || '').trim();
      const cleanDemand = (demand || '').trim();

      if (!cleanName || !cleanIncident || !cleanDemand) {
        res.status(400).json({
          error: 'Iltimos, F.I.Sh., nima bo‘lganligi tafsiloti va talabingizni to‘ldiring.',
        });
        return;
      }

      const AGENCY_META: Record<string, { name: string; address: string }> = {
        iiv: {
          name: 'O‘zbekiston Respublikasi Ichki ishlar vazirligi / Hududiy IIBga',
          address: 'Toshkent sh., Yunus Rajabiy ko‘chasi, 1 (Tezkor aloqa: 102 / cyber102.uz)',
        },
        prokuratura: {
          name: 'O‘zbekiston Respublikasi Bosh prokuraturasiga',
          address: 'Toshkent sh., Yahyo G‘ulomov ko‘chasi, 66 (Ishonch telefoni: 1007)',
        },
        sud: {
          name: 'Fuqarolik / Ma’muriy ishlari bo‘yicha hududiy tumanlararo sudga',
          address: 'Ariza beruvchining yashash yoki javobgar joylashgan manzili bo‘yicha',
        },
        mib: {
          name: 'O‘zbekiston Respublikasi Majburiy ijro byurosiga (MIB)',
          address: 'Toshkent sh., Furqat ko‘chasi, 1 (Aloqa markazi: 1107)',
        },
        soliq: {
          name: 'O‘zbekiston Respublikasi Soliq qo‘mitasiga',
          address: 'Toshkent sh., Abdulla Qodiriy ko‘chasi, 13A (Aloqa markazi: 1198)',
        },
        istemolchi: {
          name: 'Raqobatni rivojlantirish va iste’molchilar huquqlarini himoya qilish qo‘mitasiga',
          address: 'Toshkent sh., Labzak ko‘chasi, 3 (Aloqa markazi: 1159)',
        },
      };

      const agency = AGENCY_META[agencyId || 'iiv'] || AGENCY_META.iiv;
      const topRightBlock = [
        agency.name,
        `Manzil: ${agency.address}`,
        '',
        `Ariza beruvchi: ${cleanName}`,
        cleanAddr ? `Yashash manzili: ${cleanAddr}` : '',
        cleanPhone ? `Telefon: ${cleanPhone}` : '',
      ]
        .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
        .join('\n');

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents:
          `Idora: ${agency.name}\n` +
          `Ariza beruvchi: ${cleanName}, Manzil: ${cleanAddr || 'ko‘rsatilmagan'}, Tel: ${cleanPhone || 'ko‘rsatilmagan'}\n` +
          `Nima bo‘ldi: ${cleanIncident}\n` +
          `Talab: ${cleanDemand}`,
        config: {
          maxOutputTokens: 1300,
          systemInstruction:
            "Siz O'zbekiston Respublikasining tajribali yuristisiz. Foydalanuvchi kiritgan 4 ta ma'lumot asosida O'zbekiston davlat idoralari standartiga to'liq mos rasmiy ARIZA yoki SHIKOYAT ARIZASI matnini sof o'zbek tilida tuzib bering. Matnda albatta O'zbekiston Respublikasi kodekslari va qonunlarining aniq moddalarini (masalan, JK 168-modda, FK, Mehnat kodeksi, MJtK, Iste'molchilar huquqlarini himoya qilish to'g'risidagi qonun, Jismoniy va yuridik shaxslarning murojaatlari to'g'risidagi qonun) keltiring. Tepa o'ng burchak sarlavhasini bodyText ichida takrorlamang — bodyText to'g'ridan-to'g'ri murojaat mazmuni va talablardan boshlansin.",
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              documentTitle: {
                type: Type.STRING,
                description: 'Hujjat sarlavhasi, masalan: ARIZA yoki SHIKOYAT ARIZASI',
              },
              appliedArticles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Qo‘llanilgan O‘zbekiston qonunchiligi moddalari ro‘yxati',
              },
              bodyText: {
                type: Type.STRING,
                description: 'Rasmiy ariza asosiy matni (qonuniy asoslash va aniq talab qismlari bilan).',
              },
            },
            required: ['documentTitle', 'appliedArticles', 'bodyText'],
          },
        },
      });

      const parsed = parseAiJson<{
        documentTitle?: string;
        appliedArticles?: string[];
        bodyText?: string;
      }>(response.text);

      const nowDate = new Date();
      const dateStr = `${String(nowDate.getDate()).padStart(2, '0')}.${String(nowDate.getMonth() + 1).padStart(2, '0')}.${nowDate.getFullYear()} yil`;
      const signatureBlock = `Ariza topshirilgan sana: ${dateStr}\nAriza beruvchi: ___________________  ${cleanName}`;

      res.json({
        agencyName: agency.name,
        agencyAddress: agency.address,
        topRightBlock,
        documentTitle: (parsed.documentTitle || 'ARIZA').trim().toUpperCase(),
        appliedArticles: Array.isArray(parsed.appliedArticles) ? parsed.appliedArticles : [],
        bodyText: (parsed.bodyText || '').trim(),
        signatureBlock,
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (IS_PROD) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  // Fallback for static assets if needed
  if (!IS_PROD && fs.existsSync(path.resolve(__dirname, 'src/assets'))) {
    app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets')));
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Vexora server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
