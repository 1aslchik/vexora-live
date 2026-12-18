import React, { useId } from 'react';

interface LogoProps {
  className?: string;
  inverted?: boolean;
}

export const VexoraLogoMark: React.FC<LogoProps> = ({ className = 'w-9 h-9', inverted = false }) => {
  const uid = useId().replace(/:/g, '');
  const goldGrad = `vexora-gold-${uid}`;
  const goldLight = `vexora-gold-hi-${uid}`;
  const navyBody = `vexora-navy-${uid}`;
  const rimGrad = `vexora-rim-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} drop-shadow-[0_4px_10px_rgba(245,158,11,0.28)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={goldGrad} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="28%" stopColor="#FBBF24" />
          <stop offset="68%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={goldLight} x1="16" y1="16" x2="34" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={navyBody} x1="32" y1="6" x2="32" y2="59" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={inverted ? '#1E293B' : '#13203B'} />
          <stop offset="55%" stopColor="#0B1120" />
          <stop offset="100%" stopColor="#050814" />
        </linearGradient>
        <linearGradient id={rimGrad} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>

      {/* Outer sharp 3D faceted cyber-shield rim */}
      <path
        d="M32 3L55 11.5L58 31.5C58 45.2 46.8 54.6 32 61C17.2 54.6 6 45.2 6 31.5L9 11.5L32 3Z"
        fill={`url(#${rimGrad})`}
      />

      {/* Recessed deep midnight blue #0B1120 shield core */}
      <path
        d="M32 6.2L52.2 13.7L54.8 31.2C54.8 43.2 44.8 51.4 32 57.3C19.2 51.4 9.2 43.2 9.2 31.2L11.8 13.7L32 6.2Z"
        fill={`url(#${navyBody})`}
      />

      {/* 3D Left-Right split bevel shadow for architectural depth */}
      <path
        d="M32 6.2L52.2 13.7L54.8 31.2C54.8 43.2 44.8 51.4 32 57.3V6.2Z"
        fill="#1E3A8A"
        fillOpacity="0.22"
      />

      {/* Inner sharp cyber perimeter hairline */}
      <path
        d="M32 9.4L49.5 16L51.7 31C51.7 41.3 43.1 48.3 32 53.7C20.9 48.3 12.3 41.3 12.3 31L14.5 16L32 9.4Z"
        stroke={`url(#${goldGrad})`}
        strokeOpacity="0.45"
        strokeWidth="1"
      />

      {/* Top cyber apex diamond */}
      <path d="M32 10.5L35.4 14L32 17.5L28.6 14L32 10.5Z" fill={`url(#${goldLight})`} />

      {/* Left 3D metallic V-wing (brighter light-catching facet) */}
      <path
        d="M17.2 19.5H24.2L32 39.4L29.1 47.4L17.2 19.5Z"
        fill={`url(#${goldLight})`}
      />

      {/* Right 3D metallic V-wing (rich deep gold bevel) */}
      <path
        d="M46.8 19.5H39.8L32 39.4V49.2L46.8 19.5Z"
        fill={`url(#${goldGrad})`}
      />

      {/* Center crisp V apex fusion tip */}
      <path
        d="M29.1 47.4L32 39.4V49.2L29.1 47.4Z"
        fill="#B45309"
      />

      {/* Metallic specular edge highlight */}
      <path
        d="M17.8 20L32 48.4L46.2 20"
        stroke="#FEF3C7"
        strokeOpacity="0.55"
        strokeWidth="0.9"
        strokeLinejoin="miter"
      />
    </svg>
  );
};

export const QonunLogoMark = VexoraLogoMark;
