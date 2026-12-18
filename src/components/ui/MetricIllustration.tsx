import { useId } from 'react';
import { cn } from '@/lib/utils';

export type MetricIllustrationKind =
  | 'thermometer'
  | 'wind'
  | 'humidity'
  | 'rain'
  | 'leaf-scan'
  | 'farm'
  | 'analytics'
  | 'shield-safe'
  | 'shield-warn'
  | 'shield-alert';

interface MetricIllustrationProps {
  kind: MetricIllustrationKind;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-8 w-8',
  sm: 'h-9 w-9',
  md: 'h-12 w-12 sm:h-13 sm:w-13',
  lg: 'h-14 w-14 sm:h-16 sm:w-16',
};

/**
 * Glossy 3D-layered SVG illustrations matching WeatherIllustration for unified Apple/Bento depth.
 */
export function MetricIllustration({
  kind,
  size = 'md',
  className,
}: MetricIllustrationProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn(
        SIZE_MAP[size],
        'shrink-0 select-none drop-shadow-[0_6px_12px_rgba(20,38,28,0.14)]',
        className
      )}
    >
      <defs>
        <linearGradient id={`${uid}-amber`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#FFE17D" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>

        <linearGradient id={`${uid}-glass`} x1="10%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#EEF3F7" />
          <stop offset="100%" stopColor="#D3DFE9" />
        </linearGradient>

        <linearGradient id={`${uid}-sky`} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#7CD4FF" />
          <stop offset="50%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>

        <linearGradient id={`${uid}-teal`} x1="10%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#5EEAD4" />
          <stop offset="55%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>

        <linearGradient id={`${uid}-emerald`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#B8E986" />
          <stop offset="50%" stopColor="#1D9A5C" />
          <stop offset="100%" stopColor="#145338" />
        </linearGradient>

        <linearGradient id={`${uid}-indigo`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#A5B4FC" />
          <stop offset="55%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>

        <linearGradient id={`${uid}-coral`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#FCA5A5" />
          <stop offset="55%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>

        <filter id={`${uid}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow
            dx="0"
            dy="2.5"
            stdDeviation="2"
            floodColor="#14261C"
            floodOpacity="0.16"
          />
        </filter>
      </defs>

      {kind === 'thermometer' && (
        <g filter={`url(#${uid}-shadow)`}>
          <rect
            x="24"
            y="8"
            width="16"
            height="36"
            rx="8"
            fill={`url(#${uid}-glass)`}
            stroke="rgba(255,255,255,0.95)"
            strokeWidth="1.5"
          />
          <circle
            cx="32"
            cy="44"
            r="12"
            fill={`url(#${uid}-glass)`}
            stroke="rgba(255,255,255,0.95)"
            strokeWidth="1.5"
          />
          <rect
            x="28.5"
            y="18"
            width="7"
            height="24"
            rx="3.5"
            fill={`url(#${uid}-amber)`}
          />
          <circle cx="32" cy="44" r="8.2" fill={`url(#${uid}-amber)`} />
          <ellipse
            cx="29"
            cy="41"
            rx="2.6"
            ry="1.8"
            transform="rotate(-25 29 41)"
            fill="#FFFFFF"
            opacity="0.55"
          />
          <rect x="27" y="13" width="2" height="14" rx="1" fill="#FFFFFF" opacity="0.7" />
        </g>
      )}

      {kind === 'humidity' && (
        <g filter={`url(#${uid}-shadow)`}>
          <path
            d="M34 10c0 0-16 19.2-16 29.8C18 48.7 25.2 55 34 55s16-6.3 16-15.2C50 29.2 34 10 34 10Z"
            fill={`url(#${uid}-sky)`}
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="1.3"
            className="pp-anim-float"
          />
          <ellipse
            cx="28"
            cy="37"
            rx="3.6"
            ry="7.5"
            transform="rotate(-14 28 37)"
            fill="#FFFFFF"
            opacity="0.48"
            className="pp-anim-float"
          />
          <path
            d="M17 20c0 0-6 7.4-6 11.4a6 6 0 0 0 12 0C23 27.4 17 20 17 20Z"
            fill="#93C5FD"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="1"
            className="pp-anim-sway"
          />
        </g>
      )}

      {kind === 'wind' && (
        <g filter={`url(#${uid}-shadow)`} className="pp-anim-float">
          <path
            d="M10 24h27c4.4 0 8-3.4 8-7.5S41.4 9 37 9c-3.6 0-6.7 2.4-7.6 5.6"
            stroke={`url(#${uid}-teal)`}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M8 34h40c4.4 0 8 3.4 8 7.5S52.4 49 48 49c-3.7 0-6.8-2.4-7.6-5.7"
            stroke={`url(#${uid}-sky)`}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M12 44h19c3 0 5.5 2.4 5.5 5.2 0 2.9-2.5 5.3-5.5 5.3"
            stroke="#5EEAD4"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M12 22.8h24"
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M10 32.8h37"
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.5"
          />
        </g>
      )}

      {kind === 'rain' && (
        <g filter={`url(#${uid}-shadow)`}>
          <path
            d="M18 37h28c5.5 0 10-4.3 10-9.7 0-5-3.8-9.1-8.7-9.6-1.2-6.5-7-11.5-13.9-11.5-6.6 0-12.1 4.5-13.7 10.6-.6-.1-1.1-.2-1.7-.2-5.6 0-10.2 4.5-10.2 10.1C7.8 32.5 12.4 37 18 37Z"
            fill={`url(#${uid}-glass)`}
            stroke="rgba(255,255,255,0.9)"
            strokeWidth="1.2"
            className="pp-anim-float"
          />
          <ellipse cx="30" cy="15" rx="8" ry="3.2" fill="#FFFFFF" opacity="0.65" className="pp-anim-float" />
          <path
            d="M21 43c0 0-3.2 4.6-3.2 6.8a3.2 3.2 0 0 0 6.4 0C24.2 47.6 21 43 21 43Z"
            fill={`url(#${uid}-sky)`}
            className="pp-anim-rain-1"
          />
          <path
            d="M33 45c0 0-3.4 4.9-3.4 7.3a3.4 3.4 0 0 0 6.8 0c0-2.4-3.4-7.3-3.4-7.3Z"
            fill={`url(#${uid}-indigo)`}
            className="pp-anim-rain-2"
          />
          <path
            d="M45 43c0 0-3.2 4.6-3.2 6.8a3.2 3.2 0 0 0 6.4 0C48.2 47.6 45 43 45 43Z"
            fill={`url(#${uid}-sky)`}
            className="pp-anim-rain-3"
          />
        </g>
      )}

      {kind === 'leaf-scan' && (
        <g filter={`url(#${uid}-shadow)`}>
          <rect
            x="10"
            y="10"
            width="44"
            height="44"
            rx="14"
            fill={`url(#${uid}-emerald)`}
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="1.3"
          />
          <path
            d="M43 20C30 20 21 27.5 21 39c0 1.4.2 2.8.6 4 9.5-.8 18.8-7.4 21.4-23Z"
            fill="#E5FFCA"
          />
          <path
            d="M21 44c4.5-6 10.5-11.5 18-15"
            stroke="#174C38"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line
            x1="15"
            y1="32"
            x2="49"
            y2="32"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            className="pp-anim-scan"
          />
        </g>
      )}

      {kind === 'farm' && (
        <g filter={`url(#${uid}-shadow)`}>
          <path
            d="M12 49c0-6.5 9-11 20-11s20 4.5 20 11v3H12v-3Z"
            fill={`url(#${uid}-emerald)`}
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="1.2"
          />
          <g className="pp-anim-sway">
            <path
              d="M32 42V24"
              stroke="#174C38"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M32 28c0-9 7-15 16-15 0 9-6 15-16 15Z"
              fill={`url(#${uid}-teal)`}
              stroke="rgba(255,255,255,0.7)"
              strokeWidth="1"
            />
            <path
              d="M32 32c0-8-6.5-13-15-13 0 8 5.5 13 15 13Z"
              fill={`url(#${uid}-emerald)`}
              stroke="rgba(255,255,255,0.7)"
              strokeWidth="1"
            />
          </g>
        </g>
      )}

      {kind === 'analytics' && (
        <g filter={`url(#${uid}-shadow)`}>
          <rect
            x="10"
            y="10"
            width="44"
            height="44"
            rx="14"
            fill={`url(#${uid}-indigo)`}
            stroke="rgba(255,255,255,0.7)"
            strokeWidth="1.3"
          />
          <rect x="19" y="31" width="6" height="14" rx="3" fill="#FFFFFF" opacity="0.78" className="pp-anim-bar-1" />
          <rect x="29" y="21" width="6" height="24" rx="3" fill="#FFFFFF" className="pp-anim-bar-2" />
          <rect x="39" y="26" width="6" height="19" rx="3" fill="#B8E986" className="pp-anim-bar-3" />
        </g>
      )}

      {(kind === 'shield-safe' || kind === 'shield-warn' || kind === 'shield-alert') && (
        <g filter={`url(#${uid}-shadow)`}>
          <path
            d="M32 8L14 15.5V30c0 12.2 7.7 22.8 18 26.5C42.3 52.8 50 42.2 50 30V15.5L32 8Z"
            fill={
              kind === 'shield-alert'
                ? `url(#${uid}-coral)`
                : kind === 'shield-warn'
                  ? `url(#${uid}-amber)`
                  : `url(#${uid}-emerald)`
            }
            stroke="rgba(255,255,255,0.8)"
            strokeWidth="1.4"
          />
          {kind === 'shield-safe' ? (
            <path
              d="M24 31.5l5.2 5.2L40.5 25"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <>
              <path
                d="M32 22v11"
                stroke="#FFFFFF"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <circle cx="32" cy="40.5" r="2.2" fill="#FFFFFF" />
            </>
          )}
        </g>
      )}
    </svg>
  );
}
