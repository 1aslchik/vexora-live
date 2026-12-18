import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { VexoraLogoMark } from './Logo';

interface CyberRadarHeroShieldProps {
  onOpenCyber?: () => void;
  onOpenQr?: () => void;
}

export const CyberRadarHeroShield: React.FC<CyberRadarHeroShieldProps> = ({ onOpenCyber, onOpenQr }) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 16).toFixed(2)),
      ry: Number((px * 16).toFixed(2)),
    });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      className="relative flex flex-col items-center justify-center p-6 sm:p-8 rounded-3xl border border-slate-200/90 dark:border-slate-700/80 vexora-glass-card shadow-lg overflow-hidden select-none"
    >
      {/* Subtle radial glow behind shield */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_45%,rgba(217,119,6,0.16),transparent_62%)] dark:bg-[radial-gradient(circle_at_50%_45%,rgba(245,158,11,0.20),transparent_62%)]"
      />

      {/* Live Green Protection Pulse Telemetry */}
      <div className="relative z-10 w-full flex items-center justify-between gap-2 text-xs mb-3">
        <div className="inline-flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <span>Himoya faol</span>
        </div>
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          Kiber-Radar 24/7
        </span>
      </div>

      {/* 3D Perspective Shield & Rotating Radar Rings */}
      <div
        className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center my-2 transition-transform duration-200 ease-out"
        style={{
          transform: `perspective(800px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Outer rotating segmented cyber ring */}
        <svg
          viewBox="0 0 240 240"
          className="absolute inset-0 w-full h-full vexora-radar-ring pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="120"
            cy="120"
            r="112"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="10 8"
            className="text-[#D97706]/55 dark:text-amber-400/50"
          />
          <path
            d="M 120 8 A 112 112 0 0 1 215 62"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            className="text-[#D97706] dark:text-amber-400"
          />
          <circle cx="215" cy="62" r="3.5" className="fill-emerald-500" />
        </svg>

        {/* Inner counter-rotating radar ring */}
        <svg
          viewBox="0 0 200 200"
          className="absolute inset-5 w-[calc(100%-2.5rem)] h-[calc(100%-2.5rem)] vexora-radar-ring-reverse pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="100"
            cy="100"
            r="88"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="4 6"
            className="text-sky-600/45 dark:text-sky-400/45"
          />
          <path
            d="M 188 100 A 88 88 0 0 1 100 188"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            className="text-sky-600 dark:text-sky-400"
          />
        </svg>

        {/* Sweeping laser pulse core */}
        <div
          aria-hidden="true"
          className="absolute w-36 h-36 rounded-full border border-emerald-500/35 dark:border-emerald-400/30 vexora-pulse-wave pointer-events-none"
        />

        {/* Center 3D Elevated Vexora V-Shield */}
        <div
          className="relative z-10 w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-white/95 dark:bg-[#0B1120]/95 border-2 border-[#D97706]/80 shadow-[0_20px_45px_-12px_rgba(217,119,6,0.45)] flex items-center justify-center"
          style={{ transform: 'translateZ(28px)' }}
        >
          <VexoraLogoMark className="w-20 h-20 sm:w-24 sm:h-24" inverted={false} />
        </div>
      </div>

      {/* Interactive quick actions below shield */}
      <div className="relative z-10 w-full mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenCyber}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:text-[#D97706] dark:hover:text-amber-400 transition-colors cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          Kiber-skanerni ochish
        </button>
        <button
          type="button"
          onClick={onOpenQr}
          className="text-xs font-semibold text-[#D97706] dark:text-amber-400 hover:underline cursor-pointer"
        >
          QR Yorliq →
        </button>
      </div>
    </div>
  );
};
