import { useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

const HEALTHY = '#2C8B52';
const CHECK = '#E08A1E';
const FOCUS = '#174C38';

const LEVELS = [
  {
    title: 'Tanaman',
    body: 'Petani memfoto daun, lalu menyimpan hasilnya ke petak tempat tanaman itu tumbuh.',
  },
  {
    title: 'Kebun',
    body: 'Denah kebun menunjukkan tanaman mana yang sehat dan mana yang perlu dicek lagi.',
  },
  {
    title: 'Wilayah',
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
  { x: 204, y: 172 },
  { x: 288, y: 122 },
  { x: 372, y: 160 },
  { x: 250, y: 232 },
  { x: 180, y: 322 },
  { x: 308, y: 334 },
  { x: 280, y: 402 },
  { x: 450, y: 376 },
  { x: 566, y: 360 },
  { x: 636, y: 282 },
  { x: 626, y: 178 },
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

const LEAF_ANGLES = [0, 60, 120, 180, 240, 300];
const LEAF_SHAPE = 'M0 0 C-10 -6 -9 -17 0 -25 C9 -17 10 -6 0 0 Z';

/** Top-down tomato plant: shadow, two leaf layers, then a young centre or lesions. */
function PlantMark({
  x,
  y,
  check,
  scale = 1,
}: {
  x: number;
  y: number;
  check: boolean;
  scale?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx={3} cy={6} rx={23} ry={21} fill="#4A3820" fillOpacity={0.22} />
      <g fill={check ? '#B9680F' : '#1F6E40'}>
        {LEAF_ANGLES.map((angle) => (
          <path key={angle} d={LEAF_SHAPE} transform={`rotate(${angle + 30})`} />
        ))}
      </g>
      <g fill={check ? '#F0A63F' : '#46A868'}>
        {LEAF_ANGLES.map((angle) => (
          <path key={angle} d={LEAF_SHAPE} transform={`rotate(${angle}) scale(0.72)`} />
        ))}
      </g>
      {check ? (
        <g fill="#6E3508">
          <circle cx={-7} cy={-6} r={2.8} />
          <circle cx={8} cy={3} r={3.2} />
          <circle cx={-3} cy={10} r={2.2} />
        </g>
      ) : (
        <circle r={5} fill="#A9DBA6" />
      )}
    </g>
  );
}

function Tree({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx={4} cy={7} rx={25} ry={23} fill="#3F5A2C" fillOpacity={0.22} />
      <circle r={23} fill="#5E9A55" />
      <circle cx={-5} cy={-5} r={15} fill="#79B26A" />
      <circle cx={-8} cy={-8} r={6.5} fill="#97C985" />
    </g>
  );
}

function Callout({ x, y, width, label }: { x: number; y: number; width: number; label: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y={-18} width={width} height={36} rx={18} fill={FOCUS} />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fill="#FFFFFF"
        fontSize={21}
        fontWeight={600}
        className="font-display"
      >
        {label}
      </text>
    </g>
  );
}

/** Foliage growing in from the corners behind the photo; angle 0 points up. */
const FOLIAGE = [
  { x: -20, y: 60, angle: 78, scale: 9, fill: '#8DBE7B' },
  { x: -10, y: -20, angle: 128, scale: 9.5, fill: '#4F9A5B' },
  { x: -20, y: 20, angle: 104, scale: 8, fill: '#2C7A48' },
  { x: -20, y: 440, angle: 62, scale: 9, fill: '#8DBE7B' },
  { x: 10, y: 530, angle: 24, scale: 10, fill: '#4F9A5B' },
  { x: -20, y: 510, angle: 48, scale: 9, fill: '#2C7A48' },
  { x: 820, y: 80, angle: -84, scale: 9, fill: '#8DBE7B' },
  { x: 800, y: -30, angle: -142, scale: 9.5, fill: '#4F9A5B' },
  { x: 825, y: 10, angle: -112, scale: 9, fill: '#2C7A48' },
  { x: 820, y: 420, angle: -72, scale: 8.5, fill: '#8DBE7B' },
  { x: 780, y: 530, angle: -22, scale: 9.5, fill: '#4F9A5B' },
  { x: 825, y: 500, angle: -50, scale: 9.5, fill: '#2C7A48' },
];

/** Round photo framed by foliage, so the leaf becomes one plant when the view zooms out. */
function PlantLevel() {
  return (
    <div className="relative flex h-full items-center justify-center p-4">
      <svg
        viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
      >
        <rect width={STAGE_W} height={STAGE_H} fill="#CFE2BA" />
        {FOLIAGE.map((leaf) => (
          <g
            key={`${leaf.x}-${leaf.y}-${leaf.angle}`}
            transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.angle}) scale(${leaf.scale})`}
          >
            <path d={LEAF_SHAPE} fill={leaf.fill} />
            <path
              d="M0 0 V-22 M0 -7 L-4.5 -11 M0 -7 L4.5 -11 M0 -13 L-3.6 -16.5 M0 -13 L3.6 -16.5"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity={0.3}
              strokeWidth={0.5}
              strokeLinecap="round"
            />
          </g>
        ))}
      </svg>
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
        className="relative aspect-square h-[84%] max-h-[320px] rounded-full border-[6px] border-white object-cover shadow-[0_20px_50px_-18px_rgba(20,38,28,0.45)] sm:border-8"
      />
    </div>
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
      <rect width={STAGE_W} height={STAGE_H} fill="#B9D39B" />
      <rect x={52} y={-20} width={696} height={540} fill="#E6DABD" />
      {BEDS.map((bedX, bed) => (
        <g key={bedX}>
          <rect x={bedX + 4} y={30} width={130} height={446} rx={18} fill="#8F7650" fillOpacity={0.35} />
          <rect x={bedX} y={24} width={130} height={446} rx={18} fill="#A98A5F" />
          <rect x={bedX + 7} y={31} width={116} height={432} rx={13} fill="#BD9F75" />
          {Array.from({ length: 14 }, (_, row) => (
            <path
              key={row}
              d={`M${bedX + 16} ${50 + row * 30} q24 -6 49 0 t49 0`}
              fill="none"
              stroke="#A88A60"
              strokeWidth={4}
              strokeLinecap="round"
            />
          ))}
          <path d={`M${bedX + 65} 0 V452`} stroke="#3F4A44" strokeWidth={4} strokeLinecap="round" />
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
      <Tree x={18} y={52} scale={1.15} />
      <Tree x={24} y={132} scale={0.85} />
      <Tree x={14} y={318} />
      <Tree x={22} y={446} scale={1.25} />
      <Tree x={782} y={206} scale={1.1} />
      <Tree x={776} y={288} scale={0.8} />
      <Tree x={784} y={452} scale={1.2} />
      {/* Water tank feeding the drip lines */}
      <circle cx={776} cy={94} r={27} fill="#4E6A5C" fillOpacity={0.3} />
      <circle cx={773} cy={88} r={26} fill="#F4F7F2" />
      <circle cx={773} cy={88} r={19} fill="#8FC3D6" />
      <circle
        cx={FOCUS_PLANT.x}
        cy={FOCUS_PLANT.y}
        r={34}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={10}
      />
      <circle
        cx={FOCUS_PLANT.x}
        cy={FOCUS_PLANT.y}
        r={34}
        fill="none"
        stroke={FOCUS}
        strokeWidth={5}
      />
      <Callout x={FOCUS_PLANT.x} y={197} width={78} label="B2-5" />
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
        <pattern id="kw-rows" width={12} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
          <path d="M0 3 H12" stroke="#8DB573" strokeWidth={3} strokeOpacity={0.55} />
        </pattern>
        <pattern id="kw-rows-alt" width={12} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(-40)">
          <path d="M0 3 H12" stroke="#B9B765" strokeWidth={3} strokeOpacity={0.5} />
        </pattern>
      </defs>

      {/* Neighbouring land */}
      <rect width={STAGE_W} height={STAGE_H} fill="#D9E3CB" />
      <g fill="none" stroke="#C6D4B5" strokeWidth={3}>
        <path d="M-20 90 C60 60 90 20 80 -20 M-20 130 C90 96 130 40 122 -20 M-20 170 C60 150 90 120 110 90" />
        <path d="M820 380 C740 392 700 440 710 520 M820 340 C720 350 660 420 664 520 M820 424 C776 432 754 470 758 520" />
      </g>
      <path
        d="M-20 330 C40 330 70 306 104 292 M690 262 C730 250 770 262 820 246"
        fill="none"
        stroke="#B9D6DD"
        strokeWidth={18}
      />

      {/* Region */}
      <path d={REGION_PATH} fill="#7E9A68" fillOpacity={0.35} transform="translate(5 9)" />
      <path d={REGION_PATH} fill="#B4D19B" />
      <g clipPath="url(#kw-region)">
        <path d="M60 40 H330 C350 120 300 190 320 250 C240 270 150 220 60 240 Z" fill="#C8DFAE" />
        <path d="M60 40 H330 C350 120 300 190 320 250 C240 270 150 220 60 240 Z" fill="url(#kw-rows)" />
        <path d="M530 40 H740 V260 C660 256 600 262 560 250 C530 200 510 120 530 40 Z" fill="#DCDFA2" />
        <path d="M530 40 H740 V260 C660 256 600 262 560 250 C530 200 510 120 530 40 Z" fill="url(#kw-rows-alt)" />
        <path d="M340 480 C350 420 330 360 350 300 C420 306 480 296 540 304 C550 360 520 410 540 480 Z" fill="#D3E3AA" />
        <path d="M340 480 C350 420 330 360 350 300 C420 306 480 296 540 304 C550 360 520 410 540 480 Z" fill="url(#kw-rows)" />
        <path
          d="M60 306 C170 236 250 326 350 276 C450 226 540 330 740 252"
          fill="none"
          stroke="#8DBFD0"
          strokeWidth={20}
        />
        <path
          d="M60 306 C170 236 250 326 350 276 C450 226 540 330 740 252"
          fill="none"
          stroke="#B5DAE4"
          strokeWidth={8}
        />
        <path
          d="M330 40 C330 130 410 200 400 300 C394 370 350 400 356 470 M400 214 C500 160 600 180 740 120 M396 330 C300 360 220 350 130 380"
          fill="none"
          stroke="#FBF6E6"
          strokeWidth={9}
          strokeLinecap="round"
        />
      </g>
      <path d={REGION_PATH} fill="none" stroke="#FFFFFF" strokeWidth={6} />

      <Tree x={148} y={214} scale={0.62} />
      <Tree x={172} y={238} scale={0.5} />
      <Tree x={228} y={376} scale={0.6} />
      <Tree x={204} y={398} scale={0.48} />
      <Tree x={430} y={106} scale={0.62} />
      <Tree x={460} y={92} scale={0.5} />
      <Tree x={474} y={116} scale={0.44} />
      <Tree x={510} y={390} scale={0.55} />
      <Tree x={666} y={226} scale={0.5} />

      {/* The three neighbouring farms that need attention */}
      <ellipse
        cx={492}
        cy={230}
        rx={104}
        ry={76}
        fill={CHECK}
        fillOpacity={0.2}
        stroke={CHECK}
        strokeWidth={3}
        strokeDasharray="9 8"
      />
      {FARMS.map((farm) => (
        <g key={`${farm.x}-${farm.y}`} transform={`translate(${farm.x} ${farm.y})`}>
          <g transform="rotate(-8)">
            <rect x={-25} y={-17} width={50} height={34} rx={6} fill="#A98A5F" />
            <path d="M-19 -8 H19 M-19 0 H19 M-19 8 H19" stroke="#6E9C4E" strokeWidth={4} strokeLinecap="round" />
          </g>
          <circle
            r={farm.check ? 14 : 11}
            fill={farm.check ? CHECK : HEALTHY}
            stroke="#FFFFFF"
            strokeWidth={4}
          />
        </g>
      ))}
      <circle
        cx={FOCUS_FARM.x}
        cy={FOCUS_FARM.y}
        r={25}
        fill="none"
        stroke={FOCUS}
        strokeWidth={5}
      />
      <Callout x={492} y={320} width={262} label="3 kebun perlu dipantau" />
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
