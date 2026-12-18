import React from 'react';
import { ScanLine } from 'lucide-react';

interface CyberLaserScannerProps {
  active: boolean;
  label?: string;
  sublabel?: string;
}

export const CyberLaserScanner: React.FC<CyberLaserScannerProps> = ({
  active,
  label = 'Lazer skaner fayl va havolani tekshirmoqda...',
  sublabel = 'Binar imzolar, yashirin skriptlar va firibgarlik izlari tahlili',
}) => {
  if (!active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative overflow-hidden rounded-2xl border border-[#D97706]/60 bg-[#0F172A] text-white p-5 shadow-xl"
    >
      {/* Subtle cyber grid overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(245,158,11,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.18) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
      />

      {/* Sweeping top-to-bottom laser beam */}
      <div
        aria-hidden="true"
        className="vexora-laser-beam absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_18px_4px_rgba(245,158,11,0.75)] pointer-events-none"
      />

      <div className="relative z-10 flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center shrink-0">
          <ScanLine className="w-5 h-5 text-amber-400 animate-pulse" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-amber-300 truncate">{label}</p>
          <p className="text-xs text-slate-300 mt-0.5">{sublabel}</p>
        </div>
      </div>
    </div>
  );
};
