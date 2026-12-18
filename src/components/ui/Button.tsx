import { useRef, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import gsap from 'gsap';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#174C38] text-white active:scale-[0.98] shadow-[0_1px_2px_rgba(16,59,45,0.16)]',
  secondary:
    'bg-[#F0F3EE] text-[#18231D] active:scale-[0.98]',
  outline:
    'border border-[#E3E7DF] bg-white text-[#18231D] active:scale-[0.98]',
  ghost:
    'bg-transparent text-[#18231D] active:scale-[0.98]',
  danger:
    'bg-[#D65B58] text-white active:scale-[0.98]',
};

const waveClasses: Record<ButtonVariant, string> = {
  primary: 'bg-[#269B68]/45',
  secondary: 'bg-[#174C38]/12',
  outline: 'bg-current/12',
  ghost: 'bg-[#174C38]/10',
  danger: 'bg-black/18',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs rounded-xl gap-1.5',
  md: 'h-11 px-4 text-sm rounded-[13px] gap-2',
  lg: 'h-12 px-6 text-sm sm:text-base rounded-[14px] gap-2.5',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className,
  disabled,
  children,
  onMouseEnter,
  onMouseLeave,
  ...props
}: ButtonProps) {
  const waveLeadRef = useRef<HTMLSpanElement>(null);
  const waveTrailRef = useRef<HTMLSpanElement>(null);

  const prefersReduced = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const handleMouseEnter = (e: MouseEvent<HTMLButtonElement>) => {
    onMouseEnter?.(e);
    if (disabled || isLoading || prefersReduced()) return;

    const lead = waveLeadRef.current;
    const trail = waveTrailRef.current;
    if (!lead || !trail) return;

    gsap.killTweensOf([lead, trail]);
    gsap.set(lead, { yPercent: 0, opacity: 1 });
    gsap.set(trail, { yPercent: 0, opacity: 0.62 });

    gsap.to(lead, {
      yPercent: 86,
      duration: 0.56,
      ease: 'expo.out',
    });
    gsap.to(trail, {
      yPercent: 88,
      duration: 0.64,
      delay: 0.055,
      ease: 'expo.out',
    });
  };

  const handleMouseLeave = (e: MouseEvent<HTMLButtonElement>) => {
    onMouseLeave?.(e);
    if (prefersReduced()) return;

    const lead = waveLeadRef.current;
    const trail = waveTrailRef.current;
    if (!lead || !trail) return;

    gsap.killTweensOf([lead, trail]);
    gsap.to(lead, {
      yPercent: 162,
      opacity: 0,
      duration: 0.56,
      ease: 'expo.out',
      onComplete: () => {
        gsap.set(lead, { yPercent: 0 });
      },
    });
    gsap.to(trail, {
      yPercent: 166,
      opacity: 0,
      duration: 0.64,
      delay: 0.055,
      ease: 'expo.out',
      onComplete: () => {
        gsap.set(trail, { yPercent: 0 });
      },
    });
  };

  return (
    <button
      disabled={disabled || isLoading}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={cn(
        'group/btn relative isolate inline-flex items-center justify-center overflow-hidden font-medium transition-all duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#174C38] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {/* Symmetric GSAP Dual-Layer Liquid Wave (Curved Top & Bottom) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]"
      >
        <span
          ref={waveLeadRef}
          className={cn(
            'absolute -left-[25%] bottom-full h-[230%] w-[150%] rounded-[48%] opacity-0 will-change-[transform,opacity]',
            waveClasses[variant]
          )}
        />
        <span
          ref={waveTrailRef}
          className={cn(
            'absolute -left-[20%] bottom-full h-[225%] w-[140%] rounded-[46%] opacity-0 will-change-[transform,opacity]',
            waveClasses[variant]
          )}
        />
      </span>

      {isLoading ? (
        <span className="relative z-10 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        leftIcon && (
          <span className="relative z-10 inline-flex shrink-0">{leftIcon}</span>
        )
      )}
      <span className="relative z-10">{children}</span>
      {!isLoading && rightIcon && (
        <span className="relative z-10 inline-flex shrink-0 transition-transform duration-300 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5">
          {rightIcon}
        </span>
      )}
    </button>
  );
}
