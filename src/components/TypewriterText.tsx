import React, { useEffect, useState } from 'react';

interface TypewriterTextProps {
  text: string;
  speedMs?: number;
  className?: string;
}

export const TypewriterText: React.FC<TypewriterTextProps> = ({
  text,
  speedMs = 14,
  className = '',
}) => {
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    const cleanText = text || '';
    if (!cleanText) {
      setVisibleCount(0);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      setVisibleCount(cleanText.length);
      return;
    }

    setVisibleCount(0);
    // Step size adapts slightly for long AI answers so it remains lively and responsive
    const step = cleanText.length > 400 ? 3 : cleanText.length > 180 ? 2 : 1;

    const timer = window.setInterval(() => {
      setVisibleCount((prev) => {
        if (prev + step >= cleanText.length) {
          window.clearInterval(timer);
          return cleanText.length;
        }
        return prev + step;
      });
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [text, speedMs]);

  const done = visibleCount >= (text || '').length;

  return (
    <span className={className}>
      {(text || '').slice(0, visibleCount)}
      {!done && (
        <span
          aria-hidden="true"
          className="vexora-caret inline-block w-0.5 h-[1em] align-middle ml-0.5 bg-[#D97706]"
        />
      )}
    </span>
  );
};
