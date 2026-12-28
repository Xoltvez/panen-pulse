import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { cn, formatIndonesianDate } from '@/lib/utils';
import { DISEASE_SEMANTIC_META } from './adminTokens';
import type { TomatoDiseaseClass } from '@/types/domain';

export interface ExecutiveKpiCardProps {
  label: string;
  value: number | string;
  description: string;
  icon: LucideIcon;
  accentTone?: 'forest' | 'emerald' | 'amber' | 'red' | 'slate' | 'sky';
  statusDot?: string;
  to?: string;
}

const KPI_ICON_TONE: Record<
  NonNullable<ExecutiveKpiCardProps['accentTone']>,
  string
> = {
  forest: 'bg-[#EAF4EE] text-[#174C38] border-[#D3E6DA]',
  emerald: 'bg-[#E7F7F0] text-[#229B69] border-[#C5EBD9]',
  amber: 'bg-[#FEF6E6] text-[#B46E13] border-[#F6DFB1]',
  red: 'bg-[#FDEFEF] text-[#C53929] border-[#F5C7C7]',
  slate: 'bg-[#F2F4F2] text-[#53625A] border-[#DCE3DD]',
  sky: 'bg-[#EDF5FC] text-[#1D5B96] border-[#CBE0F5]',
};

export function ExecutiveKpiCard({
  label,
  value,
  description,
  icon: Icon,
  accentTone = 'forest',
  statusDot,
  to,
}: ExecutiveKpiCardProps) {
  const inner = (
    <Card
      interactive={Boolean(to)}
      className="h-full p-4 sm:p-4.5 flex flex-col justify-between gap-3"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {statusDot && (
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: statusDot }}
                aria-hidden="true"
              />
            )}
            <span className="text-xs font-medium text-[#66766D] truncate">
              {label}
            </span>
          </div>
          <p className="mt-2 font-display text-[28px] sm:text-[30px] font-bold leading-none tracking-tight tabular-nums text-[#18231E]">
            {value}
          </p>
        </div>

        <span
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border',
            KPI_ICON_TONE[accentTone]
          )}
        >
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <p className="text-[11.5px] leading-snug text-[#66766D] truncate">
          {description}
        </p>
        {to && (
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8B9690] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#174C38]" />
        )}
      </div>
    </Card>
  );

  if (!to) return inner;
  return (
    <Link to={to} className="group block h-full min-w-0">
      {inner}
    </Link>
  );
}

export function IntelligencePanel({
  title,
  description,
  icon: Icon,
  iconTone = 'forest',
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  iconTone?: ExecutiveKpiCardProps['accentTone'];
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        'p-5 sm:p-6 min-w-0 rounded-[24px] border-white/95 bg-white/96 shadow-[0_14px_34px_-18px_rgba(16,44,32,0.14)]',
        className
      )}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {Icon && (
            <span
              className={cn(
                'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                KPI_ICON_TONE[iconTone]
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-[15px] sm:text-base font-bold tracking-tight text-[#18231E]">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-xs leading-relaxed text-[#66766D]">
                {description}
              </p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </Card>
  );
}

export function DiseaseBadge({
  diseaseClass,
  label,
  className,
}: {
  diseaseClass: TomatoDiseaseClass;
  label?: string;
  className?: string;
}) {
  const meta = DISEASE_SEMANTIC_META[diseaseClass];
  const badgeStyle = {
    '--badge-bg': meta.softBg,
    '--badge-border': meta.border,
    '--badge-text': meta.text,
    '--badge-dot': meta.color,
  } as CSSProperties;
  return (
    <span
      className={cn(
        'pp-disease-badge inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
        className
      )}
      style={badgeStyle}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: meta.color }}
        aria-hidden="true"
      />
      <span>{label ?? meta.shortLabel}</span>
    </span>
  );
}

export function HealthIndexGauge({
  percentage,
  healthyCount,
  totalCount,
  label = 'Indeks Kesehatan',
}: {
  percentage: number | null;
  healthyCount: number;
  totalCount: number;
  label?: string;
}) {
  const clamped =
    percentage === null ? 0 : Math.max(0, Math.min(100, Math.round(percentage)));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    percentage === null
      ? 'rgba(255, 255, 255, 0.35)'
      : clamped >= 80
        ? '#B8E986'
        : clamped >= 55
          ? '#FCD34D'
          : '#FCA5A5';

  return (
    <div className="flex items-center gap-4">
      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
        <svg
          viewBox="0 0 108 108"
          className="h-full w-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="54"
            cy="54"
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.16)"
            strokeWidth="8"
          />
          <circle
            cx="54"
            cy="54"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-2xl font-bold leading-none tabular-nums text-white">
            {percentage !== null ? `${clamped}%` : '-'}
          </span>
          <span className="mt-1 text-[9.5px] font-medium text-white/75">
            Sehat
          </span>
        </div>
      </div>

      <div className="min-w-0">
        <p className="text-xs font-semibold text-[#B8E986]">{label}</p>
        <p className="mt-1 text-xs leading-relaxed text-white/85">
          {totalCount > 0
            ? `${healthyCount} dari ${totalCount} pemindaian daun dalam kondisi sehat.`
            : 'Belum ada pemindaian daun tercatat di wilayah ini.'}
        </p>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D3E0D7] bg-[#F7F9F6] text-center',
        compact ? 'px-4 py-7' : 'px-5 py-10'
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#DCE6DE] bg-white text-[#174C38] shadow-[0_4px_12px_rgba(23,76,56,0.06)]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-3 font-display text-sm font-bold text-[#18231E]">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#66766D]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export interface ActivityTimelineEntry {
  id: string;
  kind: 'scan' | 'curation' | 'alert' | 'farm';
  title: string;
  detail: string;
  timestamp: string;
  dotColor: string;
  to?: string;
}

export function ActivityTimeline({
  entries,
  emptyIcon,
  emptyTitle,
  emptyDescription,
}: {
  entries: ActivityTimelineEntry[];
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
}) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
        compact
      />
    );
  }

  return (
    <ol className="relative space-y-2.5 before:absolute before:left-[11px] before:top-3 before:bottom-3 before:w-px before:bg-[#E2E9E3]">
      {entries.map((entry) => {
        const content = (
          <div className="relative flex items-start gap-3 rounded-2xl border border-transparent px-2 py-2 transition-colors hover:border-[#E2EAE3] hover:bg-[#F7FAF7]">
            <span
              className="relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white"
              style={{ backgroundColor: entry.dotColor }}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-[#18231E] truncate">
                  {entry.title}
                </p>
                <time className="text-[10.5px] text-[#7D8C84] tabular-nums shrink-0">
                  {formatIndonesianDate(entry.timestamp)}
                </time>
              </div>
              <p className="mt-0.5 text-[11.5px] leading-snug text-[#66766D]">
                {entry.detail}
              </p>
            </div>
          </div>
        );

        return (
          <li key={entry.id}>
            {entry.to ? <Link to={entry.to}>{content}</Link> : content}
          </li>
        );
      })}
    </ol>
  );
}
