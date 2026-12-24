import type {
  CyberBlacklistEntry,
  DeadlineItem,
  FamilyMember,
  InspectionHistoryItem,
  NewInspectionHistoryItem,
  SosContact,
  UserAccount,
  VaultItemMeta,
} from '../types/qonun';

const KEYS = {
  ACCOUNT: 'qonunai_account_v1',
  DEADLINES: 'qonunai_deadlines_v1',
  SOS_CONTACTS: 'qonunai_sos_contacts_v1',
  FAMILY_MEMBERS: 'qonunai_family_members_v1',
  VAULT_PIN_HASH: 'qonunai_vault_pin_hash_v1',
  VAULT_META: 'qonunai_vault_meta_v1',
  THEME: 'qonunai_theme_v1',
  AUTO_VOICE: 'qonunai_auto_voice_v1',
  LOCKED_BIRTHDAY: 'qonunai_locked_birthday_v1',
  SOS_ADDRESS: 'qonunai_sos_address_v1',
  CYBER_DAILY_USAGE: 'vexora_cyber_daily_usage_v1',
  INSPECTION_HISTORY: 'vexora_inspection_history_v1',
  CYBER_BLACKLIST: 'vexora_cyber_blacklist_v1',
  REDEEMED_CODES: 'vexora_redeemed_codes_v1',
  CYBER_MONITOR_PROFILE: 'vexora_cyber_monitor_profile_v1',
  HOLIDAY_EFFECTS: 'vexora_holiday_effects_v1',
};

export const FREE_CYBER_DAILY_LIMIT = 5;

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function getCyberDailyUsage(): { date: string; count: number; limit: number; remaining: number } {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(KEYS.CYBER_DAILY_USAGE);
    if (raw) {
      const parsed = JSON.parse(raw) as { date?: string; count?: number };
      if (parsed.date === today && typeof parsed.count === 'number' && parsed.count >= 0) {
        const count = Math.min(FREE_CYBER_DAILY_LIMIT, Math.floor(parsed.count));
        return {
          date: today,
          count,
          limit: FREE_CYBER_DAILY_LIMIT,
          remaining: Math.max(0, FREE_CYBER_DAILY_LIMIT - count),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { date: today, count: 0, limit: FREE_CYBER_DAILY_LIMIT, remaining: FREE_CYBER_DAILY_LIMIT };
}

export function incrementCyberDailyUsage(): { date: string; count: number; limit: number; remaining: number } {
  const current = getCyberDailyUsage();
  const nextCount = Math.min(FREE_CYBER_DAILY_LIMIT, current.count + 1);
  const next = { date: current.date, count: nextCount };
  try {
    localStorage.setItem(KEYS.CYBER_DAILY_USAGE, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return {
    date: current.date,
    count: nextCount,
    limit: FREE_CYBER_DAILY_LIMIT,
    remaining: Math.max(0, FREE_CYBER_DAILY_LIMIT - nextCount),
  };
}

export function loadLockedBirthday(): string {
  try {
    const locked = localStorage.getItem(KEYS.LOCKED_BIRTHDAY);
    if (locked && /^\d{4}-\d{2}-\d{2}$/.test(locked)) {
      return locked;
    }
    const rawAcc = localStorage.getItem(KEYS.ACCOUNT);
    if (rawAcc) {
      const parsed = JSON.parse(rawAcc) as { birthday?: string };
      if (parsed?.birthday && /^\d{4}-\d{2}-\d{2}$/.test(parsed.birthday)) {
        localStorage.setItem(KEYS.LOCKED_BIRTHDAY, parsed.birthday);
        return parsed.birthday;
      }
    }
    return '';
  } catch {
    return '';
  }
}

export function saveLockedBirthday(birthday: string): string {
  const existing = loadLockedBirthday();
  if (existing) return existing;
  const clean = birthday.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    try {
      localStorage.setItem(KEYS.LOCKED_BIRTHDAY, clean);
    } catch {
      // ignore storage error
    }
    return clean;
  }
  return '';
}

export function loadAutoVoice(): boolean {
  try {
    const val = localStorage.getItem(KEYS.AUTO_VOICE);
    return val === 'false' ? false : true;
  } catch {
    return true;
  }
}

export function saveAutoVoice(enabled: boolean): void {
  try {
    localStorage.setItem(KEYS.AUTO_VOICE, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const val = localStorage.getItem(KEYS.THEME);
    return val === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  localStorage.setItem(KEYS.THEME, theme);
}

export function loadAccount(): UserAccount | null {
  try {
    const raw = localStorage.getItem(KEYS.ACCOUNT);
    return raw ? (JSON.parse(raw) as UserAccount) : null;
  } catch {
    return null;
  }
}

export function saveAccount(account: UserAccount | null): void {
  if (!account) {
    localStorage.removeItem(KEYS.ACCOUNT);
    return;
  }
  localStorage.setItem(KEYS.ACCOUNT, JSON.stringify(account));
}

export function loadDeadlines(): DeadlineItem[] {
  try {
    const raw = localStorage.getItem(KEYS.DEADLINES);
    if (raw) return JSON.parse(raw) as DeadlineItem[];
  } catch {
    // ignore
  }
  // Helpful default example 2 days from now so user immediately sees how reminder works and can edit/delete
  const d = new Date();
  d.setDate(d.getDate() + 2);
  const dueSoon = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const defaults: DeadlineItem[] = [
    {
      id: 'sample-fine-1',
      title: 'Jarimani 50% chegirma bilan to‘lash',
      category: 'jarima',
      dueDate: dueSoon,
      note: 'MJtK 332-1-moddaga asosan 15 kunlik imtiyoz muddati',
    },
  ];
  localStorage.setItem(KEYS.DEADLINES, JSON.stringify(defaults));
  return defaults;
}

export function saveDeadlines(items: DeadlineItem[]): void {
  localStorage.setItem(KEYS.DEADLINES, JSON.stringify(items));
}

export function loadSosContacts(): SosContact[] {
  try {
    const raw = localStorage.getItem(KEYS.SOS_CONTACTS);
    return raw ? (JSON.parse(raw) as SosContact[]) : [];
  } catch {
    return [];
  }
}

export function saveSosContacts(contacts: SosContact[]): void {
  localStorage.setItem(KEYS.SOS_CONTACTS, JSON.stringify(contacts));
}

export function loadSosAddress(): string {
  try {
    return localStorage.getItem(KEYS.SOS_ADDRESS) || '';
  } catch {
    return '';
  }
}

export function saveSosAddress(address: string): void {
  try {
    localStorage.setItem(KEYS.SOS_ADDRESS, address.trim());
  } catch {
    // ignore storage errors
  }
}

export function loadFamilyMembers(): FamilyMember[] {
  try {
    const raw = localStorage.getItem(KEYS.FAMILY_MEMBERS);
    return raw ? (JSON.parse(raw) as FamilyMember[]) : [];
  } catch {
    return [];
  }
}

export function saveFamilyMembers(members: FamilyMember[]): void {
  localStorage.setItem(KEYS.FAMILY_MEMBERS, JSON.stringify(members));
}

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`qonunai-salt:${pin}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getStoredVaultPinHash(): string | null {
  return localStorage.getItem(KEYS.VAULT_PIN_HASH);
}

export function setStoredVaultPinHash(hash: string): void {
  localStorage.setItem(KEYS.VAULT_PIN_HASH, hash);
}

export function loadVaultMeta(): VaultItemMeta[] {
  try {
    const raw = localStorage.getItem(KEYS.VAULT_META);
    return raw ? (JSON.parse(raw) as VaultItemMeta[]) : [];
  } catch {
    return [];
  }
}

export function saveVaultMeta(items: VaultItemMeta[]): void {
  localStorage.setItem(KEYS.VAULT_META, JSON.stringify(items));
}

// IndexedDB storage for vault binary blobs (photos, PDFs, voice recordings)
const DB_NAME = 'qonunai_vault_db';
const STORE_NAME = 'files';

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putVaultBlob(id: string, blob: Blob): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getVaultBlob(id: string): Promise<Blob | null> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve((req.result as Blob) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteVaultBlob(id: string): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// --- Mening Seyfim / Tekshiruvlar Tarixi (localStorage) ---
const MAX_INSPECTION_HISTORY = 60;

export function loadInspectionHistory(): InspectionHistoryItem[] {
  try {
    const raw = localStorage.getItem(KEYS.INSPECTION_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as InspectionHistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function saveInspectionHistory(items: InspectionHistoryItem[]): void {
  try {
    localStorage.setItem(KEYS.INSPECTION_HISTORY, JSON.stringify(items.slice(0, MAX_INSPECTION_HISTORY)));
  } catch {
    // ignore quota errors
  }
}

export function addInspectionHistoryItem(
  item: NewInspectionHistoryItem
): InspectionHistoryItem[] {
  const entry = {
    ...item,
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  } as InspectionHistoryItem;
  const current = loadInspectionHistory();
  const next = [entry, ...current].slice(0, MAX_INSPECTION_HISTORY);
  saveInspectionHistory(next);
  try {
    window.dispatchEvent(new CustomEvent('vexora-history-updated'));
  } catch {
    // ignore
  }
  return next;
}

export function deleteInspectionHistoryItem(id: string): InspectionHistoryItem[] {
  const next = loadInspectionHistory().filter((item) => item.id !== id);
  saveInspectionHistory(next);
  return next;
}

export function clearInspectionHistory(): InspectionHistoryItem[] {
  try {
    localStorage.removeItem(KEYS.INSPECTION_HISTORY);
  } catch {
    // ignore
  }
  return [];
}

// --- Kiber-Signal Firibgarlar Qora Ro'yxati (localStorage sync) ---
export function loadLocalCyberBlacklist(): CyberBlacklistEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.CYBER_BLACKLIST);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CyberBlacklistEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalCyberBlacklist(items: CyberBlacklistEntry[]): void {
  try {
    localStorage.setItem(KEYS.CYBER_BLACKLIST, JSON.stringify(items.slice(0, 120)));
  } catch {
    // ignore quota errors
  }
}

export function isCodeUsedLocally(code: string): boolean {
  const norm = code.trim().toUpperCase();
  try {
    const raw = localStorage.getItem(KEYS.REDEEMED_CODES);
    if (!raw) return false;
    const list = JSON.parse(raw) as string[];
    return Array.isArray(list) && list.includes(norm);
  } catch {
    return false;
  }
}

export function markCodeUsedLocally(code: string): void {
  const norm = code.trim().toUpperCase();
  if (!norm) return;
  try {
    const raw = localStorage.getItem(KEYS.REDEEMED_CODES);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    const next = Array.from(new Set([norm, ...(Array.isArray(list) ? list : [])])).slice(0, 100);
    localStorage.setItem(KEYS.REDEEMED_CODES, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export type CyberMonitorDirection = 'haydovchi' | 'tadbirkor' | 'talaba' | 'barcha';

export interface CyberMonitorProfile {
  direction: CyberMonitorDirection;
  activatedAt: string | null;
}

const VALID_MONITOR_DIRECTIONS: CyberMonitorDirection[] = [
  'haydovchi',
  'tadbirkor',
  'talaba',
  'barcha',
];

export function loadCyberMonitorProfile(): CyberMonitorProfile {
  try {
    const raw = localStorage.getItem(KEYS.CYBER_MONITOR_PROFILE);
    if (raw) {
      const parsed = JSON.parse(raw) as { direction?: string; activatedAt?: string | null };
      if (parsed.direction && VALID_MONITOR_DIRECTIONS.includes(parsed.direction as CyberMonitorDirection)) {
        return {
          direction: parsed.direction as CyberMonitorDirection,
          activatedAt: typeof parsed.activatedAt === 'string' ? parsed.activatedAt : null,
        };
      }
    }
  } catch {
    // ignore storage error
  }
  return { direction: 'barcha', activatedAt: null };
}

export function saveCyberMonitorProfile(
  direction: CyberMonitorDirection,
  markActivated = false
): CyberMonitorProfile {
  const current = loadCyberMonitorProfile();
  const next: CyberMonitorProfile = {
    direction,
    activatedAt: markActivated ? new Date().toISOString() : current.activatedAt,
  };
  try {
    localStorage.setItem(KEYS.CYBER_MONITOR_PROFILE, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('vexora-cyber-monitor-updated', { detail: next }));
  } catch {
    // ignore storage error
  }
  return next;
}

export function loadHolidayEffectsEnabled(): boolean {
  try {
    const val = localStorage.getItem(KEYS.HOLIDAY_EFFECTS);
    return val === 'false' ? false : true;
  } catch {
    return true;
  }
}

export function saveHolidayEffectsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(KEYS.HOLIDAY_EFFECTS, enabled ? 'true' : 'false');
  } catch {
    // ignore storage error
  }
}



