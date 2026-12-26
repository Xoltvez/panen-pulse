import { useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

const HEALTHY = '#2C8B52';
const CHECK = '#E08A1E';
const FOCUS = '#174C38';

const LEVELS = [
  {
    title: 'Satu tanaman',
    body: 'Petani memfoto daun, lalu menyimpan hasilnya ke petak tempat tanaman itu tumbuh.',
  },
  {
    title: 'Satu kebun',
    body: 'Denah kebun menunjukkan tanaman mana yang sehat dan mana yang perlu dicek lagi.',
  },
  {
    title: 'Satu wilayah',
    body: 'Petugas Dinas melihat kondisi kebun di wilayahnya dan dapat mengirim peringatan dini ke petani.',
  },
] as const;

const STAGE_W = 800;
const STAGE_H = 500;

/** Sample plot: 4 beds of 2 x 5 plants, labelled like the in-app farm plan (B2-5 = bed 2, plant 5). */
const BEDS = [80, 250, 420, 590];
const PLANTS_TO_CHECK = new Set(['0-7', '1-4', '1-5', '1-6', '2-1']);
const FOCUS_PLANT = { x: 290, y: 250 };

/** Sample region: fictional outline and farm positions. */
const FOCUS_FARM = { x: 482, y: 196 };
const FARMS: Array<{ x: number; y: number; check?: boolean }> = [
  { ...FOCUS_FARM, check: true },
  { x: 548, y: 236, check: true },
  { x: 440, y: 262, check: true },
  { x: 214, y: 176 },
  { x: 288, y: 122 },
  { x: 372, y: 168 },
  { x: 246, y: 264 },
  { x: 184, y: 316 },
  { x: 348, y: 326 },
  { x: 290, y: 398 },
  { x: 462, y: 372 },
  { x: 560, y: 344 },
  { x: 628, y: 284 },
  { x: 580, y: 126 },
];
const REGION_PATH =
  'M136 150 C176 88 254 98 314 66 C384 32 450 82 520 70 C600 58 658 100 674 162 C686 216 720 250 686 310 C654 366 582 366 530 410 C476 454 400 414 336 440 C268 468 210 434 176 388 C140 340 94 314 102 250 C106 208 112 186 136 150 Z';

const OUTER_SCALE = 5;
const INNER_SCALE = 0.08;

/**
 * Zoom transform for one level. A level that sits inside the active one shrinks onto its position
 * in the parent; a level that contains the active one is enlarged around that same position.
 */
function layerStyle(index: number, active: number): CSSProperties {
  if (index === active) return { transform: 'none', opacity: 1 };

  if (index < active) {
    const spot = index === 0 ? FOCUS_PLANT : FOCUS_FARM;
    const x = (spot.x / STAGE_W - 0.5) * 100;
    const y = (spot.y / STAGE_H - 0.5) * 100;
    return { transform: `translate(${x}%, ${y}%) scale(${INNER_SCALE})`, opacity: 0 };
  }

  const spot = index === 1 ? FOCUS_PLANT : FOCUS_FARM;
  const x = (0.5 - spot.x / STAGE_W) * OUTER_SCALE * 100;
  const y = (0.5 - spot.y / STAGE_H) * OUTER_SCALE * 100;
  return { transform: `translate(${x}%, ${y}%) scale(${OUTER_SCALE})`, opacity: 0 };
}

function StageLayer({
  index,
  active,
  children,
}: {
  index: number;
  active: number;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden={index !== active}
      style={layerStyle(index, active)}
      className="absolute inset-0 transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      {children}
    </div>
  );
}

/** Round photo, so the leaf visually becomes one plant marker when the view zooms out. */
function PlantLevel() {
  return (
    <div className="flex h-full items-center justify-center p-4">
      <img
        src="/images/leaves/early-blight-hd.jpg"
        alt="Daun tomat dengan bercak cokelat konsentris di permukaan daun"
        loading="lazy"
        decoding="async"
        onError={(e) => {
          const img = e.currentTarget;
          if (img.dataset.fallbackApplied) return;
          img.dataset.fallbackApplied = '1';
          img.src = '/samples/early-blight.jpg';
        }}
        className="aspect-square h-[84%] max-h-[320px] rounded-full border-[6px] border-white object-cover shadow-[0_20px_50px_-18px_rgba(20,38,28,0.45)] sm:border-8"
      />
    </div>
  );
}

function PlantMark({ x, y, check }: { x: number; y: number; check: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={check ? CHECK : HEALTHY}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cx={0} cy={-14} rx={8.5} ry={14} transform={`rotate(${angle})`} />
      ))}
      <circle r={6} fill="#FFFFFF" fillOpacity={0.55} />
    </g>
  );
}

function FarmLevel() {
  return (
    <svg
      viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
      role="img"
      aria-label="Contoh denah kebun dengan empat bedengan. Lima dari empat puluh tanaman perlu dicek."
      className="h-full w-full"
    >
      {BEDS.map((bedX, bed) => (
        <g key={bedX}>
          <rect x={bedX} y={32} width={130} height={436} rx={26} fill="#CDB694" />
          <rect x={bedX + 8} y={40} width={114} height={420} rx={20} fill="#BFA47D" />
          {Array.from({ length: 10 }, (_, slot) => (
            <PlantMark
              key={slot}
              x={bedX + (slot % 2 === 0 ? 40 : 90)}
              y={86 + Math.floor(slot / 2) * 82}
              check={PLANTS_TO_CHECK.has(`${bed}-${slot}`)}
            />
          ))}
        </g>
      ))}
      <circle
        cx={FOCUS_PLANT.x}
        cy={FOCUS_PLANT.y}
        r={36}
        fill="none"
        stroke={FOCUS}
        strokeWidth={5}
      />
    </svg>
  );
}

function RegionLevel() {
  return (
    <svg
      viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
      role="img"
      aria-label="Contoh peta wilayah dengan empat belas kebun. Tiga kebun yang berdekatan perlu dipantau."
      className="h-full w-full"
    >
      <defs>
        <clipPath id="kw-region">
          <path d={REGION_PATH} />
        </clipPath>
      </defs>
      <path d={REGION_PATH} fill="#BFD7AC" />
      <g clipPath="url(#kw-region)">
        <path d="M60 40 H330 C350 120 300 190 320 250 C240 270 150 220 60 240 Z" fill="#CFE2BE" />
        <path d="M530 40 H740 V280 C660 270 600 290 540 270 C520 200 510 120 530 40 Z" fill="#CBDDB0" />
        <path d="M320 480 C330 420 310 350 330 290 C400 300 470 280 540 290 C550 350 520 410 540 480 Z" fill="#D8E6BF" />
        <path
          d="M60 300 C170 230 250 330 350 270 C450 212 520 330 740 250"
          fill="none"
          stroke="#A8CEDA"
          strokeWidth={14}
          strokeLinecap="round"
        />
      </g>
      <path d={REGION_PATH} fill="none" stroke="#FFFFFF" strokeWidth={5} />
      {FARMS.map((farm) => (
        <circle
          key={`${farm.x}-${farm.y}`}
          cx={farm.x}
          cy={farm.y}
          r={farm.check ? 18 : 13}
          fill={farm.check ? CHECK : HEALTHY}
          stroke="#FFFFFF"
          strokeWidth={4}
        />
      ))}
      <circle
        cx={FOCUS_FARM.x}
        cy={FOCUS_FARM.y}
        r={29}
        fill="none"
        stroke={FOCUS}
        strokeWidth={5}
      />
    </svg>
  );
}

const LEGENDS: Array<{ healthy: string; check: string; focus: string } | null> = [
  null,
  { healthy: 'Sehat', check: 'Perlu dicek', focus: 'Petak B2-5' },
  { healthy: 'Kebun sehat', check: 'Perlu dipantau', focus: 'Kebun tadi' },
];

/** Plant -> farm -> region zoom that shows how one saved check becomes regional insight. */
export function KebunKeWilayahSection() {
  const [active, setActive] = useState(0);
  const legend = LEGENDS[active];

  return (
    <section className="relative flex scroll-mt-20 items-center py-10 sm:py-12 lg:min-h-[calc(100dvh-76px)] lg:py-8">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2
            data-gsap-heading
            className="font-display text-2xl sm:text-3xl lg:text-[36px] font-semibold tracking-tight text-[#18231D]"
          >
            Dari satu daun ke satu wilayah
          </h2>
          <p data-scroll-reveal className="mt-2 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
            Satu pemeriksaan membantu petani merawat tanamannya. Jika digabung, hasilnya membantu
            petugas melihat wilayah yang perlu perhatian.
          </p>
        </div>

        <div data-scroll-reveal className="mt-6 grid gap-3 sm:gap-4 lg:grid-cols-3 lg:items-stretch">
          {/* Zooming stage (sized to fit cleanly in 1 single desktop screen without clipping) */}
          <div className="flex flex-col overflow-hidden rounded-[28px] border border-[#D4E2CA] bg-[#E1EBD8] shadow-[0_18px_42px_-20px_rgba(20,38,28,0.18)] lg:col-span-2">
            <div className="relative my-auto aspect-[16/10] max-h-[395px] w-full overflow-hidden">
              <StageLayer index={2} active={active}>
                <RegionLevel />
              </StageLayer>
              <StageLayer index={1} active={active}>
                <FarmLevel />
              </StageLayer>
              <StageLayer index={0} active={active}>
                <PlantLevel />
              </StageLayer>
            </div>

            <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-5 gap-y-2 bg-white/75 px-5 py-3 text-xs text-[#3E4D44] backdrop-blur-sm sm:px-6 sm:text-sm">
              {legend ? (
                <ul className="flex flex-wrap gap-x-4 gap-y-1.5 font-medium">
                  <li className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: HEALTHY }} />
                    {legend.healthy}
                  </li>
                  <li className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: CHECK }} />
                    {legend.check}
                  </li>
                  <li className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full border-2" style={{ borderColor: FOCUS }} />
                    {legend.focus}
                  </li>
                </ul>
              ) : (
                <span className="font-medium">Petak B2-5: Bercak Kering, perlu dicek lagi</span>
              )}
              <span>Data contoh</span>
            </div>
          </div>

          {/* Level tiles */}
          <ol className="grid gap-3">
            {LEVELS.map((level, i) => {
              const isActive = i === active;
              return (
                <li key={level.title}>
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActive(i)}
                    className={cn(
                      'flex h-full w-full cursor-pointer flex-col justify-center rounded-[24px] border px-5 py-4 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D9A5C]/50',
                      isActive
                        ? 'border-[#174C38] bg-[#174C38] text-white shadow-[0_14px_32px_-12px_rgba(23,76,56,0.45)]'
                        : 'border-[#E2E9DE] bg-white text-[#18231D] hover:border-[#C8D7C2] hover:bg-[#FAFCF8]'
                    )}
                  >
                    <span className="font-display text-lg font-semibold">{level.title}</span>
                    <span
                      className={cn(
                        'mt-1 text-xs sm:text-sm leading-relaxed',
                        isActive ? 'text-white/85' : 'text-[#5E6D64]'
                      )}
                    >
                      {level.body}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
