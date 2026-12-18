import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { MetricIllustration } from '@/components/ui/MetricIllustration';
import type { WeatherSnapshot } from '@/types/domain';

interface HumidityForecastCardProps {
  weather: WeatherSnapshot | null;
  loading: boolean;
}

function getHumidityStatus(rh: number) {
  if (rh >= 85) {
    return {
      label: 'Risiko Tinggi',
      shortLabel: 'Tinggi',
      badgeClass: 'border-[#F3C5C4] bg-[#FEF2F2] text-[#B91C1C]',
      dotClass: 'bg-[#DC2626]',
      barGradient: 'from-[#FB7185] via-[#EF4444] to-[#DC2626]',
      activeRing: 'ring-[#DC2626]/35',
    };
  }
  if (rh >= 75) {
    return {
      label: 'Waspada Spora',
      shortLabel: 'Waspada',
      badgeClass: 'border-[#F3DEB4] bg-[#FFFBEB] text-[#B45309]',
      dotClass: 'bg-[#D97706]',
      barGradient: 'from-[#FCD34D] via-[#F59E0B] to-[#D97706]',
      activeRing: 'ring-[#D97706]/35',
    };
  }
  return {
    label: 'Kondisi Aman',
    shortLabel: 'Aman',
    badgeClass: 'border-[#BFE4CE] bg-[#ECFDF5] text-[#1D9A5C]',
    dotClass: 'bg-[#1D9A5C]',
    barGradient: 'from-[#4ADE80] via-[#22C55E] to-[#1D9A5C]',
    activeRing: 'ring-[#1D9A5C]/35',
  };
}

/**
 * Interactive 18-hour humidity forecast card with touch/hover inspection and threshold line.
 */
export function HumidityForecastCard({
  weather,
  loading,
}: HumidityForecastCardProps) {
  const humidityBars = weather?.hourlyForecast.slice(0, 18) ?? [];
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    setSelectedIdx(0);
  }, [weather?.locationName]);

  const activePoint = humidityBars[selectedIdx] ?? humidityBars[0] ?? null;
  const currentRh = weather?.current.relativeHumidity ?? null;
  const currentStatus = currentRh !== null ? getHumidityStatus(currentRh) : null;
  const activeStatus = activePoint
    ? getHumidityStatus(activePoint.relativeHumidity)
    : null;

  const activeTimeLabel = activePoint
    ? selectedIdx === 0
      ? 'Saat ini'
      : new Date(activePoint.time).toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        })
    : 'Belum ada';

  return (
    <Card data-bento className="min-w-0 lg:col-span-5 flex flex-col justify-between p-5">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <MetricIllustration kind="humidity" size="xs" className="sm:h-9 sm:w-9" />
          <div className="min-w-0">
            <h3 className="text-[15px] sm:text-base font-semibold text-[#18231D] leading-tight">
              Kelembapan
            </h3>
            <p className="mt-0.5 text-[11px] sm:text-xs text-[#66766D] truncate">
              18 jam · {weather?.current.source ?? 'Prakiraan'}
            </p>
          </div>
        </div>

        {currentRh !== null && currentStatus ? (
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] sm:text-xs font-semibold tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] ${currentStatus.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${currentStatus.dotClass}`} />
            {currentRh}% · {currentStatus.shortLabel}
          </span>
        ) : (
          <span className="shrink-0 text-xs font-medium text-[#808F86]">Belum ada</span>
        )}
      </div>

      <div className="mt-4">
        {loading ? (
          <Skeleton className="h-32 w-full rounded-2xl" />
        ) : humidityBars.length > 0 && activePoint && activeStatus ? (
          <div className="rounded-2xl border border-[#DCE5DA] bg-gradient-to-b from-[#F8FBF7] to-[#EFF5ED] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),inset_0_-2px_6px_rgba(20,38,28,0.03)]">
            {/* Interactive Hour Inspector */}
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/85 px-3 py-2 shadow-xs backdrop-blur-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded-lg bg-[#EFF3EE] px-2 py-0.5 text-[11px] font-semibold text-[#18231D] tabular-nums">
                  {activeTimeLabel}
                </span>
                <span className="text-sm font-semibold text-[#18231D] tabular-nums">
                  {activePoint.relativeHumidity}%
                </span>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${activeStatus.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${activeStatus.dotClass}`} />
                {activeStatus.label}
              </span>
            </div>

            {/* 18-Hour Bar Well with 80% Fungal Threshold */}
            <div className="relative pt-1">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                style={{ bottom: '80%' }}
              >
                <div className="w-full border-t border-dashed border-[#D97706]/55" />
                <span className="ml-1.5 shrink-0 rounded-md border border-[#F3DEB4] bg-[#FFFBEB] px-1.5 py-0.5 text-[9px] font-semibold leading-none text-[#B45309] tabular-nums shadow-2xs">
                  80%
                </span>
              </div>

              <div
                className="relative z-10 grid grid-cols-18 gap-1 sm:gap-1.5 items-end h-20 pr-9"
                role="listbox"
                aria-label="Prakiraan kelembapan per jam"
              >
                {humidityBars.map((pt, idx) => {
                  const pct = Math.max(24, Math.min(100, pt.relativeHumidity));
                  const status = getHumidityStatus(pt.relativeHumidity);
                  const isActive = idx === selectedIdx;
                  const hourLabel = new Date(pt.time).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <motion.button
                      key={pt.time ?? idx}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      aria-label={`Pukul ${hourLabel}: kelembapan ${pt.relativeHumidity}%`}
                      onClick={() => setSelectedIdx(idx)}
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onFocus={() => setSelectedIdx(idx)}
                      initial={{ scaleY: 0.2, opacity: 0.4 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{
                        duration: 0.35,
                        delay: idx * 0.015,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      style={{ height: `${pct}%`, transformOrigin: 'bottom' }}
                      className={`group relative w-full rounded-full bg-gradient-to-b ${status.barGradient} transition-all duration-150 focus:outline-none cursor-pointer ${
                        isActive
                          ? `opacity-100 ring-2 ${status.activeRing} scale-x-115 shadow-sm`
                          : 'opacity-78 hover:opacity-100'
                      }`}
                    >
                      <span className="pointer-events-none absolute inset-x-[22%] top-1 h-1.5 rounded-full bg-white/45" />
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Clean Time Axis */}
            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-[#6B7A71] tabular-nums">
              <span>Sekarang</span>
              <span>+6j</span>
              <span>+12j</span>
              <span>+18j</span>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E5EAE2] bg-[#F7F9F6] p-4 text-center">
            <p className="text-xs text-[#66766D]">
              Data prakiraan belum tersedia saat ini.
            </p>
          </div>
        )}

        {/* Neat Separated Legend Chips */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#5E6D64]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8DF] bg-[#F7F9F6] px-2.5 py-0.5">
            <span className="h-2 w-2 rounded-full bg-[#1D9A5C]" />
            &lt;75% Aman
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8DF] bg-[#F7F9F6] px-2.5 py-0.5">
            <span className="h-2 w-2 rounded-full bg-[#D97706]" />
            75–84% Waspada
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8DF] bg-[#F7F9F6] px-2.5 py-0.5">
            <span className="h-2 w-2 rounded-full bg-[#DC2626]" />
            ≥85% Tinggi
          </span>
        </div>
      </div>
    </Card>
  );
}
