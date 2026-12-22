import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  TRUSS_FRUIT_LOCAL_OFFSETS,
  createSoilTexture,
  createWoodGrainTexture,
  createTomatoLeafletTexture,
  createCurvedTomatoLeafGeometry,
  createTomatoCalyxGeometry,
  createTomatoFlowerGeometry,
  createTomatoFruitGeometry,
  createTomatoTrussStemGeometry,
} from './buildFarmPlotEnvironment';
import {
  Wind,
  CloudRain,
  Play,
  Pause,
  Box,
  Grid2X2,
  Focus,
  RotateCcw,
  Footprints,
  Map,
  Layers3,
  Eye,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  ScanLine,
  Settings2,
  Sparkles,
  Sprout,
  Trash2,
  X,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { DiseaseLeafIllustration } from '@/components/ui/DiseaseLeafIllustration';
import { DISEASE_GUIDES } from '@/data/diseases';
import {
  MAX_BEDS,
  MAX_ROWS_PER_BED,
  MIN_BEDS,
  MIN_ROWS_PER_BED,
  TOMATO_VARIETIES,
  TOMATO_VARIETY_LIST,
  clampBeds,
  clampRowsPerBed,
  formatShortIdDate,
  getPlantPlacement,
  getPlotGridMetrics,
  getTodayIsoDate,
  offsetIsoDate,
  predictPlantPhenology,
  summarizeFarmPlot,
  type FarmPlotLayout,
  type PlantSlotData,
  type TomatoVarietyId,
} from '@/services/farmPlotStorage';
import {
  TOMATO_DISEASE_CLASSES,
  type TomatoDiseaseClass,
} from '@/types/domain';
import { cn } from '@/lib/utils';
import { createGardenWind } from './gardenWind';
import { buildDiorama } from './farmDiorama';
import { FarmRounds } from './FarmRounds';
import { useFarmRounds } from '@/hooks/useFarmRounds';
import { PlantPassport } from './PlantPassport';
import { remapBeds } from '@/services/farmRounds';
import './garden.css';
type GardenView = 'island' | 'top' | 'close';

interface FarmPlot3DVisualizerProps {
  farmName: string;
  farmLocation?: string;
  layout: FarmPlotLayout;
  initialSlotIndex?: number | null;
  onChangeLayout: (next: FarmPlotLayout) => void;
}

type SidePanelTab = 'slot' | 'setup' | 'round';

interface DiseaseVisualStyle {
  foliageHex: number;
  foliageTopHex: number;
  seedlingHex: number;
  ripeFruitHex: number;
  youngFruitHex: number;
  ringHex: number;
  pinHex: number;
  dotClass: string;
  badgeTone: BadgeTone;
}

const DISEASE_VISUALS: Record<TomatoDiseaseClass, DiseaseVisualStyle> = {
  Healthy: {
    foliageHex: 0x387e2d,
    foliageTopHex: 0x66a935,
    seedlingHex: 0x5cc968,
    ripeFruitHex: 0xed3520,
    youngFruitHex: 0x7bc244,
    ringHex: 0x269b68,
    pinHex: 0x269b68,
    dotClass: 'bg-[#1D9A5C]',
    badgeTone: 'healthy',
  },
  'Early Blight': {
    foliageHex: 0x9b822d,
    foliageTopHex: 0xc4a438,
    seedlingHex: 0xb8a443,
    ripeFruitHex: 0xc2682b,
    youngFruitHex: 0x8ea346,
    ringHex: 0xd97706,
    pinHex: 0xd97706,
    dotClass: 'bg-[#D97706]',
    badgeTone: 'warning',
  },
  'Late Blight': {
    foliageHex: 0x6b4735,
    foliageTopHex: 0x875a43,
    seedlingHex: 0x7d5d46,
    ripeFruitHex: 0x8a4236,
    youngFruitHex: 0x6c7345,
    ringHex: 0xdc2626,
    pinHex: 0xdc2626,
    dotClass: 'bg-[#DC2626]',
    badgeTone: 'danger',
  },
  'Bacterial Spot': {
    foliageHex: 0x8c682d,
    foliageTopHex: 0xb5873a,
    seedlingHex: 0xa8863e,
    ripeFruitHex: 0xb85828,
    youngFruitHex: 0x879c44,
    ringHex: 0xd97706,
    pinHex: 0xd97706,
    dotClass: 'bg-[#D97706]',
    badgeTone: 'warning',
  },
  'Leaf Mold': {
    foliageHex: 0x999535,
    foliageTopHex: 0xbdb746,
    seedlingHex: 0xb5b34c,
    ripeFruitHex: 0xba752c,
    youngFruitHex: 0x95ad49,
    ringHex: 0xd97706,
    pinHex: 0xd97706,
    dotClass: 'bg-[#D97706]',
    badgeTone: 'warning',
  },
  'Target Spot': {
    foliageHex: 0x854639,
    foliageTopHex: 0xa65848,
    seedlingHex: 0x96594a,
    ripeFruitHex: 0x9e3e36,
    youngFruitHex: 0x7a8048,
    ringHex: 0xdc2626,
    pinHex: 0xdc2626,
    dotClass: 'bg-[#DC2626]',
    badgeTone: 'danger',
  },
};

interface DynamicPlotLayers {
  bedCount: number;
  rowsPerBed: number;
  totalSlots: number;
  stakeInst: THREE.InstancedMesh;
  stemInst: THREE.InstancedMesh;
  branchInst: THREE.InstancedMesh;
  leafInst: THREE.InstancedMesh;
  trussStemInst: THREE.InstancedMesh;
  calyxInst: THREE.InstancedMesh;
  flowerInst: THREE.InstancedMesh;
  tomatoInst: THREE.InstancedMesh;
  ringInst: THREE.InstancedMesh;
  alertSprites: THREE.Sprite[];
  hitInst: THREE.InstancedMesh;
  placements: ReturnType<typeof getPlantPlacement>[];
}

type DiseasedClass = Exclude<TomatoDiseaseClass, 'Healthy'>;

const DISEASED_CLASSES: DiseasedClass[] = [
  'Early Blight',
  'Late Blight',
  'Bacterial Spot',
  'Leaf Mold',
  'Target Spot',
];

const BADGE_TILE_COLORS: Record<
  DiseasedClass,
  { bgTop: string; bgBottom: string; border: string }
> = {
  'Early Blight': { bgTop: '#FFFDF5', bgBottom: '#FBF0D4', border: '#D97706' },
  'Late Blight': { bgTop: '#FFF8F8', bgBottom: '#F7E2E2', border: '#DC2626' },
  'Bacterial Spot': {
    bgTop: '#FFFAF3',
    bgBottom: '#F8E9D4',
    border: '#D97706',
  },
  'Leaf Mold': { bgTop: '#FEFEF4', bgBottom: '#F3EED0', border: '#CA8A04' },
  'Target Spot': { bgTop: '#FFF9F6', bgBottom: '#F6E4DB', border: '#DC2626' },
};

/**
 * Generates a crisp 256x256 floating 3D badge texture matching DiseaseLeafIllustration
 * so every diseased plant in the 3D garden displays its exact botanical leaf icon.
 */
function createDiseaseBadgeSpriteTexture(
  disease: DiseasedClass
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    const palette = BADGE_TILE_COLORS[disease];
    const x = 20;
    const y = 20;
    const w = 216;
    const h = 216;
    const r = 52;

    // Rounded square tile path
    const drawRoundedRect = () => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    // Soft outer drop shadow + pastel tile fill
    ctx.save();
    ctx.shadowColor = 'rgba(20, 38, 28, 0.24)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    const bgGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    bgGrad.addColorStop(0, palette.bgTop);
    bgGrad.addColorStop(1, palette.bgBottom);
    drawRoundedRect();
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.restore();

    // Crisp colored border
    drawRoundedRect();
    ctx.lineWidth = 8;
    ctx.strokeStyle = palette.border;
    ctx.stroke();

    // Petiole stem
    ctx.strokeStyle = '#145338';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(52, 204);
    ctx.lineTo(74, 182);
    ctx.stroke();

    // Diagonal serrated tomato leaflet silhouette (matching DiseaseLeafIllustration)
    const drawLeafShape = () => {
      ctx.beginPath();
      ctx.moveTo(64, 192);
      ctx.bezierCurveTo(52, 166, 56, 134, 72, 114);
      ctx.lineTo(64, 102);
      ctx.bezierCurveTo(80, 82, 98, 70, 118, 66);
      ctx.lineTo(114, 54);
      ctx.bezierCurveTo(140, 46, 174, 42, 206, 44);
      ctx.bezierCurveTo(206, 78, 202, 112, 194, 140);
      ctx.lineTo(182, 136);
      ctx.bezierCurveTo(178, 156, 166, 174, 148, 190);
      ctx.lineTo(136, 182);
      ctx.bezierCurveTo(118, 198, 88, 202, 64, 192);
      ctx.closePath();
    };

    ctx.save();
    drawLeafShape();
    ctx.clip();

    const leafGrad = ctx.createLinearGradient(60, 196, 204, 48);
    leafGrad.addColorStop(0, '#5BD182');
    leafGrad.addColorStop(1, '#1D9A5C');
    ctx.fillStyle = leafGrad;
    ctx.fillRect(40, 36, 180, 180);

    // Midrib and lateral veins
    ctx.strokeStyle = 'rgba(220, 252, 231, 0.72)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(68, 188);
    ctx.lineTo(192, 62);
    ctx.moveTo(100, 156);
    ctx.lineTo(90, 120);
    ctx.moveTo(100, 156);
    ctx.lineTo(136, 166);
    ctx.moveTo(136, 120);
    ctx.lineTo(126, 86);
    ctx.moveTo(136, 120);
    ctx.lineTo(170, 130);
    ctx.stroke();

    // Disease-specific visual pathology
    if (disease === 'Early Blight') {
      [
        { cx: 112, cy: 138, r: 22 },
        { cx: 158, cy: 96, r: 19 },
      ].forEach((s) => {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.r + 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.r * 0.58, 0, Math.PI * 2);
        ctx.stroke();
      });
    } else if (disease === 'Late Blight') {
      ctx.fillStyle = 'rgba(24, 24, 27, 0.88)';
      ctx.beginPath();
      ctx.ellipse(174, 78, 42, 34, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = 4;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(166, 86, 36, Math.PI * 0.4, Math.PI * 1.15);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (disease === 'Bacterial Spot') {
      [
        [98, 148],
        [114, 134],
        [124, 152],
        [136, 118],
        [148, 132],
        [156, 102],
        [172, 114],
        [164, 84],
      ].forEach(([px, py]) => {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.78)';
        ctx.beginPath();
        ctx.arc(px!, py!, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.arc(px!, py!, 6, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (disease === 'Leaf Mold') {
      [
        { cx: 112, cy: 142, rx: 18, ry: 13 },
        { cx: 144, cy: 118, rx: 17, ry: 12 },
        { cx: 164, cy: 86, rx: 16, ry: 11 },
      ].forEach((p) => {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.88)';
        ctx.beginPath();
        ctx.ellipse(p.cx, p.cy, p.rx, p.ry, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(113, 113, 74, 0.75)';
        ctx.beginPath();
        ctx.ellipse(p.cx, p.cy, p.rx * 0.48, p.ry * 0.48, -0.4, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (disease === 'Target Spot') {
      [
        { cx: 108, cy: 148, r: 14 },
        { cx: 138, cy: 128, r: 15 },
        { cx: 164, cy: 96, r: 14 },
        { cx: 132, cy: 96, r: 12 },
      ].forEach((s) => {
        ctx.fillStyle = '#7C2D12';
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#C2410C';
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FED7AA';
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();

    // Leaf outline accent
    drawLeafShape();
    ctx.strokeStyle = '#145338';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function disposeGroupResources(target: THREE.Object3D) {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  target.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
    if (obj instanceof THREE.Mesh) {
      if (!geos.has(obj.geometry)) {
        geos.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mList = Array.isArray(obj.material) ? obj.material : [obj.material];
      mList.forEach((m) => {
        if (m && !mats.has(m)) {
          mats.add(m);
          m.dispose();
        }
      });
    }
  });
}

// [heightOffset, yawRad, pitchRad, rollRad, scale, minStageRank (0=seedling,1=veg,2=flower,3=fruit)]
const LEAF_NODES: ReadonlyArray<
  readonly [number, number, number, number, number, number]
> = [
  // Seedling cotyledons & early true leaflets (stageRank >= 0)
  [0.14, 0.2, 0.25, 0.12, 0.56, 0],
  [0.16, 2.3, 0.22, -0.14, 0.54, 0],
  [0.2, 4.4, 0.28, 0.1, 0.58, 0],
  // Lower whorl vegetative leaflets (stageRank >= 1)
  [0.26, 0.75, -0.12, 0.18, 0.96, 1],
  [0.29, 2.85, -0.15, -0.15, 0.98, 1],
  [0.32, 4.95, -0.1, 0.14, 0.94, 1],
  [0.37, 1.8, -0.04, -0.18, 1.02, 1],
  [0.41, 3.9, -0.06, 0.16, 1.0, 1],
  [0.45, 5.95, 0.02, -0.12, 0.96, 1],
  // Mid canopy compound leaves (stageRank >= 1 / 2)
  [0.52, 0.45, 0.06, 0.14, 1.06, 1],
  [0.56, 2.55, 0.04, -0.16, 1.04, 1],
  [0.62, 4.65, 0.08, 0.12, 0.98, 2],
  [0.68, 1.45, 0.12, -0.14, 0.92, 2],
  [0.74, 3.55, 0.16, 0.15, 0.88, 2],
  // Upper crown leaves unfurling during flowering & fruiting (stageRank >= 2 / 3)
  [0.82, 5.55, 0.22, -0.12, 0.82, 2],
  [0.88, 0.95, 0.26, 0.1, 0.76, 3],
  [0.94, 3.05, 0.3, -0.1, 0.68, 3],
  [1.0, 5.1, 0.36, 0.08, 0.6, 3],
];

// 4 lateral stem branches [heightY, yawRad, pitchUpRad, minStageRank]
const BRANCH_NODES: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.34, 0.75, 0.32, 1],
  [0.46, 3.9, 0.36, 1],
  [0.6, 2.35, 0.38, 2],
  [0.74, 5.25, 0.42, 2],
];

// 5 yellow star blossom positions [dx, dyFromGround, dz]
const FLOWER_OFFSETS: ReadonlyArray<readonly [number, number, number]> = [
  [0.14, 0.96, 0.1],
  [-0.13, 1.02, -0.09],
  [0.09, 1.09, -0.11],
  [-0.11, 0.92, 0.12],
  [0.04, 1.15, 0.06],
];

const STAGE_RANK = {
  seedling: 0,
  vegetative: 1,
  flowering: 2,
  fruiting: 3,
  harvest: 4,
} as const;

const REAL_LIFE_AGE_PRESETS = [
  { label: 'Bibit', days: 0 },
  { label: 'Vegetatif', days: 18 },
  { label: 'Berbunga', days: 28 },
  { label: 'Berbuah', days: 40 },
  { label: 'Siap Panen', days: 62 },
] as const;

function computeAgeDaysFromPlantedAt(
  plantedAt: string,
  todayIso: string
): number {
  const parseLocal = (iso: string) => {
    const parts = iso.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
      return null;
    }
    const d = new Date(parts[0]!, parts[1]! - 1, parts[2]!);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const pMs = parseLocal(plantedAt);
  const tMs = parseLocal(todayIso);
  if (pMs === null || tMs === null) return 0;
  const diff = Math.round((tMs - pMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, Math.min(180, diff));
}

function RealLifeAgeControl({
  ageDays,
  onChangeAgeDays,
  label = 'Sesuaikan Umur Asli di Kebun (HST)',
}: {
  ageDays: number;
  onChangeAgeDays: (days: number) => void;
  label?: string;
}) {
  const clampAge = (val: number) =>
    Math.max(0, Math.min(180, Math.round(Number.isFinite(val) ? val : 0)));

  return (
    <div className="rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#174C38]">
          {label}
        </span>
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            aria-label="Kurangi umur 1 hari"
            disabled={ageDays <= 0}
            onClick={() => onChangeAgeDays(clampAge(ageDays - 1))}
            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#DCE3D9] bg-white text-[#18231D] hover:bg-[#EFF2EC] disabled:opacity-35 cursor-pointer"
          >
            <Minus className="h-3 w-3" />
          </button>
          <input
            type="number"
            aria-label="Umur tanaman dalam hari (HST)"
            min={0}
            max={180}
            value={ageDays}
            onChange={(e) => onChangeAgeDays(clampAge(Number(e.target.value)))}
            className="h-6 w-12 rounded-lg border border-[#DCE3D9] bg-white px-1 text-center text-xs font-semibold text-[#18231D] tabular-nums focus:border-[#174C38] focus:outline-none"
          />
          <button
            type="button"
            aria-label="Tambah umur 1 hari"
            disabled={ageDays >= 180}
            onClick={() => onChangeAgeDays(clampAge(ageDays + 1))}
            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#DCE3D9] bg-white text-[#18231D] hover:bg-[#EFF2EC] disabled:opacity-35 cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
          <span className="text-[10px] font-medium text-[#5E6D64]">hr</span>
        </div>
      </div>

      <input
        type="range"
        aria-label="Geser umur tanaman asli di kebun"
        min={0}
        max={80}
        value={Math.min(80, ageDays)}
        onChange={(e) => onChangeAgeDays(clampAge(Number(e.target.value)))}
        className="w-full accent-[#174C38] cursor-pointer"
      />

      <div className="flex flex-wrap gap-1">
        {REAL_LIFE_AGE_PRESETS.map((preset) => {
          const active = ageDays === preset.days;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChangeAgeDays(preset.days)}
              className={cn(
                'rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer',
                active
                  ? 'border-[#174C38] bg-[#174C38] text-white'
                  : 'border-[#DCE3D9] bg-white text-[#5E6D64] hover:border-[#174C38]/50 hover:text-[#18231D]'
              )}
            >
              {preset.label} ({preset.days}h)
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FarmPlot3DVisualizer({
  farmName,
  layout: liveLayout,
  initialSlotIndex,
  onChangeLayout,
}: FarmPlot3DVisualizerProps) {
  const rounds = useFarmRounds(liveLayout);
  const layout = rounds.snapshot ?? liveLayout;
  const [previewDays, setPreviewDays] = useState<number>(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (previewDays >= 75) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(
      () => setPreviewDays((d) => Math.min(75, d + 1)),
      125
    );
    return () => clearTimeout(timer);
  }, [playing, previewDays]);
  const mountRef = useRef<HTMLDivElement>(null);

  const [selectedIndex, setSelectedIndex] = useState(() =>
    initialSlotIndex !== null &&
    initialSlotIndex !== undefined &&
    initialSlotIndex >= 0 &&
    initialSlotIndex <
      getPlotGridMetrics(layout.bedCount, layout.rowsPerBed).totalSlots
      ? initialSlotIndex
      : Number(Object.keys(layout.slots)[0] ?? 0)
  );
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [panelTab, setPanelTab] = useState<SidePanelTab>('slot');
  const [plantVariety, setPlantVariety] = useState<TomatoVarietyId>('servo');
  const [plantDate, setPlantDate] = useState<string>(() => getTodayIsoDate());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenInspectorOpen, setFullscreenInspectorOpen] = useState(false);
  const [fullscreenConfirmClear, setFullscreenConfirmClear] = useState(false);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const [clearAllConfirmOpen, setClearAllConfirmOpen] = useState(false);
  const [slotIndexToClear, setSlotIndexToClear] = useState<number | null>(null);

  const gridMetrics = useMemo(
    () => getPlotGridMetrics(layout.bedCount, layout.rowsPerBed),
    [layout.bedCount, layout.rowsPerBed]
  );

  const safeSelectedIndex = Math.min(
    selectedIndex,
    Math.max(0, gridMetrics.totalSlots - 1)
  );

  const summary = useMemo(
    () => summarizeFarmPlot(layout, previewDays),
    [layout, previewDays]
  );

  // Refs synced with React state for zero-rebuild 60fps interaction inside Three.js
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const selectedIdxRef = useRef(safeSelectedIndex);
  selectedIdxRef.current = safeSelectedIndex;
  const hoveredIdxRef = useRef<number | null>(hoveredIndex);
  hoveredIdxRef.current = hoveredIndex;
  const plantVarietyRef = useRef(plantVariety);
  plantVarietyRef.current = plantVariety;
  const plantDateRef = useRef(plantDate);
  plantDateRef.current = plantDate;
  const previewDaysRef = useRef(previewDays);
  previewDaysRef.current = rounds.snapshot
    ? Math.round((Date.parse(rounds.day) - Date.parse(rounds.today)) / 86400000)
    : previewDays;
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const onChangeRef = useRef(onChangeLayout);
  onChangeRef.current = onChangeLayout;

  const rebuildPlotRef = useRef<((beds: number, rows: number) => void) | null>(
    null
  );
  const syncVisualsRef = useRef<(() => void) | null>(null);
  const focusPlantRef = useRef<((idx: number) => void) | null>(null);
  const viewportStageRef = useRef<HTMLDivElement>(null);

  const selectedPlacement = useMemo(
    () =>
      getPlantPlacement(safeSelectedIndex, layout.bedCount, layout.rowsPerBed),
    [safeSelectedIndex, layout.bedCount, layout.rowsPerBed]
  );

  const selectedSlot: PlantSlotData | undefined =
    layout.slots[safeSelectedIndex];
  const selectedPhenology = useMemo(
    () =>
      selectedSlot ? predictPlantPhenology(selectedSlot, previewDays) : null,
    [selectedSlot, previewDays]
  );
  const selectedDisease: TomatoDiseaseClass =
    selectedSlot?.disease ?? 'Healthy';
  const selectedGuide = DISEASE_GUIDES[selectedDisease];

  const [view, setView] = useState<GardenView>('island');
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const [systemReduced, setSystemReduced] = useState(() =>
    document.documentElement.dataset.reduceMotion === 'true' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const animateAtmosphere = motionOverride ?? !systemReduced;
  const animateAtmosphereRef = useRef(animateAtmosphere);
  animateAtmosphereRef.current = animateAtmosphere;
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setSystemReduced(query.matches || document.documentElement.dataset.reduceMotion === 'true');
    const observer = new MutationObserver(sync);
    query.addEventListener('change', sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce-motion'] });
    return () => { query.removeEventListener('change', sync); observer.disconnect(); };
  }, []);
  useEffect(() => { wakeScene.current?.(); }, [animateAtmosphere]);
  const [rain, setRain] = useState(false);
  const rainRef = useRef(false);
  rainRef.current = rain;
  useEffect(() => { relight.current?.(eveningRef.current); wakeScene.current?.(); }, [rain]);
  const [evening, setEvening] = useState(false);
  const eveningRef = useRef(false);
  eveningRef.current = evening;
  const [schematic, setSchematic] = useState(false);
  const [gridError, setGridError] = useState('');

  const inspecting = panelTab === 'round';
  const markerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const planRef = useRef(rounds.plan);
  planRef.current = rounds.plan;
  const inspectingRef = useRef(inspecting);
  inspectingRef.current = inspecting;
  const changeCamera = useRef<
    ((v: GardenView, animate: boolean) => void) | null
  >(null);
  const [breeze, setBreeze] = useState(true);
  const windEnabled = useRef(true);
  windEnabled.current = breeze && !schematic;
  const wakeScene = useRef<(() => void) | null>(null);
  useEffect(() => { wakeScene.current?.(); }, [breeze, schematic]);
  const relight = useRef<((late: boolean) => void) | null>(null);
  const pick = (idx: number) => {
    setSelectedIndex(idx);
    if (view === 'close') focusPlantRef.current?.(idx);
  };
  const showView = (v: GardenView) => {
    setHoveredIndex(null);
    setSchematic(false);
    setView(v);
    viewRef.current = v;
    changeCamera.current?.(v, true);
  };
  const showTab = (tab: SidePanelTab) => {
    setPanelTab(tab);
    setPlaying(false);
    setPreviewDays(0);
    rounds.setHistoryDay('');
    if (window.innerWidth < 1024 && tab === 'round')
      requestAnimationFrame(() =>
        viewportStageRef.current?.scrollIntoView({
          block: 'start',
          behavior: 'instant',
        })
      );
    if (tab === 'round') {
      setSelectedIndex(rounds.plan.route[0]?.index ?? safeSelectedIndex);
      if (!schematic && !webglUnsupported) showView('top');
    } else if (inspecting && !schematic && !webglUnsupported)
      showView('island');
  };

  const updateGridDimensions = useCallback(
    (nextBeds: number, nextRows: number) => {
      const b = clampBeds(nextBeds);
      const r = clampRowsPerBed(nextRows);
      if (
        b === layoutRef.current.bedCount &&
        r === layoutRef.current.rowsPerBed
      ) {
        return;
      }
      const nextSlots = remapBeds(layoutRef.current, b, r);
      if (!nextSlots) {
        setGridError(
          'Masih ada tanaman di area itu. Pindahkan atau cabut dulu sebelum mengecilkan denah.'
        );
        return;
      }
      setGridError('');
      const old = layoutRef.current;
      const p = getPlantPlacement(
        selectedIdxRef.current,
        old.bedCount,
        old.rowsPerBed
      );
      setSelectedIndex(
        Math.min(b - 1, p.bedIndex) * r * 2 + Math.min(r * 2 - 1, p.slotInBed)
      );
      onChangeRef.current({
        ...layoutRef.current,
        bedCount: b,
        rowsPerBed: r,
        slots: nextSlots,
        updatedAt: new Date().toISOString(),
      });
    },
    []
  );

  const plantAtSlot = useCallback(
    (
      index: number,
      variety: TomatoVarietyId = plantVarietyRef.current,
      plantedAt: string = plantDateRef.current
    ) => {
      const current = layoutRef.current;
      const existing = current.slots[index];
      const nextSlots: Record<number, PlantSlotData> = {
        ...current.slots,
        [index]: {
          cycleId: new Date().toISOString(),
          plantedAt: plantedAt || getTodayIsoDate(),
          variety,
          disease: existing?.disease ?? 'Healthy',
          note: existing?.note,
          updatedAt: new Date().toISOString(),
        },
      };
      onChangeRef.current({
        ...current,
        slots: nextSlots,
        updatedAt: new Date().toISOString(),
      });
    },
    []
  );

  const updateSlotPatch = useCallback(
    (index: number, patch: Partial<PlantSlotData>) => {
      const current = layoutRef.current;
      const existing = current.slots[index];
      if (!existing) return;
      const nextSlots: Record<number, PlantSlotData> = {
        ...current.slots,
        [index]: {
          ...existing,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      };
      onChangeRef.current({
        ...current,
        slots: nextSlots,
        updatedAt: new Date().toISOString(),
      });
    },
    []
  );

  const clearSlot = useCallback((index: number) => {
    const current = layoutRef.current;
    if (!current.slots[index]) return;
    const nextSlots = { ...current.slots };
    delete nextSlots[index];
    onChangeRef.current({
      ...current,
      slots: nextSlots,
      updatedAt: new Date().toISOString(),
    });
  }, []);

  const plantAllEmptySlots = useCallback(() => {
    const current = layoutRef.current;
    const { totalSlots } = getPlotGridMetrics(
      current.bedCount,
      current.rowsPerBed
    );
    const nextSlots = { ...current.slots };
    const nowIso = new Date().toISOString();
    let changed = false;
    for (let i = 0; i < totalSlots; i++) {
      if (!nextSlots[i]) {
        nextSlots[i] = {
          cycleId: nowIso,
          plantedAt: plantDateRef.current || getTodayIsoDate(),
          variety: plantVarietyRef.current,
          disease: 'Healthy',
          updatedAt: nowIso,
        };
        changed = true;
      }
    }
    if (!changed) return;
    onChangeRef.current({
      ...current,
      slots: nextSlots,
      updatedAt: nowIso,
    });
  }, []);

  const applyAgeToAllPlantedSlots = useCallback((nextPlantedAt: string) => {
    const current = layoutRef.current;
    const entries = Object.entries(current.slots);
    if (entries.length === 0) return;
    const nowIso = new Date().toISOString();
    const nextSlots: Record<number, PlantSlotData> = {};
    for (const [k, s] of entries) {
      nextSlots[Number(k)] = {
        ...s,
        plantedAt: nextPlantedAt,
        updatedAt: nowIso,
      };
    }
    onChangeRef.current({
      ...current,
      slots: nextSlots,
      updatedAt: nowIso,
    });
  }, []);

  const clearEntirePlot = useCallback(() => {
    onChangeRef.current({
      ...layoutRef.current,
      slots: {},
      updatedAt: new Date().toISOString(),
    });
  }, []);

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnsupported(true);
      return;
    }

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isMobile ? 1.1 : 1.4)
    );
    renderer.setSize(
      container.clientWidth,
      Math.max(1, container.clientHeight),
      false
    );
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.36;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      130
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.2;
    controls.maxDistance = 34;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;

    const hemiLight = new THREE.HemisphereLight(0xf3faf5, 0x4f6d44, 1.08);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4de, 1.5);
    sunLight.position.set(9, 15, 8);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 42;
    sunLight.shadow.camera.left = -12;
    sunLight.shadow.camera.right = 12;
    sunLight.shadow.camera.top = 12;
    sunLight.shadow.camera.bottom = -12;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const outerBackdrop = {
      woodTex: createWoodGrainTexture(),
      soilTex: createSoilTexture(),
      leafletTex: createTomatoLeafletTexture(),
    };
    const fill = new THREE.DirectionalLight(0xfff8dc, 0.85);
    fill.position.set(4, 6, 6);
    scene.add(fill);
    sunLight.position.set(-5, 10, -4);
    sunLight.shadow.normalBias = 0.018;
    hemiLight.intensity = 1.42;
    sunLight.intensity = 2.12;
    controls.enablePan = false;
    controls.maxDistance = 90;
    controls.maxPolarAngle = 1.43;
    const motionOff = () => !animateAtmosphereRef.current;
    relight.current = (late) => {
      sunLight.position.set(-6, late ? 4 : 10, -4);
      sunLight.color.setHex(rainRef.current ? 0xc9ddec : late ? 0xff9b46 : 0xfff4de);
      sunLight.intensity = rainRef.current ? 0.7 : 2.12;
      hemiLight.color.setHex(late ? 0xffdce6 : 0xf3faf5);
      hemiLight.intensity = rainRef.current ? 1.1 : late ? 1.18 : 1.42;
      fill.color.setHex(late ? 0xb0beff : 0xfff8dc);
      invalidate();
    };

    // Pre-build 5 crisp DiseaseLeafIllustration billboard sprite materials
    const diseaseSpriteMats = Object.fromEntries(
      DISEASED_CLASSES.map((cls) => [
        cls,
        new THREE.SpriteMaterial({
          map: createDiseaseBadgeSpriteTexture(cls),
          transparent: true,
          depthTest: true,
          depthWrite: false,
        }),
      ])
    ) as Record<DiseasedClass, THREE.SpriteMaterial>;

    const wind = createGardenWind();

    const rainPositions = new Float32Array(600*6);
    const rainGeometry = new THREE.BufferGeometry();
    rainGeometry.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
    const rainMaterial = new THREE.LineBasicMaterial({color:0xe3f4ff,transparent:true,opacity:.85});
    const rainLines = new THREE.LineSegments(rainGeometry,rainMaterial);
    rainLines.frustumCulled=false;

    scene.add(rainLines);
    const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(.45,20,12),new THREE.MeshBasicMaterial({color:0xffdb72, depthTest:false, depthWrite:false}));
    // Camera-relative atmosphere remains visible when orbiting or on narrow screens.
    const solar = new THREE.Group();
    solar.add(sunOrb);
    const sunRays = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const angle = i / 12 * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.BoxGeometry(.045, .23, .025), sunOrb.material);
      ray.position.set(Math.cos(angle) * .66, Math.sin(angle) * .66, 0);
      ray.rotation.z = angle - Math.PI / 2;
      sunRays.add(ray);
    }
    solar.add(sunRays);
    solar.traverse((object) => { object.renderOrder = 1000; });
    camera.add(solar);
    scene.add(camera);
    const cloud = new THREE.Group();
    for(let i=0;i<4;i++){
      const puff=new THREE.Mesh(new THREE.SphereGeometry(.4,12,8),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}));
      puff.position.set(i*.45,Math.sin(i)*.13,0);puff.scale.set(1.2,.7,.8);cloud.add(puff);
    }
    cloud.position.set(2,3,-4);scene.add(cloud);
    const plotGroup = new THREE.Group();
    scene.add(plotGroup);

    let activeLayers: DynamicPlotLayers | null = null;
    const dummy = new THREE.Object3D();
    const colorTmp = new THREE.Color();

    let flying = false;
    const destination = new THREE.Vector3();
    const look = new THREE.Vector3();
    function frame(
      v: GardenView,
      animate: boolean,
      index = selectedIdxRef.current
    ) {
      if (!activeLayers) return;
      const { bedCount, rowsPerBed, placements } = activeLayers;
      const p = placements[index] ?? placements[0]!;
      const top = v === 'top';
      if (v === 'close') {
        look.set(p.x, layoutRef.current.slots[p.index] ? 0.85 : 0.38, p.z);
        destination
          .set(1, 1.15, 2)
          .normalize()
          .multiplyScalar(Math.max(2.55, 1.65 / camera.aspect))
          .add(look);
      } else {
        look.set(0, top ? 0 : 0.01, 0);
        const dir = top
          ? new THREE.Vector3(0, 1, 0.001)
          : new THREE.Vector3(0.62, 0.91, 1);
        dir.normalize();
        const right = new THREE.Vector3()
          .crossVectors(camera.up, dir)
          .normalize();
        const up = new THREE.Vector3().crossVectors(dir, right);
        const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const xMax = (bedCount - 1) * 1.2 + 1.7,
          zMax = rowsPerBed * 0.46 + 1.3;
        let distance = 0;
        for (const x of [-xMax, xMax])
          for (const z of [-zMax, zMax])
            for (const y of [-0.6, 1.45]) {
              const corner = new THREE.Vector3(x, y, z).sub(look);
              const size = Math.max(
                Math.abs(corner.dot(right)) / camera.aspect,
                Math.abs(corner.dot(up))
              );
              distance = Math.max(
                distance,
                corner.dot(dir) + (size / tangent) * 1.06
              );
            }
        destination
          .copy(dir)
          .multiplyScalar(
            distance * (top ? 1.05 : camera.aspect > 1.25 ? 0.923 : 1)
          )
          .add(look);
      }
      flying = animate && !motionOff();
      if (!flying) {
        camera.position.copy(destination);
        controls.target.copy(look);
        controls.update();
      }
      invalidate();
    }
    changeCamera.current = frame;
    const markerPoint = new THREE.Vector3();
    function positionMarkers() {
      if (!activeLayers || !markerRef.current) return;
      const w = container!.clientWidth,
        h = container!.clientHeight;
      for (const child of markerRef.current.children) {
        const el = child as HTMLElement;
        const p = activeLayers.placements[Number(el.dataset.index)];
        if (!p) continue;
        const y =
          viewRef.current === 'top'
            ? 0.39
            : layoutRef.current.slots[p.index]
              ? 1.55
              : 0.39;
        markerPoint.set(p.x, y, p.z).project(camera);
        const x = ((1 + markerPoint.x) * w) / 2,
          screenY = ((1 - markerPoint.y) * h) / 2;
        el.style.visibility =
          Math.abs(markerPoint.z) > 1 ||
          x < 0 ||
          x > w ||
          screenY < 0 ||
          screenY > h
            ? 'hidden'
            : 'visible';
        el.style.transform =
          'translate(' +
          x +
          'px,' +
          Math.max(89, screenY) +
          'px) translate(-50%,-100%)';
      }
    }

    const syncSlotVisuals = () => {
      if (!activeLayers) return;
      const {
        totalSlots,
        stakeInst,
        stemInst,
        branchInst,
        leafInst,
        trussStemInst,
        calyxInst,
        flowerInst,
        tomatoInst,
        ringInst,
        alertSprites,
        hitInst,
        placements,
      } = activeLayers;

      const slotsMap = layoutRef.current.slots;
      const selIdx = selectedIdxRef.current;
      const hovIdx = hoveredIdxRef.current;
      const offsetDays = previewDaysRef.current;

      for (let i = 0; i < totalSlots; i++) {
        const p = placements[i]!;
        const slot = slotsMap[i];
        const isSelected = i === selIdx;
        const isHovered = i === hovIdx && !isSelected;

        if (!slot) {
          // EMPTY PLANTING HOLE: hide all botanical parts, show earthy/selected ground ring
          dummy.position.set(p.x, 0, p.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          stakeInst.setMatrixAt(i, dummy.matrix);
          stemInst.setMatrixAt(i, dummy.matrix);
          alertSprites[i]!.visible = false;

          for (let b = 0; b < 4; b++) {
            branchInst.setMatrixAt(i * 4 + b, dummy.matrix);
          }
          for (let l = 0; l < 18; l++) {
            leafInst.setMatrixAt(i * 18 + l, dummy.matrix);
          }
          for (let tr = 0; tr < 2; tr++) {
            trussStemInst.setMatrixAt(i * 2 + tr, dummy.matrix);
          }
          for (let f = 0; f < 5; f++) {
            flowerInst.setMatrixAt(i * 5 + f, dummy.matrix);
          }
          for (let t = 0; t < 6; t++) {
            tomatoInst.setMatrixAt(i * 6 + t, dummy.matrix);
            calyxInst.setMatrixAt(i * 6 + t, dummy.matrix);
          }

          colorTmp.setHex(
            isSelected ? 0xb8e986 : isHovered ? 0xeaffb7 : 0xa38f78
          );
          ringInst.setColorAt(i, colorTmp);
          dummy.position.set(p.x, 0.308, p.z);
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.scale.setScalar(isSelected ? 1.24 : isHovered ? 1.14 : 0.92);
          dummy.updateMatrix();
          ringInst.setMatrixAt(i, dummy.matrix);

          // Tight flat disc collider directly on the planting hole so oblique clicks never snag rear holes
          dummy.position.set(p.x, 0.315, p.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.3, 0.06, 0.3);
          dummy.updateMatrix();
          hitInst.setMatrixAt(i, dummy.matrix);
          continue;
        }

        const pred = predictPlantPhenology(slot, offsetDays);
        const stageRank = STAGE_RANK[pred.stage];
        const vis = DISEASE_VISUALS[slot.disease];
        const isDiseased = slot.disease !== 'Healthy';
        const plantYaw = (i * 1.97) % (Math.PI * 2);

        // Stage-dependent tight hit collider matching the visible plant silhouette
        const hitSpec: [number, number, number] =
          pred.stage === 'seedling'
            ? [0.26, 0.42, 0.5]
            : pred.stage === 'vegetative'
              ? [0.3, 0.78, 0.68]
              : [0.32, 1.08, 0.83];
        dummy.position.set(p.x, hitSpec[2], p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(hitSpec[0], hitSpec[1], hitSpec[0]);
        dummy.updateMatrix();
        hitInst.setMatrixAt(i, dummy.matrix);

        // Bamboo stake & main tomato stem
        const stakeScaleY = pred.stage === 'seedling' ? 0.55 : 1.0;
        const stemScaleY =
          pred.stage === 'seedling'
            ? 0.28
            : pred.stage === 'vegetative'
              ? 0.64
              : pred.stage === 'flowering'
                ? 0.88
                : 1.0;

        dummy.position.set(p.x - 0.045, 0.3 + 0.66 * stakeScaleY, p.z - 0.04);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, stakeScaleY, 1);
        dummy.updateMatrix();
        stakeInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 0.3 + 0.56 * stemScaleY, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, stemScaleY, 1);
        dummy.updateMatrix();
        stemInst.setMatrixAt(i, dummy.matrix);

        // 4 Lateral branches radiating toward main leaf whorls
        BRANCH_NODES.forEach(([by, bYaw, bPitch, minRank], bIdx) => {
          const slotIdx = i * 4 + bIdx;
          if (stageRank < minRank) {
            dummy.position.set(p.x, 0.3, p.z);
            dummy.scale.setScalar(0.0001);
            dummy.updateMatrix();
            branchInst.setMatrixAt(slotIdx, dummy.matrix);
            return;
          }
          const yaw = plantYaw + bYaw;
          const sc = stageRank === minRank ? 0.8 : 1.0;
          dummy.position.set(
            p.x + Math.cos(yaw) * 0.1 * sc,
            0.3 + by,
            p.z - Math.sin(yaw) * 0.1 * sc
          );
          dummy.rotation.set(0, yaw, -Math.PI / 2 + bPitch);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          branchInst.setMatrixAt(slotIdx, dummy.matrix);
        });

        // 18 Realistic serrated tomato leaflets unfurling progressively by stage
        LEAF_NODES.forEach(
          ([ly, lYaw, lPitch, lRoll, lScale, minRank], lIdx) => {
            const slotIdx = i * 18 + lIdx;
            if (stageRank < minRank) {
              dummy.position.set(p.x, 0.3, p.z);
              dummy.scale.setScalar(0.0001);
              dummy.updateMatrix();
              leafInst.setMatrixAt(slotIdx, dummy.matrix);
              return;
            }
            const yaw = plantYaw + lYaw;
            const stageBoost =
              stageRank >= 3 ? 1.06 : stageRank === 2 ? 0.98 : 0.92;
            const leafColorHex =
              pred.stage === 'seedling'
                ? vis.seedlingHex
                : ly >= 0.65
                  ? vis.foliageTopHex
                  : vis.foliageHex;
            colorTmp.setHex(leafColorHex);
            // Subtle organic brightness variance across leaflets
            colorTmp.offsetHSL(
              ((lIdx % 3) - 1) * 0.008,
              0,
              ((lIdx % 4) - 1.5) * 0.025
            );
            leafInst.setColorAt(slotIdx, colorTmp);

            dummy.position.set(
              p.x + Math.cos(yaw) * 0.02,
              0.3 + ly,
              p.z - Math.sin(yaw) * 0.02
            );
            dummy.rotation.set(lRoll + 1.01, yaw, lPitch, 'YZX');
            dummy.scale.setScalar(lScale * stageBoost);
            dummy.updateMatrix();
            leafInst.setMatrixAt(slotIdx, dummy.matrix);
          }
        );

        // 5 Five-petaled yellow tomato blossoms during flowering & fruiting
        const showFlowers =
          pred.stage === 'flowering' || pred.stage === 'fruiting';
        FLOWER_OFFSETS.forEach(([fx, fy, fz], fIdx) => {
          const rx = fx * Math.cos(plantYaw) + fz * Math.sin(plantYaw);
          const rz = -fx * Math.sin(plantYaw) + fz * Math.cos(plantYaw);
          dummy.position.set(p.x + rx, fy, p.z + rz);
          dummy.rotation.set(0.32, plantYaw + fIdx * 1.25, 0.24);
          dummy.scale.setScalar(showFlowers ? 1.0 : 0.0001);
          dummy.updateMatrix();
          flowerInst.setMatrixAt(i * 5 + fIdx, dummy.matrix);
        });

        // 2 Drooping fruit trusses x 3 hanging tomatoes + 5-point star calyx each
        const showFruits =
          pred.stage === 'fruiting' || pred.stage === 'harvest';
        const trussConfigs: ReadonlyArray<readonly [number, number]> = [
          [0.72, plantYaw + 0.5],
          [0.95, plantYaw + 3.55],
        ];
        const fruitScaleBase = pred.stage === 'fruiting' ? 1.22 : 1.62;

        trussConfigs.forEach(([trY, trYaw], trIdx) => {
          const trussSlot = i * 2 + trIdx;
          if (!showFruits) {
            dummy.position.set(p.x, 0.3, p.z);
            dummy.scale.setScalar(0.0001);
            dummy.updateMatrix();
            trussStemInst.setMatrixAt(trussSlot, dummy.matrix);
            for (let f = 0; f < 3; f++) {
              const fSlot = i * 6 + trIdx * 3 + f;
              tomatoInst.setMatrixAt(fSlot, dummy.matrix);
              calyxInst.setMatrixAt(fSlot, dummy.matrix);
            }
            return;
          }

          dummy.position.set(p.x, trY, p.z);
          dummy.rotation.set(0, trYaw, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          trussStemInst.setMatrixAt(trussSlot, dummy.matrix);

          const cosY = Math.cos(trYaw);
          const sinY = Math.sin(trYaw);

          TRUSS_FRUIT_LOCAL_OFFSETS.forEach(([lx, ly, lz, relScale], fIdx) => {
            const fSlot = i * 6 + trIdx * 3 + fIdx;
            const sc = fruitScaleBase * relScale;
            const wx = p.x + lx * cosY + lz * sinY;
            const wy = trY + ly;
            const wz = p.z - lx * sinY + lz * cosY;

            // Natural vine-ripening gradient down each truss (proximal ripens first!)
            if (pred.stage === 'harvest') {
              if (slot.disease === 'Healthy' && fIdx === 2) {
                colorTmp.setHex(0xe86a24); // lower tip fruit still warming orange-red
              } else {
                colorTmp.setHex(vis.ripeFruitHex);
              }
            } else {
              if (slot.disease === 'Healthy' && fIdx === 0) {
                colorTmp.setHex(0x9bd14b); // top proximal young fruit starting light lime
              } else {
                colorTmp.setHex(vis.youngFruitHex);
              }
            }
            tomatoInst.setColorAt(fSlot, colorTmp);

            dummy.position.set(wx, wy, wz);
            dummy.rotation.set(0.06, trYaw + fIdx * 0.9, -0.05);
            dummy.scale.setScalar(sc);
            dummy.updateMatrix();
            tomatoInst.setMatrixAt(fSlot, dummy.matrix);

            // 5-pointed star calyx + hanging pedicel seated on tomato top dimple
            dummy.position.set(wx, wy + 0.042 * sc, wz);
            dummy.rotation.set(0, trYaw + fIdx * 0.7, 0);
            dummy.scale.setScalar(sc);
            dummy.updateMatrix();
            calyxInst.setMatrixAt(fSlot, dummy.matrix);
          });
        });

        const visit = planRef.current.plots[i]?.today;
        colorTmp.setHex(
          inspectingRef.current
            ? visit?.outcome === 'changed'
              ? 0xff942b
              : visit?.outcome === 'same'
                ? 0x56efad
                : visit
                  ? 0xeba9ff
                  : 0xffec99
            : isSelected
              ? 0xd1ff54
              : isHovered
                ? 0xebffb3
                : vis.ringHex
        );
        ringInst.setColorAt(i, colorTmp);
        dummy.position.set(p.x, 0.308, p.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.setScalar(isSelected ? 1.28 : isHovered ? 1.14 : 1.0);
        dummy.updateMatrix();
        ringInst.setMatrixAt(i, dummy.matrix);

        // Floating DiseaseLeafIllustration badge sprite
        const sprite = alertSprites[i]!;
        if (isDiseased && slot.disease !== 'Healthy') {
          sprite.material = diseaseSpriteMats[slot.disease];
          sprite.position.set(p.x, 1.54, p.z);
          sprite.visible = true;
        } else {
          sprite.visible = false;
        }
      }

      stakeInst.instanceMatrix.needsUpdate = true;
      stemInst.instanceMatrix.needsUpdate = true;
      branchInst.instanceMatrix.needsUpdate = true;
      leafInst.instanceMatrix.needsUpdate = true;
      trussStemInst.instanceMatrix.needsUpdate = true;
      calyxInst.instanceMatrix.needsUpdate = true;
      flowerInst.instanceMatrix.needsUpdate = true;
      tomatoInst.instanceMatrix.needsUpdate = true;
      ringInst.instanceMatrix.needsUpdate = true;
      hitInst.instanceMatrix.needsUpdate = true;
      hitInst.computeBoundingSphere();
      invalidate();

      if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
      if (tomatoInst.instanceColor) tomatoInst.instanceColor.needsUpdate = true;
      if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;
    };

    const rebuildPlot = (bedsInput: number, rowsInput: number) => {
      disposeGroupResources(plotGroup);
      plotGroup.clear();

      const metrics = getPlotGridMetrics(bedsInput, rowsInput);
      const { bedCount, rowsPerBed, totalSlots } = metrics;
      const bedLength = Math.max(1.8, rowsPerBed * 0.92 + 0.55);
      const bedWidth = 1.48;
      const bedPitch = 2.4;

      buildDiorama(plotGroup, bedCount, bedLength);
      const extent = Math.max(5, bedCount * 1.55, bedLength * 0.8);
      Object.assign(sunLight.shadow.camera, {
        left: -extent,
        right: extent,
        top: extent,
        bottom: -extent,
      });
      sunLight.shadow.camera.updateProjectionMatrix();

      const woodMat = new THREE.MeshStandardMaterial({
        map: outerBackdrop.woodTex,
        bumpMap: outerBackdrop.woodTex,
        bumpScale: 0.014,
        color: 0xfedcb2,
        roughness: 0.8,
      });
      const soilMat = new THREE.MeshStandardMaterial({
        map: outerBackdrop.soilTex,
        bumpMap: outerBackdrop.soilTex,
        bumpScale: 0.02,
        roughness: 0.95,
      });
      const holeSoilMat = new THREE.MeshStandardMaterial({
        color: 0x22160f,
        roughness: 0.98,
      });
      const pipeMat = new THREE.MeshStandardMaterial({
        color: 0x222a26,
        roughness: 0.4,
        metalness: 0.25,
      });

      for (let b = 0; b < bedCount; b++) {
        const bx = (b - (bedCount - 1) / 2) * bedPitch;

        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(bedWidth, 0.28, bedLength),
          woodMat
        );
        frame.position.set(bx, 0.14, 0);
        frame.castShadow = true;
        frame.receiveShadow = true;
        plotGroup.add(frame);

        const soil = new THREE.Mesh(
          new THREE.BoxGeometry(bedWidth - 0.14, 0.04, bedLength - 0.14),
          soilMat
        );
        soil.position.set(bx, 0.285, 0);
        soil.receiveShadow = true;
        plotGroup.add(soil);

        [-0.42, 0.42].forEach((colX) => {
          const drip = new THREE.Mesh(
            new THREE.CylinderGeometry(0.014, 0.014, bedLength - 0.2, 6),
            pipeMat
          );
          drip.rotation.x = Math.PI / 2;
          drip.position.set(bx + colX, 0.312, 0);
          plotGroup.add(drip);
        });
      }

      const placements = Array.from({ length: totalSlots }, (_, idx) =>
        getPlantPlacement(idx, bedCount, rowsPerBed)
      );

      // Mulched planting holes (always visible even when empty!)
      const holeInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.14, 0.15, 0.024, 14),
        holeSoilMat,
        totalSlots
      );

      const stakeInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.016, 0.02, 1.32, 6),
        new THREE.MeshStandardMaterial({ color: 0xb59663, roughness: 0.8 }),
        totalSlots
      );
      const stemMat = new THREE.MeshStandardMaterial({
        color: 0x2e753d,
        roughness: 0.65,
      });
      const stemInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.018, 0.026, 1.12, 7),
        stemMat,
        totalSlots
      );
      stemInst.castShadow = true;

      const branchInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.007, 0.012, 0.24, 6),
        stemMat,
        totalSlots * 4
      );
      branchInst.castShadow = true;

      const leafMat = new THREE.MeshStandardMaterial({
        map: outerBackdrop.leafletTex,
        alphaTest: 0.42,
        color: 0xffffff,
        roughness: 0.48,
        metalness: 0.04,
        side: THREE.DoubleSide,
      });
      const leafInst = new THREE.InstancedMesh(
        createCurvedTomatoLeafGeometry(0.39, 0.245),
        leafMat,
        totalSlots * 18
      );
      leafInst.castShadow = true;

      const vineMat = new THREE.MeshStandardMaterial({
        color: 0x2c6e38,
        roughness: 0.56,
      });
      const trussStemInst = new THREE.InstancedMesh(
        createTomatoTrussStemGeometry(),
        vineMat,
        totalSlots * 2
      );

      const calyxInst = new THREE.InstancedMesh(
        createTomatoCalyxGeometry(),
        vineMat,
        totalSlots * 6
      );

      const flowerInst = new THREE.InstancedMesh(
        createTomatoFlowerGeometry(),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0x4d3c00,
          roughness: 0.38,
        }),
        totalSlots * 5
      );

      const tomatoInst = new THREE.InstancedMesh(
        createTomatoFruitGeometry(),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.18,
          metalness: 0.06,
        }),
        totalSlots * 6
      );
      tomatoInst.castShadow = true;

      const ringInst = new THREE.InstancedMesh(
        new THREE.RingGeometry(0.268, 0.305, 32),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          side: THREE.DoubleSide,
        }),
        totalSlots
      );

      const alertSprites: THREE.Sprite[] = placements.map((p) => {
        const sprite = new THREE.Sprite(diseaseSpriteMats['Early Blight']);
        sprite.position.set(p.x, 1.54, p.z);
        sprite.scale.set(0.32, 0.32, 1);
        sprite.visible = false;
        return sprite;
      });

      // Invisible unit raycast cylinders dynamically scaled per slot stage in syncSlotVisuals
      const hitInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(1, 1, 1, 12),
        new THREE.MeshBasicMaterial({ visible: false }),
        totalSlots
      );

      placements.forEach((p, i) => {
        dummy.position.set(p.x, 0.302, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        holeInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 0.315, p.z);
        dummy.scale.set(0.3, 0.06, 0.3);
        dummy.updateMatrix();
        hitInst.setMatrixAt(i, dummy.matrix);

        // Initialize instance colors so WebGL allocates color buffers up front
        colorTmp.setHex(0xffffff);
        ringInst.setColorAt(i, colorTmp);
        for (let l = 0; l < 18; l++) {
          leafInst.setColorAt(i * 18 + l, colorTmp);
        }
        for (let t = 0; t < 6; t++) {
          tomatoInst.setColorAt(i * 6 + t, colorTmp);
        }
      });

      holeInst.instanceMatrix.needsUpdate = true;
      hitInst.instanceMatrix.needsUpdate = true;

      plotGroup.add(
        holeInst,
        stakeInst,
        stemInst,
        branchInst,
        leafInst,
        trussStemInst,
        calyxInst,
        flowerInst,
        tomatoInst,
        ringInst,
        hitInst,
        ...alertSprites
      );

      for (const mesh of [stemInst, branchInst, trussStemInst, calyxInst, flowerInst, tomatoInst]) wind.attach(mesh);
      wind.attach(leafInst, 0.009);

      activeLayers = {
        bedCount,
        rowsPerBed,
        totalSlots,
        stakeInst,
        stemInst,
        branchInst,
        leafInst,
        trussStemInst,
        calyxInst,
        flowerInst,
        tomatoInst,
        ringInst,
        alertSprites,
        hitInst,
        placements,
      };

      syncSlotVisuals();
      frame(viewRef.current, false);
    };

    rebuildPlotRef.current = rebuildPlot;
    syncVisualsRef.current = syncSlotVisuals;
    focusPlantRef.current = (idx) => {
      if (viewRef.current === 'close') frame('close', true, idx);
    };

    // Raycasting for hover & click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDown: { x: number; y: number } | null = null;
    let lastHoverTs = 0;

    const getHitIndex = (clientX: number, clientY: number): number | null => {
      if (!activeLayers) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(activeLayers.hitInst, false);
      const id = hits[0]?.instanceId;
      return typeof id === 'number' ? id : null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pointerDown || e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - lastHoverTs < 45) return;
      lastHoverTs = now;
      const idx = getHitIndex(e.clientX, e.clientY);
      setHoveredIndex((prev) => (prev === idx ? prev : idx));
    };

    const cancelPointer = () => {
      pointerDown = null;
    };
    const onPointerLeave = () => {
      setHoveredIndex(null);
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDown = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
      flying = false;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDown) return;
      const dist = Math.hypot(
        e.clientX - pointerDown.x,
        e.clientY - pointerDown.y
      );
      pointerDown = null;
      if (dist > 6) return;

      const idx = getHitIndex(e.clientX, e.clientY);
      if (idx === null) return;

      setSelectedIndex(idx);
      if (!inspectingRef.current) setPanelTab('slot');
      if (viewRef.current === 'close') frame('close', true, idx);
      setFullscreenConfirmClear(false);
      if (isFullscreenRef.current) {
        setFullscreenInspectorOpen(true);
        focusPlantRef.current?.(idx);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', cancelPointer);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      frame(viewRef.current, false);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let inViewport = true;
    let dirty = true;
    function invalidate() {
      dirty = true;
      if (!rafId && inViewport && !document.hidden)
        rafId = requestAnimationFrame(renderLoop);
    }
    let lastFrame = 0;
    let windTime = 0;
    function renderLoop(now = performance.now()) {
      rafId = 0;
      if (!inViewport || document.hidden) return;
      const animating = !motionOff();
      const blowing = windEnabled.current && animating;
      if (animating && !dirty && !flying && now - lastFrame < 32) {
        rafId = requestAnimationFrame(renderLoop);
        return;
      }
      if (animating) windTime += Math.min((now - lastFrame) / 1000, 0.05);
      lastFrame = now;


      solar.visible = !rainRef.current;
      solar.position.set(Math.tan(camera.fov * Math.PI / 360) * 10 * camera.aspect * .62, Math.tan(camera.fov * Math.PI / 360) * 10 * .5, -10);
      solar.scale.setScalar(.72 + Math.sin(windTime * 1.3) * .04);
      sunRays.rotation.z = windTime * .16;
      sunOrb.material.color.setHex(eveningRef.current ? 0xffa64d : 0xffd55c);
      cloud.position.x=2+Math.sin(windTime*.2)*.8;
      rainLines.visible=rainRef.current;
      if(rainRef.current){
        for(let i=0;i<600;i++){
          const x=((i*7.317)%22)-11,z=((i*3.791)%18)-9;
          const y=8-((i*.731+windTime*4)%8);
          rainPositions.set([x,y,z,x+.045,y-.24,z],i*6);
        }
        rainGeometry.attributes.position!.needsUpdate=true;
      }
      wind.time.value = windTime;
      wind.strength.value = blowing ? 1 : 0;
      dirty = false;
      if (flying) {
        camera.position.lerp(destination, 0.18);
        controls.target.lerp(look, 0.18);
        if (
          camera.position.distanceTo(destination) < 0.015 &&
          controls.target.distanceTo(look) < 0.015
        ) {
          flying = false;
          camera.position.copy(destination);
          controls.target.copy(look);
        }
      }
      const moved = controls.update();
      renderer.render(scene, camera);
      positionMarkers();
      if (flying || moved || dirty) invalidate();
      else if (animating) rafId = requestAnimationFrame(renderLoop);
    }
    const interrupt = () => {
      flying = false;
    };
    controls.addEventListener('change', invalidate);
    controls.addEventListener('start', interrupt);
    const syncLoop = () => {
      if (inViewport && !document.hidden) invalidate();
    };

    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
        syncLoop();
      },
      { threshold: 0.01 }
    );
    io.observe(container);

    wakeScene.current = syncLoop;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    motionQuery.addEventListener('change', syncLoop);
    const motionObserver = new MutationObserver(syncLoop);
    motionObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce-motion'] });
    const onVisibility = () => syncLoop();
    document.addEventListener('visibilitychange', onVisibility);
    syncLoop();

    return () => {
      wakeScene.current = null;
      motionObserver.disconnect();
      motionQuery.removeEventListener('change', syncLoop);
      controls.removeEventListener('change', invalidate);
      controls.removeEventListener('start', interrupt);
      changeCamera.current = null;
      relight.current = null;
      cancelAnimationFrame(rafId);
      rebuildPlotRef.current = null;
      syncVisualsRef.current = null;
      focusPlantRef.current = null;
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', cancelPointer);
      disposeGroupResources(solar);
      disposeGroupResources(cloud);
      rainGeometry.dispose();
      rainMaterial.dispose();
      controls.dispose();
      disposeGroupResources(plotGroup);
      DISEASED_CLASSES.forEach((cls) => {
        diseaseSpriteMats[cls].map?.dispose();
        diseaseSpriteMats[cls].dispose();
      });
      Object.values(outerBackdrop).forEach((t) => t.dispose());
      sunLight.shadow.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild bed & hole geometry only when bedCount or rowsPerBed changes
  useEffect(() => {
    rebuildPlotRef.current?.(layout.bedCount, layout.rowsPerBed);
  }, [layout.bedCount, layout.rowsPerBed]);

  // Sync growth stages, fruits, flowers, hover ring, hit colliders, and disease markers instantaneously
  useEffect(() => {
    syncVisualsRef.current?.();
  }, [
    layout.slots,
    safeSelectedIndex,
    hoveredIndex,
    previewDays,
    rounds.plan,
    inspecting,
    rounds.historyDay,
  ]);

  useEffect(() => {
    if (
      typeof initialSlotIndex === 'number' &&
      Number.isInteger(initialSlotIndex) &&
      initialSlotIndex >= 0 &&
      initialSlotIndex <
        getPlotGridMetrics(
          layoutRef.current.bedCount,
          layoutRef.current.rowsPerBed
        ).totalSlots
    ) {
      setSelectedIndex(initialSlotIndex);
      focusPlantRef.current?.(initialSlotIndex);
    }
  }, [initialSlotIndex]);

  const handleToggleFullscreen = useCallback(() => {
    setPlaying(false);
    setPreviewDays(0);
    const next = !isFullscreen;
    setFullscreenInspectorOpen(false);
    setFullscreenConfirmClear(false);
    if (next) {
      const el = viewportStageRef.current;
      if (el && typeof el.requestFullscreen === 'function') {
        void el.requestFullscreen().catch(() => {
          // Fall back cleanly to fixed viewport fullscreen
        });
      }
    } else if (
      typeof document !== 'undefined' &&
      document.fullscreenElement &&
      typeof document.exitFullscreen === 'function'
    ) {
      void document.exitFullscreen().catch(() => {
        // Ignore exit errors
      });
    }
    setIsFullscreen(next);
  }, [isFullscreen]);

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
        setFullscreenInspectorOpen(false);
        setFullscreenConfirmClear(false);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (
          document.fullscreenElement &&
          typeof document.exitFullscreen === 'function'
        ) {
          void document.exitFullscreen().catch(() => {});
        }
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const todayIso = getTodayIsoDate();
  const flat = webglUnsupported || schematic;
  const shown = rounds.plan.plots[hoveredIndex ?? safeSelectedIndex];
  const pins =
    inspecting && !rounds.historyDay ? rounds.plan.route : [selectedPlacement];
  const selectedVisit = rounds.plan.plots[safeSelectedIndex]?.today;
  const displayDay = rounds.historyDay || rounds.today;
  return (
    <Card
      padded={false}
      className={cn(
        'garden-studio',
        isFullscreen
          ? 'fixed inset-0 z-[110] h-[100dvh] w-[100vw] overflow-hidden rounded-none border-0 p-0 shadow-none backdrop-blur-none'
          : 'garden-shell'
      )}
    >
      <div className={isFullscreen ? 'h-full w-full' : 'garden-grid'}>
        <div className={isFullscreen ? 'h-full w-full' : 'garden-left'}>
          {!isFullscreen && (
            <div className="studio-head">
              <span className="studio-title">
                <Box size={19} /> Kebun 3D
              </span>
              <span className="garden-count">
                <Sprout size={15} />
                {summary.planted}/{summary.total} ditanam
              </span>
              <button
                className="farm-primary"
                aria-pressed={inspecting}
                onClick={() => showTab(inspecting ? 'slot' : 'round')}
              >
                <Footprints size={16} />
                {inspecting ? 'Tutup ronda' : 'Mulai ronda'}
              </button>
            </div>
          )}
          <div
            ref={viewportStageRef}
            className={cn(
              'garden-stage',
              evening && 'evening',
              isFullscreen && 'full'
            )}
          >
            <div
              ref={mountRef}
              aria-label={'Visualisasi 3D ' + farmName}
              className={cn(
                'absolute inset-0',
                flat && 'invisible',
                hoveredIndex !== null
                  ? 'cursor-pointer'
                  : 'cursor-grab active:cursor-grabbing'
              )}
            />
            {!flat && (
              <div className="plant-markers" ref={markerRef}>
                {pins.map((p, i) => (
                  <span
                    key={p.label}
                    className={cn(
                      'plant-pin',
                      safeSelectedIndex === p.index && 'current'
                    )}
                    data-index={p.index}
                  >
                    {inspecting && !rounds.historyDay ? i + 1 : p.label}
                  </span>
                ))}
              </div>
            )}
            {flat && (
              <div className="flat-garden">
                {webglUnsupported && (
                  <p>Mode denah aktif karena WebGL tidak tersedia.</p>
                )}
                {Array.from({ length: layout.bedCount }, (_, b) => (
                  <div key={b}>
                    <b>Bedengan {b + 1}</b>
                    <div className="flat-bed">
                      {rounds.plan.plots
                        .filter((p) => p.bedIndex === b)
                        .map((p) => {
                          const order = rounds.plan.route.findIndex(
                            (v) => v.index === p.index
                          );
                          return (
                            <button
                              key={p.label}
                              aria-pressed={safeSelectedIndex === p.index}
                              onClick={() => pick(p.index)}
                            >
                              {p.label}
                              <small>
                                {!p.slot
                                  ? 'Kosong'
                                  : inspecting
                                    ? p.today
                                      ? {
                                          same: 'Dicek',
                                          changed: 'Berubah',
                                          later: 'Tunda',
                                        }[p.today.outcome]
                                      : order >= 0 && !rounds.historyDay
                                        ? 'Urutan ' + (order + 1)
                                        : 'Belum'
                                    : TOMATO_VARIETIES[p.slot.variety].name}
                              </small>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!flat && <span className="garden-atmosphere">{rain ? "Suasana hujan" : evening ? "Suasana senja" : "Suasana cerah"} · efek visual</span>}
            <div className="garden-tools">
              <div className="view-tools">
                {!webglUnsupported && (
                  <>
                    <button
                      aria-label="Perspektif"
                      title="Perspektif"
                      aria-pressed={!flat && view === 'island'}
                      onClick={() => showView('island')}
                    >
                      <Box size={17} />
                      <span>Perspektif</span>
                    </button>
                    <button
                      aria-label="Dari atas"
                      title="Dari atas"
                      aria-pressed={!flat && view === 'top'}
                      onClick={() => showView('top')}
                    >
                      <Layers3 size={17} />
                      <span>Atas</span>
                    </button>
                    <button
                      aria-label="Fokus petak"
                      title="Fokus petak"
                      aria-pressed={!flat && view === 'close'}
                      onClick={() => showView('close')}
                    >
                      <Focus size={17} />
                      <span>Fokus</span>
                    </button>
                  </>
                )}
                {!isFullscreen && (
                  <button
                    aria-label="Denah petak"
                    title="Denah petak"
                    aria-pressed={flat}
                    onClick={() => {
                      setHoveredIndex(null);
                      setSchematic(true);
                    }}
                  >
                    <Grid2X2 size={17} />
                    <span>Denah</span>
                  </button>
                )}
              </div>
              {!flat && (
                <div className="view-tools">
                  <button
                    aria-label={animateAtmosphere ? 'Jeda animasi suasana' : 'Putar animasi suasana'}
                    title={animateAtmosphere ? 'Jeda animasi suasana' : 'Putar animasi suasana'}
                    aria-pressed={animateAtmosphere}
                    onClick={() => setMotionOverride(!animateAtmosphere)}
                  >
                    {animateAtmosphere ? <Pause size={17} /> : <Play size={17} />}
                  </button>
                  <button
                    aria-label="Cahaya senja"
                    title="Cahaya senja"
                    aria-pressed={evening}
                    onClick={() => {
                      relight.current?.(!evening);
                      setEvening(!evening);
                    }}
                  >
                    {evening ? <Sun size={17} /> : <Moon size={17} />}
                  </button>
                  {!rounds.historyDay && (
                    <button
                      aria-label={
                        isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'
                      }
                      title="Layar penuh"
                      onClick={handleToggleFullscreen}
                    >
                      {isFullscreen ? (
                        <Minimize2 size={17} />
                      ) : (
                        <Maximize2 size={17} />
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
            {!flat && (
              <div className="stage-foot">
                <span className="plot-name">
                  <Map size={15} />
                  {shown?.label} ·{' '}
                  {shown?.slot
                    ? TOMATO_VARIETIES[shown.slot.variety].name
                    : 'Kosong'}
                </span>
                <div className="view-tools">
                  <button aria-label="Efek hujan" title="Efek hujan visual" aria-pressed={rain} onClick={() => setRain(!rain)}><CloudRain size={17} /><span>Hujan</span></button>
                  <button aria-label="Animasi angin" title="Animasi angin" aria-pressed={breeze} onClick={() => setBreeze(!breeze)}><Wind size={17} /><span>Angin</span></button>
                  <button
                    title="Atur ulang kamera"
                    aria-label="Atur ulang kamera"
                    onClick={() => showView('island')}
                  >
                    <RotateCcw size={17} />
                  </button>
                </div>
              </div>
            )}
            {/* Fullscreen Floating Right Inspector Overlay (Click any plant in fullscreen) */}
            <AnimatePresence>
              {isFullscreen && fullscreenInspectorOpen && (
                <motion.aside
                  initial={{ opacity: 0, x: 28, scale: 0.98 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 24, scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 340, damping: 30 }}
                  aria-label={`Informasi Petak ${selectedPlacement.label}`}
                  className="absolute top-14 right-3 bottom-3 z-20 flex w-[min(350px,calc(100vw-24px))] flex-col overflow-hidden rounded-[22px] border border-white/85 bg-white/95 shadow-[0_24px_60px_-14px_rgba(12,30,20,0.38)] backdrop-blur-xl"
                >
                  {/* Overlay Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-[#E6E8E3] px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1D9A5C]">
                        Bedengan {selectedPlacement.bedIndex + 1} · Posisi{' '}
                        {selectedPlacement.slotInBed + 1}
                      </p>
                      <h4 className="font-display text-base font-semibold text-[#18231D] truncate">
                        Petak {selectedPlacement.label}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Petak sebelumnya"
                        onClick={() => {
                          const prev =
                            (safeSelectedIndex - 1 + gridMetrics.totalSlots) %
                            gridMetrics.totalSlots;
                          setSelectedIndex(prev);
                          setFullscreenConfirmClear(false);
                          focusPlantRef.current?.(prev);
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DCE3D9] bg-white text-[#18231D] hover:bg-[#EFF2EC] cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Petak berikutnya"
                        onClick={() => {
                          const next =
                            (safeSelectedIndex + 1) % gridMetrics.totalSlots;
                          setSelectedIndex(next);
                          setFullscreenConfirmClear(false);
                          focusPlantRef.current?.(next);
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DCE3D9] bg-white text-[#18231D] hover:bg-[#EFF2EC] cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Tutup panel informasi tanaman"
                        onClick={() => {
                          setFullscreenInspectorOpen(false);
                          setFullscreenConfirmClear(false);
                        }}
                        className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-full text-[#718078] hover:bg-[#EFF2EC] hover:text-[#18231D] cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Overlay Scrollable Content */}
                  <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
                    {!selectedSlot || !selectedPhenology ? (
                      <div className="rounded-2xl border border-[#DCE5DA] bg-[#F7FAF6] p-3.5 text-center space-y-3">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#ECFDF5] text-[#174C38]">
                          <Sprout className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#18231D]">
                            Petak Masih Kosong
                          </p>
                          <p className="mt-0.5 text-xs text-[#66766D]">
                            Tanam bibit tomat pada petak ini untuk mulai
                            memantau pertumbuhan dan kondisi daun.
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          className="w-full rounded-full"
                          onClick={() =>
                            plantAtSlot(
                              safeSelectedIndex,
                              plantVariety,
                              plantDate
                            )
                          }
                          leftIcon={<Sprout className="h-4 w-4" />}
                        >
                          Tanam Bibit di {selectedPlacement.label}
                        </Button>
                      </div>
                    ) : (
                      <>
                        {/* Current Status + Growth Summary */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <Badge
                            tone={DISEASE_VISUALS[selectedDisease].badgeTone}
                          >
                            {selectedGuide.indonesianName.split(' (')[0]}
                          </Badge>
                          <span className="rounded-full bg-[#174C38]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#174C38] tabular-nums">
                            {selectedPhenology.hst} HST ·{' '}
                            {selectedPhenology.stageLabel}
                          </span>
                        </div>

                        <div className="rounded-2xl border border-[#DCE5DA] bg-[#F7FAF6] p-3 text-xs space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[#5E6D64]">Varietas</span>
                            <span className="font-semibold text-[#18231D]">
                              {TOMATO_VARIETIES[selectedSlot.variety].name}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[#5E6D64]">Muncul Buah</span>
                            <span className="font-semibold text-[#1D9A5C] tabular-nums">
                              {selectedPhenology.daysToFruitSet === 0
                                ? 'Sudah muncul buah!'
                                : `${selectedPhenology.daysToFruitSet} hr lagi`}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[#5E6D64]">Siap Panen</span>
                            <span className="font-semibold text-[#18231D] tabular-nums">
                              {selectedPhenology.daysToHarvest === 0
                                ? 'Siap dipanen!'
                                : `${selectedPhenology.daysToHarvest} hr lagi`}
                            </span>
                          </div>
                        </div>

                        <RealLifeAgeControl
                          ageDays={computeAgeDaysFromPlantedAt(
                            selectedSlot.plantedAt,
                            todayIso
                          )}
                          onChangeAgeDays={(days) => {
                            const nextDate = offsetIsoDate(todayIso, -days);
                            setPlantDate(nextDate);
                            updateSlotPatch(safeSelectedIndex, {
                              plantedAt: nextDate,
                            });
                          }}
                        />

                        {/* Mark Disease / Healthy */}
                        <div>
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[#18231D]">
                              Tandai Kondisi Daun / Penyakit
                            </p>
                            {selectedSlot.diseaseSource && (
                              <span className="rounded-full bg-[#EFF3EE] px-2 py-0.5 text-[10px] font-medium text-[#5E6D64]">
                                {selectedSlot.diseaseSource === 'ai'
                                  ? 'Dari Scan AI'
                                  : 'Diubah manual'}
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {TOMATO_DISEASE_CLASSES.map((cls) => {
                              const vis = DISEASE_VISUALS[cls];
                              const active = selectedDisease === cls;
                              const isHealthy = cls === 'Healthy';
                              const isDanger = vis.badgeTone === 'danger';
                              return (
                                <button
                                  key={cls}
                                  type="button"
                                  onClick={() =>
                                    updateSlotPatch(safeSelectedIndex, {
                                      disease: cls,
                                      diseaseSource: 'manual',
                                    })
                                  }
                                  className={cn(
                                    'flex items-center gap-2 rounded-xl border px-2 py-1.5 text-left text-xs font-medium transition-all cursor-pointer',
                                    active
                                      ? isHealthy
                                        ? 'border-[#174C38] bg-[#174C38] text-white shadow-xs'
                                        : isDanger
                                          ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] shadow-xs'
                                          : 'border-[#D97706] bg-[#FFFBEB] text-[#92400E] shadow-xs'
                                      : 'border-[#DCE3D9] bg-white text-[#18231D] hover:border-[#B8CABA]'
                                  )}
                                >
                                  <DiseaseLeafIllustration
                                    disease={cls}
                                    size="xs"
                                    className="h-6 w-6 shrink-0 rounded-lg"
                                  />
                                  <span className="truncate">
                                    {
                                      DISEASE_GUIDES[cls].indonesianName.split(
                                        ' ('
                                      )[0]
                                    }
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Short Note */}
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-[#5E6D64]">
                            Catatan Tanaman
                          </label>
                          <input
                            type="text"
                            placeholder="Catatan singkat tanaman ini..."
                            value={selectedSlot.note ?? ''}
                            onChange={(e) =>
                              updateSlotPatch(safeSelectedIndex, {
                                note: e.target.value,
                              })
                            }
                            className="w-full rounded-xl border border-[#DCE3D9] bg-white px-3 py-2 text-xs text-[#18231D] placeholder:text-[#9AA49D] focus:border-[#174C38] focus:outline-none"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {/* Overlay Footer Actions */}
                  {selectedSlot && (
                    <div className="border-t border-[#E6E8E3] bg-[#F8FAF7] px-4 py-2.5">
                      {fullscreenConfirmClear ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#B91C1C]">
                            Yakin cabut {selectedPlacement.label}?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setFullscreenConfirmClear(false)}
                              className="rounded-full border border-[#DCE3D9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#18231D] hover:bg-[#EFF2EC] cursor-pointer"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                clearSlot(safeSelectedIndex);
                                setFullscreenConfirmClear(false);
                              }}
                              className="rounded-full bg-[#DC2626] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
                            >
                              Ya, Cabut
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={`/diagnosis?farmId=${encodeURIComponent(layout.farmId)}&slot=${safeSelectedIndex}`}
                            onClick={() => {
                              if (
                                typeof document !== 'undefined' &&
                                document.fullscreenElement &&
                                typeof document.exitFullscreen === 'function'
                              ) {
                                void document.exitFullscreen().catch(() => {});
                              }
                              setIsFullscreen(false);
                              setFullscreenInspectorOpen(false);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C38] hover:underline"
                          >
                            <ScanLine className="h-3.5 w-3.5" />
                            Scan Daun AI
                          </Link>
                          <button
                            type="button"
                            onClick={() => setFullscreenConfirmClear(true)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#F3C5C4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                            Cabut
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </motion.aside>
              )}
            </AnimatePresence>
          </div>

          {!isFullscreen &&
            (inspecting ? (
              <div className="garden-time">
                <div className="flex justify-between gap-2 flex-wrap">
                  <b className="flex items-center gap-2">
                    <Eye size={15} /> Cakupan ronda
                  </b>
                  <span>
                    {displayDay} · {rounds.plan.done.length} dicek
                  </span>
                </div>
                <div className="visit-key">
                  <span>Belum dicek</span>
                  <span>Tidak berubah</span>
                  <span>Berubah</span>
                  <span>Ditunda</span>
                </div>
                <p>
                  {selectedPlacement.label} ·{' '}
                  {selectedVisit
                    ? selectedVisit.note || 'Tanpa catatan tambahan'
                    : selectedSlot
                      ? 'Belum ada kunjungan'
                      : 'Kosong'}
                </p>
              </div>
            ) : (
              <div className="garden-time">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <b className="flex items-center gap-2">
                    <button
                      type="button"
                      className="garden-play"
                      aria-label={playing ? 'Jeda simulasi' : 'Putar simulasi'}
                      onClick={() => {
                        if (previewDays === 75) setPreviewDays(0);
                        setPlaying(!playing);
                      }}
                    >
                      {playing ? <Pause size={14} /> : <Play size={14} />}
                    </button>
                    Simulasi tumbuh
                  </b>
                  <span>
                    {previewDays
                      ? '+' +
                        previewDays +
                        ' hari · ' +
                        formatShortIdDate(offsetIsoDate(todayIso, previewDays))
                      : 'Hari ini'}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Geser hari ke depan untuk melihat pertumbuhan"
                  min={0}
                  max={75}
                  value={previewDays}
                  onChange={(e) => {
                    setPlaying(false);
                    setPreviewDays(+e.target.value);
                  }}
                />
                <div className="flex justify-between">
                  {[0, 15, 30, 45, 60, 75].map((d) => (
                    <button
                      key={d}
                      aria-pressed={previewDays === d}
                      onClick={() => {
                        setPlaying(false);
                        setPreviewDays(d);
                      }}
                    >
                      {d ? '+' + d : 'Kini'}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          {!isFullscreen && (
            <div className="garden-note">
              <span>
                {flat
                  ? 'Ketuk kode untuk memilih petak.'
                  : 'Geser untuk memutar · Cubit untuk zoom'}
              </span>
              <span>Denah lokal di browser ini</span>
            </div>
          )}
        </div>
        {!isFullscreen && (
          <div className="garden-side">
            <div className="garden-tabs">
              <button
                aria-pressed={panelTab === 'slot'}
                onClick={() => showTab('slot')}
              >
                <Sprout size={15} /> Petak
              </button>
              <button
                aria-pressed={inspecting}
                onClick={() => showTab('round')}
              >
                <Footprints size={15} /> Ronda
              </button>
              <button
                aria-pressed={panelTab === 'setup'}
                onClick={() => showTab('setup')}
              >
                <Settings2 size={15} /> Atur
              </button>
            </div>
            {inspecting ? (
              <FarmRounds
                rounds={rounds}
                selected={safeSelectedIndex}
                select={pick}
              />
            ) : panelTab === 'slot' ? (
              /* TAB 1: SELECTED PLANT / HOLE INSPECTOR */
              <div className="rounded-2xl border border-[#E2E8DF] bg-[#F7F9F6] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-[#718078]">
                      Bedengan {selectedPlacement.bedIndex + 1} · Petak{' '}
                      {safeSelectedIndex + 1}/{gridMetrics.totalSlots}
                    </p>
                    <h3 className="text-base font-semibold text-[#18231D]">
                      Petak {selectedPlacement.label}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Petak sebelumnya"
                      onClick={() => {
                        const prev =
                          (safeSelectedIndex - 1 + gridMetrics.totalSlots) %
                          gridMetrics.totalSlots;
                        setSelectedIndex(prev);
                        focusPlantRef.current?.(prev);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DCE3D9] bg-white text-[#18231D] hover:bg-[#EFF2EC] cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Petak berikutnya"
                      onClick={() => {
                        const next =
                          (safeSelectedIndex + 1) % gridMetrics.totalSlots;
                        setSelectedIndex(next);
                        focusPlantRef.current?.(next);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DCE3D9] bg-white text-[#18231D] hover:bg-[#EFF2EC] cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {!selectedSlot || !selectedPhenology ? (
                  /* EMPTY HOLE STATE */
                  <div className="mt-3.5 rounded-2xl border border-[#DCE5DA] bg-white p-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#174C38]">
                        <Sprout className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#18231D]">
                          Lubang Belum Ditanami
                        </p>
                        <p className="text-xs text-[#66766D]">
                          Pilih bibit & tanggal tanam untuk petak ini.
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 space-y-2.5">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-[#5E6D64]">
                          Varietas Bibit Tomat
                        </label>
                        <SelectDropdown
                          ariaLabel="Varietas Bibit Tomat"
                          value={plantVariety}
                          onChange={(next) =>
                            setPlantVariety(next as TomatoVarietyId)
                          }
                          className="w-full"
                          options={TOMATO_VARIETY_LIST.map((v) => ({
                            value: v.id,
                            label: `${v.name} (Buah ~${v.fruitSetDays} HST)`,
                          }))}
                          triggerClassName="h-9 w-full rounded-xl border border-[#DCE3D9] bg-[#F7F9F6] px-3 text-xs font-semibold text-[#18231D]"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-[#5E6D64]">
                          Tanggal Tanam Pindah
                        </label>
                        <input
                          type="date"
                          value={plantDate}
                          max={todayIso}
                          onChange={(e) =>
                            setPlantDate(e.target.value || todayIso)
                          }
                          className="h-9 w-full rounded-xl border border-[#DCE3D9] bg-[#F7F9F6] px-3 text-xs font-medium text-[#18231D] focus:border-[#174C38] focus:outline-none"
                        />
                      </div>

                      <RealLifeAgeControl
                        ageDays={computeAgeDaysFromPlantedAt(
                          plantDate,
                          todayIso
                        )}
                        onChangeAgeDays={(days) =>
                          setPlantDate(offsetIsoDate(todayIso, -days))
                        }
                        label="Sudah tanam duluan? Atur Umur Asli (HST)"
                      />
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      className="mt-4 w-full rounded-full"
                      onClick={() =>
                        plantAtSlot(safeSelectedIndex, plantVariety, plantDate)
                      }
                      leftIcon={<Sprout className="h-4 w-4" />}
                    >
                      Tanam Bibit di {selectedPlacement.label}
                    </Button>
                  </div>
                ) : (
                  /* PLANTED STATE */
                  <div className="mt-3 space-y-3.5">
                    {previewDays > 0 && (
                      <p className="text-xs font-medium text-[#92400E]">
                        Simulasi +{previewDays} hari. Perubahan data tetap
                        berlaku pada tanaman saat ini.
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Badge tone={DISEASE_VISUALS[selectedDisease].badgeTone}>
                        {selectedGuide.indonesianName.split(' (')[0]}
                      </Badge>
                      <span className="rounded-full bg-[#174C38]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#174C38] tabular-nums">
                        {selectedPhenology.hst} HST ·{' '}
                        {selectedPhenology.stageLabel}
                      </span>
                    </div>

                    <PlantPassport
                      key={safeSelectedIndex}
                      farmId={layout.farmId}
                      index={safeSelectedIndex}
                      label={selectedPlacement.label}
                      slot={selectedSlot}
                      log={rounds.log}
                    />
                    {/* Fruiting & Harvest Prediction Box */}
                    <div className="rounded-2xl border border-[#CBE4D2] bg-white p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C38]">
                          <Sparkles className="h-3.5 w-3.5 text-[#1D9A5C]" />
                          Estimasi Muncul Buah & Panen
                        </span>
                        <span className="text-[11px] font-semibold text-[#174C38] tabular-nums">
                          {selectedPhenology.progressPct}%
                        </span>
                      </div>

                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E8EFE9]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#4ADE80] via-[#1D9A5C] to-[#174C38] transition-all duration-300"
                          style={{ width: `${selectedPhenology.progressPct}%` }}
                        />
                      </div>

                      <div className="mt-3 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[#5E6D64]">Muncul Bunga</span>
                          <span className="font-semibold text-[#18231D] tabular-nums">
                            {selectedPhenology.daysToFlower === 0
                              ? 'Sudah berbunga'
                              : `${selectedPhenology.daysToFlower} hr lagi (${formatShortIdDate(selectedPhenology.flowerDate)})`}
                          </span>
                        </div>

                        <div className="flex items-center justify-between rounded-lg bg-[#ECFDF5] px-2 py-1">
                          <span className="font-semibold text-[#14532D]">
                            Muncul Buah
                          </span>
                          <span className="font-semibold text-[#1D9A5C] tabular-nums">
                            {selectedPhenology.daysToFruitSet === 0
                              ? 'Sudah muncul buah!'
                              : `${selectedPhenology.daysToFruitSet} hr lagi (${formatShortIdDate(selectedPhenology.fruitSetDate)})`}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-[#5E6D64]">Siap Panen</span>
                          <span className="font-semibold text-[#18231D] tabular-nums">
                            {selectedPhenology.daysToHarvest === 0
                              ? 'Siap dipanen!'
                              : `${selectedPhenology.daysToHarvest} hr lagi (${formatShortIdDate(selectedPhenology.harvestDate)})`}
                          </span>
                        </div>
                      </div>

                      {selectedPhenology.stressDelayDays > 0 && (
                        <p className="mt-2 border-t border-[#E6E8E3] pt-1.5 text-[11px] text-[#B45309]">
                          Gejala penyakit dapat menunda muncul buah sekitar +
                          {selectedPhenology.stressDelayDays} hari.
                        </p>
                      )}
                    </div>

                    {/* Variety & Planting Date */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-[#5E6D64]">
                          Varietas
                        </label>
                        <SelectDropdown
                          ariaLabel="Varietas tanaman"
                          value={selectedSlot.variety}
                          onChange={(next) => {
                            const nextVariety = next as TomatoVarietyId;
                            setPlantVariety(nextVariety);
                            updateSlotPatch(safeSelectedIndex, {
                              variety: nextVariety,
                            });
                          }}
                          className="w-full"
                          options={TOMATO_VARIETY_LIST.map((v) => ({
                            value: v.id,
                            label: v.name,
                          }))}
                          triggerClassName="h-8.5 w-full rounded-xl border border-[#DCE3D9] bg-white px-2.5 text-xs font-semibold text-[#18231D]"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-[#5E6D64]">
                          Tgl Tanam
                        </label>
                        <input
                          type="date"
                          value={selectedSlot.plantedAt}
                          max={todayIso}
                          onChange={(e) => {
                            const nextDate = e.target.value || todayIso;
                            setPlantDate(nextDate);
                            updateSlotPatch(safeSelectedIndex, {
                              plantedAt: nextDate,
                            });
                          }}
                          className="h-8.5 w-full rounded-xl border border-[#DCE3D9] bg-white px-2.5 text-xs font-medium text-[#18231D] focus:border-[#174C38] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Real-Life Plant Age Adjustment (HST) */}
                    <RealLifeAgeControl
                      ageDays={computeAgeDaysFromPlantedAt(
                        selectedSlot.plantedAt,
                        todayIso
                      )}
                      onChangeAgeDays={(days) => {
                        const nextDate = offsetIsoDate(todayIso, -days);
                        setPlantDate(nextDate);
                        updateSlotPatch(safeSelectedIndex, {
                          plantedAt: nextDate,
                        });
                      }}
                    />

                    {/* Disease Status Selector */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#18231D]">
                          Kondisi Daun Tanaman Ini
                        </p>
                        {selectedSlot.diseaseSource && (
                          <span className="rounded-full bg-[#EFF3EE] px-2 py-0.5 text-[10px] font-medium text-[#5E6D64]">
                            {selectedSlot.diseaseSource === 'ai'
                              ? 'Dari Scan AI'
                              : 'Diubah manual'}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {TOMATO_DISEASE_CLASSES.map((cls) => {
                          const vis = DISEASE_VISUALS[cls];
                          const active = selectedDisease === cls;
                          const isHealthy = cls === 'Healthy';
                          const isDanger = vis.badgeTone === 'danger';
                          return (
                            <button
                              key={cls}
                              type="button"
                              onClick={() =>
                                updateSlotPatch(safeSelectedIndex, {
                                  disease: cls,
                                  diseaseSource: 'manual',
                                })
                              }
                              className={cn(
                                'flex items-center gap-2 rounded-xl border px-2 py-1.5 text-left text-xs font-medium transition-all cursor-pointer',
                                active
                                  ? isHealthy
                                    ? 'border-[#174C38] bg-[#174C38] text-white shadow-xs'
                                    : isDanger
                                      ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] shadow-xs'
                                      : 'border-[#D97706] bg-[#FFFBEB] text-[#92400E] shadow-xs'
                                  : 'border-[#DCE3D9] bg-white text-[#18231D] hover:border-[#B8CABA]'
                              )}
                            >
                              <DiseaseLeafIllustration
                                disease={cls}
                                size="xs"
                                className="h-6 w-6 rounded-lg"
                              />
                              <span className="truncate">
                                {
                                  DISEASE_GUIDES[cls].indonesianName.split(
                                    ' ('
                                  )[0]
                                }
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <input
                      type="text"
                      placeholder="Catatan singkat tanaman ini..."
                      value={selectedSlot.note ?? ''}
                      onChange={(e) =>
                        updateSlotPatch(safeSelectedIndex, {
                          note: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-[#DCE3D9] bg-white px-3 py-2 text-xs text-[#18231D] placeholder:text-[#9AA49D] focus:border-[#174C38] focus:outline-none"
                    />

                    <div className="flex items-center justify-between gap-2 border-t border-[#E6E8E3] pt-2.5">
                      <Link
                        to={`/diagnosis?farmId=${encodeURIComponent(layout.farmId)}&slot=${safeSelectedIndex}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C38] hover:underline"
                      >
                        <ScanLine className="h-3.5 w-3.5" />
                        Scan Daun AI
                      </Link>
                      <button
                        type="button"
                        onClick={() => setSlotIndexToClear(safeSelectedIndex)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#F3C5C4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        Cabut Tanaman
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* TAB 2: GARDEN SETUP & BULK ACTIONS */
              <div className="space-y-3">
                {gridError && (
                  <p role="alert" className="text-xs text-red-700">
                    {gridError}
                  </p>
                )}
                {/* Step 1: Customize Bed & Slot Count */}
                <div className="rounded-2xl border border-[#E2E8DF] bg-[#F7F9F6] p-4 space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#18231D]">
                      1. Atur Ukuran Bedengan
                    </p>
                    <p className="text-[11px] text-[#66766D]">
                      Sesuaikan jumlah bedengan dan lubang tanam kebun Anda.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between rounded-xl border border-[#DCE3D9] bg-white px-3 py-2">
                      <span className="text-xs font-medium text-[#18231D]">
                        Jumlah Bedengan
                      </span>
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={layout.bedCount <= MIN_BEDS}
                          onClick={() =>
                            updateGridDimensions(
                              layout.bedCount - 1,
                              layout.rowsPerBed
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DCE3D9] text-[#18231D] hover:bg-[#EFF2EC] disabled:opacity-35 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-semibold tabular-nums">
                          {layout.bedCount}
                        </span>
                        <button
                          type="button"
                          disabled={layout.bedCount >= MAX_BEDS}
                          onClick={() =>
                            updateGridDimensions(
                              layout.bedCount + 1,
                              layout.rowsPerBed
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DCE3D9] text-[#18231D] hover:bg-[#EFF2EC] disabled:opacity-35 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-[#DCE3D9] bg-white px-3 py-2">
                      <span className="text-xs font-medium text-[#18231D]">
                        Lubang per Bedengan
                      </span>
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={layout.rowsPerBed <= MIN_ROWS_PER_BED}
                          onClick={() =>
                            updateGridDimensions(
                              layout.bedCount,
                              layout.rowsPerBed - 1
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DCE3D9] text-[#18231D] hover:bg-[#EFF2EC] disabled:opacity-35 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-semibold tabular-nums">
                          {layout.rowsPerBed * 2}
                        </span>
                        <button
                          type="button"
                          disabled={layout.rowsPerBed >= MAX_ROWS_PER_BED}
                          onClick={() =>
                            updateGridDimensions(
                              layout.bedCount,
                              layout.rowsPerBed + 1
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DCE3D9] text-[#18231D] hover:bg-[#EFF2EC] disabled:opacity-35 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Bulk Plant / Reset */}
                <div className="rounded-2xl border border-[#E2E8DF] bg-[#F7F9F6] p-4 space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#18231D]">
                      2. Tanam Serentak / Reset Lahan
                    </p>
                    <p className="text-[11px] text-[#66766D]">
                      Isi seluruh petak kosong sekaligus dengan varietas
                      pilihan.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <SelectDropdown
                      ariaLabel="Varietas tanam serentak"
                      value={plantVariety}
                      onChange={(next) =>
                        setPlantVariety(next as TomatoVarietyId)
                      }
                      className="w-full"
                      options={TOMATO_VARIETY_LIST.map((v) => ({
                        value: v.id,
                        label: v.name,
                      }))}
                      triggerClassName="h-9 w-full rounded-xl border border-[#DCE3D9] bg-white px-2.5 text-xs font-semibold text-[#18231D]"
                    />
                    <input
                      type="date"
                      value={plantDate}
                      max={todayIso}
                      onChange={(e) => setPlantDate(e.target.value || todayIso)}
                      className="h-9 rounded-xl border border-[#DCE3D9] bg-white px-2.5 text-xs font-medium text-[#18231D]"
                    />
                  </div>

                  <RealLifeAgeControl
                    ageDays={computeAgeDaysFromPlantedAt(plantDate, todayIso)}
                    onChangeAgeDays={(days) =>
                      setPlantDate(offsetIsoDate(todayIso, -days))
                    }
                    label="Umur Asli Tanaman di Kebun (HST)"
                  />

                  <div className="flex flex-col gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={summary.empty === 0}
                      className="w-full rounded-full"
                      onClick={plantAllEmptySlots}
                      leftIcon={<Sprout className="h-3.5 w-3.5" />}
                    >
                      {summary.empty > 0
                        ? `Tanam Semua Petak Kosong (${summary.empty})`
                        : 'Semua Petak Sudah Terisi'}
                    </Button>

                    {summary.planted > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full rounded-full bg-white"
                        onClick={() => applyAgeToAllPlantedSlots(plantDate)}
                        leftIcon={
                          <Clock className="h-3.5 w-3.5 text-[#174C38]" />
                        }
                      >
                        Sesuaikan Umur (
                        {computeAgeDaysFromPlantedAt(plantDate, todayIso)} HST)
                        ke Semua Pohon ({summary.planted})
                      </Button>
                    )}

                    {summary.planted > 0 && (
                      <button
                        type="button"
                        onClick={() => setClearAllConfirmOpen(true)}
                        className="inline-flex h-8.5 w-full items-center justify-center gap-1.5 rounded-full border border-[#F3C5C4] bg-white text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Kosongkan Seluruh Lahan
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Compact Diseased Quick-Jump Card (only shown when diseased > 0, or subtle status) */}
            {!inspecting && summary.diseased > 0 && (
              <div className="rounded-2xl border border-[#F3C5C4] bg-[#FEF2F2]/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-[#991B1B]">
                    Tanaman Bergejala ({summary.diseased})
                  </h4>
                </div>

                <div className="mt-2 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                  {summary.diseasedIndices.map((idx) => {
                    const p = getPlantPlacement(
                      idx,
                      layout.bedCount,
                      layout.rowsPerBed
                    );
                    const d = layout.slots[idx]?.disease ?? 'Healthy';
                    const vis = DISEASE_VISUALS[d];
                    const active = idx === safeSelectedIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setSelectedIndex(idx);
                          setPanelTab('slot');
                          focusPlantRef.current?.(idx);
                        }}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer',
                          active
                            ? 'border-[#174C38] bg-[#174C38] text-white'
                            : 'border-[#E2E8DF] bg-white text-[#18231D] hover:bg-[#EFF2EC]'
                        )}
                      >
                        <span
                          className={cn(
                            'h-2 w-2 rounded-full',
                            active ? 'bg-[#B8E986]' : vis.dotClass
                          )}
                        />
                        <span>{p.label}</span>
                        <span className="opacity-75">
                          · {DISEASE_GUIDES[d].indonesianName.split(' (')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={slotIndexToClear !== null}
        onClose={() => setSlotIndexToClear(null)}
        onConfirm={() => {
          if (slotIndexToClear !== null) {
            clearSlot(slotIndexToClear);
            setSlotIndexToClear(null);
          }
        }}
        title="Yakin ingin mencabut tanaman ini?"
        subtitle="Cabut Tanaman dari Petak"
        description={
          slotIndexToClear !== null ? (
            <>
              Tanaman pada petak{' '}
              <strong className="text-[#18231D]">
                {
                  getPlantPlacement(
                    slotIndexToClear,
                    layout.bedCount,
                    layout.rowsPerBed
                  ).label
                }
              </strong>{' '}
              akan dihapus dari denah kebun 3D.
            </>
          ) : undefined
        }
        confirmLabel="Ya, Cabut Tanaman"
      />

      <ConfirmDialog
        open={clearAllConfirmOpen}
        onClose={() => setClearAllConfirmOpen(false)}
        onConfirm={() => {
          clearEntirePlot();
          setClearAllConfirmOpen(false);
        }}
        title="Yakin ingin mengosongkan seluruh lahan?"
        subtitle="Reset Seluruh Lahan"
        description={
          <>
            Semua <strong className="text-[#18231D]">{summary.planted}</strong>{' '}
            tanaman pada lahan{' '}
            <strong className="text-[#18231D]">{farmName}</strong> akan dihapus
            dari denah 3D.
          </>
        }
        confirmLabel="Ya, Kosongkan Lahan"
      />
    </Card>
  );
}
