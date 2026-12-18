import React, { useEffect, useRef } from 'react';

interface CyberParticleBackgroundProps {
  theme: 'light' | 'dark';
}

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isGold: boolean;
  phase: number;
}

interface HexNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotSpeed: number;
  isGold: boolean;
  pulsePhase: number;
}

export const CyberParticleBackground: React.FC<CyberParticleBackgroundProps> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // 1. Floating luminous gold/blue particles
    const particleCount = width >= 1200 ? 74 : width >= 768 ? 52 : 32;
    const particles: FloatingParticle[] = Array.from({ length: particleCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.48,
      vy: (Math.random() - 0.5) * 0.48,
      radius: i % 3 === 0 ? 3.0 : i % 2 === 0 ? 2.3 : 1.7,
      isGold: i % 2 === 0,
      phase: Math.random() * Math.PI * 2,
    }));

    // 2. Floating glowing cyber hexagons
    const hexCount = width >= 1200 ? 18 : width >= 768 ? 12 : 7;
    const hexagons: HexNode[] = Array.from({ length: hexCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      size: 16 + (i % 4) * 9,
      rot: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.0045,
      isGold: i % 3 !== 0,
      pulsePhase: Math.random() * Math.PI * 2,
    }));

    const pointer = { x: width * 0.5, y: height * 0.45, active: false };

    const handleMouseMove = (e: MouseEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const handleMouseLeave = () => {
      pointer.active = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseleave', handleMouseLeave);

    let rafId = 0;
    let time = 0;
    const maxLinkDist = 155;
    const pointerRadius = 240;

    const drawHexagon = (
      x: number,
      y: number,
      size: number,
      rot: number,
      strokeStyle: string,
      fillStyle: string,
      lineWidth: number
    ) => {
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const angle = rot + (s * Math.PI) / 3;
        const px = x + Math.cos(angle) * size;
        const py = y + Math.sin(angle) * size;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    };

    const renderFrame = () => {
      const isDark = themeRef.current === 'dark';
      if (!reducedMotion) time += 0.016;

      ctx.clearRect(0, 0, width, height);

      const goldRgb = isDark ? '251, 191, 36' : '217, 119, 6';
      const blueRgb = isDark ? '56, 189, 248' : '30, 58, 138';
      const deepGoldRgb = isDark ? '245, 158, 11' : '180, 83, 9';

      // ================================================================
      // LAYER 1: 3D Perspective Animated Cyber-Wave Surface
      // ================================================================
      const cols = width >= 1100 ? 28 : width >= 700 ? 20 : 14;
      const rows = 14;
      const fov = 420;
      const horizonY = height * 0.36;
      const baseCameraY = 175;
      const spreadX = Math.max(width * 1.45, 1100);
      const gridPoints: Array<Array<{ sx: number; sy: number; wave: number; boost: number }>> = [];

      for (let r = 0; r < rows; r++) {
        const rowPts: Array<{ sx: number; sy: number; wave: number; boost: number }> = [];
        const zDepth = 150 + r * 52;
        const scale = fov / (fov + zDepth);

        for (let c = 0; c < cols; c++) {
          const normX = c / (cols - 1) - 0.5;
          const worldX = normX * spreadX;

          // Multi-octave 3D cyber wave
          const wave1 = Math.sin(c * 0.42 + time * 1.35 + r * 0.35) * 32;
          const wave2 = Math.cos(c * 0.24 - time * 0.95 + r * 0.55) * 20;
          let worldY = baseCameraY + wave1 + wave2;

          // Project initial screen position to compute interactive mouse wave ripple
          const preSx = width * 0.5 + worldX * scale;
          const preSy = horizonY + worldY * scale;

          let boost = 0;
          if (pointer.active && !reducedMotion) {
            const dx = pointer.x - preSx;
            const dy = pointer.y - preSy;
            const d = Math.hypot(dx, dy);
            if (d < 260) {
              boost = 1 - d / 260;
              // Lift wave crest toward cursor smoothly
              worldY -= Math.sin(boost * Math.PI * 0.5) * 58;
            }
          }

          const sx = width * 0.5 + worldX * scale;
          const sy = horizonY + worldY * scale;
          rowPts.push({ sx, sy, wave: wave1 + wave2, boost });
        }
        gridPoints.push(rowPts);
      }

      // Draw 3D cyber-wave wireframe lines (depth-faded)
      for (let r = 0; r < rows; r++) {
        const depthFade = 1 - r / rows;
        for (let c = 0; c < cols; c++) {
          const curr = gridPoints[r][c];

          if (c < cols - 1) {
            const next = gridPoints[r][c + 1];
            const boostAvg = Math.max(curr.boost, next.boost);
            const alpha = (isDark ? 0.16 : 0.19) * depthFade + boostAvg * 0.42;
            const rgb = boostAvg > 0.22 || (r + c) % 3 === 0 ? goldRgb : blueRgb;
            ctx.strokeStyle = `rgba(${rgb}, ${Math.min(0.68, alpha).toFixed(3)})`;
            ctx.lineWidth = 0.95 + boostAvg * 1.1;
            ctx.beginPath();
            ctx.moveTo(curr.sx, curr.sy);
            ctx.lineTo(next.sx, next.sy);
            ctx.stroke();
          }

          if (r < rows - 1) {
            const down = gridPoints[r + 1][c];
            const boostAvg = Math.max(curr.boost, down.boost);
            const alpha = (isDark ? 0.13 : 0.16) * depthFade + boostAvg * 0.38;
            const rgb = boostAvg > 0.25 ? goldRgb : blueRgb;
            ctx.strokeStyle = `rgba(${rgb}, ${Math.min(0.62, alpha).toFixed(3)})`;
            ctx.lineWidth = 0.85 + boostAvg * 0.9;
            ctx.beginPath();
            ctx.moveTo(curr.sx, curr.sy);
            ctx.lineTo(down.sx, down.sy);
            ctx.stroke();
          }

          // Wave crest luminous nodes
          if ((r + c) % 2 === 0 || curr.boost > 0.15) {
            const nodeAlpha = (isDark ? 0.38 : 0.36) * depthFade + curr.boost * 0.55;
            const nodeR = (1.6 + curr.boost * 2.2) * (1 - r / (rows * 1.8));
            ctx.fillStyle = `rgba(${curr.boost > 0.18 || (r + c) % 4 === 0 ? goldRgb : blueRgb}, ${Math.min(0.92, nodeAlpha).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(curr.sx, curr.sy, nodeR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // ================================================================
      // LAYER 2: Glowing Floating Cyber Hexagons
      // ================================================================
      for (let i = 0; i < hexagons.length; i++) {
        const h = hexagons[i];
        if (!reducedMotion) {
          h.x += h.vx;
          h.y += h.vy;
          h.rot += h.rotSpeed;
          if (h.x < -40) h.x = width + 40;
          if (h.x > width + 40) h.x = -40;
          if (h.y < -40) h.y = height + 40;
          if (h.y > height + 40) h.y = -40;
        }

        let cursorGlow = 0;
        if (pointer.active && !reducedMotion) {
          const dist = Math.hypot(pointer.x - h.x, pointer.y - h.y);
          if (dist < pointerRadius) {
            cursorGlow = 1 - dist / pointerRadius;
          }
        }

        const pulse = 0.5 + 0.5 * Math.sin(time * 1.8 + h.pulsePhase);
        const rgb = h.isGold ? goldRgb : blueRgb;
        const strokeAlpha = (isDark ? 0.24 : 0.26) + pulse * 0.12 + cursorGlow * 0.45;
        const fillAlpha = (isDark ? 0.045 : 0.04) + cursorGlow * 0.1;

        drawHexagon(
          h.x,
          h.y,
          h.size + cursorGlow * 5,
          h.rot,
          `rgba(${rgb}, ${Math.min(0.85, strokeAlpha).toFixed(3)})`,
          `rgba(${rgb}, ${Math.min(0.22, fillAlpha).toFixed(3)})`,
          1.15 + cursorGlow * 0.9
        );
      }

      // ================================================================
      // LAYER 3: Luminous Gold-Blue Particle Field & Cursor Energy Tether
      // ================================================================
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!reducedMotion) {
          if (pointer.active) {
            const dx = pointer.x - p.x;
            const dy = pointer.y - p.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 25 && distSq < pointerRadius * pointerRadius) {
              const dist = Math.sqrt(distSq);
              const pull = (1 - dist / pointerRadius) * 0.045;
              p.vx += (dx / dist) * pull;
              p.vy += (dy / dist) * pull;
            }
          }

          p.vx *= 0.992;
          p.vy *= 0.992;
          const speed = Math.hypot(p.vx, p.vy);
          if (speed > 1.15) {
            p.vx = (p.vx / speed) * 1.15;
            p.vy = (p.vy / speed) * 1.15;
          } else if (speed < 0.2) {
            p.vx += (Math.random() - 0.5) * 0.05;
            p.vy += (Math.random() - 0.5) * 0.05;
          }

          p.x += p.vx;
          p.y += p.vy;

          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
          if (p.y < -12) p.y = height + 12;
          if (p.y > height + 12) p.y = -12;
        }

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dist = Math.hypot(p.x - q.x, p.y - q.y);
          if (dist < maxLinkDist) {
            const alpha = (1 - dist / maxLinkDist) * (isDark ? 0.34 : 0.42);
            const rgb = p.isGold || q.isGold ? goldRgb : blueRgb;
            ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }

        if (pointer.active && !reducedMotion) {
          const dist = Math.hypot(pointer.x - p.x, pointer.y - p.y);
          if (dist < pointerRadius) {
            const alpha = (1 - dist / pointerRadius) * 0.62;
            ctx.strokeStyle = `rgba(${p.isGold ? goldRgb : blueRgb}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }

        const glowPulse = 0.72 + 0.28 * Math.sin(time * 2.4 + p.phase);
        const rgb = p.isGold ? goldRgb : blueRgb;
        const haloRgb = p.isGold ? deepGoldRgb : blueRgb;

        // Soft glowing halo
        ctx.fillStyle = `rgba(${haloRgb}, ${(isDark ? 0.16 : 0.14) * glowPulse})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 2.6, 0, Math.PI * 2);
        ctx.fill();

        // Crisp luminous core
        ctx.fillStyle = `rgba(${rgb}, ${(isDark ? 0.85 : 0.78) * glowPulse})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle cursor radial aura so wave + particles visibly respond to pointer
      if (pointer.active && !reducedMotion) {
        const aura = ctx.createRadialGradient(pointer.x, pointer.y, 4, pointer.x, pointer.y, 170);
        aura.addColorStop(0, `rgba(${goldRgb}, ${isDark ? 0.14 : 0.11})`);
        aura.addColorStop(0.5, `rgba(${blueRgb}, ${isDark ? 0.07 : 0.06})`);
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, 170, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none"
    />
  );
};
