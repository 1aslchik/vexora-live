import React, { useState } from 'react';
import { Crown, ShieldCheck, Wifi } from 'lucide-react';
import { VexoraLogoMark } from './Logo';

interface ProVipCard3DProps {
  holderName: string;
  proActive: boolean;
  proCode?: string | null;
  expiresLabel: string;
  onActivateClick?: () => void;
}

export const ProVipCard3D: React.FC<ProVipCard3DProps> = ({
  holderName,
  proActive,
  proCode,
  expiresLabel,
  onActivateClick,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const ry = (x - 0.5) * 18;
    const rx = -(y - 0.5) * 14;
    setTilt({
      rx,
      ry,
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  const displayHolder = (holderName || 'VEXORA VIP FOYDALANUVCHI').toUpperCase();
  const displayCode = proCode
    ? proCode.toUpperCase()
    : proActive
      ? 'VEXORA-2026-VIP'
      : 'VEXORA-STANDART';

  return (
    <div className="[perspective:1100px] w-full max-w-md mx-auto lg:mx-0">
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={onActivateClick}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) ${
            tilt.active ? 'scale(1.02)' : 'scale(1)'
          }`,
          transition: tilt.active
            ? 'transform 90ms ease-out'
            : 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative overflow-hidden rounded-2xl border border-amber-400/60 bg-gradient-to-br from-[#131C31] via-[#0B1120] to-[#030712] p-5 sm:p-6 text-white shadow-[0_24px_50px_-14px_rgba(11,17,32,0.8),0_0_32px_-8px_rgba(245,158,11,0.45)] select-none cursor-pointer"
      >
        {/* Dynamic metallic gold sheen tracking mouse cursor */}
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(251, 191, 36, ${
              tilt.active ? '0.32' : '0.14'
            }) 0%, rgba(217, 119, 6, 0.08) 38%, transparent 72%)`,
          }}
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        />

        {/* Subtle metallic brushed diagonal lines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(125deg, rgba(251,191,36,0.14) 0px, rgba(251,191,36,0.14) 1px, transparent 1px, transparent 14px)',
          }}
        />

        {/* Top row: 3D Cyber-Shield Logo + VIP Title */}
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <VexoraLogoMark className="w-11 h-11 shrink-0" inverted />
            <div>
              <p className="text-xs font-extrabold tracking-[0.16em] text-amber-300">
                VEXORA PRO • VIP HIMOYA
              </p>
              <p className="text-[11px] font-mono text-slate-300/90 mt-0.5">
                {proActive ? '24/7 Faol Kiber & Huquqiy Qalqon' : 'Premium Himoyaga Tayyor'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-amber-300/90">
            <Wifi className="w-4 h-4 rotate-90" />
            <Crown className="w-4 h-4 text-amber-400" />
          </div>
        </div>

        {/* Middle row: Brushed gold EMV chip + active VIP code */}
        <div className="relative z-10 mt-6 flex items-center justify-between gap-4">
          {/* Metallic Gold Chip */}
          <div className="w-11 h-8 rounded-lg bg-gradient-to-br from-amber-200 via-amber-400 to-amber-700 border border-amber-200/80 shadow-inner relative overflow-hidden shrink-0">
            <div className="absolute inset-x-0 top-1/2 h-px bg-amber-950/40" />
            <div className="absolute inset-y-0 left-1/3 w-px bg-amber-950/40" />
            <div className="absolute inset-y-0 right-1/3 w-px bg-amber-950/40" />
          </div>

          <div className="text-right">
            <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
              Shaxsiy Himoya Kodi
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-mono font-bold tracking-[0.16em] text-amber-300 tabular-nums">
              {displayCode}
            </p>
          </div>
        </div>

        {/* Bottom row: Cardholder + Status / Expiry */}
        <div className="relative z-10 mt-6 pt-3.5 border-t border-amber-400/20 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
              Karta Egasi
            </p>
            <p className="mt-0.5 text-xs sm:text-sm font-bold tracking-wider text-white truncate">
              {displayHolder}
            </p>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
              Holat / Muddat
            </p>
            <p
              className={`mt-0.5 inline-flex items-center gap-1 text-xs font-mono font-bold tabular-nums ${
                proActive ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {proActive ? expiresLabel : 'Faollashtirish'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
