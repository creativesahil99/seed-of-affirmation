import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  shape: 'ribbon' | 'petal' | 'leaf' | 'dot';
  rot: number;
  vRot: number;
  tilt: number;
  vTilt: number;
  drag: number;
  gravity: number;
  life: number;
  maxLife: number;
}

const PALETTE = ['#f13d70', '#ffda59', '#4ba766', '#2058e8', '#f2b260', '#256849'] as const;
const SHAPES: ReadonlyArray<Particle['shape']> = ['ribbon', 'petal', 'leaf', 'dot'];

/**
 * Full-viewport unclipped Rive-inspired radial fountain confetti burst.
 * Erupts outward in 360 degrees (upward-biased) from the screen center behind/around the celebration card,
 * arcing above and sweeping outward past the card edges before fluttering softly down.
 * Strictly respects `enabled` (`data.motion`) and OS `prefers-reduced-motion`.
 */
export function RadialConfettiOverlay({ enabled }: { enabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth || 390;
    const h = window.innerHeight || 844;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const ox = w * 0.5;
    const oy = h * 0.44;
    const count = w < 640 ? 44 : 56;
    const spreadScale = w < 640 ? 1 : 1.25;

    const particles: Particle[] = Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.28;
      const speed = (4.6 + Math.random() * 6.2) * spreadScale;
      const vx = Math.cos(angle) * speed * (0.95 + Math.random() * 0.45);
      const vy = Math.sin(angle) * speed - (3.6 + Math.random() * 2.8);
      return {
        x: ox + (Math.random() - 0.5) * 32,
        y: oy + (Math.random() - 0.5) * 32,
        vx,
        vy,
        w: 7 + Math.random() * 7,
        h: 4.5 + Math.random() * 6,
        color: PALETTE[i % PALETTE.length],
        shape: SHAPES[i % SHAPES.length],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
        tilt: Math.random() * Math.PI * 2,
        vTilt: 0.08 + Math.random() * 0.13,
        drag: 0.966 + Math.random() * 0.014,
        gravity: 0.12 + Math.random() * 0.055,
        life: 0,
        maxLife: 120 + Math.random() * 55,
      };
    });

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;

      for (const p of particles) {
        p.life += 1;
        if (p.life >= p.maxLife) continue;
        alive += 1;

        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx + Math.sin(p.tilt) * 0.6;
        p.y += p.vy;
        p.rot += p.vRot;
        p.tilt += p.vTilt;

        const fadeStart = p.maxLife * 0.68;
        const alpha =
          p.life > fadeStart ? Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart)) : 1;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.tilt) * 0.75 + 0.25);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;

        if (p.shape === 'ribbon') {
          const rx = -p.w * 0.6;
          const ry = -p.h * 0.35;
          ctx.fillRect(rx, ry, p.w * 1.2, p.h * 0.7);
        } else if (p.shape === 'petal' || p.shape === 'leaf') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.w * 0.55, p.h * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (alive > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      className="confetti-overlay"
      data-testid="radial-confetti-overlay"
      aria-hidden="true"
    />
  );
}
