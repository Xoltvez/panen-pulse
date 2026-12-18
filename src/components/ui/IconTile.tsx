import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type IconTone =
  | 'forest'
  | 'emerald'
  | 'sky'
  | 'amber'
  | 'coral'
  | 'teal'
  | 'indigo'
  | 'glass';

export type IconSize = 'xs' | 'sm' | 'md' | 'lg';

const toneClasses: Record<IconTone, string> = {
  forest: 'bg-[#EAF4EE] text-[#174C38]',
  emerald: 'bg-[#E6F7EE] text-[#1D9A5C]',
  sky: 'bg-[#EBF4FD] text-[#2563EB]',
  amber: 'bg-[#FEF5E6] text-[#D97706]',
  coral: 'bg-[#FDECEC] text-[#DC2626]',
  teal: 'bg-[#E7F6F5] text-[#0D9488]',
  indigo: 'bg-[#EEF0FD] text-[#4F46E5]',
  glass: 'bg-white/18 text-white',
};

const sizeClasses: Record<IconSize, string> = {
  xs: 'h-7 w-7 rounded-lg',
  sm: 'h-8 w-8 rounded-xl',
  md: 'h-10 w-10 rounded-2xl',
  lg: 'h-11 w-11 rounded-2xl',
};

export function IconTile({
  tone = 'forest',
  size = 'sm',
  children,
  className,
}: {
  tone?: IconTone;
  size?: IconSize;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center transition-colors',
        toneClasses[tone],
        sizeClasses[size],
        className
      )}
    >
      {children}
    </span>
  );
}
