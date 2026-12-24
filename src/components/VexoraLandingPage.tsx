import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Download,
  FileCheck2,
  KeyRound,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  Siren,
  UserRound,
  X,
} from 'lucide-react';
import type { UserAccount } from '../types/qonun';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { loadLockedBirthday, saveLockedBirthday } from '../utils/storage';
import { VexoraLogoMark } from './Logo';
import { CyberRiskGauge } from './CyberRiskGauge';
import { ProVipCard3D } from './ProVipCard3D';
import {
  AiNeuralBrainIllustration,
  CyberShield3DIllustration,
  JusticeScales3DIllustration,
  ProtectedDigitalWorldIllustration,
} from './LandingVisualIllustrations';

type OAuthProvider = 'google' | 'github' | 'apple' | 'telegram';

interface VexoraLandingPageProps {
  existingAccount: UserAccount | null;
  onContinueExisting: () => void;
  onAuthenticated: (account: UserAccount) => void;
  onEnterGuest: () => void;
}

const PROVIDER_META: Record<
  OAuthProvider,
  { label: string; emailLabel: string; placeholder: string; badgeText: string }
> = {
  google: {
    label: 'Google orqali kirish',
    emailLabel: 'Google (Gmail) manzilingiz',
    placeholder: 'ismingiz@gmail.com',
    badgeText: 'Google OAuth · 6 xonali himoya',
  },
  github: {
    label: 'GitHub orqali kirish',
    emailLabel: 'GitHub hisob emailingiz',
    placeholder: 'developer@github.com',
    badgeText: 'GitHub ID · 6 xonali himoya',
  },
  apple: {
    label: 'Apple orqali kirish',
    emailLabel: 'Apple ID emailingiz',
    placeholder: 'ismingiz@icloud.com',
    badgeText: 'Apple ID · 6 xonali himoya',
  },
  telegram: {
    label: 'Telegram orqali kirish',
    emailLabel: 'Telegram @username yoki emailingiz',
    placeholder: '@foydalanuvchi yoki email@vexora.uz',
    badgeText: '@vexora_rasmiy_bot · 6 xonali himoya',
  },
};

function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    arr[0] = Math.floor(Math.random() * 900000) + 100000;
  }
  const num = 100000 + (arr[0] % 900000);
  return String(num);
}

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
    />
  </svg>
);

const GitHubIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.89-.01-1.74-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.85.09-.67.35-1.12.64-1.38-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.3 9.3 0 0112 6.84c.85 0 1.71.12 2.51.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.6.69.49A10.25 10.25 0 0022 12.23C22 6.58 17.52 2 12 2z"
    />
  </svg>
);

const AppleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M16.36 12.7c-.02-2.16 1.77-3.2 1.85-3.25-1.01-1.48-2.58-1.68-3.14-1.7-1.34-.14-2.61.79-3.29.79-.68 0-1.73-.77-2.85-.75-1.47.02-2.82.86-3.58 2.18-1.53 2.66-.39 6.6 1.1 8.76.73 1.06 1.6 2.25 2.74 2.21 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.71.71 2.87.69 1.19-.02 1.94-1.08 2.66-2.14.84-1.23 1.19-2.42 1.21-2.48-.03-.01-2.39-.92-2.42-3.6zM14.2 6.38c.61-.74 1.02-1.77.91-2.8-.88.04-1.95.59-2.58 1.33-.56.65-1.05 1.7-.92 2.7.98.08 1.98-.5 2.59-1.23z" />
  </svg>
);

export const VexoraLandingPage: React.FC<VexoraLandingPageProps> = ({
  existingAccount,
  onContinueExisting,
  onAuthenticated,
  onEnterGuest,
}) => {
  const { isInstalled, install, downloadLauncher } = usePWAInstall();
  const [heroTilt, setHeroTilt] = useState({ rx: 0, ry: 0 });
  const [demoGaugePercent, setDemoGaugePercent] = useState<number>(84);
  const [demoGaugeTitle, setDemoGaugeTitle] = useState<string>('Shubhali .apk fayl va fishing havola aniqlandi');

  // Auth / 6-digit verification modal state
  const [activeProvider, setActiveProvider] = useState<OAuthProvider | null>(null);
  const [authStep, setAuthStep] = useState<'email' | 'verify'>('email');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authBirthday, setAuthBirthday] = useState(() => loadLockedBirthday());
  const [issuedCode, setIssuedCode] = useState('');
  const [enteredCode, setEnteredCode] = useState('');
  const [authError, setAuthError] = useState('');

  // 1-Click real installation: trigger browser beforeinstallprompt immediately,
  // or download ready-to-run Vexora-App.html launcher into Downloads folder.
  const handleInstallClick = async () => {
    const outcome = await install();
    if (outcome === 'unavailable') {
      downloadLauncher();
    }
  };

  const openProviderAuth = (provider: OAuthProvider) => {
    setActiveProvider(provider);
    setAuthStep('email');
    setAuthError('');
    setIssuedCode('');
    setEnteredCode('');
  };

  const closeProviderAuth = () => {
    setActiveProvider(null);
    setAuthStep('email');
    setAuthError('');
    setIssuedCode('');
    setEnteredCode('');
  };

  const handleRequestCode = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanInput = authEmail.trim();
    if (!cleanInput || (activeProvider !== 'telegram' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanInput))) {
      setAuthError('Iltimos, to‘g‘ri email manzilini kiriting.');
      return;
    }
    const code = generateSixDigitCode();
    setIssuedCode(code);
    setEnteredCode('');
    setAuthStep('verify');
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanEntered = enteredCode.replace(/\s+/g, '').trim();
    if (!cleanEntered || cleanEntered !== issuedCode) {
      setAuthError('❌ Tasdiqlash kodi noto‘g‘ri!');
      return;
    }

    const cleanIdentifier = authEmail.trim();
    const fallbackName = cleanIdentifier.includes('@')
      ? cleanIdentifier.split('@')[0].replace(/[._-]+/g, ' ')
      : cleanIdentifier.replace(/^@/, '') || 'Vexora Foydalanuvchi';
    const finalName = authName.trim() || fallbackName;
    const finalEmail =
      activeProvider === 'telegram' && !cleanIdentifier.includes('@')
        ? `${cleanIdentifier.replace(/^@/, '')}@telegram.vexora.uz`
        : cleanIdentifier;

    let finalBirthday = loadLockedBirthday();
    if (!finalBirthday && authBirthday && /^\d{4}-\d{2}-\d{2}$/.test(authBirthday)) {
      finalBirthday = saveLockedBirthday(authBirthday) || authBirthday;
    }

    const nextAccount: UserAccount = {
      name: finalName,
      email: finalEmail,
      birthday: finalBirthday,
      authMethod: activeProvider || 'email',
      proExpiresAt: existingAccount?.email === finalEmail ? existingAccount.proExpiresAt : null,
      proActivatedVia: existingAccount?.email === finalEmail ? existingAccount.proActivatedVia : null,
      lastProCode: existingAccount?.email === finalEmail ? existingAccount.lastProCode : undefined,
    };

    closeProviderAuth();
    onAuthenticated(nextAccount);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setHeroTilt({ rx: -(py * 10), ry: px * 12 });
  };

  return (
    <div className="dark relative z-10 min-h-screen flex flex-col bg-[#060913]/85 text-slate-100">
      {/* Cosmic Cyber-Gold Radial Atmospheric Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(245,158,11,0.16),transparent),radial-gradient(ellipse_55%_45%_at_90%_20%,rgba(56,189,248,0.10),transparent)]"
      />

      {/* Strict 3-Zone Cosmic Header */}
      <header className="sticky top-0 z-30 border-b border-amber-500/20 bg-[#060913]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <VexoraLogoMark className="w-8 h-8 drop-shadow-[0_0_12px_rgba(245,158,11,0.5)]" />
            <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-white bg-clip-text text-transparent">
              Vexora
            </span>
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => scrollToSection('grafikalar')}
              className="hover:text-[#F59E0B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              3D Himoya
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('imkoniyatlar')}
              className="hover:text-[#F59E0B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Imkoniyatlar
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('korgazma')}
              className="hover:text-[#F59E0B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ko‘rgazma
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('qadamlar')}
              className="hover:text-[#F59E0B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              3 Qadam
            </button>
          </nav>

          {/* Zone 3: Single Primary Gold CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            {existingAccount ? (
              <button
                type="button"
                onClick={onContinueExisting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:brightness-110 text-[#060913] text-xs sm:text-sm font-bold shadow-[0_0_24px_-4px_rgba(245,158,11,0.55)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Platformaga kirish</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => scrollToSection('kirish')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:brightness-110 text-[#060913] text-xs sm:text-sm font-bold shadow-[0_0_24px_-4px_rgba(245,158,11,0.55)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Tizimga kirish</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* HERO SECTION — Cosmic Cyber-Gold (#060913 + #F59E0B) */}
        <section className="pt-14 sm:pt-20 pb-16 sm:pb-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-stretch">
              {/* Left Copy + Primary CTAs */}
              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs font-mono font-semibold tracking-[0.2em] uppercase text-[#F59E0B]">
                  O‘ZBEKISTON QONUNCHILIGI · KIBER-XAVFSIZLIK EKOTIZIMI
                </p>

                <h1 className="mt-4 text-[clamp(2.25rem,4.1vw,3.85rem)] font-bold tracking-tight leading-[1.07] text-white [text-wrap:balance]">
                  Huquqingiz va raqamli dunyongiz uchun{' '}
                  <span className="bg-gradient-to-r from-[#FDE68A] via-[#F59E0B] to-[#38BDF8] bg-clip-text text-transparent">
                    kiber-oltin himoya
                  </span>
                </h1>

                <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-300 max-w-2xl">
                  O‘zbekiston kodekslari asosidagi tezkor huquqiy ekspertiza, zararli fayl va kiber-firibgarlik radari, 2026-yil qonunlar bazasi hamda Telegram guruh va kanallar uchun avtomatik kiber-qalqon — yagona kosmik platformada.
                </p>

                {/* Primary Hero CTAs */}
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  {existingAccount ? (
                    <button
                      type="button"
                      onClick={onContinueExisting}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:brightness-110 text-[#060913] text-sm font-bold shadow-[0_0_32px_-6px_rgba(245,158,11,0.65)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{existingAccount.name.split(' ')[0]} sifatida davom etish</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => scrollToSection('kirish')}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:brightness-110 text-[#060913] text-sm font-bold shadow-[0_0_32px_-6px_rgba(245,158,11,0.65)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Tizimga kirish va boshlash</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onEnterGuest}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-amber-500/35 bg-[#0B1021]/90 hover:border-[#F59E0B] hover:bg-[#111936] text-slate-100 text-sm font-semibold backdrop-blur-md transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserRound className="w-4 h-4 text-[#F59E0B]" />
                    <span>👤 Mehmon sifatida kirish</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-sky-400/40 bg-sky-950/50 hover:bg-sky-900/60 hover:border-sky-300 text-sky-200 text-sm font-semibold backdrop-blur-md transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>{isInstalled ? '📲 Ilova yuklab olish' : '📲 Ilova sifatida o‘rnatish'}</span>
                  </button>
                </div>

                {/* Quiet inline capability strip */}
                <div className="mt-8 pt-6 border-t border-amber-500/20 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    0–100% Kiber-Xavf Tahlili
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Scale className="w-4 h-4 text-[#F59E0B]" />
                    Lex.uz Kodekslari Asosida
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Bot className="w-4 h-4 text-sky-400" />
                    @vexora_rasmiy_bot Integratsiyasi
                  </span>
                </div>
              </div>

              {/* Right Interactive 3D Cosmic Gold-Obsidian Showcase Stage */}
              <div
                className="lg:col-span-5 flex items-stretch"
                onMouseMove={handleHeroMouseMove}
                onMouseLeave={() => setHeroTilt({ rx: 0, ry: 0 })}
              >
                <div
                  style={{
                    transform: `perspective(1050px) rotateX(${heroTilt.rx}deg) rotateY(${heroTilt.ry}deg)`,
                  }}
                  className="relative w-full rounded-3xl border border-amber-500/35 bg-gradient-to-br from-[#0D1326]/95 via-[#070B18]/95 to-[#171209]/95 text-white p-7 sm:p-8 shadow-[0_28px_90px_-20px_rgba(245,158,11,0.35)] overflow-hidden transition-transform duration-200 ease-out transform-gpu flex flex-col justify-between min-h-[400px]"
                >
                  {/* Cosmic Gold & Neon Cyan Glows */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#F59E0B]/25 blur-3xl"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-sky-500/20 blur-3xl"
                  />

                  <div className="relative z-10 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#F59E0B]">
                        VEXORA CYBER-GOLD CORE
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-200">
                        Huquqiy va Kiber-Himoya Markazi
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-amber-300 border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 rounded-lg">
                      24/7 FAOL
                    </span>
                  </div>

                  {/* Center 3D Vexora Emblem with Orbital Rings */}
                  <div className="relative z-10 my-7 flex flex-col items-center justify-center text-center">
                    <div className="relative flex items-center justify-center">
                      <div
                        aria-hidden="true"
                        className="absolute w-44 h-44 rounded-full border border-dashed border-amber-400/35"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute w-52 h-52 rounded-full border border-sky-400/20"
                      />
                      <div className="relative p-5 rounded-3xl bg-gradient-to-b from-[#161E38]/90 to-[#060913]/95 border border-amber-400/45 shadow-[0_0_55px_-10px_rgba(245,158,11,0.55)]">
                        <VexoraLogoMark className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-[0_12px_28px_rgba(245,158,11,0.45)]" />
                      </div>
                    </div>
                    <p className="mt-5 text-lg font-bold tracking-tight text-white">Vexora Platformasi</p>
                    <p className="mt-1 text-xs text-slate-300 max-w-xs">
                      3D Kiber-qalqon, AI yuridik tahlil va xavfsiz raqamli himoya
                    </p>
                  </div>

                  {/* Bottom clean architectural telemetry */}
                  <div className="relative z-10 grid grid-cols-3 gap-2.5 pt-4 border-t border-amber-500/20 text-center">
                    <div className="rounded-xl bg-[#060913]/85 border border-amber-500/25 px-2 py-2.5">
                      <p className="text-[10px] font-mono uppercase text-slate-400">Ekspertiza</p>
                      <p className="mt-0.5 text-xs font-semibold text-[#F59E0B]">Kodekslar</p>
                    </div>
                    <div className="rounded-xl bg-[#060913]/85 border border-sky-500/25 px-2 py-2.5">
                      <p className="text-[10px] font-mono uppercase text-slate-400">Radar</p>
                      <p className="mt-0.5 text-xs font-semibold text-emerald-400">0–100% Xavf</p>
                    </div>
                    <div className="rounded-xl bg-[#060913]/85 border border-amber-500/25 px-2 py-2.5">
                      <p className="text-[10px] font-mono uppercase text-slate-400">Telegram</p>
                      <p className="mt-0.5 text-xs font-semibold text-sky-400">Kiber-Qalqon</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-amber-500/35 to-transparent" />

        {/* SECTION 1: 3D/NEON VISUAL ILLUSTRATIONS GALLERY */}
        <section id="grafikalar" className="py-16 sm:py-20 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-mono font-semibold uppercase tracking-[0.2em] text-[#F59E0B]">
                Vizual Kiber-Oltin Ekotizim
              </p>
              <h2 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
                To‘rtta asosiy himoya ustuni bitta tizimda
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                Kiber-xavfsizlik qalqoni, sun’iy intellekt tahlil markazi, adolat tarozisi va himoyalangan raqamli dunyo texnologiyalari uyg‘unligi.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* Visual Card 1: Cyber Shield */}
              <div className="group rounded-2xl border border-amber-500/25 hover:border-[#F59E0B]/70 bg-[#0B1021]/90 backdrop-blur-xl overflow-hidden shadow-[0_16px_45px_-20px_rgba(245,158,11,0.35)] transition-all">
                <div className="bg-[#060913]/90 border-b border-amber-500/15 p-3">
                  <CyberShield3DIllustration className="w-full h-44 group-hover:scale-[1.03] transition-transform duration-300" />
                </div>
                <div className="p-5">
                  <p className="font-mono text-[11px] font-bold text-[#F59E0B]">01 · KIBER-QALQON</p>
                  <h3 className="mt-1.5 text-base font-bold text-white">Kiber-Xavfsizlik Qalqoni</h3>
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                    Zararli <code className="font-mono text-amber-300">.apk/.exe</code> fayllar, fishing havolalar va firibgarlarni darhol bloklaydi.
                  </p>
                </div>
              </div>

              {/* Visual Card 2: AI Neural Brain */}
              <div className="group rounded-2xl border border-sky-500/25 hover:border-sky-400/70 bg-[#0B1021]/90 backdrop-blur-xl overflow-hidden shadow-[0_16px_45px_-20px_rgba(56,189,248,0.35)] transition-all">
                <div className="bg-[#060913]/90 border-b border-sky-500/15 p-3">
                  <AiNeuralBrainIllustration className="w-full h-44 group-hover:scale-[1.03] transition-transform duration-300" />
                </div>
                <div className="p-5">
                  <p className="font-mono text-[11px] font-bold text-sky-400">02 · NEYRON TAHLIL</p>
                  <h3 className="mt-1.5 text-base font-bold text-white">Sun’iy Intellekt Miyasi</h3>
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                    Minglab yuridik moddalar va kiber-tahdid naqshlarini 3 soniyada tahlil qilib aniq yechim beradi.
                  </p>
                </div>
              </div>

              {/* Visual Card 3: 3D Scales of Justice */}
              <div className="group rounded-2xl border border-amber-500/25 hover:border-[#F59E0B]/70 bg-[#0B1021]/90 backdrop-blur-xl overflow-hidden shadow-[0_16px_45px_-20px_rgba(245,158,11,0.35)] transition-all">
                <div className="bg-[#060913]/90 border-b border-amber-500/15 p-3">
                  <JusticeScales3DIllustration className="w-full h-44 group-hover:scale-[1.03] transition-transform duration-300" />
                </div>
                <div className="p-5">
                  <p className="font-mono text-[11px] font-bold text-[#F59E0B]">03 · ADOLAT MEZONI</p>
                  <h3 className="mt-1.5 text-base font-bold text-white">Adolat Tarozisi</h3>
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                    O‘zbekiston Konstitutsiyasi va amaldagi kodekslar asosida huquqingizni qonuniy himoya qiladi.
                  </p>
                </div>
              </div>

              {/* Visual Card 4: Protected Digital World */}
              <div className="group rounded-2xl border border-emerald-500/25 hover:border-emerald-400/70 bg-[#0B1021]/90 backdrop-blur-xl overflow-hidden shadow-[0_16px_45px_-20px_rgba(16,185,129,0.3)] transition-all">
                <div className="bg-[#060913]/90 border-b border-emerald-500/15 p-3">
                  <ProtectedDigitalWorldIllustration className="w-full h-44 group-hover:scale-[1.03] transition-transform duration-300" />
                </div>
                <div className="p-5">
                  <p className="font-mono text-[11px] font-bold text-emerald-400">04 · GLOBAL HIMOYA</p>
                  <h3 className="mt-1.5 text-base font-bold text-white">Himoyalangan Raqamli Dunyo</h3>
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                    Veb-platforma, shaxsiy seyf va Telegram guruh-kanallaringizni tunu kun himoya ostida saqlaydi.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-amber-500/35 to-transparent" />

        {/* SECTION 2: ASYMMETRIC BENTO GRID — VEXORA CORE ADVANTAGES */}
        <section id="imkoniyatlar" className="py-16 sm:py-20 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-mono font-semibold uppercase tracking-[0.2em] text-[#F59E0B]">
                Platforma Imkoniyatlari
              </p>
              <h2 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
                Huquq va kiber-xavfsizlik birlashgan ekotizim
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Card 1 (Wide 7 cols) */}
              <div className="lg:col-span-7 rounded-2xl border border-amber-500/25 bg-[#0B1021]/85 backdrop-blur-xl p-6 sm:p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs font-bold text-[#F59E0B]">01 · YURIDIK TAHLIL</span>
                    <Scale className="w-5 h-5 text-[#F59E0B] shrink-0" />
                  </div>
                  <h3 className="mt-3 text-xl font-bold text-white">
                    AI Huquqiy Ekspertiza va Ariza Konstruktori
                  </h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    Murakkab nizolar, ishdan bo‘shatish, ijara, meros yoki YHQ jarimalari bo‘yicha Konstitutsiya va kodekslar moddalari bilan asoslangan xulosa oling. 4 katakni to‘ldirib, sud, IIV, MIB yoki prokuratura uchun tayyor rasmiy ariza tuzing.
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-400">
                  <span>Gapma-gap shartnoma tahlili</span>
                  <span>·</span>
                  <span>YHQ kamera shikoyati</span>
                  <span>·</span>
                  <span>Word / Chop etish</span>
                </div>
              </div>

              {/* Card 2 (5 cols) */}
              <div className="lg:col-span-5 rounded-2xl border border-emerald-500/25 bg-[#0B1021]/85 backdrop-blur-xl p-6 sm:p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs font-bold text-emerald-400">02 · KIBER-SKANER</span>
                    <ShieldAlert className="w-5 h-5 text-emerald-400 shrink-0" />
                  </div>
                  <h3 className="mt-3 text-xl font-bold text-white">
                    Kiber-Xavfsizlik Radari va Qora Ro‘yxat
                  </h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    Shubhali <code className="font-mono text-xs text-amber-300">.apk</code>,{' '}
                    <code className="font-mono text-xs text-amber-300">.exe</code> fayllar, fishing havolalar, soxta to‘lov cheklari va Telegram firibgarlarini 0–100% xavf spidometrida tekshiring.
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-800 text-xs text-slate-400">
                  SHA-256 tekshiruvi · Jamoaviy firibgarlar bazasi
                </div>
              </div>

              {/* Card 3 (4 cols) */}
              <div className="lg:col-span-4 rounded-2xl border border-amber-500/20 bg-[#0B1021]/85 backdrop-blur-xl p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-bold text-[#F59E0B]">03 · YANGILANISHLAR</span>
                  <FileCheck2 className="w-5 h-5 text-[#F59E0B] shrink-0" />
                </div>
                <h3 className="mt-3 text-lg font-bold text-white">2026 Qonunlar Bazasi</h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Amaldagi BHM va jarima kalkulyatorlari, hududiy sudlar manzillari hamda 2026-yilda kuchga kirgan qonunchilik o‘zgarishlari bo‘yicha aniq sharhlar.
                </p>
              </div>

              {/* Card 4 (4 cols) */}
              <div className="lg:col-span-4 rounded-2xl border border-red-500/25 bg-[#0B1021]/85 backdrop-blur-xl p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-bold text-red-400">04 · TEZKOR YORDAM</span>
                  <Siren className="w-5 h-5 text-red-400 shrink-0" />
                </div>
                <h3 className="mt-3 text-lg font-bold text-white">SOS 102 va Dalil Seyfi</h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Favqulodda holatlarda 1 klikda 102, 103, Cyber102 aloqasi, yaqinlarga GPS manzil yuborish hamda PIN bilan himoyalangan yashirin diktofon seyfi.
                </p>
              </div>

              {/* Card 5 (4 cols) */}
              <div className="lg:col-span-4 rounded-2xl border border-sky-500/25 bg-[#0B1021]/85 backdrop-blur-xl p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-bold text-sky-400">05 · TELEGRAM HIMOYA</span>
                  <Bot className="w-5 h-5 text-sky-400 shrink-0" />
                </div>
                <h3 className="mt-3 text-lg font-bold text-white">
                  Telegram Guruh va Kanal Kiber-Qalqoni
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  <span className="font-mono text-xs text-amber-300">@vexora_rasmiy_bot</span> yordamida guruhlar, kanal izohlari va shaxsiy chatlardagi zararli fayl hamda fishing havolalarni bir soniyada zararsizlantiring.
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-amber-500/35 to-transparent" />

        {/* SECTION 3: LIVE PLATFORM TOOL SHOWCASE */}
        <section id="korgazma" className="py-16 sm:py-20 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-mono font-semibold uppercase tracking-[0.2em] text-[#F59E0B]">
                Platforma Ko‘rgazmasi
              </p>
              <h2 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
                Tizim ichidagi asosiy vositalarni hoziroq ko‘ring
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-300">
                Quyidagi jonli ko‘rgazma kartochkalari Vexora’ning haqiqiy ishchi modullarini namoyish etadi.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Showcase 1: Interactive 0-100% Cyber Risk Speedometer */}
              <div className="lg:col-span-5 rounded-2xl border border-amber-500/25 bg-[#0B1021]/90 backdrop-blur-xl p-6 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h3 className="text-base font-bold text-white">0–100% Xavf Spidometri</h3>
                    <span className="text-[11px] font-mono text-[#F59E0B]">Jonli namuna</span>
                  </div>
                  <CyberRiskGauge
                    percent={demoGaugePercent}
                    title={demoGaugeTitle}
                    category="Fayl va havola tekshiruvi"
                  />
                </div>
                <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDemoGaugePercent(14);
                      setDemoGaugeTitle('Rasmiy davlat portali tasdiqlandi');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      demoGaugePercent <= 30
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-[#060913] text-slate-300 border-slate-700 hover:border-emerald-500/50'
                    }`}
                  >
                    Xavfsiz (14%)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDemoGaugePercent(56);
                      setDemoGaugeTitle('Noma’lum manbadan qisqa havola aniqlandi');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      demoGaugePercent > 30 && demoGaugePercent <= 70
                        ? 'bg-amber-600 text-white border-amber-500'
                        : 'bg-[#060913] text-slate-300 border-slate-700 hover:border-amber-500/50'
                    }`}
                  >
                    Shubhali (56%)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDemoGaugePercent(84);
                      setDemoGaugeTitle('Shubhali .apk fayl va fishing havola aniqlandi');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      demoGaugePercent > 70
                        ? 'bg-red-600 text-white border-red-500'
                        : 'bg-[#060913] text-slate-300 border-slate-700 hover:border-red-500/50'
                    }`}
                  >
                    Firibgarlik (84%)
                  </button>
                </div>
              </div>

              {/* Showcase 2: 3D Metallic VIP Card + Legal Verdict Preview */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                <div className="rounded-2xl border border-amber-500/30 bg-[#0B1021]/90 backdrop-blur-xl p-6 shadow-xl">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-base font-bold text-white">Vexora PRO 3D VIP Karta</h3>
                      <p className="text-xs text-slate-400">
                        Sichqonchani karta ustiga olib boring — 3D metallik yaltirash effekti
                      </p>
                    </div>
                  </div>
                  <div className="max-w-md mx-auto">
                    <ProVipCard3D
                      holderName={existingAccount?.name || 'Vexora Foydalanuvchi'}
                      proActive={true}
                      proCode="VEXORA-VIP"
                      expiresLabel="Cheklanmagan himoya"
                    />
                  </div>
                </div>

                {/* Showcase 3: Structured Legal Analysis Preview */}
                <div className="rounded-2xl border border-amber-500/25 bg-[#0B1021]/90 backdrop-blur-xl p-6 shadow-xl flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-bold text-white">
                      Huquqiy Tahlil va Vexora Ekspert Xulosasi
                    </h3>
                    <span className="text-[11px] font-mono text-emerald-400">3 blokli natija</span>
                  </div>
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="rounded-xl border border-amber-500/20 bg-[#060913]/90 p-3.5">
                      <p className="font-mono font-bold text-[#F59E0B]">1. QONUN ASOSI</p>
                      <p className="mt-1.5 font-semibold text-white">Mehnat kodeksi 161-modda</p>
                      <p className="mt-1 text-slate-400 leading-relaxed">
                        Asossiz ishdan bo‘shatishda xodimning tiklanish va kompensatsiya huquqi.
                      </p>
                    </div>
                    <div className="rounded-xl border border-sky-500/20 bg-[#060913]/90 p-3.5">
                      <p className="font-mono font-bold text-sky-400">2. MULOQOT SKRIPTI</p>
                      <p className="mt-1.5 font-semibold text-white">Rasmiy talab bayoni</p>
                      <p className="mt-1 text-slate-400 leading-relaxed">
                        Ish beruvchi yoki nazorat organiga qonuniy moddaga tayanib aniq murojaat qilish matni.
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-500/20 bg-[#060913]/90 p-3.5">
                      <p className="font-mono font-bold text-emerald-400">3. TAYYOR ARIZA</p>
                      <p className="mt-1.5 font-semibold text-white">1 klikda hujjat</p>
                      <p className="mt-1 text-slate-400 leading-relaxed">
                        Sud, IIV yoki Mehnat inspeksiyasiga yuborish uchun tayyor rasmiy ariza shakli.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-amber-500/35 to-transparent" />

        {/* SECTION 4: 3-STEP GUIDE */}
        <section id="qadamlar" className="py-16 sm:py-20 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-mono font-semibold uppercase tracking-[0.2em] text-[#F59E0B]">
                3 Qadamli Yo‘riqnoma
              </p>
              <h2 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
                Boshlash uchun bor-yo‘g‘i uch qadam
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-2xl border border-amber-500/25 bg-[#0B1021]/90 backdrop-blur-xl p-6 shadow-lg">
                <p className="font-mono text-xs font-bold text-[#F59E0B]">01</p>
                <h3 className="mt-2 text-lg font-bold text-white">1-qadam: Tizimga kiring</h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Google, GitHub, Apple yoki Telegram orqali 6 xonali tasdiqlash kodi bilan kiring yoxud cheklangan mehmon rejimini tanlang.
                </p>
              </div>

              <div className="rounded-2xl border border-amber-500/25 bg-[#0B1021]/90 backdrop-blur-xl p-6 shadow-lg">
                <p className="font-mono text-xs font-bold text-[#F59E0B]">02</p>
                <h3 className="mt-2 text-lg font-bold text-white">2-qadam: Savol yoki fayl yuklang</h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Huquqiy muammongizni yozing, shartnoma matnini kiriting yoki shubhali havola, to‘lov cheki va faylni skanerga yuboring.
                </p>
              </div>

              <div className="rounded-2xl border border-amber-500/25 bg-[#0B1021]/90 backdrop-blur-xl p-6 shadow-lg">
                <p className="font-mono text-xs font-bold text-[#F59E0B]">03</p>
                <h3 className="mt-2 text-lg font-bold text-white">
                  3-qadam: 3 soniyada aniq yechim va himoya oling
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Qonun moddalari asosidagi ekspert xulosasi, 0–100% xavf spidometri va tayyor rasmiy ariza hujjatini darhol oling.
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-amber-500/35 to-transparent" />

        {/* SECTION 5: AUTHENTICATION & 1-CLICK PWA LAUNCHER GATE */}
        <section id="kirish" className="py-16 sm:py-20 scroll-mt-20">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl border border-amber-500/35 bg-gradient-to-br from-[#0D1326]/95 via-[#070B18]/95 to-[#120E07]/95 backdrop-blur-xl shadow-[0_24px_80px_-20px_rgba(245,158,11,0.35)] p-6 sm:p-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left: Description + Guest Mode + 1-Click Install */}
                <div className="lg:col-span-5">
                  <p className="text-xs font-mono font-semibold uppercase tracking-[0.2em] text-[#F59E0B]">
                    Xavfsiz Kirish Markazi
                  </p>
                  <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    Platformaga kiring
                  </h2>
                  <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                    Hisobingiz xavfsizligi uchun Google, GitHub, Apple yoki Telegram orqali kirishda 6 xonali bir martalik tasdiqlash kodi tekshiriladi.
                  </p>

                  <div className="mt-6 pt-6 border-t border-amber-500/20 space-y-3">
                    <button
                      type="button"
                      onClick={onEnterGuest}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-amber-500/35 bg-[#060913]/90 hover:border-[#F59E0B] text-sm font-semibold text-white transition-colors cursor-pointer"
                    >
                      <UserRound className="w-4 h-4 text-[#F59E0B]" />
                      <span>👤 Mehmon sifatida kirish</span>
                    </button>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Ro‘yxatdan o‘tmasdan 1 klikda cheklangan bepul rejimda platforma imkoniyatlarini sinab ko‘ring.
                    </p>

                    <button
                      type="button"
                      onClick={handleInstallClick}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:brightness-110 text-[#060913] text-sm font-bold shadow-[0_0_24px_-6px_rgba(245,158,11,0.5)] transition-all cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isInstalled ? '📲 Ilovani yuklab olish' : '📲 Ilova sifatida o‘rnatish (PWA)'}</span>
                    </button>
                  </div>
                </div>

                {/* Right: 4 Provider Login Buttons */}
                <div className="lg:col-span-7 space-y-3">
                  {existingAccount && (
                    <div className="mb-4 rounded-2xl border border-amber-500/45 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono uppercase text-[#F59E0B]">Saqlangan profil</p>
                        <p className="text-sm font-bold text-white">
                          {existingAccount.name} ({existingAccount.email})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onContinueExisting}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F59E0B] hover:brightness-110 text-[#060913] text-xs font-bold cursor-pointer"
                      >
                        <span>Davom etish</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => openProviderAuth('google')}
                      className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-slate-700/80 bg-[#060913]/90 hover:border-[#F59E0B] text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-slate-800/90 flex items-center justify-center shrink-0">
                          <GoogleIcon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white">Google</p>
                          <p className="text-[11px] text-slate-400 truncate">Gmail + 6 xonali kod</p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openProviderAuth('github')}
                      className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-slate-700/80 bg-[#060913]/90 hover:border-[#F59E0B] text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-slate-800/90 text-white flex items-center justify-center shrink-0">
                          <GitHubIcon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white">GitHub</p>
                          <p className="text-[11px] text-slate-400 truncate">GitHub Email + 6 xonali kod</p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openProviderAuth('apple')}
                      className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-slate-700/80 bg-[#060913]/90 hover:border-[#F59E0B] text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-slate-800/90 text-white flex items-center justify-center shrink-0">
                          <AppleIcon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white">Apple</p>
                          <p className="text-[11px] text-slate-400 truncate">Apple ID + 6 xonali kod</p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openProviderAuth('telegram')}
                      className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-slate-700/80 bg-[#060913]/90 hover:border-[#F59E0B] text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-sky-950/80 text-sky-400 flex items-center justify-center shrink-0">
                          <Send className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white">Telegram</p>
                          <p className="text-[11px] text-slate-400 truncate">@vexora_rasmiy_bot</p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />
                    </button>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                    <span>Telegram bot orqali tezkor ochish:</span>
                    <a
                      href="https://t.me/vexora_rasmiy_bot"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-[#F59E0B] hover:underline"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>@vexora_rasmiy_bot</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* SECTION 6: TRUST BADGES & OFFICIAL CHANNELS FOOTER */}
      <footer
        id="xavfsizlik"
        className="relative z-10 border-t border-amber-500/20 bg-[#050710]/95 backdrop-blur-md py-10 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-semibold text-slate-200">
              <span>🔒 100% Maxfiylik</span>
              <span className="text-slate-600" aria-hidden="true">•</span>
              <span>🇺🇿 O‘zbekiston Qonunchiligiga Mos</span>
              <span className="text-slate-600" aria-hidden="true">•</span>
              <span>⚡ 24/7 AI Himoya</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
              <a
                href="https://t.me/Vexorarasmiykanal"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-500/30 bg-[#0B1021] hover:border-[#F59E0B] font-semibold text-white transition-colors"
              >
                <Send className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>@Vexorarasmiykanal</span>
              </a>
              <a
                href="https://t.me/vexora_rasmiy_bot"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-500/30 bg-[#0B1021] hover:border-[#F59E0B] font-semibold text-white transition-colors"
              >
                <Bot className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>@vexora_rasmiy_bot</span>
              </a>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <p className="font-medium text-slate-300">
              Vexora.uz © 2026 • O‘zbekiston Respublikasi qonunchiligi va kiber-xavfsizlik platformasi
            </p>
            <p className="font-mono text-[11px] text-amber-400/80">Lex.uz · My.gov.uz · Cyber102 standartlari asosida</p>
          </div>
        </div>
      </footer>

      {/* 6-DIGIT VERIFICATION CODE MODAL FOR GOOGLE / GITHUB / APPLE / TELEGRAM */}
      {activeProvider && (
        <div className="fixed inset-0 z-50 bg-[#03050B]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0B1021] border border-amber-500/35 shadow-[0_24px_70px_rgba(0,0,0,0.75)] p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#F59E0B]">
                  {PROVIDER_META[activeProvider].badgeText}
                </p>
                <h3 className="mt-1 text-lg font-bold text-white">
                  {PROVIDER_META[activeProvider].label}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeProviderAuth}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                aria-label="Yopish"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {authStep === 'email' ? (
              <form onSubmit={handleRequestCode} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Ism-familiyangiz (ixtiyoriy)
                  </label>
                  <input
                    type="text"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Masalan: Dilshod Karimov"
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060913] px-3.5 py-2.5 text-sm text-white focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    {PROVIDER_META[activeProvider].emailLabel}
                  </label>
                  <input
                    type={activeProvider === 'telegram' ? 'text' : 'email'}
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder={PROVIDER_META[activeProvider].placeholder}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060913] px-3.5 py-2.5 text-sm text-white focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                {!loadLockedBirthday() && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-300">
                      Tug‘ilgan sana (yillik bepul Vexora PRO sovg‘asi uchun, ixtiyoriy)
                    </label>
                    <input
                      type="date"
                      value={authBirthday}
                      onChange={(e) => setAuthBirthday(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060913] px-3.5 py-2.5 text-sm font-mono text-white focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>
                )}

                {activeProvider === 'telegram' && (
                  <a
                    href="https://t.me/vexora_rasmiy_bot"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-sky-700/70 bg-sky-950/40 px-3.5 py-2.5 text-xs font-semibold text-sky-300 hover:opacity-90"
                  >
                    <span>@vexora_rasmiy_bot ni Telegramda ochish</span>
                    <Send className="w-3.5 h-3.5" />
                  </a>
                )}

                {authError && (
                  <p className="rounded-xl border border-red-800 bg-red-950/50 px-3 py-2 text-xs font-semibold text-red-300">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:brightness-110 text-[#060913] text-sm font-bold cursor-pointer shadow-sm"
                >
                  6 xonali tasdiqlash kodini olish
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyCode} className="mt-4 space-y-4">
                <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/35 p-3.5 text-xs text-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{authEmail} uchun 6 xonali tasdiqlash kodi yaratildi</span>
                  </div>
                  <div className="rounded-lg bg-[#060913] border border-emerald-700/60 px-3 py-2 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Tasdiqlash kodingiz:</span>
                    <span className="font-mono text-base font-bold tracking-[0.25em] text-[#F59E0B] select-all">
                      {issuedCode}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <KeyRound className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>6 xonali tasdiqlash kodini kiriting</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={enteredCode}
                    onChange={(e) => {
                      setEnteredCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (authError) setAuthError('');
                    }}
                    placeholder="000000"
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#060913] px-4 py-3 text-center font-mono text-xl font-bold tracking-[0.35em] text-white focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                {authError && (
                  <p className="rounded-xl border border-red-800 bg-red-950/60 px-3.5 py-2.5 text-xs font-bold text-red-300">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:brightness-110 text-[#060913] text-sm font-bold cursor-pointer shadow-sm"
                >
                  Tasdiqlash va tizimga kirish
                </button>

                <div className="flex items-center justify-between text-xs text-slate-400">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStep('email');
                      setAuthError('');
                    }}
                    className="hover:text-white cursor-pointer"
                  >
                    Emailni o‘zgartirish
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIssuedCode(generateSixDigitCode());
                      setEnteredCode('');
                      setAuthError('');
                    }}
                    className="font-semibold text-[#F59E0B] hover:underline cursor-pointer"
                  >
                    Yangi kod yuborish
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
