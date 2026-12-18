import { TOMATO_DISEASE_CLASSES } from '@/types/domain';

interface MiniMapStation {
  index: number;
  x: number;
  z: number;
}

interface GardenMiniMapProps {
  farmerPos: { x: number; z: number; yaw: number };
  stations: MiniMapStation[];
  activeStationIdx: number | null;
  visitedStations: number[];
  onSelectStation: (index: number) => void;
}

/**
 * Minimalist top-down radar showing the central tomato bed, 6 clickable botanical stations,
 * and live moving farmer position + facing heading.
 */
export function GardenMiniMap({
  farmerPos,
  stations,
  activeStationIdx,
  visitedStations,
  onSelectStation,
}: GardenMiniMapProps) {
  // World coordinates x in [-4.5, 4.5], z in [-5.2, 5.2] -> SVG 100x110
  const mapX = (wx: number) => 50 + (wx / 4.5) * 44;
  const mapY = (wz: number) => 55 + (wz / 5.2) * 48;

  const fx = mapX(farmerPos.x);
  const fy = mapY(farmerPos.z);
  const deg = (-farmerPos.yaw * 180) / Math.PI + 180;

  return (
    <div className="rounded-[18px] border border-[#E6E8E3] bg-white/90 p-2 backdrop-blur-md shadow-[0_8px_24px_rgba(24,35,29,0.1)]">
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="text-[9px] font-semibold uppercase tracking-wider text-[#718078]">
          Radar Kebun
        </span>
        <span className="text-[9px] font-semibold text-[#174C38]">
          {visitedStations.length}/6
        </span>
      </div>

      <svg viewBox="0 0 100 110" className="h-24 w-22 sm:h-28 sm:w-24">
        {/* Outer greenhouse track */}
        <ellipse
          cx="50"
          cy="55"
          rx="34"
          ry="43"
          fill="#F6F7F4"
          stroke="#DCE1D7"
          strokeWidth="2"
        />

        {/* Central tomato raised bed */}
        <rect
          x="39"
          y="26"
          width="22"
          height="58"
          rx="4"
          fill="#174C38"
          fillOpacity="0.16"
          stroke="#174C38"
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />

        {/* 6 clickable botanical plant nodes */}
        {stations.map((st) => {
          const sx = mapX(st.x);
          const sy = mapY(st.z);
          const isActive = activeStationIdx === st.index;
          const isVisited = visitedStations.includes(st.index);
          const label = TOMATO_DISEASE_CLASSES[st.index] ?? '';
          return (
            <g
              key={st.index}
              onClick={() => onSelectStation(st.index)}
              className="cursor-pointer"
            >
              <title>{label}</title>
              <circle
                cx={sx}
                cy={sy}
                r={isActive ? 5.2 : 3.8}
                fill={isActive ? '#1D9A5C' : isVisited ? '#68B984' : '#9AA49D'}
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
            </g>
          );
        })}

        {/* Live Farmer Position + Heading Arrow */}
        <g transform={`translate(${fx}, ${fy}) rotate(${deg})`}>
          <polygon points="0,-6 4,4 -4,4" fill="#18231D" />
          <circle cx="0" cy="0" r="2.2" fill="#B8E986" />
        </g>
      </svg>
    </div>
  );
}
