import React, { useEffect, useId, useState } from 'react';
import { AlertTriangle, ShieldAlert, ShieldCheck } from 'lucide-react';

interface CyberRiskGaugeProps {
  percent: number;
  title?: string;
  category?: string;
}

export const CyberRiskGauge: React.FC<CyberRiskGaugeProps> = ({ percent, title, category }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const [animatedVal, setAnimatedVal] = useState(0);
  const [hoveredZone, setHoveredZone] = useState<'safe' | 'suspect' | 'danger' | null>(null);
  const uid = useId().replace(/:/g, '');

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      setAnimatedVal(clamped);
      return;
    }

    setAnimatedVal(0);
    const durationMs = 1050;
    const start = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setAnimatedVal(Math.round(clamped * eased));
      if (p < 1) rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [clamped]);

  // Semi-circle geometry: center (140, 138), radius 104, angle from 180deg (left) to 0deg (right)
  const cx = 140;
  const cy = 138;
  const r = 104;
  const polarToXY = (pct: number, rad = r) => {
    const deg = 180 - (pct / 100) * 180;
    const rads = (deg * Math.PI) / 180;
    return {
      x: cx + rad * Math.cos(rads),
      y: cy - rad * Math.sin(rads),
    };
  };

  const describeArc = (startPct: number, endPct: number, rad = r) => {
    const s = polarToXY(startPct, rad);
    const e = polarToXY(endPct, rad);
    return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${rad} ${rad} 0 0 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
  };

  const needleDeg = -90 + (animatedVal / 100) * 180;

  const zoneMeta =
    clamped <= 30
      ? {
          label: 'Xavfsiz (0–30%)',
          colorClass: 'text-emerald-600 dark:text-emerald-400',
          ringClass: 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/70 dark:bg-emerald-950/35',
          strokeColor: '#16A34A',
          Icon: ShieldCheck,
        }
      : clamped <= 70
        ? {
            label: 'Shubhali (31–70%)',
            colorClass: 'text-amber-600 dark:text-amber-400',
            ringClass: 'border-amber-300 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/35',
            strokeColor: '#D97706',
            Icon: AlertTriangle,
          }
        : {
            label: 'Xavfli Firibgarlik (71–100%)',
            colorClass: 'text-red-600 dark:text-red-400',
            ringClass: 'border-red-300 dark:border-red-700/70 bg-red-50/70 dark:bg-red-950/35',
            strokeColor: '#DC2626',
            Icon: ShieldAlert,
          };

  const ActiveIcon = zoneMeta.Icon;

  const zoneHint =
    hoveredZone === 'safe'
      ? '0–30%: Xavfsiz zona — rasmiy yoki xavfsiz belgilar ustun.'
      : hoveredZone === 'suspect'
        ? '31–70%: Shubhali zona — qo‘shimcha tekshiruv va ehtiyotkorlik shart.'
        : hoveredZone === 'danger'
          ? '71–100%: Xavfli firibgarlik — pul o‘tkazmang, havolani ochmang!'
          : null;

  return (
    <div className="p-5 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* Semi-circular interactive SVG speedometer */}
        <div className="md:col-span-5 flex flex-col items-center">
          <svg
            viewBox="0 0 280 165"
            className="w-full max-w-[270px] overflow-visible select-none"
            role="img"
            aria-label={`Kiber-xavf spidometri: ${clamped}%`}
          >
            <defs>
              <linearGradient id={`needle-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FBBF24" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
              <filter id={`glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Background track */}
            <path
              d={describeArc(0, 100)}
              fill="none"
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-800"
              strokeWidth="18"
              strokeLinecap="round"
            />

            {/* Zone 1: 0-30% Green */}
            <path
              d={describeArc(0, 30)}
              fill="none"
              stroke="#16A34A"
              strokeOpacity={hoveredZone === 'safe' || clamped <= 30 ? 0.95 : 0.45}
              strokeWidth={hoveredZone === 'safe' ? 21 : 18}
              strokeLinecap="round"
              className="cursor-pointer transition-all duration-200"
              onMouseEnter={() => setHoveredZone('safe')}
              onMouseLeave={() => setHoveredZone(null)}
            />

            {/* Zone 2: 31-70% Amber/Yellow */}
            <path
              d={describeArc(31, 70)}
              fill="none"
              stroke="#F59E0B"
              strokeOpacity={hoveredZone === 'suspect' || (clamped > 30 && clamped <= 70) ? 0.95 : 0.45}
              strokeWidth={hoveredZone === 'suspect' ? 21 : 18}
              className="cursor-pointer transition-all duration-200"
              onMouseEnter={() => setHoveredZone('suspect')}
              onMouseLeave={() => setHoveredZone(null)}
            />

            {/* Zone 3: 71-100% Red */}
            <path
              d={describeArc(71, 100)}
              fill="none"
              stroke="#DC2626"
              strokeOpacity={hoveredZone === 'danger' || clamped > 70 ? 0.98 : 0.45}
              strokeWidth={hoveredZone === 'danger' ? 21 : 18}
              strokeLinecap="round"
              className="cursor-pointer transition-all duration-200"
              onMouseEnter={() => setHoveredZone('danger')}
              onMouseLeave={() => setHoveredZone(null)}
            />

            {/* Scale tick labels: 0, 30, 50, 70, 100 */}
            {[0, 30, 50, 70, 100].map((tick) => {
              const p1 = polarToXY(tick, r - 14);
              const p2 = polarToXY(tick, r - 21);
              const pt = polarToXY(tick, r - 31);
              return (
                <g key={tick}>
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="currentColor"
                    className="text-slate-400 dark:text-slate-500"
                    strokeWidth="1.5"
                  />
                  <text
                    x={pt.x}
                    y={pt.y + 3}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono font-semibold"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Animated Needle */}
            <g
              transform={`translate(${cx}, ${cy}) rotate(${needleDeg})`}
              filter={`url(#glow-${uid})`}
            >
              <polygon points="-4,0 0,-84 4,0" fill={zoneMeta.strokeColor} />
              <circle cx="0" cy="0" r="10" fill="#0F172A" stroke="#FBBF24" strokeWidth="2.5" />
              <circle cx="0" cy="0" r="3.5" fill="#FBBF24" />
            </g>

            {/* Digital tabular readout */}
            <text
              x={cx}
              y={cy - 22}
              textAnchor="middle"
              className={`text-3xl font-extrabold font-mono tabular-nums ${
                clamped <= 30
                  ? 'fill-emerald-600 dark:fill-emerald-400'
                  : clamped <= 70
                    ? 'fill-amber-600 dark:fill-amber-400'
                    : 'fill-red-600 dark:fill-red-400'
              }`}
            >
              {animatedVal}%
            </text>
          </svg>

          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 text-center min-h-[16px]">
            {zoneHint || 'Zonalar ustiga olib borib daraja izohini ko‘ring'}
          </p>
        </div>

        {/* Verdict & 3-Zone Legend */}
        <div className="md:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-bold ${zoneMeta.ringClass} ${zoneMeta.colorClass}`}
            >
              <ActiveIcon className="w-4 h-4 shrink-0" />
              {zoneMeta.label}
            </span>
            {category && (
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                · {category}
              </span>
            )}
          </div>

          {title && (
            <h3 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white leading-snug">
              {title}
            </h3>
          )}

          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
            <button
              type="button"
              onMouseEnter={() => setHoveredZone('safe')}
              onMouseLeave={() => setHoveredZone(null)}
              className={`p-2.5 rounded-xl border text-left transition-colors cursor-default ${
                clamped <= 30
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]'
              }`}
            >
              <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400">0–30%</p>
              <p className="font-semibold text-[#0F172A] dark:text-slate-200 mt-0.5">Xavfsiz</p>
            </button>
            <button
              type="button"
              onMouseEnter={() => setHoveredZone('suspect')}
              onMouseLeave={() => setHoveredZone(null)}
              className={`p-2.5 rounded-xl border text-left transition-colors cursor-default ${
                clamped > 30 && clamped <= 70
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]'
              }`}
            >
              <p className="font-mono font-bold text-amber-600 dark:text-amber-400">31–70%</p>
              <p className="font-semibold text-[#0F172A] dark:text-slate-200 mt-0.5">Shubhali</p>
            </button>
            <button
              type="button"
              onMouseEnter={() => setHoveredZone('danger')}
              onMouseLeave={() => setHoveredZone(null)}
              className={`p-2.5 rounded-xl border text-left transition-colors cursor-default ${
                clamped > 70
                  ? 'border-red-500 bg-red-50 dark:bg-red-950/40'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]'
              }`}
            >
              <p className="font-mono font-bold text-red-600 dark:text-red-400">71–100%</p>
              <p className="font-semibold text-[#0F172A] dark:text-slate-200 mt-0.5">Xavfli Firibgarlik</p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
