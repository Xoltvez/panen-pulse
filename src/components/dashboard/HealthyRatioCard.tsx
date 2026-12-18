import { useId } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { MetricIllustration } from '@/components/ui/MetricIllustration';

interface HealthyRatioCardProps {
  total: number;
  healthy: number;
  suspected: number;
  healthyPct: number;
}

/**
 * Animated radial semi-gauge summarizing verified healthy vs suspected scan records.
 */
export function HealthyRatioCard({
  total,
  healthy,
  suspected,
  healthyPct,
}: HealthyRatioCardProps) {
  const uid = useId().replace(/:/g, '');
  const arcLength = 220;
  const arcOffset =
    total > 0 ? arcLength - (arcLength * healthyPct) / 100 : arcLength;

  return (
    <Card
      data-bento
      className="min-w-0 lg:col-span-3 flex flex-col justify-between p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[#18231D]">
            Rasio Daun Sehat
          </h3>
          <p className="mt-0.5 text-xs text-[#66766D]">
            {total > 0 ? `${total} rekaman tersimpan` : 'Belum ada pemindaian'}
          </p>
        </div>
        <Link
          to="/insights"
          aria-label="Lihat Analitik"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E2E8DF] bg-[#F7F9F6] text-[#5E6D64] transition-colors hover:bg-[#174C38] hover:text-white"
        >
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="my-3 flex flex-col items-center justify-center">
        <div className="relative flex flex-col items-center">
          <svg viewBox="0 0 180 104" className="w-44 h-25 overflow-visible">
            <defs>
              <linearGradient id={`${uid}-gauge`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#6EE7B7" />
                <stop offset="55%" stopColor="#1D9A5C" />
                <stop offset="100%" stopColor="#174C38" />
              </linearGradient>
            </defs>

            {/* Subtle Dashed Precision Dial */}
            <path
              d="M 32 88 A 58 58 0 0 1 148 88"
              fill="none"
              stroke="#DCE5DA"
              strokeWidth="2"
              strokeDasharray="3 6"
              strokeLinecap="round"
            />

            {/* Main Track */}
            <path
              d="M 20 88 A 70 70 0 0 1 160 88"
              fill="none"
              stroke="#EAECE7"
              strokeWidth="12"
              strokeLinecap="round"
            />

            {/* Animated Active Progress Arc */}
            {total > 0 && (
              <motion.path
                d="M 20 88 A 70 70 0 0 1 160 88"
                fill="none"
                stroke={`url(#${uid}-gauge)`}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={arcLength}
                initial={{ strokeDashoffset: arcLength }}
                animate={{ strokeDashoffset: arcOffset }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
          </svg>

          {total === 0 ? (
            <div className="-mt-14 flex flex-col items-center">
              <MetricIllustration kind="farm" size="sm" />
              <p className="mt-1 font-display text-xl font-semibold text-[#18231D] tabular-nums">
                0%
              </p>
            </div>
          ) : (
            <div className="-mt-11 text-center">
              <p className="font-display text-2xl font-semibold text-[#18231D] tabular-nums">
                {healthyPct}%
              </p>
            </div>
          )}
        </div>

        <p className="mt-1 text-xs text-[#66766D] tabular-nums">
          {healthy} dari {total} diagnosis
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-[#E6E8E3] pt-3">
        <div className="flex items-center justify-between rounded-xl border border-[#DCE5DA] bg-[#F7FAF6] px-2.5 py-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#5E6D64]">
            <span className="h-2 w-2 rounded-full bg-[#1D9A5C]" />
            Sehat
          </span>
          <span className="font-semibold text-[#18231D] tabular-nums">{healthy}</span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-[#EFE2D5] bg-[#FBF8F5] px-2.5 py-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#5E6D64]">
            <span className="h-2 w-2 rounded-full bg-[#D65B58]" />
            Terduga
          </span>
          <span className="font-semibold text-[#18231D] tabular-nums">{suspected}</span>
        </div>
      </div>
    </Card>
  );
}
