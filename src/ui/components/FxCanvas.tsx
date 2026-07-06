import { useEffect, useRef } from 'react';
import { formatInt } from '../format';
import { useLocale } from '../hooks/useGame';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { FxBus } from '../fx';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  gold: boolean;
}

interface FloatText {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  text: string;
}

const PARTICLE_POOL = 220;
const TEXT_POOL = 40;

/**
 * Click feedback: pooled particles + floating "+X" numbers on one overlay
 * canvas. Fed by the FxBus (never React state); its rAF loop only runs while
 * something is alive on screen. Reduced motion keeps the informative "+X"
 * text but skips the particle spray.
 */
export function FxCanvas({ bus }: { bus: FxBus }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const locale = useLocale();
  const localeRef = useRef(locale);
  localeRef.current = locale;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const particles: Particle[] = Array.from({ length: PARTICLE_POOL }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, radius: 2, gold: false,
    }));
    const texts: FloatText[] = Array.from({ length: TEXT_POOL }, () => ({
      active: false, x: 0, y: 0, life: 0, maxLife: 1, text: '',
    }));
    let particleCursor = 0;
    let textCursor = 0;
    let alive = 0;
    let running = false;
    let raf = 0;
    let last = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          alive -= 1;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 220 * dt; // light gravity
        const fade = p.life / p.maxLife;
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.gold ? '#fbbf24' : '#a5b4fc';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (0.5 + fade * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.font = '600 16px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const ft of texts) {
        if (!ft.active) continue;
        ft.life -= dt;
        if (ft.life <= 0) {
          ft.active = false;
          alive -= 1;
          continue;
        }
        ft.y -= 55 * dt;
        const fade = ft.life / ft.maxLife;
        ctx.globalAlpha = Math.min(1, fade * 1.6);
        ctx.fillStyle = '#fde68a';
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      if (alive > 0) {
        raf = requestAnimationFrame(step);
      } else {
        running = false;
        ctx.clearRect(0, 0, width, height);
      }
    };

    const wake = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(step);
    };

    const spawn = (clientX: number, clientY: number, value: number) => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      const ft = texts[textCursor]!;
      textCursor = (textCursor + 1) % TEXT_POOL;
      if (!ft.active) alive += 1;
      ft.active = true;
      ft.x = x;
      ft.y = y - 14;
      ft.maxLife = 0.9;
      ft.life = 0.9;
      ft.text = `+${formatInt(value, localeRef.current)}`;

      if (!reduced) {
        for (let i = 0; i < 12; i++) {
          const p = particles[particleCursor]!;
          particleCursor = (particleCursor + 1) % PARTICLE_POOL;
          if (!p.active) alive += 1;
          const angle = Math.random() * Math.PI * 2;
          const speed = 60 + Math.random() * 160;
          p.active = true;
          p.x = x;
          p.y = y;
          p.vx = Math.cos(angle) * speed;
          p.vy = Math.sin(angle) * speed - 60;
          p.maxLife = 0.45 + Math.random() * 0.35;
          p.life = p.maxLife;
          p.radius = 1.5 + Math.random() * 2;
          p.gold = Math.random() < 0.35;
        }
      }
      wake();
    };

    resize();
    window.addEventListener('resize', resize);
    const off = bus.on('burst', (e) => spawn(e.x, e.y, e.value));

    return () => {
      off();
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [bus, reduced]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      aria-hidden="true"
    />
  );
}
