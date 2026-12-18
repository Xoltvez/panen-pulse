import { useId } from 'react';
import type { TomatoDiseaseClass } from '@/types/domain';
import { cn } from '@/lib/utils';

interface DiseaseLeafIllustrationProps {
  disease: TomatoDiseaseClass;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-8 w-8 rounded-xl',
  sm: 'h-10 w-10 rounded-xl',
  md: 'h-12 w-12 rounded-2xl',
  lg: 'h-14 w-14 rounded-2xl',
};

const TILE_SURFACE: Record<TomatoDiseaseClass, string> = {
  Healthy: 'border-[#CBEAD6] bg-gradient-to-br from-[#F2FBF5] to-[#DCF5E6]',
  'Early Blight': 'border-[#F2DFB6] bg-gradient-to-br from-[#FFFDF5] to-[#FBF0D4]',
  'Late Blight': 'border-[#EECECE] bg-gradient-to-br from-[#FFF8F8] to-[#F7E2E2]',
  'Bacterial Spot': 'border-[#F0D9BE] bg-gradient-to-br from-[#FFFAF3] to-[#F8E9D4]',
  'Leaf Mold': 'border-[#EAE6B8] bg-gradient-to-br from-[#FEFEF4] to-[#F3EED0]',
  'Target Spot': 'border-[#EED3C7] bg-gradient-to-br from-[#FFF9F6] to-[#F6E4DB]',
};

/**
 * Botanical tomato leaflet SVG specimen illustrating the distinctive visual pathology
 * of each of the 6 supported PANENPULSE tomato leaf classes.
 */
export function DiseaseLeafIllustration({
  disease,
  size = 'md',
  className,
}: DiseaseLeafIllustrationProps) {
  const uid = useId().replace(/:/g, '');

  // Serrated tomato leaflet path oriented diagonally from bottom-left petiole (12,52) to top-right apex (53,11)
  const leafPath =
    'M15 49 C12 42 13 34 17 29 L15 26 C19 21 24 18 29 17 L28 14 C35 12 44 11 53 11 C53 20 52 29 50 36 L47 35 C46 40 43 45 38 49 L35 47 C30 51 22 52 15 49 Z';

  return (
    <div
      aria-hidden="true"
      className={cn(
        SIZE_MAP[size],
        TILE_SURFACE[disease],
        'relative inline-flex shrink-0 items-center justify-center border shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_10px_rgba(20,38,28,0.06)] select-none',
        className
      )}
    >
      <svg viewBox="0 0 64 64" fill="none" className="h-[84%] w-[84%]">
        <defs>
          <linearGradient id={`${uid}-leaf-healthy`} x1="15%" y1="15%" x2="85%" y2="85%">
            <stop offset="0%" stopColor="#6EE787" />
            <stop offset="55%" stopColor="#22A05B" />
            <stop offset="100%" stopColor="#14633A" />
          </linearGradient>

          <linearGradient id={`${uid}-leaf-stressed`} x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#7AD37E" />
            <stop offset="60%" stopColor="#2F8B50" />
            <stop offset="100%" stopColor="#1D5E38" />
          </linearGradient>

          <linearGradient id={`${uid}-leaf-mold-base`} x1="10%" y1="10%" x2="90%" y2="90%">
            <stop offset="0%" stopColor="#9BD874" />
            <stop offset="55%" stopColor="#589A49" />
            <stop offset="100%" stopColor="#2B6B39" />
          </linearGradient>

          <clipPath id={`${uid}-leaf-clip`}>
            <path d={leafPath} />
          </clipPath>
        </defs>

        {/* Petiole / Leaf Stem */}
        <path
          d="M9 55 L17 47"
          stroke="#185A37"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Leaflet Base Lamina */}
        <path
          d={leafPath}
          fill={
            disease === 'Healthy'
              ? `url(#${uid}-leaf-healthy)`
              : disease === 'Leaf Mold'
                ? `url(#${uid}-leaf-mold-base)`
                : `url(#${uid}-leaf-stressed)`
          }
          stroke="#155734"
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />

        {/* Clipped Symptom & Venation Layer */}
        <g clipPath={`url(#${uid}-leaf-clip)`}>
          {/* Subtle glossy upper-left highlight */}
          <path
            d="M16 38 C20 24 33 16 50 13"
            stroke="#FFFFFF"
            strokeOpacity="0.28"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Primary Midrib & Pinnate Lateral Veins */}
          <path
            d="M15 49 L51 13 M24 40 L21 26 M24 40 L38 43 M33 31 L30 18 M33 31 L46 34 M42 22 L40 13"
            stroke="#CCF7D6"
            strokeOpacity={disease === 'Healthy' ? '0.78' : '0.52'}
            strokeWidth="1.35"
            strokeLinecap="round"
          />

          {/* 1. HEALTHY: Fresh dewdrop + vibrant uniform chlorophyll */}
          {disease === 'Healthy' && (
            <g>
              <circle cx="38" cy="25" r="3.4" fill="#E6FFFA" fillOpacity="0.88" />
              <circle cx="37" cy="24" r="1.2" fill="#FFFFFF" />
            </g>
          )}

          {/* 2. EARLY BLIGHT: Concentric "bullseye" dark brown rings + yellow chlorotic halo */}
          {disease === 'Early Blight' && (
            <g>
              {/* Primary bullseye lesion */}
              <circle cx="28" cy="36" r="9.2" fill="#FACC15" fillOpacity="0.68" />
              <circle cx="28" cy="36" r="6.6" fill="#5C280E" />
              <circle
                cx="28"
                cy="36"
                r="4.3"
                stroke="#D97706"
                strokeWidth="1.2"
              />
              <circle
                cx="28"
                cy="36"
                r="2.0"
                stroke="#F59E0B"
                strokeWidth="1"
              />

              {/* Secondary upper lesion */}
              <circle cx="41" cy="23" r="6.4" fill="#FACC15" fillOpacity="0.62" />
              <circle cx="41" cy="23" r="4.4" fill="#5C280E" />
              <circle
                cx="41"
                cy="23"
                r="2.5"
                stroke="#D97706"
                strokeWidth="1.1"
              />
            </g>
          )}

          {/* 3. LATE BLIGHT: Large water-soaked dark necrotic blotch from tip/margin + white sporangia */}
          {disease === 'Late Blight' && (
            <g>
              <path
                d="M31 10 C39 10 54 9 55 12 C55 24 52 35 45 41 C39 38 37 31 33 27 C29 23 28 15 31 10 Z"
                fill="#748B54"
                fillOpacity="0.8"
              />
              <path
                d="M34 10 C42 10 54 10 55 12 C55 22 52 32 46 37 C41 34 39 28 36 24 C33 20 32 14 34 10 Z"
                fill="#2B1E23"
                fillOpacity="0.92"
              />
              {/* Pale white downy sporangia fringe at lesion boundary */}
              <path
                d="M33 13 C33 19 36 24 39 28 C41 31 43 34 46 36"
                stroke="#F1F5F9"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeDasharray="1.8 2.8"
              />
            </g>
          )}

          {/* 4. BACTERIAL SPOT: Clustered tiny dark water-soaked specks with yellow halo stippling */}
          {disease === 'Bacterial Spot' && (
            <g>
              {[
                { x: 23, y: 38, r: 2.1 },
                { x: 27, y: 42, r: 1.8 },
                { x: 26, y: 32, r: 2.3 },
                { x: 32, y: 36, r: 1.9 },
                { x: 35, y: 27, r: 2.2 },
                { x: 30, y: 23, r: 1.7 },
                { x: 40, y: 31, r: 2.0 },
                { x: 43, y: 21, r: 2.2 },
                { x: 38, y: 18, r: 1.6 },
                { x: 46, y: 26, r: 1.7 },
              ].map((pt, idx) => (
                <g key={idx}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={pt.r + 1.5}
                    fill="#FDE047"
                    fillOpacity="0.58"
                  />
                  <circle cx={pt.x} cy={pt.y} r={pt.r} fill="#2B1810" />
                </g>
              ))}
            </g>
          )}

          {/* 5. LEAF MOLD: Interveinal bright yellow chlorotic patches + velvety olive-brown mold */}
          {disease === 'Leaf Mold' && (
            <g>
              <ellipse
                cx="26"
                cy="34"
                rx="6.8"
                ry="4.6"
                transform="rotate(-35 26 34)"
                fill="#FDE047"
                fillOpacity="0.86"
              />
              <ellipse
                cx="27"
                cy="35"
                rx="4.2"
                ry="2.6"
                transform="rotate(-35 27 35)"
                fill="#6B6645"
                fillOpacity="0.85"
              />

              <ellipse
                cx="38"
                cy="23"
                rx="6.4"
                ry="4.2"
                transform="rotate(-35 38 23)"
                fill="#FDE047"
                fillOpacity="0.86"
              />
              <ellipse
                cx="38.5"
                cy="23.5"
                rx="3.8"
                ry="2.3"
                transform="rotate(-35 38.5 23.5)"
                fill="#6B6645"
                fillOpacity="0.85"
              />

              <ellipse
                cx="39"
                cy="36"
                rx="5.2"
                ry="3.4"
                transform="rotate(-25 39 36)"
                fill="#FEF08A"
                fillOpacity="0.82"
              />
              <ellipse
                cx="39"
                cy="36"
                rx="2.9"
                ry="1.9"
                transform="rotate(-25 39 36)"
                fill="#787152"
                fillOpacity="0.8"
              />
            </g>
          )}

          {/* 6. TARGET SPOT: Warm russet-brown rounded lesions with dark margin & pale tan center */}
          {disease === 'Target Spot' && (
            <g>
              {[
                { x: 25, y: 37, r: 4.8 },
                { x: 36, y: 34, r: 4.1 },
                { x: 32, y: 24, r: 4.5 },
                { x: 44, y: 21, r: 3.7 },
              ].map((sp, idx) => (
                <g key={idx}>
                  <circle cx={sp.x} cy={sp.y} r={sp.r} fill="#4E2312" />
                  <circle cx={sp.x} cy={sp.y} r={sp.r * 0.68} fill="#9C5730" />
                  <circle cx={sp.x} cy={sp.y} r={sp.r * 0.32} fill="#E7BE96" />
                </g>
              ))}
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
