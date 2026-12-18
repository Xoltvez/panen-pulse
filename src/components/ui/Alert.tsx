import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AlertTone = 'info' | 'healthy' | 'warning' | 'danger';

const toneStyles: Record<AlertTone, { container: string; icon: ReactNode }> = {
  info: {
    container: 'border-[#5588C8]/25 bg-[#5588C8]/8 text-[#244670]',
    icon: <Info className="h-4 w-4 shrink-0 text-[#5588C8]" />,
  },
  healthy: {
    container: 'border-[#269B68]/25 bg-[#269B68]/8 text-[#15593B]',
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-[#269B68]" />,
  },
  warning: {
    container: 'border-[#D99A35]/30 bg-[#D99A35]/10 text-[#6F4B0C]',
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-[#D99A35]" />,
  },
  danger: {
    container: 'border-[#D65B58]/30 bg-[#D65B58]/10 text-[#7C2725]',
    icon: <AlertCircle className="h-4 w-4 shrink-0 text-[#D65B58]" />,
  },
};

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const style = toneStyles[tone];
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-xs sm:text-sm leading-relaxed',
        style.container,
        className
      )}
    >
      <div className="mt-0.5">{style.icon}</div>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
