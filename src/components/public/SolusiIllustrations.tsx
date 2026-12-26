import { cn } from '@/lib/utils';

const LEAFLET =
  'M0 0 C-12 -5 -21 -16 -18 -27 C-21 -34 -15 -44 -9 -48 C-6 -56 -2 -61 0 -65 C2 -61 6 -56 9 -48 C15 -44 21 -34 18 -27 C21 -16 12 -5 0 0 Z';

const LEAFLETS = [
  { y: -30, angle: -72, scale: 0.62 },
  { y: -30, angle: 72, scale: 0.62 },
  { y: -58, angle: -58, scale: 0.82 },
  { y: -58, angle: 58, scale: 0.82 },
  { y: -80, angle: 0, scale: 1 },
];

/** Compound tomato leaf growing up from (0,0); `sick` adds yellowing and ringed brown spots. */
function TomatoLeaf({
  x,
  y,
  angle,
  scale = 1,
  tone = 'mid',
  sick = false,
}: {
  x: number;
  y: number;
  angle: number;
  scale?: number;
  tone?: 'dark' | 'mid' | 'light';
  sick?: boolean;
}) {
  const fill = sick
    ? '#A9BC4E'
    : { dark: '#1F6E40', mid: '#33894F', light: '#58A968' }[tone];
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
      <path d="M0 0 V-84" stroke="#2B6B3C" strokeWidth={4} strokeLinecap="round" />
      {LEAFLETS.map((leaflet) => (
        <g
          key={`${leaflet.y}-${leaflet.angle}`}
          transform={`translate(0 ${leaflet.y}) rotate(${leaflet.angle}) scale(${leaflet.scale})`}
        >
          <path d={LEAFLET} fill={fill} />
          <path
            d="M0 0 V-52 M0 -16 L-10 -25 M0 -16 L10 -25 M0 -32 L-8 -40 M0 -32 L8 -40"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.32}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </g>
      ))}
      {sick &&
        [
          { cx: -5, cy: -112, r: 9 },
          { cx: 8, cy: -132, r: 6 },
          { cx: 30, cy: -76, r: 8 },
          { cx: -32, cy: -80, r: 7 },
          { cx: 20, cy: -36, r: 5 },
        ].map((spot) => (
          <g key={`${spot.cx}-${spot.cy}`}>
            <circle cx={spot.cx} cy={spot.cy} r={spot.r + 3} fill="#E2C84A" />
            <circle cx={spot.cx} cy={spot.cy} r={spot.r} fill="#7A4316" />
            <circle
              cx={spot.cx}
              cy={spot.cy}
              r={spot.r * 0.5}
              fill="none"
              stroke="#C58A4C"
              strokeWidth={1.6}
            />
          </g>
        ))}
    </g>
  );
}

function Tomato({ x, y, r, ripe = true }: { x: number; y: number; r: number; ripe?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill={ripe ? '#D9482F' : '#8DB85A'} />
      <ellipse cx={-r * 0.35} cy={-r * 0.3} rx={r * 0.22} ry={r * 0.32} fill="#FFFFFF" fillOpacity={0.35} />
      <path
        d={`M0 ${-r * 0.75} L${-r * 0.5} ${-r * 0.95} M0 ${-r * 0.75} L${r * 0.5} ${-r * 0.95} M0 ${-r * 0.75} L${-r * 0.3} ${-r * 0.4} M0 ${-r * 0.75} L${r * 0.3} ${-r * 0.4} M0 ${-r * 0.75} V${-r * 1.3}`}
        stroke="#2B6B3C"
        strokeWidth={r * 0.16}
        strokeLinecap="round"
      />
    </g>
  );
}

function Cloud({ x, y, scale = 1, fill }: { x: number; y: number; scale?: number; fill: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${scale})`}
      d="M-70 30 C-96 30 -100 -4 -70 -8 C-68 -38 -28 -48 -12 -26 C6 -50 48 -40 48 -10 C82 -14 88 30 56 30 Z"
      fill={fill}
    />
  );
}

function Callout({ x, y, width, label }: { x: number; y: number; width: number; label: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y={-21} width={width} height={42} rx={21} fill="#174C38" />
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

/** Opening illustration: one tomato plant with the two things PANENPULSE watches. */
export function PlantOverviewIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 680 600"
      role="img"
      aria-label="Tanaman tomat di bawah matahari dan awan. Satu daun yang berbercak ditandai Cek daun, dan awan ditandai Cek cuaca."
      className={className}
    >
      <rect width={680} height={600} fill="#D3E9EE" />
      <circle cx={560} cy={104} r={74} fill="#F8DF8E" fillOpacity={0.45} />
      <circle cx={560} cy={104} r={50} fill="#F5C54B" />
      <path d="M0 420 C120 350 230 390 350 366 C470 342 580 372 680 330 V600 H0 Z" fill="#BFDCB0" />
      <path d="M0 462 C140 420 280 448 420 424 C530 406 620 424 680 402 V600 H0 Z" fill="#A2CB8E" />
      <path d="M0 520 C150 500 530 500 680 520 V600 H0 Z" fill="#A98A5F" />
      <path
        d="M60 556 q40 -10 80 0 t80 0 M280 574 q40 -10 80 0 t80 0 M470 548 q40 -10 80 0 t80 0"
        fill="none"
        stroke="#8F7350"
        strokeWidth={6}
        strokeLinecap="round"
      />
      <g className="pp-scene-drift">
        <Cloud x={470} y={140} scale={1.15} fill="#FFFFFF" />
      </g>
      <g className="pp-scene-drift [animation-delay:-4s]">
        <Cloud x={96} y={92} scale={0.8} fill="#EDF6F7" />
      </g>

      {/* Stake, stem, foliage */}
      <path d="M318 70 V530" stroke="#C9A877" strokeWidth={12} strokeLinecap="round" />
      <ellipse cx={312} cy={526} rx={96} ry={16} fill="#8F7350" />
      <TomatoLeaf x={300} y={430} angle={-104} scale={1.25} tone="dark" />
      <TomatoLeaf x={306} y={250} angle={74} scale={1.2} tone="dark" />
      <TomatoLeaf x={300} y={190} angle={-34} scale={1.05} tone="dark" />
      <path
        d="M306 526 C288 450 328 400 306 330 C288 270 322 220 304 140"
        fill="none"
        stroke="#3C8248"
        strokeWidth={14}
        strokeLinecap="round"
      />
      <path
        d="M308 344 C262 350 244 366 236 384 M300 262 C352 270 366 290 372 306"
        fill="none"
        stroke="#3C8248"
        strokeWidth={7}
        strokeLinecap="round"
      />
      <TomatoLeaf x={304} y={300} angle={-72} scale={1.35} tone="mid" />
      <TomatoLeaf x={304} y={150} angle={8} scale={0.9} tone="light" />
      <TomatoLeaf x={302} y={176} angle={56} scale={0.95} tone="light" />
      <Tomato x={222} y={416} r={30} />
      <Tomato x={262} y={440} r={26} />
      <Tomato x={366} y={334} r={24} />
      <Tomato x={398} y={312} r={17} ripe={false} />
      <TomatoLeaf x={312} y={420} angle={88} scale={1.45} sick />

      {/* Scan bracket around the spotted leaf */}
      <g fill="none" stroke="#174C38" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round">
        <path d="M352 372 V346 H378 M512 346 H538 V372 M538 462 V488 H512 M378 488 H352 V462" />
      </g>
      <Callout x={445} y={526} width={136} label="Cek daun" />
      <Callout x={574} y={216} width={148} label="Cek cuaca" />
    </svg>
  );
}

const BUSH_LEAVES = [
  { y: -10, angle: -98, scale: 0.6, fill: '#1F6E40' },
  { y: -10, angle: 98, scale: 0.6, fill: '#1F6E40' },
  { y: -32, angle: -80, scale: 0.62, fill: '#236F42' },
  { y: -32, angle: 80, scale: 0.62, fill: '#236F42' },
  { y: -22, angle: -52, scale: 0.6, fill: '#33894F' },
  { y: -22, angle: 52, scale: 0.6, fill: '#33894F' },
  { y: -56, angle: -70, scale: 0.52, fill: '#2C7F4B' },
  { y: -56, angle: 70, scale: 0.52, fill: '#2C7F4B' },
  { y: -52, angle: -34, scale: 0.52, fill: '#46A060' },
  { y: -52, angle: 34, scale: 0.52, fill: '#46A060' },
  { y: -74, angle: 0, scale: 0.46, fill: '#5BAE6C' },
];

/** Staked tomato plant used in the field rows of the weather scene. */
function Bush({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx={0} cy={8} rx={36} ry={7} fill="#6F5636" fillOpacity={0.4} />
      <path d="M0 8 V-116" stroke="#D2B584" strokeWidth={5} strokeLinecap="round" />
      <path d="M2 8 C-5 -24 7 -48 0 -78" fill="none" stroke="#3C8248" strokeWidth={6} />
      {BUSH_LEAVES.map((leaf) => (
        <path
          key={`${leaf.y}-${leaf.angle}`}
          d={LEAFLET}
          fill={leaf.fill}
          transform={`translate(0 ${leaf.y}) rotate(${leaf.angle}) scale(${leaf.scale})`}
        />
      ))}
      <circle cx={-13} cy={-14} r={7.5} fill="#D9482F" />
      <circle cx={-2} cy={-9} r={6.5} fill="#D9482F" />
      <circle cx={12} cy={-40} r={6.5} fill="#E8773E" />
    </g>
  );
}

export type SceneWeather = 'cerah' | 'lembap' | 'hujan';

const SKY: Record<SceneWeather, string> = {
  cerah: '#C6E5F0',
  lembap: '#D3DFDC',
  hujan: '#93ABB3',
};

const RAIN = Array.from({ length: 54 }, (_, i) => ({
  x: (i * 197) % 1260,
  y: (i * 83) % 340,
}));

/**
 * Garden landscape whose sky follows the chosen weather. The left third stays calm because the
 * control card sits on top of it on wide screens.
 */
export function WeatherGardenScene({
  weather,
  className,
}: {
  weather: SceneWeather;
  className?: string;
}) {
  const layer = 'transition-opacity duration-700';
  return (
    <svg
      viewBox="0 0 1200 600"
      preserveAspectRatio="xMaxYMax slice"
      role="img"
      aria-label={`Ilustrasi kebun tomat saat cuaca ${weather}`}
      className={className}
    >
      <rect
        width={1200}
        height={600}
        style={{ fill: SKY[weather] }}
        className="transition-[fill] duration-700"
      />
      <g className={cn(layer, weather === 'cerah' ? 'opacity-100' : 'opacity-0')}>
        <circle cx={980} cy={118} r={92} fill="#FBE7A3" fillOpacity={0.5} />
        <circle cx={980} cy={118} r={60} fill="#F5C54B" />
      </g>
      <g className={cn(layer, weather === 'hujan' ? 'opacity-0' : 'opacity-100')}>
        <g className="pp-scene-drift">
          <Cloud x={680} y={96} scale={0.85} fill="#FFFFFF" />
        </g>
      </g>
      <g className={cn(layer, weather === 'lembap' ? 'opacity-100' : 'opacity-0')}>
        <g className="pp-scene-drift [animation-delay:-3s]">
          <Cloud x={990} y={120} scale={1.9} fill="#F1F5F4" />
          <Cloud x={800} y={84} scale={1.4} fill="#E2EAE8" />
        </g>
      </g>
      <g className={cn(layer, weather === 'hujan' ? 'opacity-100' : 'opacity-0')}>
        <Cloud x={1080} y={86} scale={2} fill="#5F7882" />
        <Cloud x={850} y={70} scale={2.2} fill="#6C858E" />
        <Cloud x={600} y={64} scale={1.9} fill="#5F7882" />
        <Cloud x={330} y={54} scale={1.8} fill="#6C858E" />
      </g>

      <path d="M0 330 C180 250 330 300 520 262 C720 222 900 296 1200 226 V600 H0 Z" fill="#B5D6AE" />
      <path d="M0 384 C240 320 460 364 700 326 C900 296 1060 340 1200 312 V600 H0 Z" fill="#97C488" />

      {/* Greenhouse */}
      <g transform="translate(1010 236)">
        <path d="M0 130 V52 C0 4 130 4 130 52 V130 Z" fill="#EAF5F3" fillOpacity={0.9} />
        <path
          d="M0 130 V52 C0 4 130 4 130 52 V130 M43 130 V22 M87 130 V22 M0 76 H130"
          fill="none"
          stroke="#7FA79A"
          strokeWidth={5}
        />
        <path d="M-8 130 H138" stroke="#5F8879" strokeWidth={7} strokeLinecap="round" />
      </g>

      {/* Field rows */}
      <path d="M0 404 C320 376 820 384 1200 372 V600 H0 Z" fill="#C2A277" />
      <path d="M0 440 C320 416 820 420 1200 410" fill="none" stroke="#A3835A" strokeWidth={18} />
      <path d="M0 520 C320 500 820 504 1200 494" fill="none" stroke="#A3835A" strokeWidth={28} />
      {Array.from({ length: 13 }, (_, i) => (
        <Bush key={`back-${i}`} x={30 + i * 96} y={434 - i * 1.8} scale={0.66} />
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <Bush key={`front-${i}`} x={60 + i * 140} y={518 - i * 2.4} scale={1.12} />
      ))}
      <path d="M0 578 C300 552 860 560 1200 544 V600 H0 Z" fill="#7FB171" />

      {/* Humid air */}
      <g className={cn(layer, weather === 'cerah' ? 'opacity-0' : 'opacity-100')} fill="#FFFFFF">
        <rect x={420} y={330} width={620} height={26} rx={13} fillOpacity={0.4} />
        <rect x={620} y={372} width={680} height={30} rx={15} fillOpacity={0.34} />
        <rect x={380} y={456} width={520} height={26} rx={13} fillOpacity={0.3} />
      </g>

      <g className={cn(layer, weather === 'hujan' ? 'opacity-100' : 'opacity-0')}>
        <g className="pp-scene-rain" stroke="#EAF4F7" strokeWidth={4} strokeLinecap="round">
          {[-340, 0, 340].map((offset) =>
            RAIN.map((drop, i) => (
              <path
                key={`${offset}-${i}`}
                d={`M${drop.x} ${drop.y + offset} l-7 26`}
                strokeOpacity={0.65}
              />
            ))
          )}
        </g>
      </g>
    </svg>
  );
}

/** Three thumbnails for the leaf-check steps. */
export function LeafStepIllustration({ step }: { step: 0 | 1 | 2 }) {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="h-20 w-20 shrink-0 rounded-[20px] sm:h-24 sm:w-24"
    >
      {step === 0 && (
        <>
          <rect width={120} height={120} fill="#CFE2BA" />
          <TomatoLeaf x={22} y={122} angle={26} scale={0.78} tone="mid" />
          <rect x={48} y={24} width={48} height={80} rx={10} fill="#0F2418" />
          <rect x={53} y={31} width={38} height={62} rx={4} fill="#EAF3E3" />
          <g transform="translate(72 88) scale(0.72)">
            <path d={LEAFLET} fill="#33894F" />
            <path d="M0 0 V-52" stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={2} />
          </g>
          <circle cx={72} cy={98.5} r={2.6} fill="#B8E986" />
        </>
      )}
      {step === 1 && (
        <>
          <rect width={120} height={120} fill="#F3E3B8" />
          <g transform="translate(46 122) rotate(8) scale(1.75)">
            <path d={LEAFLET} fill="#8FB04B" />
            <path d="M0 0 V-52" stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={1.4} />
          </g>
          <circle cx={36} cy={84} r={6} fill="#7A4316" />
          <path d="M88 88 L104 104" stroke="#174C38" strokeWidth={10} strokeLinecap="round" />
          <circle cx={68} cy={62} r={29} fill="#A9BC4E" stroke="#174C38" strokeWidth={7} />
          <circle cx={68} cy={62} r={15} fill="#E2C84A" />
          <circle cx={68} cy={62} r={12} fill="#7A4316" />
          <circle cx={68} cy={62} r={6.5} fill="none" stroke="#C58A4C" strokeWidth={2.4} />
        </>
      )}
      {step === 2 && (
        <>
          <rect width={120} height={120} fill="#E6DABD" />
          {[14, 68].map((x) => (
            <g key={x}>
              <rect x={x} y={12} width={38} height={96} rx={9} fill="#A98A5F" />
              {[30, 60, 90].map((y) => (
                <g key={y}>
                  <circle cx={x + 19} cy={y} r={11} fill="#1F6E40" />
                  <circle cx={x + 19} cy={y} r={6} fill="#58A968" />
                </g>
              ))}
            </g>
          ))}
          <circle cx={87} cy={60} r={11} fill="#E08A1E" />
          <path
            d="M87 58 C74 42 70 36 70 28 A17 17 0 0 1 104 28 C104 36 100 42 87 58 Z"
            fill="#174C38"
          />
          <circle cx={87} cy={28} r={6.5} fill="#B8E986" />
        </>
      )}
    </svg>
  );
}

/** Banner illustrations for the three weather explanations. */
export function WeatherPointIllustration({ point }: { point: 0 | 1 | 2 }) {
  return (
    <svg viewBox="0 0 400 210" aria-hidden="true" className="h-auto w-full rounded-[24px]">
      {point === 0 && (
        <>
          {/* Current sky on the left, forecast hours on the right */}
          <rect width={400} height={210} fill="#C6E5F0" />
          <rect x={190} width={210} height={210} fill="#DCE6E2" />
          <circle cx={94} cy={74} r={46} fill="#FBE7A3" fillOpacity={0.55} />
          <circle cx={94} cy={74} r={30} fill="#F5C54B" />
          <path d="M0 166 C60 136 120 150 190 140 V210 H0 Z" fill="#97C488" />
          <Bush x={52} y={186} scale={0.6} />
          <Bush x={134} y={184} scale={0.6} />
          <path d="M190 0 V210" stroke="#FFFFFF" strokeWidth={6} />
          {[
            { x: 214, h: 58, rain: false },
            { x: 272, h: 84, rain: true },
            { x: 330, h: 112, rain: true },
          ].map((slot) => (
            <g key={slot.x}>
              <rect x={slot.x} y={186 - slot.h} width={46} height={slot.h} rx={12} fill="#6FA9BC" />
              <Cloud x={slot.x + 27} y={164 - slot.h} scale={0.3} fill="#5F7882" />
              {slot.rain && (
                <path
                  d={`M${slot.x + 14} ${200 - slot.h} v10 M${slot.x + 24} ${204 - slot.h} v10 M${slot.x + 34} ${200 - slot.h} v10`}
                  stroke="#E6F2F5"
                  strokeWidth={4}
                  strokeLinecap="round"
                />
              )}
            </g>
          ))}
        </>
      )}
      {point === 1 && (
        <>
          {/* Temperature and humidity feeding one gauge */}
          <rect width={400} height={210} fill="#F3E3B8" />
          <rect x={52} y={34} width={34} height={112} rx={17} fill="#FFFFFF" />
          <circle cx={69} cy={152} r={27} fill="#FFFFFF" />
          <circle cx={69} cy={152} r={18} fill="#D9482F" />
          <path d="M69 150 V78" stroke="#D9482F" strokeWidth={13} strokeLinecap="round" />
          <path d="M98 58 h12 M98 80 h12 M98 102 h12" stroke="#B59A55" strokeWidth={5} strokeLinecap="round" />
          <path d="M158 44 C184 82 198 100 198 122 A40 40 0 0 1 118 122 C118 100 132 82 158 44 Z" fill="#5B9DB4" />
          <path d="M134 124 A24 24 0 0 0 156 147" fill="none" stroke="#CDE7EF" strokeWidth={7} strokeLinecap="round" />
          <g fill="none" strokeWidth={22}>
            <path d="M236 150 A66 66 0 0 1 266.6 94" stroke="#2C8B52" strokeLinecap="round" />
            <path d="M273 90.5 A66 66 0 0 1 331 90.5" stroke="#E08A1E" />
            <path d="M337.4 94 A66 66 0 0 1 368 150" stroke="#C9402F" strokeLinecap="round" />
          </g>
          <path d="M302 150 L326 112" stroke="#174C38" strokeWidth={9} strokeLinecap="round" />
          <circle cx={302} cy={150} r={13} fill="#174C38" />
        </>
      )}
      {point === 2 && (
        <>
          {/* Two separate farms, each with its own marker and sky */}
          <rect width={400} height={210} fill="#B5D6AE" />
          <path d="M186 -10 C216 60 172 130 214 220" fill="none" stroke="#FBF6E6" strokeWidth={20} />
          {[
            { x: 26, y: 88 },
            { x: 244, y: 88 },
          ].map((farm) => (
            <g key={farm.x} transform={`translate(${farm.x} ${farm.y})`}>
              <rect width={130} height={100} rx={16} fill="#A98A5F" />
              {[24, 65, 106].map((cx) =>
                [28, 72].map((cy) => (
                  <g key={`${cx}-${cy}`}>
                    <circle cx={cx} cy={cy} r={14} fill="#1F6E40" />
                    <circle cx={cx} cy={cy} r={8} fill="#58A968" />
                  </g>
                ))
              )}
            </g>
          ))}
          {[91, 309].map((x) => (
            <g key={x}>
              <path
                d={`M${x} 104 C${x - 26} 74 ${x - 32} 62 ${x - 32} 46 A32 32 0 0 1 ${x + 32} 46 C${x + 32} 62 ${x + 26} 74 ${x} 104 Z`}
                fill="#174C38"
              />
              <circle cx={x} cy={46} r={22} fill="#F3F6F0" />
            </g>
          ))}
          <circle cx={91} cy={46} r={12} fill="#F5C54B" />
          <Cloud x={312} y={42} scale={0.21} fill="#5F7882" />
          <path
            d="M302 54 v6 M310 56 v6 M318 54 v6"
            stroke="#5B9DB4"
            strokeWidth={3}
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
