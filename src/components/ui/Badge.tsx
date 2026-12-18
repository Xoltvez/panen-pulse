import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type BadgeTone = 'neutral' | 'forest' | 'healthy' | 'warning' | 'danger' | 'info';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[#F0F3EE] text-[#5C6660] border-[#E3E7DF]',
  forest: 'bg-[#174C38]/10 text-[#174C38] border-[#174C38]/20',
  healthy: 'bg-[#269B68]/12 text-[#1A744D] border-[#269B68]/25',
  warning: 'bg-[#D99A35]/14 text-[#9A6914] border-[#D99A35]/30',
  danger: 'bg-[#D65B58]/12 text-[#A83835] border-[#D65B58]/25',
  info: 'bg-[#5588C8]/12 text-[#336098] border-[#5588C8]/25',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        toneClasses[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
