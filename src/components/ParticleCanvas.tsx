import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface ParticleCanvasHandle {
  emitBurst: (clientX: number, clientY: number, color: string, intensity?: 'normal' | 'major') => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  decay: number;
  color: string;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

interface ParticleCanvasProps {
  enabled: boolean;
  accentColor?: string;
}

/**
 * Lazy-allocated, on-demand Canvas overlay:
 * - Zero canvas memory allocation until first burst
 * - Zero RAF ticks when idle
 */
export const ParticleCanvas = forwardRef<ParticleCanvasHandle, ParticleCanvasProps>(
  ({ enabled }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const particlesRef = useRef<Particle[]>([]);
    const wavesRef = useRef<Shockwave[]>([]);
    const reducedMotionRef = useRef(false);
    const startLoopRef = useRef<() => void>(() => {});
    const sizedRef = useRef(false);

    useImperativeHandle(
      ref,
      () => ({
        emitBurst(
          clientX: number,
          clientY: number,
          color: string,
          intensity: 'normal' | 'major' = 'normal'
        ) {
          if (!enabled || reducedMotionRef.current) return;
          const count = intensity === 'major' ? 22 : 8;
          const speedMult = intensity === 'major' ? 4.8 : 2.9;

          for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
            const speed = (0.45 + Math.random() * 0.85) * speedMult;
            particlesRef.current.push({
              x: clientX,
              y: clientY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              radius: intensity === 'major' ? 1.5 + Math.random() * 2.0 : 1.1 + Math.random() * 1.4,
              alpha: 0.95,
              decay: intensity === 'major' ? 0.024 + Math.random() * 0.015 : 0.036 + Math.random() * 0.02,
              color,
            });
          }

          wavesRef.current.push({
            x: clientX,
            y: clientY,
            radius: 6,
            maxRadius: intensity === 'major' ? 128 : 56,
            alpha: intensity === 'major' ? 0.58 : 0.36,
            color,
          });

          startLoopRef.current();
        },
      }),
      [enabled]
    );

    useEffect(() => {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      reducedMotionRef.current = mq.matches;
      const handleMq = (e: MediaQueryListEvent) => {
        reducedMotionRef.current = e.matches;
      };
      mq.addEventListener('change', handleMq);

      const canvas = canvasRef.current;
      if (!canvas) return () => mq.removeEventListener('change', handleMq);

      const ctx = canvas.getContext('2d');
      if (!ctx) return () => mq.removeEventListener('change', handleMq);

      let width = window.innerWidth;
      let height = window.innerHeight;
      let rafId = 0;

      const ensureSize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        sizedRef.current = true;
      };

      const onResize = () => {
        if (sizedRef.current) {
          ensureSize();
        }
      };

      window.addEventListener('resize', onResize, { passive: true });

      const render = () => {
        ctx.clearRect(0, 0, width, height);

        if (enabled && !reducedMotionRef.current) {
          for (let i = wavesRef.current.length - 1; i >= 0; i--) {
            const w = wavesRef.current[i];
            w.radius += (w.maxRadius - w.radius) * 0.16;
            w.alpha *= 0.9;

            ctx.beginPath();
            ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
            ctx.strokeStyle = w.color;
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = w.alpha;
            ctx.stroke();

            if (w.alpha < 0.025) {
              wavesRef.current.splice(i, 1);
            }
          }

          for (let i = particlesRef.current.length - 1; i >= 0; i--) {
            const p = particlesRef.current[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.93;
            p.vy *= 0.93;
            p.alpha -= p.decay;

            if (p.alpha <= 0) {
              particlesRef.current.splice(i, 1);
              continue;
            }

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.alpha;
            ctx.fill();
          }

          ctx.globalAlpha = 1;
        } else {
          particlesRef.current.length = 0;
          wavesRef.current.length = 0;
        }

        if (particlesRef.current.length > 0 || wavesRef.current.length > 0) {
          rafId = requestAnimationFrame(render);
        } else {
          rafId = 0;
        }
      };

      startLoopRef.current = () => {
        if (!sizedRef.current) {
          ensureSize();
        }
        if (!rafId) {
          rafId = requestAnimationFrame(render);
        }
      };

      return () => {
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('resize', onResize);
        mq.removeEventListener('change', handleMq);
      };
    }, [enabled]);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30"
      />
    );
  }
);

ParticleCanvas.displayName = 'ParticleCanvas';
