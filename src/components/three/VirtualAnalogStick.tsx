import { useRef, useState, type PointerEvent } from 'react';
import { cn } from '@/lib/utils';

export interface AnalogVector {
  x: number; // -1 (left) to +1 (right)
  y: number; // -1 (up/forward) to +1 (down/backward)
}

interface VirtualAnalogStickProps {
  onChange: (vec: AnalogVector) => void;
  className?: string;
}

/**
 * Minimalist iOS-style frosted virtual analog stick for mobile & touch 3D navigation.
 */
export function VirtualAnalogStick({
  onChange,
  className,
}: VirtualAnalogStickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isActive, setIsActive] = useState(false);

  const maxRadius = 26;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    setKnob({ x: dx, y: dy });
    onChange({
      x: Number((dx / maxRadius).toFixed(3)),
      y: Number((dy / maxRadius).toFixed(3)),
    });
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsActive(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isActive) return;
    e.stopPropagation();
    updateFromPointer(e.clientX, e.clientY);
  };

  const handleRelease = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setIsActive(false);
    setKnob({ x: 0, y: 0 });
    onChange({ x: 0, y: 0 });
  };

  return (
    <div
      ref={baseRef}
      role="slider"
      aria-label="Analog kontrol arah petani 3D"
      aria-valuetext={`${Math.round(knob.x * 100)}, ${Math.round(knob.y * 100)}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handleRelease}
      onPointerCancel={handleRelease}
      className={cn(
        'relative flex h-[76px] w-[76px] sm:h-24 sm:w-24 touch-none select-none items-center justify-center rounded-full border border-white/70 bg-white/78 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_28px_rgba(16,36,26,0.16)] transition-transform',
        isActive && 'scale-[1.04] border-[#1D9A5C]/60',
        className
      )}
    >
      {/* Subtle cardinal guide ticks */}
      <div className="pointer-events-none absolute inset-2.5 sm:inset-3 rounded-full border border-dashed border-[#174C38]/20" />
      <span className="pointer-events-none absolute top-1 text-[8px] font-bold text-[#9AA49D]">
        W
      </span>
      <span className="pointer-events-none absolute bottom-1 text-[8px] font-bold text-[#9AA49D]">
        S
      </span>
      <span className="pointer-events-none absolute left-1.5 text-[8px] font-bold text-[#9AA49D]">
        A
      </span>
      <span className="pointer-events-none absolute right-1.5 text-[8px] font-bold text-[#9AA49D]">
        D
      </span>

      {/* Thumb Puck */}
      <div
        className={cn(
          'pointer-events-none h-8 w-8 sm:h-10 sm:w-10 rounded-full shadow-[0_4px_12px_rgba(23,76,56,0.28)] transition-colors',
          isActive ? 'bg-[#1D9A5C]' : 'bg-[#174C38]'
        )}
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
      >
        <div className="m-auto mt-2.5 sm:mt-3 h-3 w-3 sm:h-4 sm:w-4 rounded-full bg-white/25" />
      </div>
    </div>
  );
}
