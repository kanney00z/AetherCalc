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

interface AmbientDust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface ParticleCanvasProps {
  enabled: boolean;
  accentColor: string;
}

export const ParticleCanvas = forwardRef<ParticleCanvasHandle, ParticleCanvasProps>(
  ({ enabled, accentColor }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const particlesRef = useRef<Particle[]>([]);
    const wavesRef = useRef<Shockwave[]>([]);
    const dustRef = useRef<AmbientDust[]>([]);
    const reducedMotionRef = useRef(false);

    useImperativeHandle(ref, () => ({
      emitBurst(clientX: number, clientY: number, color: string, intensity: 'normal' | 'major' = 'normal') {
        if (!enabled || reducedMotionRef.current) return;
        const count = intensity === 'major' ? 28 : 11;
        const speedMult = intensity === 'major' ? 5.2 : 3.2;

        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
          const speed = (0.45 + Math.random() * 0.9) * speedMult;
          particlesRef.current.push({
            x: clientX,
            y: clientY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: intensity === 'major' ? 1.6 + Math.random() * 2.2 : 1.1 + Math.random() * 1.5,
            alpha: 0.95,
            decay: intensity === 'major' ? 0.02 + Math.random() * 0.015 : 0.032 + Math.random() * 0.02,
            color,
          });
        }

        wavesRef.current.push({
          x: clientX,
          y: clientY,
          radius: 6,
          maxRadius: intensity === 'major' ? 140 : 64,
          alpha: intensity === 'major' ? 0.65 : 0.42,
          color,
        });
      },
    }), [enabled]);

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

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      resize();
      window.addEventListener('resize', resize);

      // Initialize subtle ambient orbital dust
      dustRef.current = Array.from({ length: 28 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.1 - Math.random() * 0.22,
        size: 0.8 + Math.random() * 1.4,
        alpha: 0.12 + Math.random() * 0.22,
      }));

      let rafId = 0;
      const render = () => {
        ctx.clearRect(0, 0, width, height);

        if (enabled && !reducedMotionRef.current) {
          // Draw ambient dust
          for (const d of dustRef.current) {
            d.x += d.vx;
            d.y += d.vy;
            if (d.y < -10) d.y = height + 10;
            if (d.x < -10) d.x = width + 10;
            if (d.x > width + 10) d.x = -10;

            ctx.beginPath();
            ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
            ctx.fillStyle = accentColor;
            ctx.globalAlpha = d.alpha;
            ctx.fill();
          }

          // Draw shockwave rings
          for (let i = wavesRef.current.length - 1; i >= 0; i--) {
            const w = wavesRef.current[i];
            w.radius += (w.maxRadius - w.radius) * 0.14;
            w.alpha *= 0.91;

            ctx.beginPath();
            ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
            ctx.strokeStyle = w.color;
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = w.alpha;
            ctx.stroke();

            if (w.alpha < 0.02) {
              wavesRef.current.splice(i, 1);
            }
          }

          // Draw optical sparks
          for (let i = particlesRef.current.length - 1; i >= 0; i--) {
            const p = particlesRef.current[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.94;
            p.vy *= 0.94;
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
        }

        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        mq.removeEventListener('change', handleMq);
      };
    }, [enabled, accentColor]);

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
