import * as THREE from 'three';
import type { BadgeTone } from '@/components/ui/Badge';
import type { TomatoDiseaseClass } from '@/types/domain';

export interface DiseaseVisualStyle {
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

export const DISEASE_VISUALS: Record<TomatoDiseaseClass, DiseaseVisualStyle> = {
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

export type DiseasedClass = Exclude<TomatoDiseaseClass, 'Healthy'>;

export const DISEASED_CLASSES: DiseasedClass[] = [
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
export function createDiseaseBadgeSpriteTexture(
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

    drawRoundedRect();
    ctx.lineWidth = 8;
    ctx.strokeStyle = palette.border;
    ctx.stroke();

    ctx.strokeStyle = '#145338';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(52, 204);
    ctx.lineTo(74, 182);
    ctx.stroke();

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

export function disposeGroupResources(
  target: THREE.Object3D,
  sharedTextures?: Set<THREE.Texture>
) {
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
          if (sharedTextures) {
            const map = (m as { map?: THREE.Texture | null }).map;
            if (map && !sharedTextures.has(map)) map.dispose();
            const bump = (m as { bumpMap?: THREE.Texture | null }).bumpMap;
            if (bump && !sharedTextures.has(bump)) bump.dispose();
          }
          m.dispose();
        }
      });
    }
  });
}

// [heightOffset, yawRad, pitchRad, rollRad, scale, minStageRank (0=seedling,1=veg,2=flower,3=fruit)]
export const LEAF_NODES: ReadonlyArray<
  readonly [number, number, number, number, number, number]
> = [
  [0.14, 0.2, 0.25, 0.12, 0.56, 0],
  [0.16, 2.3, 0.22, -0.14, 0.54, 0],
  [0.2, 4.4, 0.28, 0.1, 0.58, 0],
  [0.26, 0.75, -0.12, 0.18, 0.96, 1],
  [0.29, 2.85, -0.15, -0.15, 0.98, 1],
  [0.32, 4.95, -0.1, 0.14, 0.94, 1],
  [0.37, 1.8, -0.04, -0.18, 1.02, 1],
  [0.41, 3.9, -0.06, 0.16, 1.0, 1],
  [0.45, 5.95, 0.02, -0.12, 0.96, 1],
  [0.52, 0.45, 0.06, 0.14, 1.06, 1],
  [0.56, 2.55, 0.04, -0.16, 1.04, 1],
  [0.62, 4.65, 0.08, 0.12, 0.98, 2],
  [0.68, 1.45, 0.12, -0.14, 0.92, 2],
  [0.74, 3.55, 0.16, 0.15, 0.88, 2],
  [0.82, 5.55, 0.22, -0.12, 0.82, 2],
  [0.88, 0.95, 0.26, 0.1, 0.76, 3],
  [0.94, 3.05, 0.3, -0.1, 0.68, 3],
  [1.0, 5.1, 0.36, 0.08, 0.6, 3],
];

// 4 lateral stem branches [heightY, yawRad, pitchUpRad, minStageRank]
export const BRANCH_NODES: ReadonlyArray<
  readonly [number, number, number, number]
> = [
  [0.34, 0.75, 0.32, 1],
  [0.46, 3.9, 0.36, 1],
  [0.6, 2.35, 0.38, 2],
  [0.74, 5.25, 0.42, 2],
];

// 5 yellow star blossom positions [dx, dyFromGround, dz]
export const FLOWER_OFFSETS: ReadonlyArray<readonly [number, number, number]> =
  [
    [0.14, 0.96, 0.1],
    [-0.13, 1.02, -0.09],
    [0.09, 1.09, -0.11],
    [-0.11, 0.92, 0.12],
    [0.04, 1.15, 0.06],
  ];

export const STAGE_RANK = {
  seedling: 0,
  vegetative: 1,
  flowering: 2,
  fruiting: 3,
  harvest: 4,
} as const;
