import { motion } from 'framer-motion';

interface WeatherCardBackdropProps {
  conditionLabel: string;
  observedAt?: string;
}

type TimePeriod = 'pagi' | 'siang' | 'sore' | 'malam';

function resolveTimePeriod(observedAt?: string): TimePeriod {
  const date = observedAt ? new Date(observedAt) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const hourFloat = safeDate.getHours() + safeDate.getMinutes() / 60;

  if (hourFloat >= 5 && hourFloat < 11) return 'pagi';
  if (hourFloat >= 11 && hourFloat < 15.5) return 'siang';
  if (hourFloat >= 15.5 && hourFloat < 18.5) return 'sore';
  return 'malam';
}

function getBackdropGradient(
  period: TimePeriod,
  isRain: boolean,
  isThunder: boolean,
  isFog: boolean
): string {
  if (isThunder) {
    return 'bg-gradient-to-br from-[#0E1E2B] via-[#152D33] to-[#0C1D19]';
  }
  if (isRain) {
    return period === 'malam'
      ? 'bg-gradient-to-br from-[#10253A] via-[#163840] to-[#0E241E]'
      : 'bg-gradient-to-br from-[#1E4A5C] via-[#1A584D] to-[#123B2F]';
  }
  if (isFog) {
    return period === 'malam'
      ? 'bg-gradient-to-br from-[#1B2C33] via-[#1E3631] to-[#11231E]'
      : 'bg-gradient-to-br from-[#32574C] via-[#274B3F] to-[#17362C]';
  }
  if (period === 'pagi') {
    return 'bg-gradient-to-br from-[#1A6D5E] via-[#1E8262] to-[#16523E]';
  }
  if (period === 'sore') {
    return 'bg-gradient-to-br from-[#7A4A2E] via-[#3A5A3E] to-[#173E31]';
  }
  if (period === 'malam') {
    return 'bg-gradient-to-br from-[#112238] via-[#143734] to-[#0D261F]';
  }
  return 'bg-gradient-to-br from-[#1A6B4A] via-[#1D8556] to-[#134D38]';
}

/**
 * Lightweight animated sky backdrop adapting to both time of day (pagi/siang/sore/malam)
 * and live weather condition (cerah/berawan/hujan/petir/kabut).
 */
export function WeatherCardBackdrop({
  conditionLabel,
  observedAt,
}: WeatherCardBackdropProps) {
  const lower = conditionLabel.toLowerCase();
  const isThunder = lower.includes('petir') || lower.includes('badai');
  const isRain = lower.includes('hujan') || lower.includes('gerimis') || isThunder;
  const isFog = lower.includes('kabut');
  const period = resolveTimePeriod(observedAt);
  const isNight = period === 'malam';
  const isSunny =
    !isNight &&
    !isRain &&
    !isFog &&
    (lower.includes('cerah') || !lower.includes('berawan'));
  const hasClouds = !lower.includes('cerah') || lower.includes('berawan') || isRain || isFog;

  const gradientClass = getBackdropGradient(period, isRain, isThunder, isFog);
  const sunY = period === 'sore' ? 68 : period === 'pagi' ? 46 : 26;
  const sunColor = period === 'sore' ? '#FB923C' : period === 'pagi' ? '#FDE68A' : '#FFE885';
  const sunOuter = period === 'sore' ? '#F97316' : '#FBBF24';

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className={`absolute inset-0 ${gradientClass}`} />

      {/* Sun Glow & Rays (Pagi / Siang / Sore) */}
      {isSunny && (
        <svg
          viewBox="0 0 280 140"
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="xMaxYMin slice"
        >
          <defs>
            <radialGradient id={`wc-sun-${period}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={sunColor} stopOpacity="0.68" />
              <stop offset="45%" stopColor={sunOuter} stopOpacity="0.28" />
              <stop offset="100%" stopColor={sunOuter} stopOpacity="0" />
            </radialGradient>
          </defs>

          <motion.circle
            cx="222"
            cy={sunY}
            r="84"
            fill={`url(#wc-sun-${period})`}
            animate={{ scale: [0.96, 1.08, 0.96], opacity: [0.85, 1, 0.85] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: `222px ${sunY}px` }}
          />

          <motion.g
            animate={{ rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: `222px ${sunY}px` }}
            opacity={period === 'sore' ? '0.18' : '0.2'}
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <line
                key={i}
                x1="222"
                y1={sunY - 68}
                x2="222"
                y2={sunY + 68}
                stroke={period === 'sore' ? '#FED7AA' : '#FFF5B8'}
                strokeWidth={i % 2 === 0 ? '4' : '2'}
                transform={`rotate(${i * 30} 222 ${sunY})`}
              />
            ))}
          </motion.g>

          {[
            { cx: 145, cy: 36, r: 2.2, d: 3.4 },
            { cx: 175, cy: 78, r: 1.8, d: 4.1 },
            { cx: 112, cy: 96, r: 2.4, d: 3.8 },
          ].map((mote, i) => (
            <motion.circle
              key={i}
              cx={mote.cx}
              cy={mote.cy}
              r={mote.r}
              fill={period === 'sore' ? '#FDBA74' : '#FEF08A'}
              animate={{ y: [-4, 4, -4], opacity: [0.22, 0.65, 0.22] }}
              transition={{ duration: mote.d, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
        </svg>
      )}

      {/* Crescent Moon Glow & Twinkling Stars (Malam) */}
      {isNight && !isThunder && (
        <svg
          viewBox="0 0 280 140"
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="xMaxYMin slice"
        >
          <defs>
            <radialGradient id="wc-moon-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#7DD3FC" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0" />
            </radialGradient>
          </defs>

          <motion.circle
            cx="216"
            cy="34"
            r="60"
            fill="url(#wc-moon-halo)"
            animate={{ scale: [0.96, 1.06, 0.96], opacity: [0.75, 1, 0.75] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '216px 34px' }}
          />

          {[
            { cx: 132, cy: 24, r: 1.6, d: 2.6 },
            { cx: 162, cy: 48, r: 1.2, d: 3.3 },
            { cx: 184, cy: 18, r: 1.8, d: 2.9 },
            { cx: 248, cy: 20, r: 1.3, d: 3.6 },
            { cx: 118, cy: 64, r: 1.1, d: 3.1 },
            { cx: 256, cy: 76, r: 1.4, d: 2.8 },
          ].map((star, idx) => (
            <motion.circle
              key={idx}
              cx={star.cx}
              cy={star.cy}
              r={star.r}
              fill="#E0F2FE"
              animate={{ opacity: [0.25, 0.95, 0.25], scale: [0.85, 1.2, 0.85] }}
              transition={{
                duration: star.d,
                delay: idx * 0.28,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              style={{ transformOrigin: `${star.cx}px ${star.cy}px` }}
            />
          ))}
        </svg>
      )}

      {/* Drifting Translucent Clouds */}
      {hasClouds && (
        <svg
          viewBox="0 0 280 140"
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMax slice"
        >
          <motion.g
            animate={{ x: [-10, 12, -10] }}
            transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
            opacity={isRain ? 0.24 : isNight ? 0.12 : 0.16}
          >
            <path
              d="M150 116 h92 a22 22 0 0 0 2-44 a28 28 0 0 0 -53 -8 a18 18 0 0 0 -30 14 a19 19 0 0 0 -11 38 Z"
              fill={isNight ? '#BAE6FD' : '#FFFFFF'}
            />
          </motion.g>
          <motion.g
            animate={{ x: [8, -10, 8] }}
            transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
            opacity={isFog ? 0.24 : isNight ? 0.1 : 0.12}
          >
            <path
              d="M-12 134 h110 a18 18 0 0 0 0 -36 a24 24 0 0 0 -46 -6 a16 16 0 0 0 -28 12 a16 16 0 0 0 -36 30 Z"
              fill={period === 'sore' ? '#FED7AA' : isNight ? '#CBD5E1' : '#DCFCE7'}
            />
          </motion.g>
        </svg>
      )}

      {/* Animated Rain Streaks */}
      {isRain && (
        <svg
          viewBox="0 0 280 140"
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
        >
          {[32, 74, 118, 164, 206, 246].map((x, idx) => (
            <motion.line
              key={x}
              x1={x}
              y1={-16}
              x2={x - 10}
              y2={12}
              stroke="#BAE6FD"
              strokeWidth="1.6"
              strokeLinecap="round"
              animate={{ y: [-10, 150], opacity: [0, 0.55, 0] }}
              transition={{
                duration: 1.15 + (idx % 3) * 0.18,
                delay: idx * 0.22,
                repeat: Infinity,
                ease: 'linear',
              }}
            />
          ))}
        </svg>
      )}

      {/* Subtle Lightning Glow Shimmer */}
      {isThunder && (
        <motion.div
          animate={{ opacity: [0, 0, 0.26, 0, 0.16, 0] }}
          transition={{ duration: 5.2, repeat: Infinity, times: [0, 0.72, 0.75, 0.78, 0.81, 1] }}
          className="absolute inset-0 bg-[#FEF08A]"
        />
      )}

      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent" />
    </div>
  );
}
