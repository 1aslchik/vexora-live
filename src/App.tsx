import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  Building2,
  CheckCircle2,
  ChevronDown,
  Crown,
  FileCheck,
  Gift,
  Lock,
  Moon,
  Send,
  Bot,
  Scale,
  ShieldCheck,
  Siren,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { DeadlineItem, StoreConfig, UserAccount, VaultItemMeta } from './types/qonun';
import { daysUntilDate, detectActiveHoliday, isProActive, isUserBirthdayToday } from './utils/holidays';
import {
  loadAccount,
  loadDeadlines,
  loadFamilyMembers,
  loadHolidayEffectsEnabled,
  loadLockedBirthday,
  loadTheme,
  loadVaultMeta,
  putVaultBlob,
  saveAccount,
  saveDeadlines,
  saveHolidayEffectsEnabled,
  saveLockedBirthday,
  saveTheme,
  saveVaultMeta,
} from './utils/storage';
import {
  type ActionToast,
  dismissActionToast,
  reportAction,
  setFeedbackUserName,
  subscribeActionToasts,
} from './utils/actionFeedback';
import {
  isAutoVoiceEnabled,
  replayLastAiSpeech,
  setAutoVoiceEnabled,
  speakUzbekText,
  subscribeAutoVoice,
} from './utils/uzbekTts';
import { VexoraLogoMark } from './components/Logo';
import { DailyLifehackCard } from './components/DailyLifehackCard';
import { AdviceSection } from './components/AdviceSection';
import { YhqCameraAnalyzer } from './components/YhqCameraAnalyzer';
import { ContractAnalyzer } from './components/ContractAnalyzer';
import { CalculatorsSection } from './components/CalculatorsSection';
import { StatePortalsSection } from './components/StatePortalsSection';
import { CabinetAndRecorder } from './components/CabinetAndRecorder';
import { ProWorkspace } from './components/ProWorkspace';
import { CyberShieldSection } from './components/CyberShieldSection';
import { LawUpdatesRadarSection } from './components/LawUpdatesRadarSection';
import { SosEmergencyPanel } from './components/SosEmergencyPanel';
import { VexoraQrBadgeSection } from './components/VexoraQrBadgeSection';
import { QuickPetitionBuilder } from './components/QuickPetitionBuilder';
import { FloatingHelper } from './components/FloatingHelper';
import { CyberParticleBackground } from './components/CyberParticleBackground';
import { CyberRadarHeroShield } from './components/CyberRadarHeroShield';
import { UzbekistanCyberPulseMap } from './components/UzbekistanCyberPulseMap';
import { LiveCyberLawTicker } from './components/LiveCyberLawTicker';
import { UniversalSmartSearch } from './components/UniversalSmartSearch';
import { VexoraLandingPage } from './components/VexoraLandingPage';
import { HolidayAmbientOverlay } from './components/HolidayAmbientOverlay';
import { FreeScriptsAndScamsSection } from './components/FreeScriptsAndScamsSection';
import { VoiceCommandControl, type VoiceCommandAction } from './components/VoiceCommandControl';
import { getApiJson, postApiJson } from './utils/apiClient';

const INITIAL_CONFIG: StoreConfig = {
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
  aiAdIntervalMinutes: 20,
  newLaws: [],
  regionalCourts: [],
  aiAds: [],
  bannedEmails: [],
  familyGrantedEmails: [],
};

type ActiveSection =
  | 'home'
  | 'maslahat'
  | 'ariza'
  | 'yhq'
  | 'shartnoma'
  | 'kiber'
  | 'qonunlar'
  | 'sos'
  | 'kalkulyatorlar'
  | 'portallar'
  | 'qr'
  | 'kabinet'
  | 'pro';

const PRIMARY_NAV_ITEMS: Array<{ id: Exclude<ActiveSection, 'home'>; label: string; highlight?: boolean; urgent?: boolean }> = [
  { id: 'maslahat', label: 'Huquqiy Tahlil' },
  { id: 'kiber', label: 'Kiber-Himoya' },
  { id: 'qonunlar', label: '2026 Qonunlar' },
  { id: 'sos', label: 'SOS 102', urgent: true },
  { id: 'pro', label: 'Vexora PRO', highlight: true },
];

const MORE_NAV_ITEMS: Array<{ id: Exclude<ActiveSection, 'home'>; label: string; hint: string }> = [
  { id: 'ariza', label: 'Ariza Konstruktori', hint: '4 qadamda rasmiy ariza (Word/Print)' },
  { id: 'yhq', label: 'YHQ Kamera', hint: 'Chorraha va jarima tahlili' },
  { id: 'shartnoma', label: 'Shartnoma', hint: 'Gapma-gap xavf tekshiruvi' },
  { id: 'qr', label: 'QR Himoya Yorlig‘i', hint: 'Avto va do‘kon uchun QR belgi' },
  { id: 'kalkulyatorlar', label: 'Jarimalar', hint: 'BHM, aliment va muddatlar' },
  { id: 'portallar', label: 'Davlat Portallari', hint: 'my.gov.uz, lex.uz, sud.uz' },
  { id: 'kabinet', label: 'Kabinet', hint: 'Profil, seyf tarixi va diktofon' },
];

const NAV_ITEMS: Array<{ id: Exclude<ActiveSection, 'home'>; label: string; highlight?: boolean; urgent?: boolean }> = [
  { id: 'maslahat', label: 'Huquqiy Tahlil' },
  { id: 'ariza', label: 'Ariza Konstruktori' },
  { id: 'yhq', label: 'YHQ Kamera' },
  { id: 'shartnoma', label: 'Shartnoma' },
  { id: 'kiber', label: 'Kiber-Himoya' },
  { id: 'qonunlar', label: '2026 Qonunlar' },
  { id: 'qr', label: 'QR Yorliq' },
  { id: 'sos', label: 'SOS 102', urgent: true },
  { id: 'kalkulyatorlar', label: 'Jarimalar' },
  { id: 'portallar', label: 'Davlat Portallari' },
  { id: 'kabinet', label: 'Kabinet' },
  { id: 'pro', label: 'Vexora PRO', highlight: true },
];

const HASH_TO_SECTION: Record<string, ActiveSection> = {
  '#maslahat': 'maslahat',
  '#ariza': 'ariza',
  '#tezkor-ariza': 'ariza',
  '#yhq': 'yhq',
  '#yhq-kamera': 'yhq',
  '#shartnoma': 'shartnoma',
  '#kiber': 'kiber',
  '#kiber-himoya': 'kiber',
  '#qonunlar': 'qonunlar',
  '#qonunlar-radari': 'qonunlar',
  '#qr': 'qr',
  '#qr-yorliq': 'qr',
  '#sos': 'sos',
  '#kalkulyatorlar': 'kalkulyatorlar',
  '#portallar': 'portallar',
  '#davlat-portallari': 'portallar',
  '#kabinet': 'kabinet',
  '#pro': 'pro',
};

const HOME_FEATURE_CARDS: Array<{
  id: string;
  title: string;
  caption: string;
  image: string;
  alt: string;
  target: ActiveSection;
  fallbackIcon: 'scale' | 'ai' | 'contract';
}> = [
  {
    id: 'justice-constitution',
    title: 'Adolat Tarozisi va Konstitutsiya',
    caption: 'Har bir fuqaroning huquqi qonun himoyasida — adolat sari birinchi qadam.',
    image: '/src/assets/images/uz_scales_constitution_1797145400333.jpg',
    alt: 'O‘zbekiston qonunchiligi va adolat tarozisi',
    target: 'maslahat',
    fallbackIcon: 'scale',
  },
  {
    id: 'ai-legal-advisor',
    title: 'Huquqiy Tahlil va Ekspertiza',
    caption: '24/7 tezkor tahlil: murakkab moddalarni oddiy va tushunarli tilda bilib oling.',
    image: '/src/assets/images/ai_legal_advisor_screen_1797145377528.jpg',
    alt: 'Vexora Huquqiy Tahlil va Ekspertiza ish stoli',
    target: 'maslahat',
    fallbackIcon: 'ai',
  },
  {
    id: 'contract-safety',
    title: 'Shartnoma va Hujjatlar Xavfsizligi',
    caption: 'Har bir imzodan oldin hujjatni tekshiring va o‘z manfaatlaringizni himoyalang.',
    image: '/src/assets/images/uz_contract_seal_1797145401443.jpg',
    alt: 'Shartnoma va rasmiy hujjatlar xavfsizligi',
    target: 'shartnoma',
    fallbackIcon: 'contract',
  },
];

export function App() {
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(INITIAL_CONFIG);
  const [now, setNow] = useState<Date>(() => new Date());
  const [activeSection, setActiveSection] = useState<ActiveSection>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      return HASH_TO_SECTION[window.location.hash] || 'home';
    }
    return 'home';
  });
  const [account, setAccount] = useState<UserAccount | null>(() => loadAccount());
  const [deadlines, setDeadlines] = useState<DeadlineItem[]>(() => loadDeadlines());
  const [localFamilyEmails, setLocalFamilyEmails] = useState<string[]>(() =>
    loadFamilyMembers().map((m) => m.email.toLowerCase())
  );
  const [vaultRefreshKey, setVaultRefreshKey] = useState(0);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [autoVoice, setAutoVoice] = useState<boolean>(() => isAutoVoiceEnabled());
  const [holidayEffectsEnabled, setHolidayEffectsEnabled] = useState<boolean>(() =>
    loadHolidayEffectsEnabled()
  );
  const [lockedBirthday, setLockedBirthday] = useState<string>(() => loadLockedBirthday());
  const [toasts, setToasts] = useState<ActionToast[]>([]);
  const [brokenCards, setBrokenCards] = useState<Record<string, boolean>>({});
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [proActivateSignal, setProActivateSignal] = useState(0);
  const [hasEnteredApp, setHasEnteredApp] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    return subscribeActionToasts(setToasts);
  }, []);

  useEffect(() => {
    return subscribeAutoVoice(setAutoVoice);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    setFeedbackUserName(account?.name || '');
  }, [account?.name]);

  const selectSection = (section: ActiveSection) => {
    setActiveSection(section);
    setMoreMenuOpen(false);
    if (typeof window !== 'undefined') {
      const hashSlug =
        section === 'yhq'
          ? 'yhq-kamera'
          : section === 'kiber'
            ? 'kiber-himoya'
            : section === 'qonunlar'
              ? 'qonunlar-radari'
              : section === 'qr'
                ? 'qr-yorliq'
                : section;
      const nextHash = section === 'home' ? '' : `#${hashSlug}`;
      if (nextHash) {
        window.history.replaceState(null, '', nextHash);
      } else {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openProActivation = () => {
    setProActivateSignal((n) => n + 1);
    selectSection('pro');
  };

  const handleVoiceCommand = (cmd: VoiceCommandAction) => {
    if (cmd === 'theme_dark') {
      setTheme('dark');
      return;
    }
    if (cmd === 'theme_light') {
      setTheme('light');
      return;
    }
    if (cmd === 'auto_voice_on') {
      setAutoVoiceEnabled(true);
      return;
    }
    if (cmd === 'auto_voice_off') {
      setAutoVoiceEnabled(false);
      return;
    }
    selectSection(cmd);
  };

  // Auth modal state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMethod, setAuthMethod] = useState<'google' | 'email'>('google');
  const [authName, setAuthName] = useState(account?.name || '');
  const [authEmail, setAuthEmail] = useState(account?.email || '');
  const [authBirthday, setAuthBirthday] = useState(lockedBirthday || account?.birthday || '');

  // 20-minute AI Ad / Video prompt state (never shown on initial arrival)
  const [activeAdIndex, setActiveAdIndex] = useState<number | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  // Sync external Supabase qonun_store (id=1) config via server on load and every 60 seconds
  useEffect(() => {
    let active = true;
    const loadConfig = async () => {
      try {
        const data = await getApiJson<StoreConfig>('/api/store-config');
        if (active) {
          setStoreConfig(data);
        }
      } catch {
        // Keep current config
      }
    };
    void loadConfig();
    const syncTimer = window.setInterval(loadConfig, 60000);
    return () => {
      active = false;
      window.clearInterval(syncTimer);
    };
  }, []);

  // Minute tick for automatic 00:00–23:59:59 National Holidays & Birthday PRO check
  useEffect(() => {
    const clockTimer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(clockTimer);
  }, []);

  // Schedule AI advertisement / video every N minutes (default 20 minutes from qonun_store)
  useEffect(() => {
    if (!storeConfig.aiAds || storeConfig.aiAds.length === 0) return;
    const intervalMs = Math.max(1, storeConfig.aiAdIntervalMinutes || 20) * 60 * 1000;
    const timer = window.setInterval(() => {
      setActiveAdIndex((prev) => {
        if (prev === null) return 0;
        return (prev + 1) % storeConfig.aiAds.length;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [storeConfig.aiAdIntervalMinutes, storeConfig.aiAds]);

  const allFamilyGrantedEmails = Array.from(
    new Set([...(storeConfig.familyGrantedEmails || []), ...localFamilyEmails])
  );
  const isBannedUser = Boolean(
    account?.email && (storeConfig.bannedEmails || []).includes(account.email.trim().toLowerCase())
  );

  const rawHoliday = detectActiveHoliday(now, storeConfig.holidayOverride);
  const holiday = holidayEffectsEnabled ? rawHoliday : null;
  const proStatus = isBannedUser
    ? { active: false, reason: 'none' as const, expiresLabel: '' }
    : isProActive(account, now, allFamilyGrantedEmails);
  const birthdayActive = !isBannedUser && isUserBirthdayToday(account, now);

  const logUserEvent = async (
    action: string,
    userObj: { email: string; name: string },
    details?: string
  ) => {
    try {
      await postApiJson('/api/users-log', {
        email: userObj.email,
        name: userObj.name,
        action,
        details,
      });
    } catch {
      // ignore background log failure
    }
  };

  // Find most urgent approaching deadline (0 <= daysLeft <= 3)
  const urgentDeadline = deadlines
    .map((d) => ({ ...d, daysLeft: daysUntilDate(d.dueDate, now) }))
    .filter((d) => d.daysLeft >= 0 && d.daysLeft <= 3)
    .sort((a, b) => a.daysLeft - b.daysLeft)[0];

  const handleAddDeadline = (item: Omit<DeadlineItem, 'id'>) => {
    const next: DeadlineItem[] = [{ ...item, id: `dl-${Date.now()}` }, ...deadlines];
    setDeadlines(next);
    saveDeadlines(next);
    reportAction('Eslatma saqlandi');
  };

  const handleDeleteDeadline = (id: string) => {
    const next = deadlines.filter((d) => d.id !== id);
    setDeadlines(next);
    saveDeadlines(next);
    reportAction('Eslatma o‘chirildi', { type: 'info' });
  };

  const effectiveLockedBirthday = lockedBirthday || account?.birthday || '';

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalBirthday = effectiveLockedBirthday || authBirthday;
    if (!authName.trim() || !authEmail.trim() || !finalBirthday) return;

    const persistedBirthday = saveLockedBirthday(finalBirthday) || finalBirthday;
    setLockedBirthday(persistedBirthday);

    const nextAccount: UserAccount = {
      name: authName.trim(),
      email: authEmail.trim(),
      birthday: persistedBirthday,
      authMethod,
      proExpiresAt: account?.proExpiresAt || null,
      proActivatedVia: account?.proActivatedVia || null,
    };
    setAccount(nextAccount);
    saveAccount(nextAccount);
    setAuthModalOpen(false);
    reportAction('Profil saqlandi');
    void logUserEvent('login', { email: nextAccount.email, name: nextAccount.name }, nextAccount.authMethod);
  };

  const handleLogout = () => {
    setAccount(null);
    saveAccount(null);
    setGuestMode(false);
    setHasEnteredApp(false);
    reportAction('Tizimdan chiqildi', { type: 'info' });
  };

  const handleLandingAuthenticated = (nextAccount: UserAccount) => {
    setAccount(nextAccount);
    saveAccount(nextAccount);
    if (nextAccount.birthday) {
      const persisted = saveLockedBirthday(nextAccount.birthday) || nextAccount.birthday;
      setLockedBirthday(persisted);
    }
    setGuestMode(false);
    setHasEnteredApp(true);
    selectSection('home');
    reportAction('Tizimga muvaffaqiyatli kirildi');
    void logUserEvent('login', { email: nextAccount.email, name: nextAccount.name }, nextAccount.authMethod);
  };

  const handleEnterGuest = () => {
    setGuestMode(true);
    setHasEnteredApp(true);
    selectSection('home');
    reportAction('Mehmon rejimida kirildi', { type: 'info' });
  };

  const handleActivatePro = (via: 'receipt' | 'bot' | 'code', durationDays = 30, proCode?: string) => {
    const exp = new Date();
    exp.setDate(exp.getDate() + durationDays);
    const base: UserAccount = account || {
      name: proCode === 'ASLIDDIN-VIP-2026' ? 'Loyiha egasi (VIP)' : 'Vexora PRO Foydalanuvchi',
      email: proCode === 'ASLIDDIN-VIP-2026' ? 'asliddin-vip@vexora.uz' : 'pro-foydalanuvchi@vexora.uz',
      birthday: '',
      authMethod: 'email',
      proExpiresAt: null,
      proActivatedVia: null,
    };
    const updated: UserAccount = {
      ...base,
      proExpiresAt: exp.toISOString(),
      proActivatedVia: via,
      lastProCode: proCode || base.lastProCode,
    };
    setAccount(updated);
    saveAccount(updated);
    void logUserEvent(
      via === 'code' ? 'pro_code_activated' : 'pro_activated',
      { email: updated.email, name: updated.name },
      proCode ? `${via}:${proCode}` : via
    );
  };

  const handleSaveRecordingToVault = async (blob: Blob, fileName: string): Promise<boolean> => {
    const id = `vault-rec-${Date.now()}`;
    await putVaultBlob(id, blob);
    const meta: VaultItemMeta = {
      id,
      title: `Diktofon dalili (${new Date().toLocaleDateString('uz-UZ')})`,
      category: 'diktofon',
      fileName,
      mimeType: blob.type || 'audio/webm',
      sizeBytes: blob.size,
      createdAt: new Date().toISOString(),
    };
    const existing = loadVaultMeta();
    saveVaultMeta([meta, ...existing]);
    setVaultRefreshKey((k) => k + 1);
    return true;
  };

  const currentAd = activeAdIndex !== null ? storeConfig.aiAds[activeAdIndex] : null;

  if (!hasEnteredApp) {
    return (
      <div className="dark relative min-h-screen flex flex-col bg-[#060913] text-slate-100">
        <CyberParticleBackground theme="dark" />
        <VexoraLandingPage
          existingAccount={account}
          onContinueExisting={() => {
            setGuestMode(false);
            setHasEnteredApp(true);
            selectSection('home');
          }}
          onAuthenticated={handleLandingAuthenticated}
          onEnterGuest={handleEnterGuest}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative min-h-screen flex flex-col ${
        holiday ? 'bg-amber-50/20 dark:bg-[#0B1120]' : 'bg-white dark:bg-[#0B1120]'
      } text-[#0F172A] dark:text-slate-100`}
    >
      {/* Interactive Cyber-Grid Particle Network Background */}
      <CyberParticleBackground theme={theme} />

      {/* 5-Day Automatic Uzbekistan Holiday Ambient Effects */}
      <HolidayAmbientOverlay holiday={rawHoliday} enabled={holidayEffectsEnabled} />

      {/* National Holiday Ribbon (Auto 00:00–23:59:59) */}
      {holiday && (
        <div className={`${holiday.ribbonBgClass} relative z-20`}>
          <div className="h-1.5 w-full uzbek-ornament-strip" />
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex items-center gap-2 font-medium">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{holiday.greeting}</span>
            </div>
            <span className="text-amber-200/90 text-xs">{holiday.subtitle}</span>
          </div>
        </div>
      )}

      {/* Deadline Countdown Automatic Alert Ribbon */}
      {urgentDeadline && (
        <div className="relative z-20 bg-[#D97706] text-white border-b border-amber-700">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Diqqat! {urgentDeadline.title}{' '}
                {urgentDeadline.daysLeft === 0
                  ? 'uchun bugun oxirgi kun!'
                  : `muddatiga ${urgentDeadline.daysLeft} kun qoldi!`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => selectSection('kabinet')}
              className="underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kabinetga o‘tish
            </button>
          </div>
        </div>
      )}

      {/* External Supabase Urgent Banner */}
      {storeConfig.urgentBanner && !bannerDismissed && (
        <div className="relative z-20 bg-[#0F172A] text-slate-100 border-b border-slate-800">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-3 text-xs">
            <p className="text-slate-100">{storeConfig.urgentBanner}</p>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              className="text-slate-300 hover:text-white p-1 cursor-pointer shrink-0"
              aria-label="Xabarni yopish"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Strict 3-Zone Top Bar (NO Admin button, NO Gear icon) */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-x-2.5 gap-y-2">
          {/* Zone 1: Brand wordmark + SVG Logo (returns to Home) */}
          <button
            type="button"
            onClick={() => selectSection('home')}
            className="inline-flex items-center gap-1.5 sm:gap-2 text-base sm:text-lg font-bold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <VexoraLogoMark className="w-7 h-7 sm:w-8 sm:h-8" />
            <span>Vexora</span>
          </button>

          {/* Zone 2: Clean 5 primary links + Bo'limlar dropdown (never clipped) */}
          <nav className="hidden lg:flex flex-wrap items-center gap-2.5 xl:gap-3.5 text-xs xl:text-[13px] font-medium text-slate-600 dark:text-slate-300">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? item.urgent
                        ? 'border-red-600 text-red-600 dark:text-red-400 font-bold'
                        : item.highlight
                          ? 'border-[#D97706] text-[#D97706] dark:text-amber-400 font-semibold'
                          : 'border-[#0F172A] dark:border-[#D97706] text-[#0F172A] dark:text-white font-semibold'
                      : item.urgent
                        ? 'border-transparent text-red-600 dark:text-red-400 font-semibold hover:text-red-700'
                        : item.highlight
                          ? 'border-transparent text-[#D97706] dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300'
                          : 'border-transparent hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            <div className="relative shrink-0" ref={moreMenuRef}>
              {(() => {
                const activeMoreItem = MORE_NAV_ITEMS.find((m) => m.id === activeSection);
                return (
                  <button
                    type="button"
                    onClick={() => setMoreMenuOpen((prev) => !prev)}
                    aria-expanded={moreMenuOpen}
                    aria-haspopup="menu"
                    className={`inline-flex items-center gap-1 py-1 px-2.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeMoreItem
                        ? 'bg-[#0F172A] dark:bg-[#D97706] text-white border-[#0F172A] dark:border-[#D97706]'
                        : 'bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#D97706]'
                    }`}
                  >
                    <span>{activeMoreItem ? activeMoreItem.label : 'Bo‘limlar'}</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreMenuOpen ? 'rotate-180' : ''}`} />
                  </button>
                );
              })()}

              {moreMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 shadow-xl p-1.5 z-50"
                >
                  {MORE_NAV_ITEMS.map((item) => {
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => selectSection(item.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-amber-50 dark:bg-amber-950/50 text-[#D97706] dark:text-amber-300'
                            : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/80 text-[#0F172A] dark:text-slate-100'
                        }`}
                      >
                        <p className="text-sm font-semibold leading-tight">{item.label}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.hint}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Zone 3: Compact Telegram Links + PWA + Voice + Auto-Voice + Theme + VIP CTA (flex-wrap so never clipped) */}
          <div className="flex flex-wrap items-center justify-end gap-1.5 min-w-0 max-w-full">
            <a
              href="https://t.me/Vexorarasmiykanal"
              target="_blank"
              rel="noreferrer"
              title="Rasmiy kanal: @Vexorarasmiykanal"
              aria-label="Telegram kanal @Vexorarasmiykanal"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#D97706] text-[#0F172A] dark:text-slate-200 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
              <span className="hidden 2xl:inline">@Vexorarasmiykanal</span>
              <span className="2xl:hidden">Kanal</span>
            </a>

            <a
              href="https://t.me/vexora_rasmiy_bot"
              target="_blank"
              rel="noreferrer"
              title="Rasmiy bot: @vexora_rasmiy_bot"
              aria-label="Telegram bot @vexora_rasmiy_bot"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#D97706] text-[#0F172A] dark:text-slate-200 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
              <span className="hidden 2xl:inline">@vexora_rasmiy_bot</span>
              <span className="2xl:hidden">Bot</span>
            </a>

            <VoiceCommandControl onCommand={handleVoiceCommand} />

            <button
              type="button"
              onClick={() => {
                const next = !autoVoice;
                setAutoVoiceEnabled(next);
                if (next) {
                  reportAction('Avto-ovoz yoqildi', { type: 'success', speak: false });
                  const resumed = replayLastAiSpeech();
                  if (!resumed) {
                    void speakUzbekText('Avto-ovoz yoqildi', 'action-feedback');
                  }
                } else {
                  reportAction('Avto-ovoz o‘chirildi', { type: 'info', speak: false });
                }
              }}
              aria-pressed={autoVoice}
              title={autoVoice ? 'Avtomatik o‘qish yoqilgan (o‘chirish uchun bosing)' : 'Avtomatik o‘qish o‘chirilgan (yoqish uchun bosing)'}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoVoice
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:border-emerald-700/70 dark:text-emerald-300 dark:hover:bg-emerald-900/50'
                  : 'bg-[#F8FAFC] border-slate-200 text-slate-600 hover:bg-slate-100 dark:bg-[#0F172A] dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {autoVoice ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              )}
              <span className="sm:hidden">{autoVoice ? 'YOQIQ' : 'O‘CHIQ'}</span>
              <span className="hidden sm:inline">{autoVoice ? 'Avto-ovoz: YOQIQ' : 'Avto-ovoz: O‘CHIQ'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !holidayEffectsEnabled;
                setHolidayEffectsEnabled(next);
                saveHolidayEffectsEnabled(next);
                reportAction(next ? 'Bayram bezaklari yoqildi' : 'Bayram bezaklari o‘chirildi', {
                  type: 'info',
                  speak: false,
                });
              }}
              aria-pressed={holidayEffectsEnabled}
              title={
                holidayEffectsEnabled
                  ? 'Bayram effektlari yoqilgan (o‘chirish uchun bosing)'
                  : 'Bayram effektlari o‘chirilgan (yoqish uchun bosing)'
              }
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                holidayEffectsEnabled
                  ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/50 dark:border-amber-700/70 dark:text-amber-300 dark:hover:bg-amber-900/50'
                  : 'bg-[#F8FAFC] border-slate-200 text-slate-600 hover:bg-slate-100 dark:bg-[#0F172A] dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Sparkles
                className={`w-3.5 h-3.5 shrink-0 ${
                  holidayEffectsEnabled ? 'text-[#D97706] dark:text-amber-400' : 'text-slate-400'
                }`}
              />
              <span className="hidden sm:inline">
                {holidayEffectsEnabled ? 'Bayram: YOQIQ' : 'Bayram: O‘CHIQ'}
              </span>
              <span className="sm:hidden">{holidayEffectsEnabled ? 'Bayram' : 'O‘chiq'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = theme === 'light' ? 'dark' : 'light';
                setTheme(next);
                reportAction(next === 'dark' ? 'Kechki rejim yoqildi' : 'Kunduzgi rejim yoqildi', { type: 'info' });
              }}
              title={theme === 'light' ? 'Kechki rejimga o‘tkazish' : 'Kunduzgi rejimga o‘tkazish'}
              aria-label={theme === 'light' ? 'Kechki rejimga o‘tkazish' : 'Kunduzgi rejimga o‘tkazish'}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] hover:bg-slate-100 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-200 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#0F172A]" />
                  <span className="hidden 2xl:inline">Kechki</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden 2xl:inline">Kunduzgi</span>
                </>
              )}
            </button>

            {account ? (
              <button
                type="button"
                onClick={() => selectSection('kabinet')}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-[11px] sm:text-xs font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {proStatus.active && <Crown className="w-3.5 h-3.5 text-white shrink-0" />}
                <span>{proStatus.active ? 'VIP Profil' : account.name.split(' ')[0]}</span>
              </button>
            ) : guestMode ? (
              <button
                type="button"
                onClick={() => setHasEnteredApp(false)}
                title="Ta’rif va kirish sahifasiga qaytish"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#D97706] text-[#0F172A] dark:text-slate-200 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Mehmon · Chiqish</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Mobile / Tablet horizontal section bar */}
        <div className="lg:hidden border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0B1120]">
          <div className="max-w-6xl mx-auto px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => selectSection('home')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeSection === 'home'
                  ? 'bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
              }`}
            >
              Bosh sahifa
            </button>
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isActive
                      ? item.urgent
                        ? 'bg-red-600 text-white'
                        : item.highlight
                          ? 'bg-[#D97706] text-white'
                          : 'bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A]'
                      : item.urgent
                        ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 font-semibold'
                        : item.highlight
                          ? 'text-[#D97706] dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Live Cyber-Threat & 2026 Laws Marquee Ticker */}
      <LiveCyberLawTicker
        syncedLaws={storeConfig.newLaws}
        onSelectSection={(target) => selectSection(target)}
      />

      {/* Spoken + Visual Action Confirmation Toasts */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-20 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl bg-[#0F172A] dark:bg-[#0F172A] text-white border border-[#D97706]/50 shadow-xl px-4 py-3 text-sm font-medium"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#D97706] shrink-0" />
                <span className="truncate">{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => dismissActionToast(toast.id)}
                className="text-slate-400 hover:text-white p-0.5 cursor-pointer shrink-0"
                aria-label="Yopish"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <main className="relative z-10 flex-1 bg-transparent">
        {/* Ban notice if user email is listed in Supabase bans */}
        {isBannedUser && (
          <div className="bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-800 py-3 px-4">
            <div className="max-w-6xl mx-auto text-sm text-red-900 dark:text-red-200 font-medium">
              Sizning hisobingiz ({account?.email}) tizim ma’muriyati tomonidan cheklangan. Qo‘shimcha ma’lumot uchun @vexora_rasmiy_bot ga murojaat qiling.
            </div>
          </div>
        )}

        {/* HOME VIEW: Asymmetric Hero + 3D Radar Shield + Universal Smart Search + Visual Gallery + Map */}
        {activeSection === 'home' && (
          <>
            <section
              className={`pt-20 sm:pt-24 pb-14 scroll-mt-24 ${
                holiday
                  ? `bg-gradient-to-br ${holiday.accentClass} text-white`
                  : 'bg-gradient-to-b from-white/45 via-[#F8FAFC]/40 to-white/50 dark:from-[#0B1120]/45 dark:via-[#0F172A]/45 dark:to-[#0B1120]/50 text-[#0F172A] dark:text-white'
              }`}
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Editorial Hero Headline + Universal Smart Search (Left) & 3D Cyber Radar Shield (Right) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7">
                    <p
                      className={`text-xs font-semibold tracking-wider uppercase ${
                        holiday ? 'text-amber-300' : 'text-[#D97706] dark:text-amber-400'
                      }`}
                    >
                      O‘zbekiston Fuqarolari Uchun Huquqiy va Kiber-Himoya Platformasi
                    </p>
                    <h1
                      className={`mt-3 text-3xl sm:text-5xl font-bold tracking-tight leading-tight [text-wrap:balance] ${
                        holiday ? 'text-white' : 'text-[#0F172A] dark:text-white'
                      }`}
                    >
                      Qonunlarni oddiy tilda tushuning va huquqingizni ishonchli himoya qiling
                    </h1>
                    <p
                      className={`mt-4 text-base sm:text-lg leading-relaxed max-w-2xl ${
                        holiday ? 'text-slate-200' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      O‘zbekiston Konstitutsiyasi va kodekslari asosida 3 blokli Huquqiy Tahlil va Yechim, kiber-firibgarlik va fayl skaneri, gapma-gap shartnoma tahlili hamda 24/7 yuridik xavfsizlik vositalari.
                    </p>

                    {birthdayActive && (
                      <div
                        className={`mt-5 inline-flex items-center gap-2.5 p-3.5 rounded-2xl border text-sm max-w-xl shadow-sm ${
                          holiday
                            ? 'bg-amber-600/20 border-amber-400/40 text-amber-100'
                            : 'bg-amber-50 dark:bg-amber-600/20 border-amber-300 dark:border-amber-400/40 text-amber-950 dark:text-amber-100'
                        }`}
                      >
                        <Gift className="w-5 h-5 text-[#D97706] dark:text-amber-400 shrink-0" />
                        <span>Tug‘ilgan kuningiz muborak! Bugun sizga 1 kunlik Vexora PRO avtomatik faollashtirildi.</span>
                      </div>
                    )}

                    {/* Universal Auto-Detect Smart Search */}
                    <UniversalSmartSearch
                      bhmAmount={storeConfig.bhmAmount}
                      userName={account?.name || ''}
                      isPro={proStatus.active}
                      onNavigate={(target) => selectSection(target)}
                    />

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => selectSection('maslahat')}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Huquqiy Tahlil va Yechim
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => selectSection('pro')}
                        className={`inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${
                          holiday
                            ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
                            : 'bg-white hover:bg-[#F8FAFC] text-[#0F172A] border-slate-200 dark:bg-[#0F172A] dark:hover:bg-slate-800 dark:text-slate-100 dark:border-slate-700'
                        }`}
                      >
                        <Crown className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                        Vexora PRO imkoniyatlari
                      </button>
                      <button
                        type="button"
                        onClick={() => selectSection('kiber')}
                        className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${
                          holiday
                            ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
                            : 'bg-white hover:bg-[#F8FAFC] text-[#0F172A] border-slate-200 dark:bg-[#0F172A] dark:hover:bg-slate-800 dark:text-slate-100 dark:border-slate-700'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        Kiber-Himoya Radari
                      </button>
                      <button
                        type="button"
                        onClick={() => selectSection('qonunlar')}
                        className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${
                          holiday
                            ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
                            : 'bg-white hover:bg-[#F8FAFC] text-[#0F172A] border-slate-200 dark:bg-[#0F172A] dark:hover:bg-slate-800 dark:text-slate-100 dark:border-slate-700'
                        }`}
                      >
                        <BookMarked className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                        2026 Qonunlar Radari
                      </button>
                      <button
                        type="button"
                        onClick={() => selectSection('ariza')}
                        className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${
                          holiday
                            ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
                            : 'bg-white hover:bg-[#F8FAFC] text-[#0F172A] border-slate-200 dark:bg-[#0F172A] dark:hover:bg-slate-800 dark:text-slate-100 dark:border-slate-700'
                        }`}
                      >
                        <FileCheck className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                        4 Qadamda Ariza
                      </button>
                      <button
                        type="button"
                        onClick={() => selectSection('sos')}
                        className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                      >
                        <Siren className="w-4 h-4" />
                        24/7 SOS (102 / 103)
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    <CyberRadarHeroShield
                      onOpenCyber={() => selectSection('kiber')}
                      onOpenQr={() => selectSection('qr')}
                    />
                  </div>
                </div>

                {/* 3 Visual Legal Showcase Cards with Glassmorphism */}
                <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
                  {HOME_FEATURE_CARDS.map((card) => {
                    const isBroken = brokenCards[card.id];
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => selectSection(card.target)}
                        className="group text-left bg-white dark:bg-[#0F172A] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-md overflow-hidden flex flex-col cursor-pointer vexora-glass-card"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F8FAFC] dark:bg-[#0B1120]">
                          {!isBroken ? (
                            <img
                              src={card.image}
                              alt={card.alt}
                              referrerPolicy="no-referrer"
                              onError={() => setBrokenCards((prev) => ({ ...prev, [card.id]: true }))}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#0F172A] to-slate-800 flex items-center justify-center">
                              {card.fallbackIcon === 'scale' && <Scale className="w-12 h-12 text-[#D97706]" />}
                              {card.fallbackIcon === 'ai' && <ShieldCheck className="w-12 h-12 text-[#D97706]" />}
                              {card.fallbackIcon === 'contract' && <FileCheck className="w-12 h-12 text-[#D97706]" />}
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/45 via-transparent to-transparent" />
                        </div>
                        <div className="p-5 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white group-hover:text-[#D97706] dark:group-hover:text-amber-400 transition-colors">
                              {card.title}
                            </h3>
                            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                              {card.caption}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* 4-column summary strip */}
                <div
                  className={`mt-10 pt-8 border-t grid grid-cols-2 lg:grid-cols-4 gap-6 ${
                    holiday ? 'border-slate-800' : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm vexora-glass-card">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Amaldagi BHM miqdori</p>
                    <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                      {storeConfig.bhmAmount.toLocaleString('uz-UZ')} so‘m
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm vexora-glass-card">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Vexora PRO narxi</p>
                    <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#D97706] dark:text-amber-400">
                      {storeConfig.proPrice.toLocaleString('uz-UZ')} so‘m / oy
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm vexora-glass-card">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Hududiy sudlar bazasi</p>
                    <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                      {storeConfig.regionalCourts.length} ta hudud
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm vexora-glass-card">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Rasmiy shablonlar (PRO)</p>
                    <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                      15 xil hujjat
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <div className="vexora-section-divider" />

            {/* Kundalik Huquqiy Layfxak */}
            <DailyLifehackCard />

            <div className="vexora-section-divider" />

            {/* Bepul: 15 Soniyalik Jonli Skriptlar + Firibgarlar Tuzog'i Top-5 */}
            <FreeScriptsAndScamsSection onOpenCyber={() => selectSection('kiber')} />

            <div className="vexora-section-divider" />

            {/* O‘zbekiston Jonli Kiber-Impuls Xaritasi */}
            <UzbekistanCyberPulseMap
              regionalCourts={storeConfig.regionalCourts}
              onOpenCyber={() => selectSection('kiber')}
              onOpenAdvice={() => selectSection('maslahat')}
            />

            <div className="vexora-section-divider" />

            {/* Yangi qonunlar & Hududiy sudlar (Synced from Supabase qonun_store) */}
            <section className="py-14 bg-white/45 dark:bg-[#0B1120]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-[2px]">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
                        <BookMarked className="w-4 h-4" />
                        Qonunchilik Yangiliklari
                      </div>
                      <h2 className="mt-2 text-2xl font-bold text-[#0F172A] dark:text-white">Yangi qonunlar va muhim o‘zgarishlar</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectSection('qonunlar')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-xs font-semibold text-[#0F172A] dark:text-amber-400 cursor-pointer"
                    >
                      2026 Radarga o‘tish (Ekspert savol-javob)
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="mt-5 space-y-4">
                    {storeConfig.newLaws.map((law) => (
                      <article
                        key={law.id}
                        className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0F172A] shadow-md vexora-glass-card"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{law.date}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#D97706] dark:text-amber-400">{law.article}</span>
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-[#0F172A] dark:text-white">{law.title}</h3>
                        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{law.summary}</p>
                      </article>
                    ))}
                    {storeConfig.codes.length > 0 && (
                      <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {storeConfig.codes.map((c) => (
                          <div key={c.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-md vexora-glass-card">
                            <p className="text-xs font-mono font-semibold text-[#D97706] dark:text-amber-400">{c.article}</p>
                            <p className="mt-1 text-sm font-bold text-[#0F172A] dark:text-white">{c.title}</p>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{c.description}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
                    <Building2 className="w-4 h-4" />
                    Hududiy Sudlar
                  </div>
                  <h2 className="mt-2 text-2xl font-bold text-[#0F172A] dark:text-white">Fuqarolik sudlari ma’lumotnomasi</h2>
                  <div className="mt-5 max-h-96 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md divide-y divide-slate-200 dark:divide-slate-800 bg-[#F8FAFC] dark:bg-[#0F172A]">
                    {storeConfig.regionalCourts.map((court) => (
                      <div key={court.id} className="p-4">
                        <p className="text-xs font-semibold text-[#D97706] dark:text-amber-400">{court.region}</p>
                        <p className="text-sm font-bold text-[#0F172A] dark:text-white mt-0.5">{court.name}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{court.address} · <span className="font-mono">{court.phone}</span></p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* 1. AI Maslahat */}
        {activeSection === 'maslahat' && (
          <AdviceSection
            bhmAmount={storeConfig.bhmAmount}
            regionalCourts={storeConfig.regionalCourts}
            userName={account?.name || ''}
          />
        )}

        {/* 1a. Vexora Tezkor Tergov va Ariza Konstruktori */}
        {activeSection === 'ariza' && (
          <section id="ariza" className="pt-24 pb-12 scroll-mt-24 bg-white/40 dark:bg-[#0B1120]/45">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <QuickPetitionBuilder userName={account?.name || ''} />
            </div>
          </section>
        )}

        {/* 1b. YHQ — Kamera va Jarima Tahlilchisi */}
        {activeSection === 'yhq' && (
          <YhqCameraAnalyzer bhmAmount={storeConfig.bhmAmount} userName={account?.name || ''} />
        )}

        {/* 2. Gapma-gap Shartnoma Tahlili */}
        {activeSection === 'shartnoma' && <ContractAnalyzer userName={account?.name || ''} />}

        {/* 2b. Kiber-Himoya va Firibgarlik Radari */}
        {activeSection === 'kiber' && (
          <CyberShieldSection
            userName={account?.name || ''}
            isPro={proStatus.active}
            onOpenPro={openProActivation}
            onOpenPetition={() => selectSection('ariza')}
          />
        )}

        {/* 2c. 2026 Qonunlardagi So'nggi O'zgarishlar Radari */}
        {activeSection === 'qonunlar' && (
          <LawUpdatesRadarSection syncedLaws={storeConfig.newLaws} userName={account?.name || ''} />
        )}

        {/* 2d. 24/7 SOS 1-Klik Qo'ng'iroq va GPS (Barcha foydalanuvchilar uchun) */}
        {activeSection === 'sos' && <SosEmergencyPanel />}

        {/* 2e. Vexora Rasmiy QR Himoya Yorlig'i */}
        {activeSection === 'qr' && <VexoraQrBadgeSection />}

        {/* 3. Dinamik Jarimalar va Kalkulyatorlar */}
        {activeSection === 'kalkulyatorlar' && (
          <CalculatorsSection
            bhmAmount={storeConfig.bhmAmount}
            mixAmount={storeConfig.mixAmount}
            onAddDeadline={handleAddDeadline}
          />
        )}

        {/* 3b. Rasmiy Davlat Portallari Integratsiya Markazi */}
        {activeSection === 'portallar' && <StatePortalsSection />}

        {/* 4. Shaxsiy Kabinet & Yashirin Diktofon */}
        {activeSection === 'kabinet' && (
          <CabinetAndRecorder
            account={account}
            familyGrantedEmails={allFamilyGrantedEmails}
            onOpenAuth={() => {
              setAuthName(account?.name || '');
              setAuthEmail(account?.email || '');
              setAuthBirthday(effectiveLockedBirthday);
              setAuthModalOpen(true);
            }}
            onLogout={handleLogout}
            deadlines={deadlines}
            onAddDeadline={handleAddDeadline}
            onDeleteDeadline={handleDeleteDeadline}
            onSaveRecordingToVault={handleSaveRecordingToVault}
            onOpenPro={openProActivation}
          />
        )}

        {/* 5. Vexora PRO VIP Workspace */}
        {activeSection === 'pro' && (
          <ProWorkspace
            account={account}
            userName={account?.name || ''}
            familyGrantedEmails={allFamilyGrantedEmails}
            proPrice={storeConfig.proPrice}
            cardNumber={storeConfig.cardNumber}
            cardHolder={storeConfig.cardHolder}
            regionalCourts={storeConfig.regionalCourts}
            onActivatePro={handleActivatePro}
            onFamilyChange={(emails) => setLocalFamilyEmails(emails.map((e) => e.toLowerCase()))}
            onOpenAuth={() => setAuthModalOpen(true)}
            vaultRefreshKey={vaultRefreshKey}
            openActivateSignal={proActivateSignal}
          />
        )}
      </main>

      {/* Custom Enterprise Footer */}
      <div className="vexora-section-divider" />
      <footer className="relative z-10 bg-white/85 dark:bg-[#0B1120]/90 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-12px_36px_-18px_rgba(15,23,42,0.16)] dark:shadow-[0_-12px_36px_-18px_rgba(0,0,0,0.65)] text-slate-600 dark:text-slate-400 pt-12 pb-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-8 border-b border-slate-200/80 dark:border-slate-800/80">
            <div>
              <div className="flex items-center gap-2.5">
                <VexoraLogoMark className="w-9 h-9" />
                <div>
                  <p className="text-base font-bold text-[#0F172A] dark:text-white tracking-tight">Vexora</p>
                  <p className="text-[11px] font-mono text-[#D97706] dark:text-amber-400">vexora.uz</p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-sm">
                O‘zbekiston Respublikasi kodekslari va kiber-xavfsizlik standartlari asosida fuqarolar hamda biznes uchun yaratilgan yuridik-texnologik himoya ekotizimi.
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-white">Asosiy Bo‘limlar</h4>
              <ul className="mt-3 grid grid-cols-1 gap-2 text-xs">
                <li>
                  <button type="button" onClick={() => selectSection('maslahat')} className="hover:text-[#D97706] dark:hover:text-amber-400 transition-colors cursor-pointer">
                    Huquqiy Tahlil va Yechim
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => selectSection('kiber')} className="hover:text-[#D97706] dark:hover:text-amber-400 transition-colors cursor-pointer">
                    Kiber-Himoya Radari
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => selectSection('ariza')} className="hover:text-[#D97706] dark:hover:text-amber-400 transition-colors cursor-pointer">
                    Tezkor Ariza Konstruktori
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => selectSection('qonunlar')} className="hover:text-[#D97706] dark:hover:text-amber-400 transition-colors cursor-pointer">
                    2026 Qonunlar Radari
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => selectSection('qr')} className="hover:text-[#D97706] dark:hover:text-amber-400 transition-colors cursor-pointer">
                    QR Himoya Yorlig‘i
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => selectSection('pro')} className="font-semibold text-[#D97706] dark:text-amber-400 hover:underline cursor-pointer">
                    Vexora PRO
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-white">Rasmiy Kanallar va Tezkor Yordam</h4>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <a href="https://t.me/Vexorarasmiykanal" target="_blank" rel="noreferrer" className="hover:text-[#0F172A] dark:hover:text-white transition-colors">
                    Rasmiy Telegram kanal: <span className="font-semibold text-[#D97706] dark:text-amber-400">@Vexorarasmiykanal</span>
                  </a>
                </li>
                <li>
                  <a href="https://t.me/vexora_rasmiy_bot" target="_blank" rel="noreferrer" className="hover:text-[#0F172A] dark:hover:text-white transition-colors">
                    Rasmiy aloqa boti: <span className="font-semibold text-[#0F172A] dark:text-slate-200">@vexora_rasmiy_bot</span>
                  </a>
                </li>
                <li>
                  <a href="https://cyber102.uz" target="_blank" rel="noreferrer" className="hover:text-[#0F172A] dark:hover:text-white transition-colors">
                    Kiberxavfsizlik murojaati: <span className="font-mono font-semibold text-red-600 dark:text-red-400">102 / cyber102.uz</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <p className="font-medium text-[#0F172A] dark:text-slate-300">
              Vexora.uz © 2026 • O‘zbekiston Respublikasi qonunchiligi va kiber-xavfsizlik platformasi
            </p>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-500">
              Lex.uz · My.gov.uz · Cyber102 standartlari asosida
            </p>
          </div>
        </div>
      </footer>

      {/* 20-Minute Scheduled AI Video / Ad Spotlight */}
      {currentAd && (
        <div className="fixed left-5 bottom-5 z-40 w-80 max-w-[calc(100vw-2.5rem)] rounded-2xl bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white border border-amber-300 dark:border-amber-500/40 shadow-2xl p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-[#D97706] dark:text-amber-400 uppercase tracking-wider">Vexora Tavsiyasi</p>
              <h4 className="mt-1 text-sm font-bold text-[#0F172A] dark:text-white">{currentAd.title}</h4>
            </div>
            <button
              type="button"
              onClick={() => setActiveAdIndex(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {currentAd.videoUrl && (
            <video src={currentAd.videoUrl} controls className="mt-3 w-full rounded-xl max-h-40 bg-black" />
          )}
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{currentAd.subtitle}</p>
          {currentAd.ctaHref.startsWith('#') ? (
            <button
              type="button"
              onClick={() => {
                const targetSection = HASH_TO_SECTION[currentAd.ctaHref] || 'pro';
                selectSection(targetSection);
                setActiveAdIndex(null);
              }}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
            >
              {currentAd.ctaText}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <a
              href={currentAd.ctaHref}
              target="_blank"
              rel="noreferrer"
              onClick={() => setActiveAdIndex(null)}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold"
            >
              {currentAd.ctaText}
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Draggable Floating Helper Widget */}
      <FloatingHelper bhmAmount={storeConfig.bhmAmount} userName={account?.name || ''} />

      {/* Google / Email Account + Birthday Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">Profil va Tug‘ilgan Kun Sovg‘asi</h3>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                aria-label="Yopish"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
              Google yoki Email manzilingiz hamda tug‘ilgan kuningizni kiriting. Har yili tug‘ilgan kuningizda (00:00–23:59:59) 1 kunlik bepul Vexora PRO avtomatik yoqiladi.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 p-1 bg-[#F8FAFC] dark:bg-[#0B1120] rounded-xl">
              <button
                type="button"
                onClick={() => setAuthMethod('google')}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  authMethod === 'google'
                    ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Google Akkaunt
              </button>
              <button
                type="button"
                onClick={() => setAuthMethod('email')}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  authMethod === 'email'
                    ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Email orqali
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-300">Ism-familiyangiz</label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Masalan: Dilshod Karimov"
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-300">
                  {authMethod === 'google' ? 'Google (Gmail) manzilingiz' : 'Email manzilingiz'}
                </label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder={authMethod === 'google' ? 'ismingiz@gmail.com' : 'ismingiz@mail.uz'}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-300">Tug‘ilgan sanangiz</label>
                {effectiveLockedBirthday ? (
                  <div className="mt-1 rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-mono font-bold text-[#0F172A] dark:text-white">{effectiveLockedBirthday}</p>
                      <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                        1 marta kiritilgan va xavfsizlik uchun qulflangan (o‘zgartirib bo‘lmaydi).
                      </p>
                    </div>
                    <Lock className="w-4 h-4 text-[#D97706] dark:text-amber-400 shrink-0" />
                  </div>
                ) : (
                  <>
                    <input
                      type="date"
                      required
                      value={authBirthday}
                      onChange={(e) => setAuthBirthday(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Diqqat: Tug‘ilgan sana faqat 1 marta kiritiladi, saqlangandan so‘ng tahrirlab bo‘lmaydi.
                    </p>
                  </>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer shadow-sm"
              >
                Saqlash va tizimga kirish
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Fallback modal removed: AI calls run securely on the server */}
    </div>
  );
}

export default App;
