import { useEffect, useRef, type MutableRefObject } from 'react';

interface HeroBotanicalBackdropProps {
  paused?: boolean;
  pauseControllerRef?: MutableRefObject<((paused: boolean) => void) | null>;
}

export function HeroBotanicalBackdrop({
  paused = false,
  pauseControllerRef,
}: HeroBotanicalBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const syncLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    syncLoopRef.current?.();
  }, [paused]);

  useEffect(() => {
    if (!pauseControllerRef) return;
    pauseControllerRef.current = (nextPaused: boolean) => {
      if (pausedRef.current === nextPaused) return;
      pausedRef.current = nextPaused;
      syncLoopRef.current?.();
    };
    return () => {
      pauseControllerRef.current = null;
    };
  }, [pauseControllerRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastFrameTime = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const renderFrame = (now: number) => {
      const t = prefersReduced ? 1.2 : now / 1000;
      ctx.clearRect(0, 0, width, height);

      const pad = width >= 1024 ? 32 : width >= 640 ? 24 : 16;
      const boxW = Math.min(width, 1280) - pad * 2;
      const wingW = Math.max(24, (width - boxW) / 2);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Minimalist Agro-Topographic Contour Lines (calm, slow-breathing waves)
      for (let i = 0; i < 3; i++) {
        const alpha = 0.065 + i * 0.028;
        ctx.strokeStyle =
          i === 1
            ? `rgba(38, 155, 104, ${alpha})`
            : `rgba(23, 76, 56, ${alpha})`;
        ctx.lineWidth = 1.1;

        // Left margin contour ribbon
        const leftBaseX = wingW * (0.3 + i * 0.22);
        ctx.beginPath();
        for (let y = -10; y <= height + 10; y += 18) {
          const offset =
            Math.sin(y * 0.0065 - t * 0.42 + i * 0.85) * (9 + i * 3);
          const x = leftBaseX + offset;
          if (y === -10) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Right margin contour ribbon
        const rightBaseX = width - wingW * (0.3 + i * 0.22);
        ctx.beginPath();
        for (let y = -10; y <= height + 10; y += 18) {
          const offset =
            Math.sin(y * 0.0065 - t * 0.42 + i * 0.85 + 1.6) * (9 + i * 3);
          const x = rightBaseX - offset;
          if (y === -10) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Single calm "Pulse" ripple on each side (only when wide side margins exist)
      if (wingW >= 72) {
        const period = 6.5;
        const maxR = Math.min(wingW * 0.42, 54);

        [
          { x: wingW * 0.48, y: height * 0.52, shift: 0 },
          { x: width - wingW * 0.48, y: height * 0.48, shift: 3.25 },
        ].forEach(({ x, y, shift }) => {
          const progress = ((t + shift) % period) / period;
          const eased = 1 - Math.pow(1 - progress, 2);
          const radius = 4 + eased * maxR;
          const ringAlpha = (1 - progress) * 0.18;

          ctx.fillStyle = 'rgba(38, 155, 104, 0.24)';
          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(38, 155, 104, ${ringAlpha})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.stroke();
        });
      }
    };

    const loop = (now: number) => {
      rafId = 0;
      if (pausedRef.current || prefersReduced) {
        return;
      }
      if (now - lastFrameTime >= 32) {
        lastFrameTime = now;
        renderFrame(now);
      }
      rafId = requestAnimationFrame(loop);
    };

    const syncLoop = () => {
      if (pausedRef.current || prefersReduced) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      if (!rafId) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(loop);
      }
    };

    syncLoopRef.current = syncLoop;
    renderFrame(performance.now());
    syncLoop();

    return () => {
      syncLoopRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#F3F4F1]"
    >
      {/* Subtle, calm ambient botanical glow */}
      <div
        className="absolute -left-28 top-[18%] h-[380px] w-[380px] rounded-full opacity-40"
        style={{
          background:
            'radial-gradient(circle, rgba(184,233,134,0.30) 0%, rgba(243,244,241,0) 72%)',
        }}
      />
      <div
        className="absolute -right-28 bottom-[14%] h-[380px] w-[380px] rounded-full opacity-40"
        style={{
          background:
            'radial-gradient(circle, rgba(38,155,104,0.16) 0%, rgba(243,244,241,0) 72%)',
        }}
      />

      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
