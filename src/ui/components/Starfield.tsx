import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface Star {
  x: number;
  y: number;
  radius: number;
  speed: number;
  phase: number;
  freq: number;
  bright: boolean;
}

const LAYERS = [
  { share: 0.5, radius: 0.7, speed: 2.5 },
  { share: 0.3, radius: 1.1, speed: 5 },
  { share: 0.2, radius: 1.6, speed: 9 },
] as const;

/**
 * Three-layer parallax starfield on its own canvas, outside React's render
 * cycle. requestAnimationFrame pauses automatically on hidden tabs; with
 * prefers-reduced-motion the field renders once, static.
 */
export function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let stars: Star[] = [];
    let width = 0;
    let height = 0;
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const total = (width * height) / 6_500;
      stars = LAYERS.flatMap((layer) =>
        Array.from({ length: Math.round(total * layer.share) }, (): Star => {
          return {
            x: Math.random() * width,
            y: Math.random() * height,
            radius: layer.radius * (0.7 + Math.random() * 0.6),
            speed: layer.speed,
            phase: Math.random() * Math.PI * 2,
            freq: 0.4 + Math.random() * 1.2,
            bright: Math.random() < 0.25,
          };
        }),
      );
    };

    const draw = (tSec: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const star of stars) {
        const drifted = reduced ? star.x : (star.x - tSec * star.speed) % width;
        const x = drifted < 0 ? drifted + width : drifted;
        const twinkle = reduced ? 0.8 : 0.55 + 0.45 * Math.sin(tSec * star.freq + star.phase);
        ctx.globalAlpha = twinkle * 0.9;
        ctx.fillStyle = star.bright ? '#fde68a' : star.radius > 1.2 ? '#e0e7ff' : '#94a3b8';
        ctx.beginPath();
        ctx.arc(x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    resize();
    window.addEventListener('resize', resize);

    if (reduced) {
      draw(0);
    } else {
      const start = performance.now();
      const loop = (now: number) => {
        draw((now - start) / 1000);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [reduced]);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}
