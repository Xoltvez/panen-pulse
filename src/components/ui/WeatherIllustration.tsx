import { useId } from 'react';
import { cn } from '@/lib/utils';

interface WeatherIllustrationProps {
  conditionLabel: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-10 w-10',
  md: 'h-14 w-14',
  lg: 'h-16 w-16 sm:h-[72px] sm:w-[72px]',
};

/**
 * Glossy 3D-layered SVG weather illustrations matching minimalist iOS / Bento aesthetics.
 */
export function WeatherIllustration({
  conditionLabel,
  size = 'lg',
  className,
}: WeatherIllustrationProps) {
  const uid = useId().replace(/:/g, '');
  const lower = conditionLabel.toLowerCase();

  const isThunder = lower.includes('petir') || lower.includes('badai');
  const isRain =
    lower.includes('hujan') || lower.includes('gerimis') || isThunder;
  const isFog = lower.includes('kabut');
  const isClearOnly = lower === 'cerah';
  const hasSun =
    isClearOnly || lower.includes('cerah') || (!isRain && !isFog);

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={cn(
        SIZE_MAP[size],
        'shrink-0 select-none drop-shadow-[0_8px_14px_rgba(32,58,74,0.14)]',
        className
      )}
    >
      <defs>
        <radialGradient id={`${uid}-sun`} cx="35%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#FFF099" />
          <stop offset="55%" stopColor="#FFC233" />
          <stop offset="100%" stopColor="#F58F18" />
        </radialGradient>

        <linearGradient id={`${uid}-cloud`} x1="25%" y1="12%" x2="68%" y2="95%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#F1F5FA" />
          <stop offset="100%" stopColor="#D6E2EE" />
        </linearGradient>

        <linearGradient id={`${uid}-cloud-dark`} x1="20%" y1="10%" x2="70%" y2="95%">
          <stop offset="0%" stopColor="#F7FAFC" />
          <stop offset="60%" stopColor="#DCE6F2" />
          <stop offset="100%" stopColor="#B8C9DC" />
        </linearGradient>

        <linearGradient id={`${uid}-drop`} x1="30%" y1="0%" x2="70%" y2="100%">
          <stop offset="0%" stopColor="#7AD0FF" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>

        <linearGradient id={`${uid}-bolt`} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#FFE169" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>

        <filter id={`${uid}-soft`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow
            dx="0"
            dy="3"
            stdDeviation="2.5"
            floodColor="#1B3A4B"
            floodOpacity="0.14"
          />
        </filter>
      </defs>

      {isClearOnly ? (
        <g className="pp-anim-float">
          <circle
            cx="40"
            cy="40"
            r="24"
            fill="#FFD452"
            opacity="0.22"
            className="pp-anim-sun"
          />
          <circle cx="40" cy="40" r="17" fill={`url(#${uid}-sun)`} />
          <ellipse
            cx="34"
            cy="33"
            rx="6"
            ry="3.5"
            transform="rotate(-24 34 33)"
            fill="#FFFFFF"
            opacity="0.45"
          />
        </g>
      ) : (
        <>
          {/* Peeking 3D Glossy Sun */}
          {hasSun && (
            <g>
              <circle
                cx="26"
                cy="27"
                r="14.5"
                fill="#FFD65A"
                opacity="0.24"
                className="pp-anim-sun"
              />
              <circle cx="26" cy="27" r="11" fill={`url(#${uid}-sun)`} />
              <ellipse
                cx="22"
                cy="23"
                rx="3.8"
                ry="2.2"
                transform="rotate(-25 22 23)"
                fill="#FFFFFF"
                opacity="0.5"
              />
            </g>
          )}

          {/* Volumetric 3D Plump Cloud */}
          <g filter={`url(#${uid}-soft)`} className="pp-anim-float">
            <path
              d="M23.5 54h34.2c6.8 0 12.3-5.3 12.3-11.9 0-6.1-4.6-11.1-10.6-11.8-1.5-8-8.6-14.1-17.1-14.1-8.1 0-14.9 5.5-16.8 13-0.7-.1-1.3-.2-2-.2-6.9 0-12.5 5.6-12.5 12.5C11 48.4 16.6 54 23.5 54Z"
              fill={
                isThunder
                  ? `url(#${uid}-cloud-dark)`
                  : `url(#${uid}-cloud)`
              }
            />
            {/* Top specular rim stroke for liquid-glass cloud feel */}
            <path
              d="M23.5 54h34.2c6.8 0 12.3-5.3 12.3-11.9 0-6.1-4.6-11.1-10.6-11.8-1.5-8-8.6-14.1-17.1-14.1-8.1 0-14.9 5.5-16.8 13-0.7-.1-1.3-.2-2-.2-6.9 0-12.5 5.6-12.5 12.5C11 48.4 16.6 54 23.5 54Z"
              stroke="rgba(255,255,255,0.85)"
              strokeWidth="1.1"
            />
            <ellipse
              cx="38"
              cy="25"
              rx="10"
              ry="4.5"
              fill="#FFFFFF"
              opacity="0.55"
            />
          </g>

          {/* Glossy Raindrops */}
          {isRain && !isThunder && (
            <g>
              <path
                d="M28 58c0 0-3.2 4.6-3.2 6.8a3.2 3.2 0 0 0 6.4 0C31.2 62.6 28 58 28 58Z"
                fill={`url(#${uid}-drop)`}
                className="pp-anim-rain-1"
              />
              <path
                d="M41 60.5c0 0-3.4 4.8-3.4 7.1a3.4 3.4 0 0 0 6.8 0c0-2.3-3.4-7.1-3.4-7.1Z"
                fill={`url(#${uid}-drop)`}
                className="pp-anim-rain-2"
              />
              <path
                d="M54 58c0 0-3.2 4.6-3.2 6.8a3.2 3.2 0 0 0 6.4 0C57.2 62.6 54 58 54 58Z"
                fill={`url(#${uid}-drop)`}
                className="pp-anim-rain-3"
              />
            </g>
          )}

          {/* Storm Bolt + Raindrop */}
          {isThunder && (
            <g>
              <path
                d="M43 51l-6.5 10h6l-2.5 9.5 10.5-13h-6.2L47 51h-4Z"
                fill={`url(#${uid}-bolt)`}
                stroke="#FFFFFF"
                strokeWidth="0.7"
                strokeLinejoin="round"
                className="pp-anim-float"
              />
              <path
                d="M27 58.5c0 0-2.8 4-2.8 5.9a2.8 2.8 0 0 0 5.6 0c0-1.9-2.8-5.9-2.8-5.9Z"
                fill={`url(#${uid}-drop)`}
                className="pp-anim-rain-1"
              />
            </g>
          )}

          {/* Soft Mist Layers */}
          {isFog && (
            <g opacity="0.8" className="pp-anim-float">
              <rect x="18" y="59" width="44" height="3.5" rx="1.75" fill="#C7D5E2" />
              <rect x="24" y="65" width="32" height="3.5" rx="1.75" fill="#D8E3ED" />
            </g>
          )}
        </>
      )}
    </svg>
  );
}
