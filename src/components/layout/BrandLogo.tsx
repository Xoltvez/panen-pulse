import { useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { cn } from '@/lib/utils';

const BRAND_LOGO_SRC = '/images/logos/logo-p-daun-minimalis.png';

export function BrandLogo({
  to = '/',
  compact = false,
  inverted = false,
  className,
}: {
  to?: string;
  compact?: boolean;
  inverted?: boolean;
  className?: string;
}) {
  const badgeRef = useRef<HTMLDivElement>(null);

  const handleHover = () => {
    const el = badgeRef.current;
    if (!el) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { scale: 0.92, rotate: -5 },
      {
        scale: 1,
        rotate: 0,
        duration: 0.65,
        ease: 'elastic.out(1.1, 0.45)',
      }
    );
  };

  return (
    <Link
      to={to}
      onMouseEnter={handleHover}
      className={cn('inline-flex items-center gap-2.5 group', className)}
    >
      <div
        ref={badgeRef}
        className="relative flex h-9 w-9 shrink-0 items-center justify-center"
      >
        <img
          src={BRAND_LOGO_SRC}
          alt="Logo PANENPULSE"
          decoding="async"
          className="h-full w-full object-contain select-none"
          draggable={false}
        />
      </div>
      {!compact && (
        <div className="flex min-w-0 flex-col leading-none">
          <span
            className={cn(
              'truncate font-display text-base font-bold tracking-tight',
              inverted ? 'text-white' : 'text-[#18231D]'
            )}
          >
            PANENPULSE
          </span>
          <span
            className={cn(
              'mt-0.5 hidden min-[420px]:block truncate text-[10px] font-medium tracking-wide',
              inverted ? 'text-white/65' : 'text-[#718078]'
            )}
          >
            Grow Smarter. Harvest Better.
          </span>
        </div>
      )}
    </Link>
  );
}
