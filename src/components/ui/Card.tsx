import type { HTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padded?: boolean;
  interactive?: boolean;
  tone?: 'default' | 'green' | 'soft' | 'glass';
}

export function Card({
  children,
  className,
  padded = true,
  interactive = false,
  tone = 'default',
  ...props
}: CardProps) {
  const toneClasses =
    tone === 'green'
      ? 'border-[#34B876]/50 bg-gradient-to-br from-[#1FA363] to-[#167A4A] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_14px_30px_-8px_rgba(22,122,74,0.32)]'
      : tone === 'soft'
        ? 'border-[#DCE3D9] bg-[#F5F7F3]/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_6px_20px_-6px_rgba(20,38,28,0.06)]'
        : tone === 'glass'
          ? 'border-white/65 bg-white/74 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_16px_40px_-10px_rgba(16,36,26,0.12)]'
          : 'border-[#D5DDD2] bg-white/95 backdrop-blur-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_10px_28px_-8px_rgba(20,38,28,0.08),0_2px_6px_rgba(20,38,28,0.04)]';

  return (
    <div
      className={cn(
        'rounded-[22px] border',
        toneClasses,
        padded && 'p-5',
        interactive &&
          'transition-all duration-250 ease-out hover:-translate-y-0.5 hover:border-[#B9C8BA] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_18px_36px_-8px_rgba(20,38,28,0.13)] active:scale-[0.992]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  to,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  to?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex items-start justify-between gap-3 mb-4', className)}>
      <div className="min-w-0">
        <h3 className="text-base sm:text-[17px] font-semibold tracking-tight text-[#18231D]">
          {title}
        </h3>
        {description && (
          <p className="mt-1 text-xs sm:text-[13px] text-[#66766D] leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action ? (
        <div className="shrink-0">{action}</div>
      ) : to ? (
        <Link
          to={to}
          aria-label={`Buka ${title}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E2E8DF] bg-[#F7F9F6] text-[#5E6D64] transition-colors hover:bg-[#174C38] hover:text-white"
        >
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      ) : null}
    </div>
  );
}
