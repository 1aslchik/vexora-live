import React, { useId } from 'react';

export const CyberShield3DIllustration: React.FC<{ className?: string }> = ({ className = 'w-full h-44' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-label="3D Kiber-Xavfsizlik Qalqoni illustratsiyasi">
      <defs>
        <radialGradient id={`cs-bg-${uid}`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#0EA5E9" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#060913" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`cs-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={`cs-body-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="55%" stopColor="#0B1120" />
          <stop offset="100%" stopColor="#050811" />
        </linearGradient>
        <linearGradient id={`cs-cyan-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <filter id={`cs-glow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="320" height="200" fill={`url(#cs-bg-${uid})`} />

      {/* Hexagonal Cyber Grid */}
      <g stroke="#38BDF8" strokeOpacity="0.22" strokeWidth="1" fill="none">
        <polygon points="72,46 92,34 112,46 112,70 92,82 72,70" />
        <polygon points="208,118 228,106 248,118 248,142 228,154 208,142" />
        <polygon points="56,120 74,110 92,120 92,140 74,150 56,140" />
        <polygon points="224,42 242,32 260,42 260,62 242,72 224,62" />
      </g>

      {/* Orbital Protection Rings */}
      <ellipse
        cx="160"
        cy="102"
        rx="106"
        ry="34"
        fill="none"
        stroke={`url(#cs-gold-${uid})`}
        strokeWidth="1.2"
        strokeDasharray="6 5"
        strokeOpacity="0.55"
        transform="rotate(-14 160 102)"
      />
      <ellipse
        cx="160"
        cy="102"
        rx="92"
        ry="28"
        fill="none"
        stroke={`url(#cs-cyan-${uid})`}
        strokeWidth="1.2"
        strokeDasharray="4 6"
        strokeOpacity="0.55"
        transform="rotate(16 160 102)"
      />

      {/* 3D Layered Shield */}
      <g filter={`url(#cs-glow-${uid})`}>
        {/* Outer Gold Frame */}
        <path
          d="M160 22 L222 46 V98 C222 140 194 168 160 182 C126 168 98 140 98 98 V46 Z"
          fill={`url(#cs-body-${uid})`}
          stroke={`url(#cs-gold-${uid})`}
          strokeWidth="3"
        />
        {/* 3D Facet Left Highlight */}
        <path
          d="M160 26 L104 49 V98 C104 136 129 162 160 176 Z"
          fill="#F59E0B"
          fillOpacity="0.09"
        />
        {/* Inner Neon Cyber Shield */}
        <path
          d="M160 37 L206 55 V97 C206 130 185 152 160 164 C135 152 114 130 114 97 V55 Z"
          fill="none"
          stroke={`url(#cs-cyan-${uid})`}
          strokeWidth="1.6"
          strokeOpacity="0.8"
        />
      </g>

      {/* Lock Core + Circuit Traces */}
      <g transform="translate(160, 100)">
        <circle r="24" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.6" strokeOpacity="0.85" />
        <path
          d="M-9 -3 V-10 C-9 -15 -5 -19 0 -19 C5 -19 9 -15 9 -10 V-3"
          fill="none"
          stroke="#FDE68A"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <rect x="-12" y="-3" width="24" height="19" rx="4" fill={`url(#cs-gold-${uid})`} />
        <circle cx="0" cy="5.5" r="2.6" fill="#060913" />
        <line x1="0" y1="7.5" x2="0" y2="11.5" stroke="#060913" strokeWidth="2.2" strokeLinecap="round" />
      </g>

      {/* Corner Telemetry Nodes */}
      <circle cx="92" cy="58" r="3" fill="#F59E0B" />
      <circle cx="228" cy="130" r="3" fill="#38BDF8" />
      <circle cx="242" cy="52" r="2.5" fill="#10B981" />
      <circle cx="74" cy="130" r="2.5" fill="#F59E0B" />
    </svg>
  );
};

export const AiNeuralBrainIllustration: React.FC<{ className?: string }> = ({ className = 'w-full h-44' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-label="Sun’iy Intellekt Miyasi 3D neon illustratsiyasi">
      <defs>
        <radialGradient id={`ai-bg-${uid}`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.25" />
          <stop offset="50%" stopColor="#F59E0B" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#060913" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`ai-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={`ai-cyan-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <filter id={`ai-glow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="320" height="200" fill={`url(#ai-bg-${uid})`} />

      {/* Circuit Radiating Lines */}
      <g stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1.2" fill="none">
        <path d="M40 70 H88 L104 86" />
        <path d="M48 132 H90 L108 116" />
        <path d="M280 68 H230 L214 84" />
        <path d="M272 134 H228 L212 118" />
        <circle cx="40" cy="70" r="3" fill="#38BDF8" />
        <circle cx="48" cy="132" r="3" fill="#F59E0B" />
        <circle cx="280" cy="68" r="3" fill="#F59E0B" />
        <circle cx="272" cy="134" r="3" fill="#38BDF8" />
      </g>

      {/* Outer Quantum Ring */}
      <circle cx="160" cy="100" r="76" fill="none" stroke={`url(#ai-gold-${uid})`} strokeWidth="1.3" strokeDasharray="8 6" strokeOpacity="0.55" />
      <circle cx="160" cy="100" r="62" fill="none" stroke={`url(#ai-cyan-${uid})`} strokeWidth="1" strokeOpacity="0.45" />

      {/* Brain Hemispheres */}
      <g filter={`url(#ai-glow-${uid})`}>
        {/* Left Hemisphere (Cyan-Cobalt AI Logic) */}
        <path
          d="M156 44 C128 42 106 58 104 82 C92 90 92 112 104 122 C104 142 124 156 148 156 C154 156 157 152 157 146 V48 C157 45 156 44 156 44 Z"
          fill="#0F172A"
          fillOpacity="0.92"
          stroke={`url(#ai-cyan-${uid})`}
          strokeWidth="2.4"
        />
        {/* Right Hemisphere (Amber-Gold Legal Wisdom) */}
        <path
          d="M164 44 C192 42 214 58 216 82 C228 90 228 112 216 122 C216 142 196 156 172 156 C166 156 163 152 163 146 V48 C163 45 164 44 164 44 Z"
          fill="#0F172A"
          fillOpacity="0.92"
          stroke={`url(#ai-gold-${uid})`}
          strokeWidth="2.4"
        />
      </g>

      {/* Synaptic Neural Connections */}
      <g strokeLinecap="round" fill="none">
        <path d="M122 76 L142 88 L128 112 L148 128" stroke="#38BDF8" strokeWidth="1.8" strokeOpacity="0.85" />
        <path d="M114 102 L144 102" stroke="#67E8F9" strokeWidth="1.5" strokeOpacity="0.7" />
        <path d="M198 76 L178 88 L192 112 L172 128" stroke="#F59E0B" strokeWidth="1.8" strokeOpacity="0.9" />
        <path d="M206 102 L176 102" stroke="#FDE68A" strokeWidth="1.5" strokeOpacity="0.75" />
        <line x1="156" y1="88" x2="164" y2="88" stroke="#FBBF24" strokeWidth="2" />
        <line x1="156" y1="112" x2="164" y2="112" stroke="#38BDF8" strokeWidth="2" />
      </g>

      {/* Glowing Synaptic Nodes */}
      <g>
        <circle cx="122" cy="76" r="3.6" fill="#38BDF8" />
        <circle cx="142" cy="88" r="4" fill="#67E8F9" />
        <circle cx="128" cy="112" r="3.6" fill="#38BDF8" />
        <circle cx="148" cy="128" r="3.5" fill="#67E8F9" />
        <circle cx="198" cy="76" r="3.6" fill="#F59E0B" />
        <circle cx="178" cy="88" r="4" fill="#FDE68A" />
        <circle cx="192" cy="112" r="3.6" fill="#F59E0B" />
        <circle cx="172" cy="128" r="3.5" fill="#FDE68A" />
      </g>
    </svg>
  );
};

export const JusticeScales3DIllustration: React.FC<{ className?: string }> = ({ className = 'w-full h-44' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-label="Adolat Tarozisi 3D oltin illustratsiyasi">
      <defs>
        <radialGradient id={`js-bg-${uid}`} cx="50%" cy="48%" r="55%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.32" />
          <stop offset="60%" stopColor="#1E3A8A" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#060913" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`js-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <filter id={`js-glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="320" height="200" fill={`url(#js-bg-${uid})`} />

      {/* Architectural Halo Rings */}
      <circle cx="160" cy="86" r="68" fill="none" stroke="#F59E0B" strokeOpacity="0.22" strokeWidth="1" />
      <circle cx="160" cy="86" r="52" fill="none" stroke="#38BDF8" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="4 4" />

      <g filter={`url(#js-glow-${uid})`}>
        {/* Pedestal */}
        <path d="M120 172 H200 L190 158 H130 Z" fill="#1E293B" stroke={`url(#js-gold-${uid})`} strokeWidth="2" />
        <rect x="136" y="150" width="48" height="8" rx="3" fill={`url(#js-gold-${uid})`} />

        {/* Central Pillar */}
        <rect x="155" y="42" width="10" height="108" rx="4" fill={`url(#js-gold-${uid})`} />
        <circle cx="160" cy="36" r="9" fill="#0F172A" stroke="#FDE68A" strokeWidth="2.5" />
        <circle cx="160" cy="36" r="3.5" fill="#F59E0B" />

        {/* Crossbeam */}
        <path d="M84 62 Q160 44 236 62" fill="none" stroke={`url(#js-gold-${uid})`} strokeWidth="4" strokeLinecap="round" />
        <circle cx="84" cy="62" r="4" fill="#FDE68A" />
        <circle cx="236" cy="62" r="4" fill="#FDE68A" />

        {/* Left Scale Chains & Plate */}
        <line x1="84" y1="64" x2="62" y2="118" stroke="#FDE68A" strokeWidth="1.4" strokeOpacity="0.85" />
        <line x1="84" y1="64" x2="106" y2="118" stroke="#FDE68A" strokeWidth="1.4" strokeOpacity="0.85" />
        <line x1="84" y1="64" x2="84" y2="118" stroke="#F59E0B" strokeWidth="1.2" strokeOpacity="0.6" />
        <path d="M56 118 Q84 136 112 118 Z" fill={`url(#js-gold-${uid})`} stroke="#FEF3C7" strokeWidth="1" />

        {/* Right Scale Chains & Plate */}
        <line x1="236" y1="64" x2="214" y2="118" stroke="#FDE68A" strokeWidth="1.4" strokeOpacity="0.85" />
        <line x1="236" y1="64" x2="258" y2="118" stroke="#FDE68A" strokeWidth="1.4" strokeOpacity="0.85" />
        <line x1="236" y1="64" x2="236" y2="118" stroke="#F59E0B" strokeWidth="1.2" strokeOpacity="0.6" />
        <path d="M208 118 Q236 136 264 118 Z" fill={`url(#js-gold-${uid})`} stroke="#FEF3C7" strokeWidth="1" />
      </g>

      {/* Codex Balance Glow Dots */}
      <circle cx="84" cy="112" r="3" fill="#38BDF8" />
      <circle cx="236" cy="112" r="3" fill="#10B981" />
    </svg>
  );
};

export const ProtectedDigitalWorldIllustration: React.FC<{ className?: string }> = ({ className = 'w-full h-44' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-label="Himoyalangan Raqamli Dunyo 3D kiber illustratsiyasi">
      <defs>
        <radialGradient id={`dw-bg-${uid}`} cx="50%" cy="50%" r="58%">
          <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.28" />
          <stop offset="52%" stopColor="#F59E0B" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#060913" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`dw-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <filter id={`dw-glow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="320" height="200" fill={`url(#dw-bg-${uid})`} />

      {/* 3D Holographic Globe */}
      <g filter={`url(#dw-glow-${uid})`}>
        <circle cx="160" cy="100" r="62" fill="#0B1120" fillOpacity="0.88" stroke="#38BDF8" strokeWidth="2" />
        {/* Latitude lines */}
        <ellipse cx="160" cy="100" rx="62" ry="20" fill="none" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="1.2" />
        <ellipse cx="160" cy="76" rx="52" ry="13" fill="none" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1" />
        <ellipse cx="160" cy="124" rx="52" ry="13" fill="none" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1" />
        {/* Longitude arcs */}
        <ellipse cx="160" cy="100" rx="28" ry="62" fill="none" stroke="#38BDF8" strokeOpacity="0.5" strokeWidth="1.2" />
        <line x1="160" y1="38" x2="160" y2="162" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1" />

        {/* Orbital Gold Defense Ring */}
        <ellipse
          cx="160"
          cy="100"
          rx="96"
          ry="30"
          fill="none"
          stroke={`url(#dw-gold-${uid})`}
          strokeWidth="2.2"
          transform="rotate(-22 160 100)"
        />
        <ellipse
          cx="160"
          cy="100"
          rx="86"
          ry="24"
          fill="none"
          stroke="#10B981"
          strokeWidth="1.3"
          strokeDasharray="5 5"
          strokeOpacity="0.7"
          transform="rotate(24 160 100)"
        />
      </g>

      {/* Orbiting Satellite Shield Nodes */}
      <g>
        <circle cx="80" cy="128" r="7" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
        <circle cx="80" cy="128" r="2.5" fill="#FDE68A" />

        <circle cx="240" cy="70" r="7" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
        <circle cx="240" cy="70" r="2.5" fill="#FDE68A" />

        <circle cx="222" cy="138" r="5.5" fill="#0F172A" stroke="#10B981" strokeWidth="1.8" />
        <circle cx="222" cy="138" r="2" fill="#34D399" />

        {/* Central Protective Check Node */}
        <circle cx="160" cy="96" r="14" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
        <path d="M154 96 L158 100 L167 91" fill="none" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
};
