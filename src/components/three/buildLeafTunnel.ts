import * as THREE from 'three';
import {
  createCurvedTomatoLeafGeometry,
  createSoilTexture,
  createTomatoFruitGeometry,
  createTomatoLeafletTexture,
} from './buildFarmPlotEnvironment';
import { createSymptomLeafTexture } from './education3dShared';
import { TOMATO_DISEASE_CLASSES, type TomatoDiseaseClass } from '@/types/domain';

/**
 * Procedural greenhouse "Leaf Inspection Tunnel": a hoop-house corridor lined with
 * trellised tomato rows (fully instanced for mobile-friendly draw calls) and six
 * illuminated specimen stations, one per supported leaf condition.
 *
 * The specimen leaves reuse the same illustrative symptom textures as the education labs.
 * They are visual teaching aids only, never model predictions.
 */

export const TUNNEL_RADIUS = 3.1;
export const TUNNEL_WALL = 0.55;
export const TUNNEL_Z_ENTRANCE = 3;
export const STATION_FIRST_Z = -6.5;
export const STATION_SPACING = 7.6;

const SPECIMEN_SIZE = 0.95;
const LIME = new THREE.Color('#B8E986');

/**
 * Render layer seen only by the handheld phone's camera (AR-style overlays such as the
 * symptom markers). The player's eye camera never enables it, so the leaf itself stays clean
 * and all scan feedback lives on the phone screen.
 */
export const PHONE_ONLY_LAYER = 2;

/** Illustrative lesion centers in the 512px symptom-texture space (see createSymptomLeafTexture). */
const LESION_POINTS: Record<TomatoDiseaseClass, Array<[number, number]>> = {
  Healthy: [],
  'Early Blight': [
    [215, 205],
    [325, 300],
  ],
  'Late Blight': [[395, 245]],
  'Bacterial Spot': [
    [180, 198],
    [260, 316],
    [316, 206],
    [386, 248],
  ],
  'Leaf Mold': [
    [205, 195],
    [315, 192],
    [275, 318],
  ],
  'Target Spot': [
    [185, 200],
    [305, 196],
    [368, 262],
    [242, 310],
  ],
};

export interface TunnelStation {
  disease: TomatoDiseaseClass;
  side: 1 | -1;
  z: number;
  anchor: THREE.Vector3;
  normal: THREE.Vector3;
  flipper: THREE.Group;
  swayer: THREE.Group;
  markerMat: THREE.MeshBasicMaterial;
  markers: THREE.Mesh[];
  padMat: THREE.MeshBasicMaterial;
}

export type TunnelWeatherMode = 'cerah' | 'senja' | 'hujan' | 'petir';

export interface TunnelBird {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftInner: THREE.Group;
  leftOuter: THREE.Group;
  rightInner: THREE.Group;
  rightOuter: THREE.Group;
  tail: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  flapSpeed: number;
  glidePhase: number;
  scale: number;
}

export interface TunnelSunShaft {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  baseOpacity: number;
  phase: number;
}

export interface TunnelSplashSpec {
  x: number;
  z: number;
  phase: number;
  speed: number;
  maxScale: number;
}

export interface TunnelLightningBolt {
  core: THREE.LineSegments;
  halo: THREE.LineSegments;
  coreMat: THREE.LineBasicMaterial;
  haloMat: THREE.LineBasicMaterial;
}

export interface TunnelButterfly {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  ampX: number;
  ampY: number;
  ampZ: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

export interface TunnelBee {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

export interface TunnelWindmill {
  rotor: THREE.Group;
  speedMul: number;
}

export interface TunnelAgriDrone {
  group: THREE.Group;
  rotors: THREE.Mesh[];
  beaconMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
}

export interface TunnelSprinkler {
  head: THREE.Group;
  sprayMat: THREE.MeshBasicMaterial;
  phase: number;
}

export interface TunnelMistSpec {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
}

export interface TunnelAtmosphereAssets {
  windStrength: { value: number };
  rainOpacity: { value: number };
  wetness: { value: number };
  lightningFlash: { value: number };
  skyMat: THREE.MeshBasicMaterial;
  sunDiscMat: THREE.MeshBasicMaterial;
  sunHaloMat: THREE.MeshBasicMaterial;
  sunVisualGroup: THREE.Group;
  mountainNearMat: THREE.MeshLambertMaterial;
  mountainFarMat: THREE.MeshLambertMaterial;
  cloudLobeMat: THREE.MeshLambertMaterial;
  farCloudMat: THREE.MeshBasicMaterial;
  aisleMat: THREE.MeshStandardMaterial;
  floorMat: THREE.MeshStandardMaterial;
  soilMat: THREE.MeshStandardMaterial;
  mulchMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  lampMat: THREE.MeshBasicMaterial;
  sensorLedMat: THREE.MeshBasicMaterial;
  dustMat: THREE.PointsMaterial;
  glintMat: THREE.PointsMaterial;
  puddleMat: THREE.MeshPhysicalMaterial;
  reflectionMat: THREE.ShaderMaterial;
  splashMat: THREE.MeshBasicMaterial;
  splashMesh: THREE.InstancedMesh;
  splashSpecs: TunnelSplashSpec[];
  mistMat: THREE.MeshBasicMaterial;
  mistMesh: THREE.InstancedMesh;
  mistSpecs: TunnelMistSpec[];
  sunShafts: TunnelSunShaft[];
  birds: TunnelBird[];
  butterflies: TunnelButterfly[];
  bees: TunnelBee[];
  windmills: TunnelWindmill[];
  drone: TunnelAgriDrone;
  sprinklers: TunnelSprinkler[];
  windLeaves: THREE.InstancedMesh;
  windLeafSpecs: Array<{
    x: number;
    y: number;
    z: number;
    speedX: number;
    speedY: number;
    speedZ: number;
    spin: number;
    phase: number;
    scale: number;
  }>;
  rainLines: THREE.LineSegments;
  lightningBolts: TunnelLightningBolt[];
}

export interface LeafTunnelAssets {
  group: THREE.Group;
  stations: TunnelStation[];
  zExit: number;
  /** Seconds fed to the foliage & dust wind shader; the scene advances it every frame. */
  windTime: { value: number };
  /** Soft highland morning clouds drifting gently above the greenhouse complex. */
  clouds: THREE.Group;
  dust: THREE.Points;
  atmosphere: TunnelAtmosphereAssets;
  dispose: () => void;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shortDiseaseLabel(disease: TomatoDiseaseClass): string {
  switch (disease) {
    case 'Healthy':
      return 'Daun Sehat';
    case 'Early Blight':
      return 'Bercak Kering';
    case 'Late Blight':
      return 'Hawar Daun';
    case 'Bacterial Spot':
      return 'Bercak Bakteri';
    case 'Leaf Mold':
      return 'Jamur Daun';
    case 'Target Spot':
      return 'Bercak Target';
  }
}

function createLabelTexture(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  w: number,
  h: number,
  hdScale = 1
): THREE.CanvasTexture {
  const scale = Math.max(1, Math.min(hdScale, 2048 / Math.max(w, h)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(scale, scale);
    draw(ctx, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const FONT_STACK = "'Plus Jakarta Sans', Inter, system-ui, sans-serif";

function createStationTagTexture(index: number, disease: TomatoDiseaseClass) {
  return createLabelTexture(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      roundRect(ctx, 4, 4, w - 8, h - 8, 34);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#D4DDD0';
      ctx.stroke();

      roundRect(ctx, 26, 30, 108, h - 60, 24);
      ctx.fillStyle = '#174C38';
      ctx.fill();
      ctx.fillStyle = '#B8E986';
      ctx.font = `700 58px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(index + 1).padStart(2, '0'), 80, h / 2 + 2);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#5E6D64';
      ctx.font = `600 24px ${FONT_STACK}`;
      ctx.fillText('TITIK INSPEKSI', 156, h / 2 - 26);
      ctx.fillStyle = '#18231D';
      ctx.font = `700 40px ${FONT_STACK}`;
      ctx.fillText(shortDiseaseLabel(disease), 156, h / 2 + 20);
    },
    512,
    176,
    2
  );
}

/** Soft radial glow used for the floor light pools under each station. */
function createGlowTexture() {
  return createLabelTexture(
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.4)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    128,
    128
  );
}

/** Natural weathered sandstone/concrete paver texture with recessed mortar & subtle edge dampness. */
function createWalkwayPaverTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#9EA79A';
      ctx.fillRect(0, 0, w, h);

      const rand = mulberry32(8421);
      const rows = 8;
      const cols = 4;
      const tileW = w / cols;
      const tileH = h / rows;

      for (let r = 0; r < rows; r++) {
        const offset = r % 2 === 0 ? 0 : tileW * 0.5;
        for (let c = -1; c <= cols; c++) {
          const x = c * tileW + offset;
          const y = r * tileH;
          const shade = 188 + Math.floor((rand() - 0.5) * 20);
          const warm = Math.floor((rand() - 0.2) * 7);
          ctx.fillStyle = `rgb(${shade + warm}, ${shade + 4}, ${shade - 5})`;
          ctx.fillRect(x + 3, y + 3, tileW - 6, tileH - 6);

          // Top-left bevel highlight & bottom-right shadow
          ctx.strokeStyle = 'rgba(244,248,240,0.34)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 4, y + 4, tileW - 8, tileH - 8);
          ctx.strokeStyle = 'rgba(54,64,50,0.22)';
          ctx.beginPath();
          ctx.moveTo(x + 3, y + tileH - 3);
          ctx.lineTo(x + tileW - 3, y + tileH - 3);
          ctx.lineTo(x + tileW - 3, y + 3);
          ctx.stroke();
        }
      }

      // Fine aggregate speckle & subtle organic staining
      for (let i = 0; i < 2400; i++) {
        const px = rand() * w;
        const py = rand() * h;
        const alpha = 0.04 + rand() * 0.09;
        ctx.fillStyle = rand() > 0.5 ? `rgba(60,72,56,${alpha})` : `rgba(242,246,238,${alpha * 0.7})`;
        ctx.fillRect(px, py, 2, 2);
      }

      const edgeL = ctx.createLinearGradient(0, 0, w * 0.2, 0);
      edgeL.addColorStop(0, 'rgba(66, 78, 52, 0.34)');
      edgeL.addColorStop(1, 'rgba(66, 78, 52, 0)');
      ctx.fillStyle = edgeL;
      ctx.fillRect(0, 0, w * 0.2, h);

      const edgeR = ctx.createLinearGradient(w, 0, w * 0.8, 0);
      edgeR.addColorStop(0, 'rgba(66, 78, 52, 0.34)');
      edgeR.addColorStop(1, 'rgba(66, 78, 52, 0)');
      ctx.fillStyle = edgeR;
      ctx.fillRect(w * 0.8, 0, w * 0.2, h);
    },
    512,
    512,
    2
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Weathered concrete foundation knee-wall texture with subtle soil-splash moss at bottom. */
function createConcreteWallTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#B8BFB3';
      ctx.fillRect(0, 0, w, h);
      const rand = mulberry32(2719);
      for (let i = 0; i < 1400; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const alpha = 0.04 + rand() * 0.09;
        ctx.fillStyle = rand() > 0.5 ? `rgba(74,82,70,${alpha})` : `rgba(240,244,236,${alpha})`;
        ctx.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 3);
      }
      // Faint moss & soil splash band along lower skirt
      const moss = ctx.createLinearGradient(0, h, 0, h * 0.35);
      moss.addColorStop(0, 'rgba(68, 86, 54, 0.42)');
      moss.addColorStop(0.45, 'rgba(82, 96, 66, 0.16)');
      moss.addColorStop(1, 'rgba(82, 96, 66, 0)');
      ctx.fillStyle = moss;
      ctx.fillRect(0, h * 0.35, w, h * 0.65);
    },
    256,
    128
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Painterly sunlit cumulus cloud texture with warm ivory crest, airy wispy edges, and soft cool base. */
function createCloudPuffTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const rand = mulberry32(6613);
      // Soft atmospheric under-haze bed (gives flat realistic cumulus base)
      const baseGrad = ctx.createRadialGradient(w * 0.5, h * 0.68, w * 0.08, w * 0.5, h * 0.66, w * 0.44);
      baseGrad.addColorStop(0.0, 'rgba(205, 224, 240, 0.52)');
      baseGrad.addColorStop(0.62, 'rgba(222, 236, 248, 0.26)');
      baseGrad.addColorStop(1.0, 'rgba(222, 236, 248, 0.0)');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, w, h);

      // Multi-layered sunlit billowing cumulus towers
      const puffs: ReadonlyArray<readonly [number, number, number, number]> = [
        [0.18, 0.68, 0.17, 0.62],
        [0.31, 0.56, 0.22, 0.78],
        [0.44, 0.44, 0.26, 0.90],
        [0.57, 0.42, 0.25, 0.88],
        [0.69, 0.54, 0.21, 0.76],
        [0.81, 0.66, 0.16, 0.58],
        [0.38, 0.64, 0.21, 0.74],
        [0.52, 0.62, 0.23, 0.76],
        [0.64, 0.65, 0.19, 0.68],
      ];
      puffs.forEach(([px, py, pr, alpha]) => {
        const cx = px * w;
        const cy = py * h;
        const rad = pr * w;
        const g = ctx.createRadialGradient(
          cx - rad * 0.14,
          cy - rad * 0.30,
          rad * 0.05,
          cx,
          cy,
          rad
        );
        g.addColorStop(0.0, `rgba(255, 254, 250, ${alpha})`);
        g.addColorStop(0.45, `rgba(246, 250, 255, ${alpha * 0.72})`);
        g.addColorStop(0.76, `rgba(226, 238, 248, ${alpha * 0.28})`);
        g.addColorStop(1.0, 'rgba(212, 228, 242, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      });

      // Delicate sunlit wispy cotton edges along upper ridges
      for (let i = 0; i < 16; i++) {
        const cx = w * (0.2 + rand() * 0.6);
        const cy = h * (0.34 + rand() * 0.3);
        const rad = w * (0.04 + rand() * 0.07);
        const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rad);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    512,
    256
  );
}

/** Feathery drooping highland conifer / cemara needle texture for organic pine silhouettes. */
function createPineBoughTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const r = mulberry32(99173);
      // Soft evergreen core near top/center tapering into feathery needle sprays at the bottom rim
      const coreGrad = ctx.createLinearGradient(0, 0, 0, h);
      coreGrad.addColorStop(0.0, '#5A9454');
      coreGrad.addColorStop(0.45, '#3E7A48');
      coreGrad.addColorStop(0.82, '#2B5E3A');
      coreGrad.addColorStop(1.0, 'rgba(32, 74, 46, 0)');
      ctx.fillStyle = coreGrad;
      ctx.fillRect(0, 0, w, h * 0.84);

      // Layered individual drooping conifer needle sprays breaking up the silhouette cleanly
      const colors = ['#285A38', '#336E44', '#44844D', '#5B9D56', '#74B263'];
      for (let i = 0; i < 340; i++) {
        const bx = r() * w;
        const by = r() * h * 0.92;
        const len = 14 + r() * 26;
        const spread = (r() - 0.5) * 0.55;
        ctx.strokeStyle = colors[Math.floor(r() * colors.length)]!;
        ctx.lineWidth = 2.2 + r() * 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.sin(spread) * len, by + Math.cos(spread) * len);
        ctx.stroke();
      }

      // Crisp feathered alpha fringe along the bottom 22% so pine tiers never look like solid cones
      ctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 42; i++) {
        const nx = (i / 41) * w + (r() - 0.5) * 8;
        const ny = h * (0.86 + r() * 0.14);
        const rad = 8 + r() * 14;
        const g = ctx.createRadialGradient(nx, ny, 2, nx, ny, rad);
        g.addColorStop(0, 'rgba(0,0,0,0.95)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(nx, ny, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    },
    256,
    256
  );
}

/** Warm weathered cedar/timber plank texture for raised bed walls. */
function createTimberPlankTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#6E4F35';
      ctx.fillRect(0, 0, w, h);

      const rand = mulberry32(9917);
      const planks = 3;
      const plankH = h / planks;

      for (let p = 0; p < planks; p++) {
        const py = p * plankH;
        const baseR = 112 + Math.floor((rand() - 0.5) * 14);
        const baseG = 78 + Math.floor((rand() - 0.5) * 10);
        const baseB = 52 + Math.floor((rand() - 0.5) * 8);
        ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        ctx.fillRect(0, py, w, plankH - 3);

        // Wood grain streaks
        for (let g = 0; g < 36; g++) {
          ctx.strokeStyle =
            rand() > 0.45 ? 'rgba(54,34,18,0.18)' : 'rgba(176,136,96,0.14)';
          ctx.lineWidth = 1 + rand() * 1.8;
          ctx.beginPath();
          const gy = py + 4 + rand() * (plankH - 10);
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(
            w * 0.33,
            gy + (rand() - 0.5) * 8,
            w * 0.66,
            gy + (rand() - 0.5) * 8,
            w,
            gy
          );
          ctx.stroke();
        }

        // Plank seam shadow
        ctx.fillStyle = 'rgba(34, 20, 10, 0.55)';
        ctx.fillRect(0, py + plankH - 3, w, 3);
      }
    },
    512,
    256,
    2
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Agricultural silver-black plastic mulch with subtle creases & planting holes. */
function createMulchTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#444C46');
      grad.addColorStop(0.25, '#68716A');
      grad.addColorStop(0.5, '#778179');
      grad.addColorStop(0.75, '#646D66');
      grad.addColorStop(1, '#444C46');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const rand = mulberry32(4312);
      // Soft plastic tension creases
      for (let i = 0; i < 48; i++) {
        const y = rand() * h;
        ctx.strokeStyle =
          rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,28,22,0.16)';
        ctx.lineWidth = 1 + rand() * 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(w * 0.5, y + (rand() - 0.5) * 26, w, y + (rand() - 0.5) * 12);
        ctx.stroke();
      }

      // Soil-rimmed planting holes down the center
      for (let r = 0; r < 2; r++) {
        const cy = (r + 0.5) * (h / 2);
        const cx = w * 0.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.fillStyle = '#3C2B1E';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#252B27';
        ctx.stroke();
      }
    },
    256,
    256
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Crushed volcanic gravel strip texture for side drainage channels. */
function createGravelTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#9BA495';
      ctx.fillRect(0, 0, w, h);
      const rand = mulberry32(7109);
      for (let i = 0; i < 2400; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 1.2 + rand() * 3.2;
        const v = 115 + Math.floor(rand() * 75);
        ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v - 5})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.72, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    256,
    256
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Crisp sunlit morning sky gradient dome texture (vibrant clear blue sky contrasting fluffy white 3D clouds). */
function createSkyDomeTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0.0, '#2678CC');
      grad.addColorStop(0.22, '#4CA0E6');
      grad.addColorStop(0.4, '#82C4F2');
      grad.addColorStop(0.5, '#BFE3FA');
      grad.addColorStop(0.55, '#CBE6F7');
      grad.addColorStop(1.0, '#7EA86A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Warm golden morning sun disc & atmospheric scatter halo
      const sx = w * 0.62;
      const sy = h * 0.28;
      const sunHalo = ctx.createRadialGradient(sx, sy, 4, sx, sy, w * 0.24);
      sunHalo.addColorStop(0, 'rgba(255, 253, 236, 0.96)');
      sunHalo.addColorStop(0.16, 'rgba(255, 246, 212, 0.52)');
      sunHalo.addColorStop(0.52, 'rgba(255, 244, 206, 0.14)');
      sunHalo.addColorStop(1, 'rgba(255, 244, 206, 0)');
      ctx.fillStyle = sunHalo;
      ctx.fillRect(0, 0, w, h);

      // Delicate high-altitude wispy cirrus streaks
      const rand = mulberry32(3197);
      for (let i = 0; i < 28; i++) {
        const cx = rand() * w;
        const cy = h * (0.1 + rand() * 0.24);
        const rx = 34 + rand() * 96;
        const ry = 4 + rand() * 11;
        const alpha = 0.08 + rand() * 0.16;
        const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
        cg.addColorStop(0, `rgba(255,255,255,${alpha})`);
        cg.addColorStop(0.65, `rgba(242,248,255,${alpha * 0.45})`);
        cg.addColorStop(1, 'rgba(242,248,255,0)');
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.restore();
      }
    },
    1024,
    512
  );
}

/** Micro-textured mottled leaf surface for 3D volumetric tree crowns so lobes read richly leafy. */
function createCanopySurfaceTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#4B8640';
      ctx.fillRect(0, 0, w, h);
      const rand = mulberry32(5519);
      const greens = ['#2C5A2B', '#3A7034', '#4B883F', '#5E9E4A', '#76B657', '#89C563'];
      for (let i = 0; i < 720; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const rx = 5 + rand() * 11;
        const ry = 3 + rand() * 6;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = greens[Math.floor(rand() * greens.length)]!;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
    256,
    256
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/** Smoothly sculpted soft atmospheric 3D cumulus cloud puff (high-segment gentle billow). */
function createSculptedCloudLobeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 20, 14);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const topCol = new THREE.Color('#FFFFFF');
  const midCol = new THREE.Color('#F5FAFF');
  const botCol = new THREE.Color('#CFE2F4');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);

    // Multi-frequency soft cumulus billow with naturally flattened cumulus base
    const billow =
      1 +
      0.11 * Math.sin(ox * 2.8 + oy * 2.2) +
      0.075 * Math.cos(oz * 3.1 - ox * 1.9) +
      0.045 * Math.sin(oy * 4.5 + oz * 3.8);
    const x = ox * billow * 1.32;
    const z = oz * billow * 1.12;
    const y = (oy < 0 ? oy * 0.38 : oy * 0.78) * billow;
    pos.setXYZ(i, x, y, z);

    const hNorm = Math.min(1, Math.max(0, (oy + 0.72) / 1.62));
    if (hNorm > 0.42) {
      tmp.copy(midCol).lerp(topCol, (hNorm - 0.42) / 0.58);
    } else {
      tmp.copy(botCol).lerp(midCol, hNorm / 0.42);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Gently curved tapered organic tree trunk with flared root buttress. */
function createOrganicTrunkGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.11, 0.24, 3.2, 10, 6, false);
  geo.translate(0, 1.6, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.min(1, Math.max(0, y / 3.2));
    // Flared organic root collar at bottom
    const flare = t < 0.22 ? 1 + (1 - t / 0.22) * (1 - t / 0.22) * 0.52 : 1;
    // Slight living bend in trunk posture
    const bendX = Math.sin(t * Math.PI * 0.85) * 0.14;
    const bendZ = Math.cos(t * Math.PI * 0.6) * 0.06 - 0.06;
    pos.setXYZ(i, x * flare + bendX, y, z * flare + bendZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Smoothly sculpted 3D foliage crown core (high-segment organic canopy volume). */
function createOrganicCanopyLobeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 18, 13);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const lowCol = new THREE.Color('#3C6E36');
  const midCol = new THREE.Color('#86BF66');
  const highCol = new THREE.Color('#E6F6B3');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);

    // Rich multi-octave organic canopy cluster undulation
    const ruffle =
      1 +
      0.13 * Math.sin(ox * 4.2 + oz * 3.4) +
      0.09 * Math.cos(oy * 4.8 - ox * 3.1) +
      0.05 * Math.sin(oz * 6.2 + oy * 5.1);
    const x = ox * ruffle * 1.12;
    const z = oz * ruffle * 1.12;
    const y = oy * ruffle * (oy < 0 ? 0.68 : 0.92);
    pos.setXYZ(i, x, y, z);

    // Sunlit crown gradient baked into vertex colors
    const shadeT = Math.min(1, Math.max(0, (oy + 0.88) / 1.78 + ox * 0.14));
    if (shadeT > 0.5) {
      tmp.copy(midCol).lerp(highCol, (shadeT - 0.5) / 0.5);
    } else {
      tmp.copy(lowCol).lerp(midCol, shadeT / 0.5);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Organic drooping scalloped evergreen pine/cemara tier geometry (open bottom for feathery foliage edge). */
function createPineTierGeometry(): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(1.22, 1.48, 22, 5, true);
  geo.translate(0, 0.74, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const lowCol = new THREE.Color('#3A6D42');
  const highCol = new THREE.Color('#D5EEB2');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = Math.min(1, Math.max(0, y / 1.48));
    const ang = Math.atan2(z, x);
    // Natural drooping evergreen bough scallops around circumference
    const scallop = 1 + (1 - t) * (0.2 * Math.sin(ang * 8.0) + 0.1 * Math.cos(ang * 5.0));
    const droop = (1 - t) * (1 - t) * (0.22 + 0.12 * Math.cos(ang * 6.0));
    // Slight concave bell curve (real cemara branches flare outward gracefully at tips)
    const flare = 1 + Math.pow(1 - t, 2.2) * 0.22;
    x *= scallop * flare;
    z *= scallop * flare;
    y -= Math.max(0, droop);
    pos.setXYZ(i, x, y, z);

    tmp.copy(lowCol).lerp(highCol, Math.min(1, t * 0.88 + 0.14));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Gently cupped 3D bough spray geometry for leafy outer silhouettes around tree crowns. */
function createCurvedBoughCardGeometry(size: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(size, size, 3, 3);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r2 = (x * x + y * y) / (size * size * 0.5);
    pos.setZ(i, -r2 * size * 0.16);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Rich tileable tropical highland meadow grass texture. */
function createMeadowGrassTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#537D43';
      ctx.fillRect(0, 0, w, h);

      const rand = mulberry32(6029);
      // Soft dappled earth/moss patches
      for (let i = 0; i < 95; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 18 + rand() * 52;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        const tones = [
          'rgba(66,105,52,0.34)',
          'rgba(104,142,74,0.3)',
          'rgba(126,154,84,0.22)',
          'rgba(78,94,52,0.24)',
        ];
        g.addColorStop(0, tones[Math.floor(rand() * tones.length)]!);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine overlapping grass blades
      const bladeColors = ['#3B6530', '#4A783C', '#5E9149', '#73A656', '#84AE5E', '#677E43'];
      for (let i = 0; i < 3600; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 5 + rand() * 11;
        const ang = (rand() - 0.5) * 1.1;
        ctx.strokeStyle = bladeColors[Math.floor(rand() * bladeColors.length)]!;
        ctx.lineWidth = 0.8 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.sin(ang) * len * 0.5, y - Math.cos(ang) * len);
        ctx.stroke();
      }
    },
    512,
    512
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Weathered bark texture for realistic highland tree trunks & fence posts. */
function createBarkTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#5B4634';
      ctx.fillRect(0, 0, w, h);
      const rand = mulberry32(4871);
      for (let i = 0; i < 180; i++) {
        const x = rand() * w;
        const wStrip = 1.5 + rand() * 4;
        ctx.fillStyle =
          rand() > 0.55
            ? 'rgba(42,30,21,0.42)'
            : rand() > 0.45
              ? 'rgba(116,96,74,0.3)'
              : 'rgba(72,96,56,0.18)'; // faint highland moss
        ctx.fillRect(x, 0, wStrip, h);
      }
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(30,20,12,0.35)' : 'rgba(148,124,96,0.18)';
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 5, 10 + rand() * 30);
      }
    },
    128,
    256
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Alpha-tested overlapping leafy branch spray for organic non-blocky trees & bushes. */
function createFoliageClusterTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const rand = mulberry32(9053);
      // Darker core twigs behind the leaves
      ctx.strokeStyle = 'rgba(66, 52, 34, 0.55)';
      ctx.lineWidth = 3;
      for (let t = 0; t < 7; t++) {
        const ang = (t / 7) * Math.PI * 2 + rand() * 0.4;
        ctx.beginPath();
        ctx.moveTo(w / 2, h / 2 + 12);
        ctx.lineTo(w / 2 + Math.cos(ang) * 76, h / 2 + Math.sin(ang) * 64);
        ctx.stroke();
      }
      const shades = ['#244E26', '#316531', '#3F7A3A', '#519044', '#65A44F', '#7CB55D'];
      for (let i = 0; i < 126; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = Math.pow(rand(), 0.78) * (w * 0.37);
        const cx = w / 2 + Math.cos(ang) * dist;
        const cy = h / 2 + Math.sin(ang) * dist * 0.88;
        const rx = 11 + rand() * 17;
        const ry = 6 + rand() * 9;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang + (rand() - 0.5) * 1.8);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        const crownBias = cy < h * 0.44 ? 3 : cy > h * 0.65 ? 0 : 1;
        const pick = Math.min(shades.length - 1, crownBias + Math.floor(rand() * 3));
        ctx.fillStyle = shades[pick]!;
        ctx.fill();
        // Subtle sunlit leaf midrib
        ctx.strokeStyle = 'rgba(205,235,152,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.65, 0);
        ctx.lineTo(rx * 0.65, 0);
        ctx.stroke();
        ctx.restore();
      }
    },
    256,
    256
  );
}

/** Alpha-tested clump of wild grass blades for grounding greenhouse edges & fence posts. */
function createGrassTuftTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const rand = mulberry32(1543);
      const colors = ['#38662E', '#487C38', '#5C9444', '#72AA52', '#8BB861'];
      for (let i = 0; i < 34; i++) {
        const bx = w * (0.14 + rand() * 0.72);
        const bw = 4 + rand() * 5;
        const bh = h * (0.38 + rand() * 0.56);
        const bend = (bx - w * 0.5) * (0.35 + rand() * 0.45) + (rand() - 0.5) * 32;
        ctx.fillStyle = colors[Math.floor(rand() * colors.length)]!;
        ctx.beginPath();
        ctx.moveTo(bx - bw * 0.5, h);
        ctx.quadraticCurveTo(bx + bend * 0.35, h - bh * 0.55, bx + bend, h - bh);
        ctx.quadraticCurveTo(bx + bend * 0.35 + bw * 0.5, h - bh * 0.5, bx + bw * 0.5, h);
        ctx.closePath();
        ctx.fill();
      }
    },
    256,
    192
  );
}

/** Ultra-fine silver-green agricultural insect-screen mesh texture for greenhouse vents. */
function createInsectNetTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(226, 236, 224, 0.08)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(198, 214, 198, 0.36)';
      ctx.lineWidth = 1;
      for (let i = 0; i < w; i += 4) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
      }
      for (let j = 0; j < h; j += 4) {
        ctx.beginPath();
        ctx.moveTo(0, j);
        ctx.lineTo(w, j);
        ctx.stroke();
      }
    },
    64,
    64
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Soft feathered crepuscular volumetric sunbeam / god-ray texture. */
function createGodRayTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const vGrad = ctx.createLinearGradient(0, 0, 0, h);
      vGrad.addColorStop(0.0, 'rgba(255, 250, 232, 0.0)');
      vGrad.addColorStop(0.14, 'rgba(255, 248, 224, 0.55)');
      vGrad.addColorStop(0.55, 'rgba(255, 245, 212, 0.32)');
      vGrad.addColorStop(0.88, 'rgba(255, 244, 208, 0.08)');
      vGrad.addColorStop(1.0, 'rgba(255, 244, 208, 0.0)');

      // Layered soft vertical light striations for realistic sunlight filtering through glass arches
      const rays = [
        [0.24, 0.16, 0.45],
        [0.44, 0.24, 0.85],
        [0.6, 0.2, 0.7],
        [0.76, 0.15, 0.4],
      ];
      rays.forEach(([cx, rw, alpha]) => {
        ctx.save();
        ctx.globalAlpha = alpha!;
        const x0 = cx! * w;
        const half = rw! * w;
        const hGrad = ctx.createLinearGradient(x0 - half, 0, x0 + half, 0);
        hGrad.addColorStop(0, 'rgba(255, 250, 232, 0)');
        hGrad.addColorStop(0.5, 'rgba(255, 250, 232, 1)');
        hGrad.addColorStop(1, 'rgba(255, 250, 232, 0)');
        ctx.fillStyle = hGrad;
        ctx.fillRect(x0 - half, 0, half * 2, h);
        ctx.restore();
      });
      ctx.globalCompositeOperation = 'destination-in';
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    },
    128,
    256
  );
}

/** Soft cinematic bokeh disc for airborne pollen & sunlit dust particles. */
function createSoftGlowDiscTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
      g.addColorStop(0.0, 'rgba(255, 255, 246, 1)');
      g.addColorStop(0.28, 'rgba(255, 251, 230, 0.82)');
      g.addColorStop(0.62, 'rgba(255, 246, 205, 0.22)');
      g.addColorStop(1.0, 'rgba(255, 246, 205, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    64,
    64
  );
}

/** Delicate specular light-glint sprite ("kilatan cahaya") for sunlit motes & wet dew. */
function createLightGlintTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx * 0.72);
      core.addColorStop(0, 'rgba(255, 255, 255, 1)');
      core.addColorStop(0.22, 'rgba(255, 249, 224, 0.85)');
      core.addColorStop(0.55, 'rgba(235, 255, 230, 0.16)');
      core.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, w, h);

      // Subtle anamorphic light streaks
      const drawStreak = (rx: number, ry: number, alpha: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(rx, ry);
        const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        sg.addColorStop(0, `rgba(255, 255, 245, ${alpha})`);
        sg.addColorStop(0.45, `rgba(255, 248, 220, ${alpha * 0.35})`);
        sg.addColorStop(1, 'rgba(255, 248, 220, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawStreak(cx * 0.92, cy * 0.09, 0.85);
      drawStreak(cx * 0.09, cy * 0.72, 0.65);
    },
    64,
    64
  );
}

/** Organic seamless puddle alpha mask pooling along stone walkway pavers during rain. */
function createPuddleMaskTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      const r = mulberry32(88421);
      // Soft wet film baseline across pavers with richer organic mirror puddles
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 28; i++) {
        const px = (0.14 + r() * 0.72) * w;
        const py = r() * h;
        const rx = (0.16 + r() * 0.24) * w;
        const ry = (0.05 + r() * 0.1) * h;
        [-h, 0, h].forEach((yOff) => {
          ctx.save();
          ctx.translate(px, py + yOff);
          ctx.scale(1, ry / rx);
          const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
          g.addColorStop(0.0, 'rgba(255,255,255,0.92)');
          g.addColorStop(0.58, 'rgba(255,255,255,0.58)');
          g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }
    },
    256,
    512
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Subtle concentric & wind-rippled water bump map for realistic wet puddle reflections. */
function createWaterRippleBumpTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      const r = mulberry32(55109);
      for (let i = 0; i < 36; i++) {
        const cx = r() * w;
        const cy = r() * h;
        const rad = 10 + r() * 22;
        ctx.strokeStyle = 'rgba(220,220,220,0.24)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(50,50,50,0.18)';
        ctx.beginPath();
        ctx.arc(cx, cy, rad * 0.62, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    256,
    256
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Crisp ring texture for animated expanding raindrop splash ripples on wet puddles. */
function createSplashRingTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const g = ctx.createRadialGradient(cx, cy, cx * 0.56, cx, cy, cx * 0.98);
      g.addColorStop(0.0, 'rgba(230, 245, 255, 0)');
      g.addColorStop(0.35, 'rgba(230, 245, 255, 0.18)');
      g.addColorStop(0.68, 'rgba(245, 252, 255, 0.85)');
      g.addColorStop(0.84, 'rgba(215, 238, 255, 0.25)');
      g.addColorStop(1.0, 'rgba(215, 238, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    64,
    64
  );
}

/**
 * High-detail procedural plumage texture for highland birds (warm chestnut-slate coverts,
 * dark tapered primary flight feathers, and sunlit cream-ivory chest/underwing shading).
 */
function createBirdPlumageTexture(variant: 'swallow' | 'dove' | 'swift'): THREE.CanvasTexture {
  const palettes = {
    swallow: { upper: '#3D4B54', mid: '#56646C', tip: '#242B30', shaft: '#B9C4C8', belly: '#ECE6DA' },
    dove: { upper: '#6E5C4E', mid: '#8C7A6B', tip: '#362E28', shaft: '#DDD3C5', belly: '#F2ECE2' },
    swift: { upper: '#495248', mid: '#647061', tip: '#293028', shaft: '#C7D1C4', belly: '#E8E6DC' },
  };
  const pal = palettes[variant];
  return createLabelTexture(
    (ctx, w, h) => {
      // Base feather gradient from leading edge (top) to trailing primary tips (bottom)
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0.0, pal.belly);
      g.addColorStop(0.28, pal.mid);
      g.addColorStop(0.66, pal.upper);
      g.addColorStop(1.0, pal.tip);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Layered primary & secondary feather vane striations
      for (let i = 0; i < 22; i++) {
        const y = (i / 21) * h;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(20,24,22,0.22)' : 'rgba(255,250,240,0.14)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, y * 0.72);
        ctx.quadraticCurveTo(w * 0.52, y * 0.88 + 6, w, y);
        ctx.stroke();

        // Delicate pale feather shaft (rachis)
        ctx.strokeStyle = pal.shaft;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(w * 0.08, y * 0.74);
        ctx.lineTo(w * 0.96, y * 0.98);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Soft sunlit wing-covert sheen
      const sheen = ctx.createRadialGradient(w * 0.35, h * 0.22, 6, w * 0.35, h * 0.22, w * 0.55);
      sheen.addColorStop(0, 'rgba(255, 250, 236, 0.28)');
      sheen.addColorStop(1, 'rgba(255, 250, 236, 0.0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);
    },
    256,
    256
  );
}

/** Smooth aerodynamic avian body (head, neck, rounded breast, streamlined rump) aligned along +Z. */
function createSculptedBirdBodyGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.22), // tail root
    new THREE.Vector2(0.022, -0.17),
    new THREE.Vector2(0.044, -0.10),
    new THREE.Vector2(0.062, -0.02), // mid torso
    new THREE.Vector2(0.068, 0.05),  // full chest
    new THREE.Vector2(0.054, 0.11),  // shoulder
    new THREE.Vector2(0.038, 0.155), // neck tuck
    new THREE.Vector2(0.046, 0.195), // head crown
    new THREE.Vector2(0.036, 0.232), // forehead
    new THREE.Vector2(0.015, 0.252), // beak base
    new THREE.Vector2(0.001, 0.258),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  // Rotate so +Y lathe axis points along +Z flight direction, slightly flattened vertically
  geo.rotateX(Math.PI / 2);
  geo.scale(0.88, 0.96, 1.0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Cambered inner airfoil wing section (shoulder to wrist, x = 0..0.34*side).
 * Has subtle 3D camber arch so wings catch sunlight organically rather than looking like flat paper.
 */
function createBirdInnerWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const segsX = 6;
  const segsZ = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ix = 0; ix <= segsX; ix++) {
    const u = ix / segsX; // 0 = shoulder, 1 = wrist joint
    const x = side * u * 0.34;
    // Leading edge sweeps gently forward-then-back; trailing edge tapers naturally
    const zLead = 0.095 - u * 0.035;
    const zTrail = -0.125 + u * 0.022;
    for (let iz = 0; iz <= segsZ; iz++) {
      const v = iz / segsZ; // 0 = leading edge, 1 = trailing edge
      const z = zLead + (zTrail - zLead) * v;
      // Subtle airfoil camber: highest near 32% chord, slight thickness taper at trailing edge
      const camber = Math.sin(v * Math.PI) * (0.024 - u * 0.006);
      const arch = Math.sin(u * Math.PI * 0.5) * 0.014;
      positions.push(x, camber + arch, z);
      uvs.push(u * 0.52, v);
    }
  }

  for (let ix = 0; ix < segsX; ix++) {
    for (let iz = 0; iz < segsZ; iz++) {
      const a = ix * (segsZ + 1) + iz;
      const b = (ix + 1) * (segsZ + 1) + iz;
      const c = (ix + 1) * (segsZ + 1) + (iz + 1);
      const d = ix * (segsZ + 1) + (iz + 1);
      if (side === 1) {
        indices.push(a, d, b, b, d, c);
      } else {
        indices.push(a, b, d, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Swept tapered outer primary wingtip (wrist to feather tip, local x = 0..0.42*side).
 * Attaches as a child of the inner wing for natural 2-joint phase-lagged wingtip flexion.
 */
function createBirdOuterWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const segsX = 7;
  const segsZ = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ix = 0; ix <= segsX; ix++) {
    const u = ix / segsX; // 0 = wrist, 1 = wingtip
    const x = side * u * 0.42;
    // Graceful backward sweep + tapered primary feather tip
    const zLead = 0.06 - u * 0.145 - u * u * 0.04;
    const zTrail = -0.103 - u * 0.055 + u * u * 0.025;
    for (let iz = 0; iz <= segsZ; iz++) {
      const v = iz / segsZ;
      const z = zLead + (zTrail - zLead) * v;
      const camber = Math.sin(v * Math.PI) * 0.015 * (1 - u * 0.72);
      // Slight graceful upward primary feather tip curl
      const tipCurl = u * u * 0.022;
      positions.push(x, camber + tipCurl, z);
      uvs.push(0.52 + u * 0.48, v);
    }
  }

  for (let ix = 0; ix < segsX; ix++) {
    for (let iz = 0; iz < segsZ; iz++) {
      const a = ix * (segsZ + 1) + iz;
      const b = (ix + 1) * (segsZ + 1) + iz;
      const c = (ix + 1) * (segsZ + 1) + (iz + 1);
      const d = ix * (segsZ + 1) + (iz + 1);
      if (side === 1) {
        indices.push(a, d, b, b, d, c);
      } else {
        indices.push(a, b, d, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sleek gently forked swallow/swift tail fan attached at the bird's rump. */
function createBirdTailGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.028, 0);
  shape.lineTo(-0.095, -0.21);
  shape.quadraticCurveTo(-0.045, -0.17, 0, -0.135);
  shape.quadraticCurveTo(0.045, -0.17, 0.095, -0.21);
  shape.lineTo(0.028, 0);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 5);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a forked jagged 3D sky lightning bolt geometry (pairs of vertices for LineSegments). */
function createForkedLightningGeometry(
  seed: number,
  height: number,
  spread: number
): THREE.BufferGeometry {
  const r = mulberry32(seed);
  const segs: number[] = [];
  let x = 0;
  let y = height;
  let z = 0;
  const steps = 11;
  for (let i = 0; i < steps; i++) {
    const t = (i + 1) / steps;
    const nx = x + (r() - 0.48) * spread * (1.2 - t * 0.35);
    const ny = height * (1 - t);
    const nz = z + (r() - 0.5) * spread * 0.55;
    segs.push(x, y, z, nx, ny, nz);

    // Secondary dramatic fork branches in upper/mid bolt
    if (i >= 2 && i <= 7 && r() > 0.42) {
      let bx = nx;
      let by = ny;
      let bz = nz;
      const bDir = r() > 0.5 ? 1 : -1;
      const bSteps = 3 + Math.floor(r() * 3);
      for (let b = 0; b < bSteps; b++) {
        const bnx = bx + bDir * (0.45 + r() * 0.95) * (spread * 0.35);
        const bny = by - (height / steps) * (0.75 + r() * 0.45);
        const bnz = bz + (r() - 0.5) * spread * 0.35;
        segs.push(bx, by, bz, bnx, bny, bnz);
        bx = bnx;
        by = bny;
        bz = bnz;
      }
    }
    x = nx;
    y = ny;
    z = nz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
  return geo;
}

/**
 * Crisp painted translucent swallowtail / monarch wing canvas texture (alpha cutout)
 * so greenhouse butterflies look organic and luminous instead of flat triangles.
 */
function createButterflyWingTexture(
  palette: 'birdwing' | 'limeSwallowtail' | 'monarch'
): THREE.CanvasTexture {
  const cfg = {
    birdwing: { base: '#F5C53A', inner: '#FFF1A8', border: '#241D18', accent: '#E07A22' },
    limeSwallowtail: { base: '#F2EBB5', inner: '#FCFBE0', border: '#2C261F', accent: '#D8A938' },
    monarch: { base: '#E9852E', inner: '#F9BC63', border: '#221A16', accent: '#C84E1A' },
  }[palette];

  return createLabelTexture(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);

      // Draw graceful forewing + scalloped hindwing silhouette (hinged at x = 0)
      const drawSilhouette = () => {
        ctx.beginPath();
        ctx.moveTo(4, h * 0.42);
        // Forewing sweeping outward & upward
        ctx.bezierCurveTo(w * 0.28, h * 0.04, w * 0.88, h * 0.06, w * 0.94, h * 0.34);
        ctx.bezierCurveTo(w * 0.96, h * 0.50, w * 0.72, h * 0.58, w * 0.56, h * 0.60);
        // Hindwing with subtle swallowtail scallop
        ctx.bezierCurveTo(w * 0.76, h * 0.68, w * 0.70, h * 0.92, w * 0.44, h * 0.94);
        ctx.bezierCurveTo(w * 0.24, h * 0.95, w * 0.10, h * 0.78, 4, h * 0.60);
        ctx.closePath();
      };

      // Dark velvety border outer fill
      drawSilhouette();
      ctx.fillStyle = cfg.border;
      ctx.fill();

      // Inner luminous wing color clipped inside silhouette
      ctx.save();
      drawSilhouette();
      ctx.clip();

      const grad = ctx.createRadialGradient(w * 0.18, h * 0.48, 8, w * 0.42, h * 0.48, w * 0.74);
      grad.addColorStop(0.0, cfg.inner);
      grad.addColorStop(0.58, cfg.base);
      grad.addColorStop(0.84, cfg.accent);
      grad.addColorStop(0.95, cfg.border);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Delicate dark wing venation radiating from thorax
      ctx.strokeStyle = cfg.border;
      ctx.lineWidth = 4.2;
      const veinTargets: ReadonlyArray<readonly [number, number]> = [
        [w * 0.86, h * 0.16],
        [w * 0.94, h * 0.32],
        [w * 0.84, h * 0.48],
        [w * 0.64, h * 0.57],
        [w * 0.66, h * 0.76],
        [w * 0.46, h * 0.92],
        [w * 0.24, h * 0.86],
      ];
      veinTargets.forEach(([vx, vy]) => {
        ctx.beginPath();
        ctx.moveTo(6, h * 0.48);
        ctx.quadraticCurveTo(vx * 0.52, (h * 0.48 + vy) * 0.48, vx, vy);
        ctx.stroke();
      });

      // Tiny ivory pearl spots along the dark outer margin
      ctx.fillStyle = 'rgba(255, 252, 240, 0.92)';
      const spots: ReadonlyArray<readonly [number, number, number]> = [
        [w * 0.83, h * 0.18, 4.2],
        [w * 0.88, h * 0.28, 3.8],
        [w * 0.85, h * 0.40, 3.6],
        [w * 0.74, h * 0.50, 3.2],
        [w * 0.63, h * 0.74, 3.6],
        [w * 0.51, h * 0.86, 3.6],
        [w * 0.35, h * 0.88, 3.2],
      ];
      spots.forEach(([sx, sy, sr]) => {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    },
    256,
    256
  );
}

/** Gently cambered textured butterfly wing geometry (hinged at x = 0, spans 0.105m). */
function createButterflyWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const segsX = 4;
  const segsZ = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ix = 0; ix <= segsX; ix++) {
    const u = ix / segsX;
    const x = side * u * 0.115;
    for (let iz = 0; iz <= segsZ; iz++) {
      const v = iz / segsZ; // 0 = front (forewing tip), 1 = back (hindwing)
      const z = (0.5 - v) * 0.125;
      // Subtle organic arch so wings catch greenhouse light naturally
      const y = Math.sin(u * Math.PI * 0.75) * 0.008;
      positions.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }
  for (let ix = 0; ix < segsX; ix++) {
    for (let iz = 0; iz < segsZ; iz++) {
      const a = ix * (segsZ + 1) + iz;
      const b = (ix + 1) * (segsZ + 1) + iz;
      const c = (ix + 1) * (segsZ + 1) + (iz + 1);
      const d = ix * (segsZ + 1) + (iz + 1);
      if (side === 1) {
        indices.push(a, d, b, b, d, c);
      } else {
        indices.push(a, b, d, b, c, d);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Fuzzy striped golden-amber & espresso bumblebee body texture for tomato blossom pollinators. */
function createBeeBodyTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#E8A825';
      ctx.fillRect(0, 0, w, h);
      // Natural fuzzy dark bands across thorax & abdomen
      ctx.fillStyle = '#231B14';
      ctx.fillRect(0, h * 0.0, w, h * 0.18); // head
      ctx.fillRect(0, h * 0.34, w, h * 0.16);
      ctx.fillRect(0, h * 0.60, w, h * 0.16);
      ctx.fillRect(0, h * 0.84, w, h * 0.16);
    },
    64,
    128
  );
}

/** Smooth sun glow corona texture for the open highland sky. */
function createSunCoronaTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
      g.addColorStop(0.0, 'rgba(255, 253, 236, 1.0)');
      g.addColorStop(0.16, 'rgba(255, 245, 204, 0.85)');
      g.addColorStop(0.42, 'rgba(255, 232, 168, 0.28)');
      g.addColorStop(0.76, 'rgba(255, 224, 150, 0.06)');
      g.addColorStop(1.0, 'rgba(255, 224, 150, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    128,
    128
  );
}

/** Layered highland mountain ridge silhouette geometry encircling the distant horizon. */
function createHighlandMountainRingGeometry(
  radius: number,
  baseHeight: number,
  peakAmp: number,
  seed: number
): THREE.BufferGeometry {
  const segs = 96;
  const geo = new THREE.CylinderGeometry(radius, radius * 1.04, baseHeight, segs, 4, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    // Keep top rim organically undulating like Lembang / Tangkuban Perahu ridges
    if (y > -baseHeight * 0.45) {
      const t = (y + baseHeight * 0.5) / baseHeight;
      const ridge =
        Math.sin(ang * 3 + seed) * 0.52 +
        Math.sin(ang * 7 - seed * 1.3) * 0.3 +
        Math.cos(ang * 13 + seed * 0.7) * 0.18;
      // Frame a slightly grander peak directly visible out the rear valley exit (ang ~ -PI/2)
      const rearBoost = Math.max(0, Math.cos(ang + Math.PI / 2)) * 0.55;
      const extraY = Math.max(0, (ridge + 0.75 + rearBoost) * peakAmp) * t;
      pos.setY(i, y + extraY);
    }
  }
  geo.translate(0, baseHeight * 0.5 - 1.2, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Subtle corrugated UV polycarbonate film ribbing texture for realistic greenhouse skin. */
function createFilmSheenTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      for (let x = 0; x < w; x++) {
        const wave = Math.sin((x / w) * Math.PI * 2 * 16);
        const shade = Math.round(238 + wave * 14);
        ctx.fillStyle = `rgb(${shade}, ${Math.min(255, shade + 4)}, ${Math.min(255, shade + 1)})`;
        ctx.fillRect(x, 0, 1, h);
      }
      // Faint seam lines mimicking overlapping greenhouse film bays
      ctx.fillStyle = 'rgba(170, 190, 172, 0.28)';
      ctx.fillRect(0, 0, 3, h);
      ctx.fillRect(w * 0.5, 0, 3, h);
    },
    256,
    64
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Builds a smooth contoured soil ridge mound for realistic outdoor beds. */
function createSoilMoundGeometry(width: number, height: number, length: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const tw = width * 0.36;
  shape.moveTo(-hw, 0);
  shape.quadraticCurveTo(-hw * 0.92, height * 0.85, -tw, height);
  shape.lineTo(tw, height);
  shape.quadraticCurveTo(hw * 0.92, height * 0.85, hw, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.28,
    bevelSize: 0.12,
    bevelSegments: 2,
    steps: 1,
  });
  geo.translate(0, 0, -length / 2);
  return geo;
}

function leafLocalPoint(cx: number, cy: number, size: number): THREE.Vector3 {
  const u = cx / 512;
  const y = (0.5 - cy / 512) * size;
  const archZ = Math.sin(u * Math.PI) * 0.032 - u * u * 0.048;
  const cupZ = Math.abs(y / (size * 0.5)) * 0.014;
  return new THREE.Vector3(u * size - size / 2, y, archZ + cupZ + 0.014);
}

export function buildLeafTunnel(opts: {
  compact: boolean;
  maxAnisotropy?: number;
}): LeafTunnelAssets {
  const { compact, maxAnisotropy = 8 } = opts;
  const rand = mulberry32(20261222);
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];

  const stationCount = TOMATO_DISEASE_CLASSES.length;
  const lastStationZ = STATION_FIRST_Z - (stationCount - 1) * STATION_SPACING;
  const zExit = lastStationZ - 8;
  const tunnelLength = TUNNEL_Z_ENTRANCE - zExit;
  const tunnelMidZ = (TUNNEL_Z_ENTRANCE + zExit) / 2;

  // ---------- Sunlit exterior sky dome, clouds & misty highland valley ----------
  const windTime = { value: 0 };
  const windStrength = { value: 1.0 };
  const rainOpacity = { value: 0.0 };
  const wetness = { value: 0.0 };
  const lightningFlash = { value: 0.0 };
  const skyTex = createSkyDomeTexture();
  textures.push(skyTex);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    color: new THREE.Color('#FFFFFF'),
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(165, 36, 24),
    skyMat
  );
  skyDome.position.set(0, -3, tunnelMidZ);
  group.add(skyDome);

  // ---------- Radiant open-sky sun halo & layered Lembang highland mountain horizon ----------
  const sunCoronaTex = createSunCoronaTexture();
  textures.push(sunCoronaTex);
  const sunVisualGroup = new THREE.Group();
  sunVisualGroup.position.set(16, 23, zExit - 56);
  const sunDiscMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFFCE8'),
    transparent: true,
    opacity: 0.96,
    fog: false,
    depthWrite: false,
  });
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), sunDiscMat);
  const sunHaloMat = new THREE.MeshBasicMaterial({
    map: sunCoronaTex,
    color: new THREE.Color('#FFEFC2'),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    fog: false,
    depthWrite: false,
  });
  const sunHalo = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), sunHaloMat);
  sunHalo.position.z = -0.1;
  sunVisualGroup.add(sunHalo, sunDisc);
  group.add(sunVisualGroup);

  const mountainFarMat = new THREE.MeshLambertMaterial({
    color: new THREE.Color('#8FB3BC'),
    emissive: new THREE.Color('#537B89'),
    emissiveIntensity: 0.25,
    side: THREE.BackSide,
    fog: true,
  });
  const mountainFar = new THREE.Mesh(
    createHighlandMountainRingGeometry(132, 11.5, 11.5, 1.4),
    mountainFarMat
  );
  mountainFar.position.set(0, -0.6, tunnelMidZ - 14);
  group.add(mountainFar);

  const mountainNearMat = new THREE.MeshLambertMaterial({
    color: new THREE.Color('#66997A'),
    emissive: new THREE.Color('#2F5A3E'),
    emissiveIntensity: 0.2,
    side: THREE.BackSide,
    fog: true,
  });
  const mountainNear = new THREE.Mesh(
    createHighlandMountainRingGeometry(96, 6.2, 6.8, 3.8),
    mountainNearMat
  );
  mountainNear.position.set(0, -0.5, tunnelMidZ - 12);
  group.add(mountainNear);

  // ---------- Airy sunlit layered cumulus clouds (painterly atmospheric depth, zero blocky blobs) ----------
  const clouds = new THREE.Group();
  clouds.position.set(0, 0, tunnelMidZ);
  const cloudTex = createCloudPuffTexture();
  textures.push(cloudTex);
  const cloudLobeGeo = createSculptedCloudLobeGeometry();
  const cloudLobeMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    emissive: new THREE.Color('#EDF6FD'),
    emissiveIntensity: 0.62,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    fog: false,
  });

  interface CloudClusterSpec {
    x: number;
    y: number;
    z: number;
    scale: number;
    puffs: number;
  }
  const rearCloudBaseZ = zExit - tunnelMidZ;
  // Softly spaced high-altitude cumulus banks across the open highland valley
  const cloudSpecs: CloudClusterSpec[] = [
    { x: -38, y: 21.5, z: -22, scale: 1.8, puffs: 4 },
    { x: 40, y: 22.0, z: -28, scale: 1.85, puffs: 4 },
    { x: -24, y: 20.5, z: rearCloudBaseZ - 42, scale: 2.1, puffs: 5 },
    { x: 26, y: 19.5, z: rearCloudBaseZ - 48, scale: 2.15, puffs: 5 },
    { x: 2, y: 23.0, z: rearCloudBaseZ - 66, scale: 2.35, puffs: 5 },
  ];
  if (!compact) {
    cloudSpecs.push(
      { x: -42, y: 20.0, z: 18, scale: 1.7, puffs: 4 },
      { x: 38, y: 20.8, z: 24, scale: 1.75, puffs: 4 }
    );
  }

  const totalCloudPuffs = cloudSpecs.reduce((sum, c) => sum + c.puffs, 0);
  const cloudMeshes = new THREE.InstancedMesh(cloudLobeGeo, cloudLobeMat, totalCloudPuffs);
  const cloudDummy = new THREE.Object3D();
  let cPuffIdx = 0;
  cloudSpecs.forEach((c) => {
    const yaw = rand() * Math.PI;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    for (let p = 0; p < c.puffs; p++) {
      const frac = c.puffs === 1 ? 0 : p / (c.puffs - 1) - 0.5;
      const lx = frac * 3.8 * c.scale + (rand() - 0.5) * 0.45 * c.scale;
      const lz = (rand() - 0.5) * 1.25 * c.scale;
      const dome = Math.max(0, 1 - Math.abs(frac) * 1.65);
      const ly = dome * 0.52 * c.scale + (rand() - 0.35) * 0.16 * c.scale;

      const rx = (1.2 + dome * 0.58 + rand() * 0.25) * c.scale;
      const ry = (0.38 + dome * 0.32 + rand() * 0.12) * c.scale;
      const rz = (0.95 + dome * 0.36 + rand() * 0.22) * c.scale;

      cloudDummy.position.set(
        c.x + lx * cosY - lz * sinY,
        c.y + ly,
        c.z + lx * sinY + lz * cosY
      );
      cloudDummy.rotation.set(
        (rand() - 0.5) * 0.1,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.08
      );
      cloudDummy.scale.set(rx, ry, rz);
      cloudDummy.updateMatrix();
      cloudMeshes.setMatrixAt(cPuffIdx++, cloudDummy.matrix);
    }
  });
  cloudMeshes.count = cPuffIdx;
  cloudMeshes.frustumCulled = false;
  clouds.add(cloudMeshes);
  group.add(clouds);

  // Soft painterly cumulus sky banks layered around the highland horizon for genuine photographic depth
  const farCloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.72,
    fog: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const farCloudGeo = new THREE.PlaneGeometry(38, 15);
  const farCloudSpecs: ReadonlyArray<readonly [number, number, number, number]> = [
    [-46, 19.5, -56, 1.15],
    [12, 22.5, -78, 1.35],
    [52, 18.8, -52, 1.12],
    [-22, 17.5, -92, 1.42],
    [42, 20.5, 48, 1.1],
    [-48, 19.0, 44, 1.1],
  ];
  farCloudSpecs.forEach(([fx, fy, fz, fsc]) => {
    const fc = new THREE.Mesh(farCloudGeo, farCloudMat);
    fc.position.set(fx, fy, fz);
    fc.scale.setScalar(fsc);
    fc.lookAt(0, fy * 0.75, 0);
    clouds.add(fc);
  });

  // Wide sunlit meadow grass terrain meeting the open blue sky & cloud horizon cleanly
  const meadowTex = createMeadowGrassTexture();
  meadowTex.repeat.set(60, 68);
  textures.push(meadowTex);
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 380),
    new THREE.MeshStandardMaterial({ map: meadowTex, roughness: 0.98 })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.02, tunnelMidZ - 20);
  group.add(outerGround);

  // Compacted volcanic gravel farm apron & stepping stones in front of the entrance
  const soilTex = createSoilTexture();
  soilTex.wrapS = THREE.RepeatWrapping;
  soilTex.wrapT = THREE.RepeatWrapping;
  soilTex.repeat.set(1, tunnelLength / 1.5);
  textures.push(soilTex);
  const gravelTex = createGravelTexture();
  gravelTex.repeat.set(6, tunnelLength / 1.4);
  textures.push(gravelTex);

  const apronGravelTex = gravelTex.clone();
  apronGravelTex.needsUpdate = true;
  apronGravelTex.repeat.set(5, 4);
  textures.push(apronGravelTex);
  const entranceApron = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 8.2),
    new THREE.MeshStandardMaterial({ map: apronGravelTex, roughness: 0.96 })
  );
  entranceApron.rotation.x = -Math.PI / 2;
  entranceApron.position.set(0, -0.008, TUNNEL_Z_ENTRANCE + 4.1);
  group.add(entranceApron);

  // Stepping stone slabs guiding straight from the farmyard into the tunnel
  const stoneSlabMat = new THREE.MeshStandardMaterial({ color: '#CFD5C9', roughness: 0.88 });
  for (let si = 0; si < 4; si++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.032, 0.56), stoneSlabMat);
    slab.position.set((si % 2 === 0 ? -0.04 : 0.04), 0.004, TUNNEL_Z_ENTRANCE + 0.85 + si * 0.86);
    slab.rotation.y = (rand() - 0.5) * 0.05;
    group.add(slab);
  }

  // Soft baked contact-shadow strips along bed bases & walls so structures feel grounded
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#1A2B1D',
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  // Exterior shared timber, mulch & galvanized steel materials
  const timberTex = createTimberPlankTexture();
  timberTex.repeat.set(tunnelLength / 2.2, 1);
  textures.push(timberTex);
  const mulchTex = createMulchTexture();
  mulchTex.repeat.set(1, tunnelLength / 1.2);
  textures.push(mulchTex);
  const barkTex = createBarkTexture();
  textures.push(barkTex);
  const foliageClusterTex = createFoliageClusterTexture();
  textures.push(foliageClusterTex);
  const grassTuftTex = createGrassTuftTexture();
  textures.push(grassTuftTex);
  const insectNetTex = createInsectNetTexture();
  insectNetTex.repeat.set(tunnelLength * 3.5, 6);
  textures.push(insectNetTex);
  const filmSheenTex = createFilmSheenTexture();
  filmSheenTex.repeat.set(tunnelLength / 5.5, 1);
  textures.push(filmSheenTex);

  const timberMat = new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.88 });
  const timberCapMat = new THREE.MeshStandardMaterial({ color: '#5E422C', roughness: 0.84 });
  const soilMat = new THREE.MeshStandardMaterial({ map: soilTex, roughness: 0.96 });
  const mulchMat = new THREE.MeshStandardMaterial({
    map: mulchTex,
    roughness: 0.42,
    metalness: 0.24,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#EDF1EA',
    roughness: 0.3,
    metalness: 0.62,
  });
  const foliageCardMat = new THREE.MeshStandardMaterial({
    map: foliageClusterTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.02,
    emissive: new THREE.Color('#193A16'),
    emissiveIntensity: 0.18,
  });
  foliageCardMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.uniforms.uWindStrength = windStrength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 eip = instanceMatrix[3].xyz;
          float topW = clamp(uv.y, 0.0, 1.0);
          float sway = sin(uWindTime * 1.85 + eip.x * 0.7 + eip.z * 0.45)
            + 0.45 * sin(uWindTime * 3.1 - eip.z * 0.8);
          transformed.x += sway * 0.095 * uWindStrength * topW * topW;
          transformed.z += sway * 0.055 * uWindStrength * topW * topW;
        #endif`
      );
  };
  foliageCardMat.customProgramCacheKey = () => 'ext-crop-foliage-wind';

  // Shared wind-swaying alpha-tested grass tuft material
  const grassCardMat = new THREE.MeshStandardMaterial({
    map: grassTuftTex,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  grassCardMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.uniforms.uWindStrength = windStrength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 gip = instanceMatrix[3].xyz;
          float gt = clamp(uv.y, 0.0, 1.0);
          transformed.x += sin(uWindTime * 1.9 + gip.x * 0.9 + gip.z * 0.7) * 0.08 * uWindStrength * gt * gt;
        #endif`
      );
  };
  grassCardMat.customProgramCacheKey = () => 'tunnel-grass-wind-v2';

  // ---------- Realistic contoured outdoor raised crop mounds + leafy foliage clusters ----------
  const extMoundGeo = createSoilMoundGeometry(1.06, 0.24, tunnelLength + 3);
  const extCropCardGeo = new THREE.PlaneGeometry(0.68, 0.68);
  extCropCardGeo.translate(0, 0.3, 0);
  const extRowsPerSide = compact ? 1 : 2;
  const extClustersPerRow = Math.floor((tunnelLength + 2) / 1.35);
  const extFoliageCount = extRowsPerSide * 2 * extClustersPerRow * 2;
  const extCropFoliage = new THREE.InstancedMesh(
    extCropCardGeo,
    foliageCardMat,
    extFoliageCount
  );
  const extStakeGeo = new THREE.CylinderGeometry(0.015, 0.018, 0.92, 5);
  extStakeGeo.translate(0, 0.46, 0);
  const extStakeMat = new THREE.MeshStandardMaterial({ color: '#9E855B', roughness: 0.9 });
  const extRowStakes = new THREE.InstancedMesh(
    extStakeGeo,
    extStakeMat,
    extRowsPerSide * 2 * Math.ceil(extClustersPerRow / 2)
  );
  const extLeafPalette = ['#4A8B40', '#589B48', '#3E7A38', '#68AA52', '#4D9042'].map(
    (c) => new THREE.Color(c)
  );
  const propDummy = new THREE.Object3D();
  let extFolIdx = 0;
  let extStakeIdx = 0;
  [-1, 1].forEach((side) => {
    const offsets = extRowsPerSide === 1 ? [5.45] : [5.35, 6.65];
    offsets.forEach((dist) => {
      const rx = side * dist;
      const mound = new THREE.Mesh(extMoundGeo, soilMat);
      mound.position.set(rx, -0.02, tunnelMidZ);
      group.add(mound);

      const mShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.36, tunnelLength + 3.6),
        shadowMat
      );
      mShadow.rotation.x = -Math.PI / 2;
      mShadow.position.set(rx, -0.014, tunnelMidZ);
      group.add(mShadow);

      for (let ci = 0; ci < extClustersPerRow; ci++) {
        const cz = TUNNEL_Z_ENTRANCE + 1.0 - ci * 1.35 + (rand() - 0.5) * 0.25;
        const sc = 0.72 + rand() * 0.42;
        const col = extLeafPalette[Math.floor(rand() * extLeafPalette.length)]!;
        // Crossed foliage spray cards -> organic 3D leafy volume from every angle
        [0, Math.PI / 2].forEach((rotOff) => {
          if (extFolIdx >= extFoliageCount) return;
          propDummy.position.set(rx + (rand() - 0.5) * 0.14, 0.2, cz);
          propDummy.rotation.set((rand() - 0.5) * 0.18, rand() * 0.5 + rotOff, (rand() - 0.5) * 0.15);
          propDummy.scale.set(sc * 1.15, sc * 0.96, sc);
          propDummy.updateMatrix();
          extCropFoliage.setMatrixAt(extFolIdx, propDummy.matrix);
          extCropFoliage.setColorAt(extFolIdx, col);
          extFolIdx++;
        });
        if (ci % 2 === 0 && extStakeIdx < extRowStakes.count) {
          propDummy.position.set(rx + (rand() - 0.5) * 0.08, 0.16, cz);
          propDummy.rotation.set((rand() - 0.5) * 0.08, 0, (rand() - 0.5) * 0.08);
          propDummy.scale.setScalar(0.9 + rand() * 0.2);
          propDummy.updateMatrix();
          extRowStakes.setMatrixAt(extStakeIdx++, propDummy.matrix);
        }
      }
    });
  });
  extCropFoliage.count = extFolIdx;
  extRowStakes.count = extStakeIdx;
  extCropFoliage.frustumCulled = false;
  extRowStakes.frustumCulled = false;
  if (extCropFoliage.instanceColor) extCropFoliage.instanceColor.needsUpdate = true;
  group.add(extCropFoliage, extRowStakes);

  // ---------- Neighboring polytunnel greenhouses (real farm complex flanking left & right) ----------
  const neighborFilmMat = new THREE.MeshStandardMaterial({
    map: filmSheenTex,
    color: '#F2F8F0',
    roughness: 0.18,
    metalness: 0.06,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });
  const neighborR = 2.45;
  const neighborWall = 0.45;
  const neighborLen = tunnelLength - 2.0;
  const neighborZ = tunnelMidZ - 1.5;
  const neighborSkinGeo = new THREE.CylinderGeometry(
    neighborR,
    neighborR,
    neighborLen,
    24,
    1,
    true,
    Math.PI / 2,
    Math.PI
  );
  neighborSkinGeo.rotateX(Math.PI / 2);
  const neighborHoopGeo = new THREE.TorusGeometry(neighborR, 0.032, 5, 24, Math.PI);
  const neighborCapGeo = new THREE.CircleGeometry(neighborR, 24, 0, Math.PI);
  const neighborCapMat = new THREE.MeshStandardMaterial({
    color: '#DDE8DA',
    roughness: 0.55,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
  });
  const neighborRowGeo = createSoilMoundGeometry(0.95, 1.05, neighborLen - 2.2);
  const neighborRowMat = new THREE.MeshStandardMaterial({
    color: '#3F7D3B',
    roughness: 0.9,
  });

  // Neighboring greenhouse ribs batched into one InstancedMesh to minimize draw calls
  const neighborRibZs: number[] = [neighborLen / 2, -neighborLen / 2];
  for (let rz = neighborLen / 2 - 4; rz > -neighborLen / 2; rz -= 4.8) {
    neighborRibZs.push(rz);
  }
  const neighborHoops = new THREE.InstancedMesh(
    neighborHoopGeo,
    frameMat,
    neighborRibZs.length * 2
  );
  const nhDummy = new THREE.Object3D();
  let nhIdx = 0;

  [-1, 1].forEach((side) => {
    const nx = side * 10.9;
    const ng = new THREE.Group();
    ng.position.set(nx, 0, neighborZ);

    const nShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(neighborR * 2 + 1.2, neighborLen + 1.6),
      shadowMat
    );
    nShadow.rotation.x = -Math.PI / 2;
    nShadow.position.y = -0.012;
    ng.add(nShadow);

    const nSkin = new THREE.Mesh(neighborSkinGeo, neighborFilmMat);
    nSkin.position.y = neighborWall;
    ng.add(nSkin);

    [-1, 1].forEach((s2) => {
      const nWall = new THREE.Mesh(new THREE.PlaneGeometry(neighborLen, neighborWall), neighborCapMat);
      nWall.rotation.y = Math.PI / 2;
      nWall.position.set(s2 * neighborR, neighborWall / 2, 0);
      ng.add(nWall);
    });

    // End gable arches & doorway frames
    [neighborLen / 2, -neighborLen / 2].forEach((ez) => {
      const arch = new THREE.Mesh(neighborCapGeo, neighborCapMat);
      arch.position.set(0, neighborWall, ez);
      ng.add(arch);
      const doorFrame = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 2.0),
        new THREE.MeshStandardMaterial({ color: '#3F5D4A', roughness: 0.7, transparent: true, opacity: 0.55 })
      );
      doorFrame.position.set(0, 1.0, ez + Math.sign(ez) * 0.02);
      ng.add(doorFrame);
    });

    // Batch gable + internal ribs along neighboring greenhouse into InstancedMesh
    neighborRibZs.forEach((rz) => {
      nhDummy.position.set(nx, neighborWall, neighborZ + rz);
      nhDummy.rotation.set(0, 0, 0);
      nhDummy.scale.setScalar(1);
      nhDummy.updateMatrix();
      neighborHoops.setMatrixAt(nhIdx++, nhDummy.matrix);
    });

    // Hint of contoured leafy crop rows visible inside neighboring greenhouse
    [-0.95, 0.95].forEach((bx) => {
      const innerRow = new THREE.Mesh(neighborRowGeo, neighborRowMat);
      innerRow.position.set(bx, 0.08, 0);
      ng.add(innerRow);
    });

    group.add(ng);
  });
  neighborHoops.count = nhIdx;
  neighborHoops.frustumCulled = false;
  group.add(neighborHoops);

  // ---------- Timber farm perimeter fence + rainwater tank tower + compost/tool rack ----------
  const fencePostGeo = new THREE.CylinderGeometry(0.052, 0.064, 1.12, 7);
  fencePostGeo.translate(0, 0.56, 0);
  const fenceLen = tunnelLength + 6;
  const fencePostCount = Math.floor(fenceLen / 3.4) + 1;
  const fencePosts = new THREE.InstancedMesh(fencePostGeo, timberMat, fencePostCount * 2);
  let fpIdx = 0;
  [-1, 1].forEach((side) => {
    const fx = side * 7.65;
    for (let i = 0; i < fencePostCount; i++) {
      const fz = TUNNEL_Z_ENTRANCE + 4.4 - i * 3.4;
      propDummy.position.set(fx, -0.02, fz);
      propDummy.rotation.set((rand() - 0.5) * 0.03, rand() * Math.PI, (rand() - 0.5) * 0.03);
      propDummy.scale.set(1, 0.96 + rand() * 0.1, 1);
      propDummy.updateMatrix();
      fencePosts.setMatrixAt(fpIdx++, propDummy.matrix);
    }
    [0.44, 0.88].forEach((ry) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.075, fenceLen + 1.4),
        timberCapMat
      );
      rail.position.set(fx - side * 0.04, ry, tunnelMidZ + 1.4);
      group.add(rail);
    });
  });
  fencePosts.count = fpIdx;
  fencePosts.frustumCulled = false;
  group.add(fencePosts);

  // Realistic Indonesian agricultural water tank tower (molded ribs, X-bracing, valves & piping)
  const tankTower = new THREE.Group();
  tankTower.position.set(3.98, 0, TUNNEL_Z_ENTRANCE - 4.8);
  [-0.5, 0.5].forEach((lx) => {
    [-0.5, 0.5].forEach((lz) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.48, 0.085), timberCapMat);
      leg.position.set(lx, 0.74, lz);
      tankTower.add(leg);
    });
  });
  // Horizontal collar beams & X-bracing on tower frame
  [0.52, 1.38].forEach((by) => {
    [-0.5, 0.5].forEach((sideZ) => {
      const hBeamX = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.055, 0.05), timberCapMat);
      hBeamX.position.set(0, by, sideZ);
      tankTower.add(hBeamX);
    });
    [-0.5, 0.5].forEach((sideX) => {
      const hBeamZ = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 1.08), timberCapMat);
      hBeamZ.position.set(sideX, by, 0);
      tankTower.add(hBeamZ);
    });
  });
  [-0.5, 0.5].forEach((sideZ) => {
    [-1, 1].forEach((dir) => {
      const xBrace = new THREE.Mesh(new THREE.BoxGeometry(0.036, 1.36, 0.032), timberMat);
      xBrace.position.set(0, 0.92, sideZ);
      xBrace.rotation.z = dir * 0.8;
      tankTower.add(xBrace);
    });
  });
  const tankPlatform = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 1.26), timberMat);
  tankPlatform.position.y = 1.48;
  tankTower.add(tankPlatform);
  const tankBodyMat = new THREE.MeshStandardMaterial({
    color: '#254E63',
    roughness: 0.48,
    metalness: 0.08,
  });
  const tankRibMat = new THREE.MeshStandardMaterial({
    color: '#1D4052',
    roughness: 0.44,
    metalness: 0.1,
  });
  const tankDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 1.26, 24), tankBodyMat);
  tankDrum.position.y = 2.15;
  tankTower.add(tankDrum);
  // Molded horizontal structural hoop ribs around the HDPE tank
  [1.68, 1.98, 2.28, 2.58].forEach((ry) => {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.555, 0.018, 6, 24), tankRibMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    tankTower.add(rib);
  });
  const tankLid = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.14, 24), tankBodyMat);
  tankLid.position.y = 2.84;
  tankTower.add(tankLid);
  const tankCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14),
    new THREE.MeshStandardMaterial({ color: '#142329', roughness: 0.5 })
  );
  tankCap.position.y = 2.93;
  tankTower.add(tankCap);
  // Outlet manifold pipe, valve handle & vertical drop cleanly into main greenhouse wall
  const galvPipeMat = new THREE.MeshStandardMaterial({
    color: '#5C6862',
    roughness: 0.38,
    metalness: 0.6,
  });
  const feedPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.9, 8),
    galvPipeMat
  );
  feedPipe.rotation.z = Math.PI / 2;
  feedPipe.position.set(-0.45, 1.56, 0);
  tankTower.add(feedPipe);
  const tankValve = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.09, 0.03),
    new THREE.MeshStandardMaterial({ color: '#C93B2B', roughness: 0.38 })
  );
  tankValve.position.set(-0.62, 1.62, 0.03);
  tankTower.add(tankValve);
  const feedDrop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 1.6, 8),
    galvPipeMat
  );
  feedDrop.position.set(-0.88, 0.78, 0);
  tankTower.add(feedDrop);
  group.add(tankTower);

  // Exterior compost/soil sack stack & woven bamboo baskets (left service corridor, clear of beds)
  const yardRack = new THREE.Group();
  yardRack.position.set(-3.98, 0, TUNNEL_Z_ENTRANCE - 4.4);
  yardRack.rotation.y = 0.08;
  const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 1.05), timberMat);
  pallet.position.y = 0.05;
  yardRack.add(pallet);
  const sackGeo = new THREE.BoxGeometry(0.56, 0.16, 0.38);
  const sackBurlapMat = new THREE.MeshStandardMaterial({ color: '#B49A74', roughness: 0.95 });
  const sackGreenMat = new THREE.MeshStandardMaterial({ color: '#2F6644', roughness: 0.85 });
  [
    [-0.32, 0.18, -0.18, 0.05, sackBurlapMat],
    [-0.3, 0.34, -0.16, -0.06, sackBurlapMat],
    [0.32, 0.18, -0.18, -0.08, sackGreenMat],
    [0.3, 0.34, -0.15, 0.07, sackGreenMat],
    [-0.28, 0.5, -0.14, 0.12, sackGreenMat],
  ].forEach(([sx, sy, sz, ry, mat]) => {
    const sack = new THREE.Mesh(sackGeo, mat as THREE.Material);
    sack.position.set(sx as number, sy as number, sz as number);
    sack.rotation.y = ry as number;
    yardRack.add(sack);
  });
  // Woven bamboo harvest basket beside pallet
  const basketMat = new THREE.MeshStandardMaterial({ color: '#C3A06A', roughness: 0.92 });
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.32, 14, 1, true), basketMat);
  basket.position.set(0.32, 0.26, 0.28);
  yardRack.add(basket);
  group.add(yardRack);

  // ---------- Living 3D Botanical Highland Trees (sculpted trunks, branches, 3D leafy crowns & pines) ----------
  const canopySurfTex = createCanopySurfaceTexture();
  textures.push(canopySurfTex);

  // Wind sway shader helper so all 3D tree crowns, pine tiers, and outer leaf boughs visibly wave in the highland breeze
  const attachTreeWind = (mat: THREE.MeshStandardMaterial, cacheKey: string, amp: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTime;
      shader.uniforms.uWindStrength = windStrength;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 tipPos = instanceMatrix[3].xyz;
            float wave = sin(uWindTime * 1.15 + tipPos.x * 0.24 + tipPos.z * 0.18)
              + 0.48 * sin(uWindTime * 2.35 + tipPos.x * 0.55 - tipPos.z * 0.42);
            float hWeight = clamp((position.y + 1.0) * 0.62, 0.0, 1.5);
            transformed.x += wave * ${(amp * 2.7).toFixed(4)} * uWindStrength * hWeight;
            transformed.z += wave * ${(amp * 1.6).toFixed(4)} * uWindStrength * hWeight;
          #endif`
        );
    };
    mat.customProgramCacheKey = () => `${cacheKey}-v3`;
  };

  const trunkGeo = createOrganicTrunkGeometry();
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.94 });
  const branchGeo = new THREE.CylinderGeometry(0.038, 0.095, 1.75, 6);
  branchGeo.translate(0, 0.875, 0);

  const canopyLobeGeo = createOrganicCanopyLobeGeometry();
  const canopyVolMat = new THREE.MeshStandardMaterial({
    map: canopySurfTex,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.02,
    emissive: new THREE.Color('#224B1D'),
    emissiveIntensity: 0.22,
  });
  attachTreeWind(canopyVolMat, 'tree-vol-wind', 0.09);

  const treeBoughGeo = createCurvedBoughCardGeometry(3.15);
  const treeBoughMat = new THREE.MeshStandardMaterial({
    map: foliageClusterTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.64,
    metalness: 0.02,
    emissive: new THREE.Color('#245420'),
    emissiveIntensity: 0.24,
  });
  attachTreeWind(treeBoughMat, 'tree-bough-wind', 0.12);

  const pineBoughTex = createPineBoughTexture();
  textures.push(pineBoughTex);
  const pineTierGeo = createPineTierGeometry();
  const pineMat = new THREE.MeshStandardMaterial({
    map: pineBoughTex,
    alphaTest: 0.28,
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.02,
    emissive: new THREE.Color('#1B4525'),
    emissiveIntensity: 0.22,
  });
  attachTreeWind(pineMat, 'tree-pine-wind', 0.075);

  const sideBroadleafCount = compact ? 18 : 30;
  const rearBroadleafCount = compact ? 6 : 8;
  const broadleafCount = sideBroadleafCount + rearBroadleafCount;
  const sidePineCount = compact ? 12 : 20;
  const rearPineCount = compact ? 6 : 8;
  const pineCount = sidePineCount + rearPineCount;
  const totalTrees = broadleafCount + pineCount;
  const lobesPerBroadleaf = compact ? 4 : 5;
  const boughsPerBroadleaf = compact ? 9 : 13;
  const branchesPerBroadleaf = 3;
  const tiersPerPine = 5;

  const extTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);
  const extBranches = new THREE.InstancedMesh(
    branchGeo,
    trunkMat,
    broadleafCount * branchesPerBroadleaf
  );
  const extCanopyVolumes = new THREE.InstancedMesh(
    canopyLobeGeo,
    canopyVolMat,
    broadleafCount * lobesPerBroadleaf
  );
  const extCanopies = new THREE.InstancedMesh(
    treeBoughGeo,
    treeBoughMat,
    broadleafCount * boughsPerBroadleaf
  );
  const extPineTiers = new THREE.InstancedMesh(
    pineTierGeo,
    pineMat,
    pineCount * tiersPerPine
  );

  const broadleafPalette = ['#41873E', '#529A48', '#66AA53', '#39783A', '#579F4D', '#73B45A'].map(
    (c) => new THREE.Color(c)
  );
  const pinePalette = ['#2F6E42', '#3A7D4A', '#458A52', '#2A633C'].map((c) => new THREE.Color(c));

  const treeDummy = new THREE.Object3D();
  let trunkIdx = 0;
  let branchIdx = 0;
  let volIdx = 0;
  let boughIdx = 0;
  let pineIdx = 0;

  // Deterministic placement of broadleaf tropical shade trees (flanking entrance, outer treeline & rear valley)
  for (let i = 0; i < broadleafCount; i++) {
    const isRearVista = i >= sideBroadleafCount;
    const side = i % 2 === 0 ? -1 : 1;
    // First 4 trees frame the entrance valley clearly beside the neighboring greenhouses
    const isHeroFlank = !isRearVista && i < 4;
    let tx: number;
    let tz: number;
    let sc: number;
    if (isRearVista) {
      const ri = i - sideBroadleafCount;
      // Frame the rear valley meadow naturally while keeping the central exit mountain panorama open
      const rSide = ri % 2 === 0 ? -1 : 1;
      const spreadX = 5.4 + (ri / Math.max(1, rearBroadleafCount)) * 22 + (rand() - 0.5) * 3.0;
      tx = rSide * spreadX;
      tz = zExit - 5.5 - rand() * 14.5;
      sc = 1.0 + rand() * 0.72;
    } else {
      tx = isHeroFlank
        ? side * (14.4 + (i < 2 ? 0.2 : 2.1))
        : side * (14.2 + rand() * 11.5);
      tz = isHeroFlank
        ? TUNNEL_Z_ENTRANCE - (i < 2 ? 3.5 : 10.5)
        : TUNNEL_Z_ENTRANCE + 6 - rand() * (tunnelLength + 20);
      sc = isHeroFlank ? 1.45 + rand() * 0.32 : 1.05 + rand() * 1.1;
    }
    const trunkH = 3.2 * sc * (0.92 + rand() * 0.28);

    // Sculpted bark trunk with root flare
    treeDummy.position.set(tx, -0.04, tz);
    treeDummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
    treeDummy.scale.set(sc * 0.96, trunkH / 3.2, sc * 0.96);
    treeDummy.updateMatrix();
    extTrunks.setMatrixAt(trunkIdx++, treeDummy.matrix);

    const forkY = trunkH * 0.72;
    const baseCol = broadleafPalette[Math.floor(rand() * broadleafPalette.length)]!;

    // 3 angled woody limbs forking out evenly around the trunk into the 3D crown
    treeDummy.rotation.order = 'YXZ';
    for (let br = 0; br < branchesPerBroadleaf; br++) {
      const bAng = (br / branchesPerBroadleaf) * Math.PI * 2 + rand() * 0.55;
      treeDummy.position.set(tx, forkY, tz);
      treeDummy.rotation.set(0.5 + rand() * 0.28, bAng, (rand() - 0.5) * 0.16);
      treeDummy.scale.set(sc * 0.82, sc * (0.85 + rand() * 0.35), sc * 0.82);
      treeDummy.updateMatrix();
      extBranches.setMatrixAt(branchIdx++, treeDummy.matrix);
    }
    treeDummy.rotation.order = 'XYZ';

    // 5-6 overlapping sculpted 3D ruffled foliage crown lobes (real volume + sunlit crest)
    for (let l = 0; l < lobesPerBroadleaf; l++) {
      const isCrownApex = l === 0;
      const lAng = ((l - 1) / Math.max(1, lobesPerBroadleaf - 1)) * Math.PI * 2 + rand() * 0.45;
      const rad = isCrownApex ? 0.15 * sc : (0.78 + rand() * 0.52) * sc;
      const ly = isCrownApex
        ? trunkH + 1.08 * sc
        : trunkH + (0.28 + (l % 2) * 0.42 + (rand() - 0.4) * 0.22) * sc;
      const lobeSc = (isCrownApex ? 1.06 : 0.78 + rand() * 0.34) * sc;

      treeDummy.position.set(tx + Math.cos(lAng) * rad, ly, tz + Math.sin(lAng) * rad);
      treeDummy.rotation.set(
        (rand() - 0.5) * 0.3,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.3
      );
      treeDummy.scale.set(lobeSc * 1.08, lobeSc * 0.84, lobeSc * 1.08);
      treeDummy.updateMatrix();
      extCanopyVolumes.setMatrixAt(volIdx, treeDummy.matrix);
      const col = baseCol
        .clone()
        .offsetHSL((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.08, isCrownApex ? 0.06 : (rand() - 0.5) * 0.05);
      extCanopyVolumes.setColorAt(volIdx, col);
      volIdx++;
    }

    // Lush outer cupped leafy bough sprays completely breaking up sphere edges into authentic foliage
    for (let c = 0; c < boughsPerBroadleaf; c++) {
      const ring = c < Math.ceil(boughsPerBroadleaf * 0.62) ? 0 : 1;
      const ang = (c / boughsPerBroadleaf) * Math.PI * 2 + rand() * 0.48;
      const rOut = (ring === 0 ? 1.08 + rand() * 0.52 : 0.42 + rand() * 0.45) * sc;
      const by = trunkH + (ring === 0 ? 0.35 + (c % 2) * 0.48 : 1.15 + rand() * 0.42) * sc;
      treeDummy.position.set(tx + Math.cos(ang) * rOut, by, tz + Math.sin(ang) * rOut);
      treeDummy.rotation.set(
        (ring === 0 ? 0.25 : -0.35) + (rand() - 0.5) * 0.36,
        ang + Math.PI / 2,
        (rand() - 0.5) * 0.32
      );
      const bSc = sc * (0.96 + rand() * 0.44);
      treeDummy.scale.set(bSc, bSc * 0.92, bSc);
      treeDummy.updateMatrix();
      extCanopies.setMatrixAt(boughIdx, treeDummy.matrix);
      const col = baseCol.clone().offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.06, ring === 1 ? 0.08 : 0.03);
      extCanopies.setColorAt(boughIdx, col);
      boughIdx++;
    }
  }

  // Tall Indonesian highland pine / cemara gunung spires adding vertical architectural variety & rear foothills grove
  for (let i = 0; i < pineCount; i++) {
    const isRearPine = i >= sidePineCount;
    const side = i % 2 === 0 ? -1 : 1;
    let px: number;
    let pz: number;
    let pSc: number;
    if (isRearPine) {
      const pi = i - sidePineCount;
      const pSide = pi % 2 === 0 ? -1 : 1;
      // Dot the rear hillside edges & gentle valley flank with cemara silhouettes
      px = pSide * (6.2 + (pi / Math.max(1, rearPineCount)) * 25 + (rand() - 0.5) * 3.5);
      pz = zExit - 7.5 - rand() * 17.5;
      pSc = 1.0 + rand() * 0.85;
    } else {
      px = side * (15.0 + rand() * 12.5);
      pz = TUNNEL_Z_ENTRANCE + 4 - rand() * (tunnelLength + 22);
      pSc = 1.15 + rand() * 1.05;
    }
    const pTrunkH = 2.6 * pSc;

    treeDummy.position.set(px, -0.04, pz);
    treeDummy.rotation.set((rand() - 0.5) * 0.04, rand() * Math.PI * 2, (rand() - 0.5) * 0.04);
    treeDummy.scale.set(pSc * 0.72, pTrunkH / 3.2, pSc * 0.72);
    treeDummy.updateMatrix();
    extTrunks.setMatrixAt(trunkIdx++, treeDummy.matrix);

    const pineBaseCol = pinePalette[Math.floor(rand() * pinePalette.length)]!;
    for (let t = 0; t < tiersPerPine; t++) {
      const frac = t / (tiersPerPine - 1);
      const tierY = pTrunkH * 0.55 + t * (1.12 * pSc);
      const tierRad = (1.18 - frac * 0.52) * pSc;
      const tierH = (1.15 - frac * 0.16) * pSc;
      treeDummy.position.set(px, tierY, pz);
      treeDummy.rotation.set(0, rand() * Math.PI * 2, 0);
      treeDummy.scale.set(tierRad, tierH, tierRad);
      treeDummy.updateMatrix();
      extPineTiers.setMatrixAt(pineIdx, treeDummy.matrix);
      const tCol = pineBaseCol.clone().offsetHSL(0, 0.04 * frac, 0.06 * frac);
      extPineTiers.setColorAt(pineIdx, tCol);
      pineIdx++;
    }
  }

  // Lush 3D perimeter flowering hedgerow bushes along the outer fence line
  const bushCount = compact ? 22 : 44;
  const extBushes = new THREE.InstancedMesh(canopyLobeGeo, canopyVolMat, bushCount);
  const bushPalette = ['#3D7D39', '#4E9244', '#5CA24D', '#336C32'].map((c) => new THREE.Color(c));
  for (let i = 0; i < bushCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bx = side * (8.05 + (rand() - 0.5) * 0.45);
    const bz = TUNNEL_Z_ENTRANCE + 3.5 - (i / bushCount) * (tunnelLength + 10);
    const bSc = 0.48 + rand() * 0.36;
    treeDummy.position.set(bx, bSc * 0.45, bz);
    treeDummy.rotation.set(0, rand() * Math.PI * 2, 0);
    treeDummy.scale.set(bSc * 1.15, bSc * 0.78, bSc * 1.35);
    treeDummy.updateMatrix();
    extBushes.setMatrixAt(i, treeDummy.matrix);
    extBushes.setColorAt(i, bushPalette[Math.floor(rand() * bushPalette.length)]!);
  }

  extTrunks.count = trunkIdx;
  extBranches.count = branchIdx;
  extCanopyVolumes.count = volIdx;
  extCanopies.count = boughIdx;
  extPineTiers.count = pineIdx;
  [extTrunks, extBranches, extCanopyVolumes, extCanopies, extPineTiers, extBushes].forEach((m) => {
    m.frustumCulled = false;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  group.add(extTrunks, extBranches, extCanopyVolumes, extCanopies, extPineTiers, extBushes);

  // ---------- Wild wind-swaying grass tufts grounding greenhouse skirts & fence posts ----------
  const grassGeo = new THREE.PlaneGeometry(0.55, 0.38);
  grassGeo.translate(0, 0.18, 0);
  const grassClusters = compact ? 70 : 140;
  const grassTufts = new THREE.InstancedMesh(grassGeo, grassCardMat, grassClusters * 2);
  let gIdx = 0;
  const grassPalette = ['#4E843D', '#629848', '#73A652', '#447636'].map((c) => new THREE.Color(c));
  for (let i = 0; i < grassClusters; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const band = i % 3;
    const gx =
      band === 0
        ? side * (TUNNEL_RADIUS + 0.28 + rand() * 0.65)
        : band === 1
          ? side * (7.2 + (rand() - 0.5) * 0.9)
          : side * (3.6 + rand() * 3.2);
    const gz = TUNNEL_Z_ENTRANCE + 5.2 - rand() * (tunnelLength + 10);
    // Keep front stepping-stone apron clear
    if (gz > TUNNEL_Z_ENTRANCE + 0.2 && Math.abs(gx) < 2.9) continue;

    const gSc = 0.72 + rand() * 0.72;
    const gCol = grassPalette[Math.floor(rand() * grassPalette.length)]!;
    [0, Math.PI / 2].forEach((rotOff) => {
      if (gIdx >= grassTufts.count) return;
      propDummy.position.set(gx, -0.02, gz);
      propDummy.rotation.set(0, rand() * 0.6 + rotOff, 0);
      propDummy.scale.set(gSc, gSc * (0.85 + rand() * 0.35), gSc);
      propDummy.updateMatrix();
      grassTufts.setMatrixAt(gIdx, propDummy.matrix);
      grassTufts.setColorAt(gIdx, gCol);
      gIdx++;
    });
  }
  grassTufts.count = gIdx;
  grassTufts.frustumCulled = false;
  if (grassTufts.instanceColor) grassTufts.instanceColor.needsUpdate = true;
  group.add(grassTufts);

  // ---------- Interior gravel floor, stone-paver walkway & drainage curbs ----------
  const floorMat = new THREE.MeshStandardMaterial({
    map: gravelTex,
    roughness: 0.96,
    metalness: 0.02,
  });
  const greenhouseFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(TUNNEL_RADIUS * 2 + 0.1, tunnelLength + 1.4),
    floorMat
  );
  greenhouseFloor.rotation.x = -Math.PI / 2;
  greenhouseFloor.position.set(0, 0.0, tunnelMidZ);
  group.add(greenhouseFloor);

  const walkwayTex = createWalkwayPaverTexture();
  walkwayTex.repeat.set(1, tunnelLength / 1.5);
  textures.push(walkwayTex);
  const aisleMat = new THREE.MeshStandardMaterial({
    map: walkwayTex,
    roughness: 0.86,
    metalness: 0.04,
  });
  const aisle = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, tunnelLength + 1.2),
    aisleMat
  );
  aisle.rotation.x = -Math.PI / 2;
  aisle.position.set(0, 0.008, tunnelMidZ);
  group.add(aisle);

  // ---------- Wet rain puddle mirror layer + dynamic sky/light/lightning reflection shader ----------
  const puddleMaskTex = createPuddleMaskTexture();
  puddleMaskTex.repeat.set(1, tunnelLength / 5.2);
  textures.push(puddleMaskTex);
  const waterRippleTex = createWaterRippleBumpTexture();
  waterRippleTex.repeat.set(2, tunnelLength / 2.2);
  textures.push(waterRippleTex);

  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#273A46'),
    alphaMap: puddleMaskTex,
    bumpMap: waterRippleTex,
    bumpScale: 0.008,
    roughness: 0.04,
    metalness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0,
    envMapIntensity: 2.6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const puddleMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.34, tunnelLength + 0.8),
    puddleMat
  );
  puddleMesh.rotation.x = -Math.PI / 2;
  puddleMesh.position.set(0, 0.0135, tunnelMidZ);
  puddleMesh.renderOrder = 1;
  group.add(puddleMesh);

  // View-dependent Fresnel specular puddle reflection reflecting overhead ridge lights, rain sky & lightning
  const reflectionMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMask: { value: puddleMaskTex },
      uTime: windTime,
      uWetness: wetness,
      uLightning: lightningFlash,
      uSkyColor: { value: new THREE.Color('#8FB8D4') },
      uLampColor: { value: new THREE.Color('#FFE8B5') },
      uTunnelLen: { value: tunnelLength },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMask;
      uniform float uTime;
      uniform float uWetness;
      uniform float uLightning;
      uniform vec3 uSkyColor;
      uniform vec3 uLampColor;
      uniform float uTunnelLen;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        if (uWetness < 0.01) discard;
        vec2 mUv = vec2(vUv.x, vUv.y * (uTunnelLen / 5.2));
        float mask = texture2D(uMask, mUv).r;
        vec3 V = normalize(cameraPosition - vWorldPos);
        // Grazing-angle Fresnel boost makes wet stone puddles glint realistically as you look down the aisle
        float fresnel = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.4);
        // Subtle wind & raindrop ripple distortion across reflected light bands
        float ripple = 0.86 + 0.14 * sin(vWorldPos.z * 7.5 + uTime * 4.4) * cos(vWorldPos.x * 11.0 - uTime * 3.1);
        // Longitudinal reflection of the warm hanging grow-light bars along the center aisle
        float centerLane = exp(-pow(vWorldPos.x * 3.2, 2.0));
        float lampPeriodic = 0.45 + 0.55 * pow(0.5 + 0.5 * cos((vWorldPos.z - 0.6) * 1.309), 2.2);
        vec3 skyRefl = uSkyColor * (0.28 + fresnel * 0.78);
        vec3 lampRefl = uLampColor * centerLane * lampPeriodic * (0.35 + fresnel * 0.85);
        vec3 stormFlash = vec3(0.76, 0.90, 1.0) * uLightning * (0.65 + fresnel * 1.35);
        vec3 col = (skyRefl + lampRefl + stormFlash) * ripple;
        float alpha = clamp(mask * uWetness * (0.34 + fresnel * 0.54 + uLightning * 0.35), 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const reflectionMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.34, tunnelLength + 0.8),
    reflectionMat
  );
  reflectionMesh.rotation.x = -Math.PI / 2;
  reflectionMesh.position.set(0, 0.0148, tunnelMidZ);
  reflectionMesh.renderOrder = 2;
  group.add(reflectionMesh);

  // Animated expanding raindrop splash ripples scattered on the wet walkway puddles
  const splashTex = createSplashRingTexture();
  textures.push(splashTex);
  const splashMat = new THREE.MeshBasicMaterial({
    map: splashTex,
    color: new THREE.Color('#E8F6FF'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const splashGeo = new THREE.PlaneGeometry(0.24, 0.24);
  splashGeo.rotateX(-Math.PI / 2);
  const splashCount = compact ? 16 : 28;
  const splashMesh = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
  const splashSpecs: TunnelSplashSpec[] = [];
  for (let i = 0; i < splashCount; i++) {
    splashSpecs.push({
      x: (rand() - 0.5) * 1.12,
      z: TUNNEL_Z_ENTRANCE - 0.8 - rand() * (tunnelLength - 1.6),
      phase: rand(),
      speed: 0.9 + rand() * 0.75,
      maxScale: 0.7 + rand() * 0.9,
    });
  }
  splashMesh.frustumCulled = false;
  splashMesh.renderOrder = 3;
  group.add(splashMesh);

  // Subtle dappled arch shadow bands across the walkway (batched into one InstancedMesh)
  const archBandMat = new THREE.MeshBasicMaterial({
    color: '#203824',
    transparent: true,
    opacity: 0.06,
    depthWrite: false,
  });
  const archBandZs: number[] = [];
  for (let bz = TUNNEL_Z_ENTRANCE - 0.6; bz > zExit + 1.0; bz -= 2.4) {
    archBandZs.push(bz);
  }
  const archBandGeo = new THREE.PlaneGeometry(1.42, 0.34);
  archBandGeo.rotateX(-Math.PI / 2);
  const archBands = new THREE.InstancedMesh(archBandGeo, archBandMat, archBandZs.length);
  const abDummy = new THREE.Object3D();
  archBandZs.forEach((bz, bi) => {
    abDummy.position.set(0, 0.012, bz);
    abDummy.updateMatrix();
    archBands.setMatrixAt(bi, abDummy.matrix);
  });
  archBands.frustumCulled = false;
  group.add(archBands);

  // Steel-edged walkway curbs & soft forest guide strips
  const curbMat = new THREE.MeshStandardMaterial({
    color: '#4E5D53',
    roughness: 0.55,
    metalness: 0.35,
  });
  const stripMat = new THREE.MeshBasicMaterial({ color: '#78B67A' });
  [-0.7, 0.7].forEach((x) => {
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.03, tunnelLength + 1.2),
      curbMat
    );
    curb.position.set(x, 0.015, tunnelMidZ);
    group.add(curb);
  });
  [-0.63, 0.63].forEach((x) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.025, tunnelLength), stripMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.011, tunnelMidZ);
    group.add(strip);
  });

  // ---------- Timber-framed raised beds + silver-black mulch + drip irrigation ----------
  const pipeMat = new THREE.MeshStandardMaterial({
    color: '#1F2622',
    roughness: 0.42,
    metalness: 0.15,
  });
  const valveRedMat = new THREE.MeshStandardMaterial({
    color: '#C93B2B',
    roughness: 0.35,
    metalness: 0.2,
  });

  const bedLength = tunnelLength - 1.2;
  const pipeGeo = new THREE.CylinderGeometry(0.015, 0.015, bedLength - 0.12, 8);
  pipeGeo.rotateX(Math.PI / 2);

  [-1, 1].forEach((side) => {
    const cx = side * 1.58;
    const cz = tunnelMidZ - 0.2;

    // Inner soil core + contact shadow strip grounding the timber raised bed
    const bedShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.58, bedLength + 0.3),
      shadowMat
    );
    bedShadow.rotation.x = -Math.PI / 2;
    bedShadow.position.set(cx, 0.004, cz);
    group.add(bedShadow);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.26, bedLength - 0.06), soilMat);
    bed.position.set(cx, 0.13, cz);
    group.add(bed);

    // Timber plank walls along aisle & outer edge + front/back caps
    [-0.66, 0.66].forEach((dx) => {
      const plankWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.29, bedLength),
        timberMat
      );
      plankWall.position.set(cx + dx, 0.145, cz);
      group.add(plankWall);

      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.028, bedLength + 0.04),
        timberCapMat
      );
      topRail.position.set(cx + dx, 0.295, cz);
      group.add(topRail);
    });
    [bedLength / 2, -bedLength / 2].forEach((dz) => {
      const endPlank = new THREE.Mesh(
        new THREE.BoxGeometry(1.38, 0.29, 0.055),
        timberCapMat
      );
      endPlank.position.set(cx, 0.145, cz + dz);
      group.add(endPlank);
    });

    // Agricultural silver-black perforated mulch sheet on top
    const mulch = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.014, bedLength - 0.14),
      mulchMat
    );
    mulch.position.set(cx, 0.268, cz);
    group.add(mulch);

    // Twin HDPE drip-irrigation lateral pipes + front riser manifold & red shutoff valve
    [-0.26, 0.26].forEach((dx) => {
      const dripPipe = new THREE.Mesh(pipeGeo, pipeMat);
      dripPipe.position.set(cx + dx, 0.288, cz);
      group.add(dripPipe);
    });
    const manifoldZ = cz + bedLength / 2 - 0.18;
    const manifoldBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8),
      pipeMat
    );
    manifoldBar.rotation.z = Math.PI / 2;
    manifoldBar.position.set(cx, 0.292, manifoldZ);
    group.add(manifoldBar);

    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8),
      pipeMat
    );
    riser.position.set(cx - side * 0.44, 0.17, manifoldZ + 0.18);
    group.add(riser);

    const valveHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.022, 0.026),
      valveRedMat
    );
    valveHandle.position.set(cx - side * 0.44, 0.355, manifoldZ + 0.18);
    group.add(valveHandle);
  });

  // ---------- Hoop-house frame (instanced) ----------
  const hoopGeo = new THREE.TorusGeometry(TUNNEL_RADIUS, 0.03, 8, 42, Math.PI);
  const legGeo = new THREE.CylinderGeometry(0.03, 0.03, TUNNEL_WALL, 8);
  const hoopSpacing = 2.4;
  const hoopCount = Math.floor(tunnelLength / hoopSpacing) + 1;
  const hoops = new THREE.InstancedMesh(hoopGeo, frameMat, hoopCount);
  const legs = new THREE.InstancedMesh(legGeo, frameMat, hoopCount * 2);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < hoopCount; i++) {
    const z = TUNNEL_Z_ENTRANCE - i * hoopSpacing;
    dummy.position.set(0, TUNNEL_WALL, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    hoops.setMatrixAt(i, dummy.matrix);
    [-1, 1].forEach((side, j) => {
      dummy.position.set(side * TUNNEL_RADIUS, TUNNEL_WALL / 2, z);
      dummy.updateMatrix();
      legs.setMatrixAt(i * 2 + j, dummy.matrix);
    });
  }
  hoops.frustumCulled = false;
  legs.frustumCulled = false;
  group.add(hoops, legs);

  // Longitudinal purlins along the roof
  const purlinGeo = new THREE.CylinderGeometry(0.018, 0.018, tunnelLength, 8);
  purlinGeo.rotateX(Math.PI / 2);
  [Math.PI / 2, Math.PI / 4, (Math.PI * 3) / 4].forEach((ang) => {
    const purlin = new THREE.Mesh(purlinGeo, frameMat);
    purlin.position.set(
      Math.cos(ang) * (TUNNEL_RADIUS - 0.02),
      TUNNEL_WALL + Math.sin(ang) * (TUNNEL_RADIUS - 0.02),
      tunnelMidZ
    );
    group.add(purlin);
  });

  // Crisp UV polycarbonate arch skin + knee-wall concrete curb + woven insect-net side curtains
  const skinMat = new THREE.MeshStandardMaterial({
    map: filmSheenTex,
    color: '#F6FCF4',
    roughness: 0.12,
    metalness: 0.04,
    transparent: true,
    opacity: 0.075,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const skinGeo = new THREE.CylinderGeometry(
    TUNNEL_RADIUS + 0.02,
    TUNNEL_RADIUS + 0.02,
    tunnelLength,
    40,
    1,
    true,
    Math.PI / 2,
    Math.PI
  );
  skinGeo.rotateX(Math.PI / 2);
  const skin = new THREE.Mesh(skinGeo, skinMat);
  skin.position.set(0, TUNNEL_WALL, tunnelMidZ);
  skin.renderOrder = 2;
  group.add(skin);

  const concreteWallTex = createConcreteWallTexture();
  concreteWallTex.repeat.set(tunnelLength / 4, 1);
  textures.push(concreteWallTex);
  const kneeWallMat = new THREE.MeshStandardMaterial({
    map: concreteWallTex,
    roughness: 0.92,
  });
  const insectNetMat = new THREE.MeshBasicMaterial({
    map: insectNetTex,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rollCurtainMat = new THREE.MeshStandardMaterial({
    color: '#E5EDE1',
    roughness: 0.36,
    metalness: 0.1,
  });
  [-1, 1].forEach((side) => {
    const sx = side * (TUNNEL_RADIUS + 0.02);
    // Low weathered concrete knee-wall foundation skirt
    const knee = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.24, tunnelLength + 0.06),
      kneeWallMat
    );
    knee.position.set(sx, 0.12, tunnelMidZ);
    group.add(knee);

    // Top & bottom aluminum glazing channel rails framing the insect net
    [0.245, 0.99].forEach((ry) => {
      const channel = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.026, tunnelLength + 0.06),
        frameMat
      );
      channel.position.set(sx, ry, tunnelMidZ);
      group.add(channel);
    });

    // Fine airy insect-net ventilation screen above the knee-wall
    const netWall = new THREE.Mesh(
      new THREE.PlaneGeometry(tunnelLength, 0.74),
      insectNetMat
    );
    netWall.rotation.y = Math.PI / 2;
    netWall.position.set(sx, 0.62, tunnelMidZ);
    netWall.renderOrder = 2;
    group.add(netWall);

    // Rolled-up clear ventilation curtain cylinder along top edge of screen
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, tunnelLength, 10),
      rollCurtainMat
    );
    roll.rotation.x = Math.PI / 2;
    roll.position.set(side * (TUNNEL_RADIUS + 0.06), 1.0, tunnelMidZ);
    group.add(roll);

    // Diagonal galvanized wind-bracing strut at entrance bay
    const brace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 2.7, 6),
      frameMat
    );
    brace.position.set(side * (TUNNEL_RADIUS - 0.16), 1.15, TUNNEL_Z_ENTRANCE - 1.2);
    brace.rotation.x = Math.PI / 4.2;
    group.add(brace);

    // Steel footing base plates on the entrance arch legs
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.22), curbMat);
    plate.position.set(side * TUNNEL_RADIUS, 0.015, TUNNEL_Z_ENTRANCE);
    group.add(plate);
  });

  // Trellis wires above and along each plant row (3 heights for realistic tomato trellising)
  const wireMat = new THREE.MeshBasicMaterial({ color: '#A9B5A4' });
  const wireGeo = new THREE.CylinderGeometry(0.006, 0.006, bedLength, 4);
  wireGeo.rotateX(Math.PI / 2);
  [-1, 1].forEach((side) => {
    [2.55, 1.72, 0.96].forEach((wy) => {
      const wire = new THREE.Mesh(wireGeo, wireMat);
      wire.position.set(side * 1.58, wy, tunnelMidZ - 0.2);
      group.add(wire);
    });
  });

  // Overhead misting / fogger steel line & brass nozzles on upper sides
  const mistPipeMat = new THREE.MeshStandardMaterial({
    color: '#C9D3C7',
    roughness: 0.35,
    metalness: 0.65,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#C9A24B',
    roughness: 0.32,
    metalness: 0.78,
  });
  const mistPipeGeo = new THREE.CylinderGeometry(0.01, 0.01, bedLength, 6);
  mistPipeGeo.rotateX(Math.PI / 2);
  const nozzleGeo = new THREE.CylinderGeometry(0.012, 0.007, 0.045, 6);
  const nozzleCount = Math.floor(bedLength / 3.2) * 2;
  const mistNozzles = new THREE.InstancedMesh(nozzleGeo, brassMat, nozzleCount);
  let nozzleIdx = 0;
  [-1, 1].forEach((side) => {
    const mx = side * 1.48;
    const my = 2.74;
    const mistPipe = new THREE.Mesh(mistPipeGeo, mistPipeMat);
    mistPipe.position.set(mx, my, tunnelMidZ - 0.2);
    group.add(mistPipe);
    for (let z = TUNNEL_Z_ENTRANCE - 1.6; z > zExit + 1.6 && nozzleIdx < nozzleCount; z -= 3.2) {
      dummy.position.set(mx, my - 0.03, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mistNozzles.setMatrixAt(nozzleIdx++, dummy.matrix);
    }
  });
  mistNozzles.count = nozzleIdx;
  mistNozzles.frustumCulled = false;
  group.add(mistNozzles);

  // Hanging grow-light bars along the ridge (slim architectural aluminum housing — no overhead fans)
  const lampMat = new THREE.MeshBasicMaterial({ color: '#FFF8E6' });
  const lampHousingMat = new THREE.MeshStandardMaterial({
    color: '#46544B',
    roughness: 0.38,
    metalness: 0.55,
  });
  const lampCount = Math.floor(tunnelLength / 4.8);
  const lampBars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.085, 0.02, 1.05), lampMat, lampCount);
  const lampHousings = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.115, 0.036, 1.1),
    lampHousingMat,
    lampCount
  );
  const cablePositions: number[] = [];
  for (let i = 0; i < lampCount; i++) {
    const z = TUNNEL_Z_ENTRANCE - 2.4 - i * 4.8;
    dummy.position.set(0, 2.9, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lampBars.setMatrixAt(i, dummy.matrix);
    dummy.position.set(0, 2.935, z);
    dummy.updateMatrix();
    lampHousings.setMatrixAt(i, dummy.matrix);
    [-0.45, 0.45].forEach((dz) => {
      cablePositions.push(0, 2.96, z + dz, 0, TUNNEL_WALL + TUNNEL_RADIUS - 0.03, z + dz);
    });
  }
  lampBars.frustumCulled = false;
  lampHousings.frustumCulled = false;
  group.add(lampBars, lampHousings);

  // Smart-greenhouse IoT microclimate sensor pods mounted on hoop posts
  const sensorWhiteMat = new THREE.MeshStandardMaterial({ color: '#F3F6F1', roughness: 0.35 });
  const sensorLedMat = new THREE.MeshBasicMaterial({ color: '#58E879' });
  for (let z = TUNNEL_Z_ENTRANCE - 2.4; z > zExit + 3; z -= 14.4) {
    const side = Math.abs(Math.round(z)) % 2 === 0 ? -1 : 1;
    const sx = side * (TUNNEL_RADIUS - 0.18);
    const sensorPod = new THREE.Group();
    sensorPod.position.set(sx, 1.65, z);

    // White slatted Stevenson radiation shield
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.19, 10), sensorWhiteMat);
    sensorPod.add(shield);
    // Sensor logger box
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.06), lampHousingMat);
    box.position.set(0, -0.17, 0);
    sensorPod.add(box);
    // Glowing green telemetry status LED
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), sensorLedMat);
    led.position.set(-side * 0.058, -0.14, 0);
    sensorPod.add(led);
    // Slim antenna
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.18, 6), lampHousingMat);
    ant.position.set(0, 0.18, 0);
    sensorPod.add(ant);

    group.add(sensorPod);
  }

  // ---------- Authentic farm props (harvest crates, watering can, seedling benches) ----------
  // Placed cleanly in outer side corridors & entrance flanks (|x| >= 2.38), never blocking aisle or stations.
  const crateGreenMat = new THREE.MeshStandardMaterial({ color: '#1F5C42', roughness: 0.6 });
  const crateWoodMat = new THREE.MeshStandardMaterial({ color: '#A87D52', roughness: 0.82 });
  const potTerracottaMat = new THREE.MeshStandardMaterial({ color: '#B85D3B', roughness: 0.78 });
  const wateringCanMat = new THREE.MeshStandardMaterial({
    color: '#1D7A52',
    roughness: 0.35,
    metalness: 0.25,
  });
  const crateTomatoGeo = new THREE.SphereGeometry(0.048, 8, 7);
  const crateTomatoRed = new THREE.MeshStandardMaterial({ color: '#DC3B2A', roughness: 0.25 });
  const crateTomatoOrange = new THREE.MeshStandardMaterial({ color: '#EE7B2D', roughness: 0.28 });

  const addHarvestCrate = (x: number, y: number, z: number, rotY: number, wooden: boolean, filled: boolean) => {
    const crate = new THREE.Group();
    crate.position.set(x, y, z);
    crate.rotation.y = rotY;
    const mat = wooden ? crateWoodMat : crateGreenMat;

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.34), mat);
    base.position.y = 0.015;
    crate.add(base);
    [-0.16, 0.16].forEach((dz) => {
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.025), mat);
      sidePanel.position.set(0, 0.12, dz);
      crate.add(sidePanel);
    });
    [-0.22, 0.22].forEach((dx) => {
      const endPanel = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, 0.34), mat);
      endPanel.position.set(dx, 0.12, 0);
      crate.add(endPanel);
    });

    if (filled) {
      for (let ti = 0; ti < 11; ti++) {
        const tm = new THREE.Mesh(
          crateTomatoGeo,
          ti % 3 === 0 ? crateTomatoOrange : crateTomatoRed
        );
        tm.position.set(
          -0.14 + (ti % 4) * 0.092 + (rand() - 0.5) * 0.02,
          0.16 + Math.floor(ti / 4) * 0.032,
          -0.08 + Math.floor(ti / 4) * 0.075 + (rand() - 0.5) * 0.02
        );
        crate.add(tm);
      }
    }
    group.add(crate);
  };

  // Entrance right & left harvest crate stacks (immediately visible when entering the greenhouse!)
  addHarvestCrate(-2.55, 0, TUNNEL_Z_ENTRANCE - 0.85, 0.18, true, true);
  addHarvestCrate(-2.56, 0.23, TUNNEL_Z_ENTRANCE - 0.88, 0.08, false, true);
  addHarvestCrate(-2.54, 0, TUNNEL_Z_ENTRANCE - 1.42, -0.12, false, true);

  addHarvestCrate(2.55, 0, TUNNEL_Z_ENTRANCE - 0.95, -0.22, false, true);
  addHarvestCrate(2.56, 0.23, TUNNEL_Z_ENTRANCE - 0.92, -0.1, true, true);

  // Classic green watering can resting at the front right corner of the entrance
  const canGroup = new THREE.Group();
  canGroup.position.set(2.48, 0, TUNNEL_Z_ENTRANCE - 1.65);
  canGroup.rotation.y = -0.6;
  const canBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.26, 12),
    wateringCanMat
  );
  canBody.position.y = 0.13;
  canGroup.add(canBody);
  const canSpout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.026, 0.26, 8),
    wateringCanMat
  );
  canSpout.position.set(-0.15, 0.18, 0);
  canSpout.rotation.z = 0.72;
  canGroup.add(canSpout);
  const canRose = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.018, 0.045, 10),
    brassMat
  );
  canRose.position.set(-0.25, 0.28, 0);
  canRose.rotation.z = 0.72;
  canGroup.add(canRose);
  const canHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.014, 6, 14, Math.PI * 1.15),
    wateringCanMat
  );
  canHandle.position.set(0.08, 0.2, 0);
  canHandle.rotation.z = -0.45;
  canGroup.add(canHandle);
  group.add(canGroup);

  // Wooden seedling potting benches with nursery trays & terracotta pots along outer greenhouse walls
  const sproutLeafMat = new THREE.MeshStandardMaterial({ color: '#58B957', roughness: 0.65 });
  const trayDarkMat = new THREE.MeshStandardMaterial({ color: '#27302A', roughness: 0.85 });
  [-1, 1].forEach((side, sIdx) => {
    const benchZ = TUNNEL_Z_ENTRANCE - (sIdx === 0 ? 4.4 : 11.2);
    const bench = new THREE.Group();
    bench.position.set(side * 2.66, 0, benchZ);

    const top = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 1.45), crateWoodMat);
    top.position.y = 0.62;
    bench.add(top);
    [-0.22, 0.22].forEach((lx) => {
      [-0.64, 0.64].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.62, 0.045), timberCapMat);
        leg.position.set(lx, 0.31, lz);
        bench.add(leg);
      });
    });

    // Seedling tray with tiny sprouts
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.56), trayDarkMat);
    tray.position.set(0, 0.665, -0.32);
    bench.add(tray);
    for (let sx = -1; sx <= 1; sx++) {
      for (let sz = -2; sz <= 2; sz++) {
        const sprout = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 5), sproutLeafMat);
        sprout.position.set(sx * 0.095, 0.725, -0.32 + sz * 0.095);
        bench.add(sprout);
      }
    }

    // 3 terracotta pots with young tomato seedlings
    [0.18, 0.38, 0.56].forEach((pz, pi) => {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.055, 0.13, 10),
        potTerracottaMat
      );
      pot.position.set((pi % 2 === 0 ? -0.07 : 0.08), 0.705, pz);
      bench.add(pot);
      const seedling = new THREE.Mesh(new THREE.DodecahedronGeometry(0.068, 0), sproutLeafMat);
      seedling.position.set((pi % 2 === 0 ? -0.07 : 0.08), 0.81, pz);
      bench.add(seedling);
    });

    group.add(bench);
  });

  // ---------- Tomato rows (instanced stems, leaflets, fruit & twine) ----------
  const leafletTex = createTomatoLeafletTexture();
  textures.push(leafletTex);
  const leafGeo = createCurvedTomatoLeafGeometry(0.28, 0.175, 4, 2);
  const leafMat = new THREE.MeshStandardMaterial({
    map: leafletTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.48,
    metalness: 0.02,
    // Faint green self-light mimics light passing through thin leaf tissue,
    // so shaded leaves stay lush instead of going flat and grey.
    emissive: new THREE.Color('#1c4a17'),
    emissiveIntensity: 0.32,
  });

  // Wind: every leaflet flutters around its own petiole with a per-instance phase,
  // the tip moving more than the base, plus slow gusts rolling down the tunnel.
  leafMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.uniforms.uWindStrength = windStrength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
          float tip = clamp(position.x / 0.28, 0.0, 1.0);
          float gust = 0.55 + 0.45 * sin(uWindTime * (0.5 + 0.25 * uWindStrength) - ip.z * 0.22);
          float flutter = sin(uWindTime * 1.85 + ip.x * 2.3 + ip.z * 1.3 + ip.y * 3.1) * gust
            + 0.34 * sin(uWindTime * 3.5 + ip.z * 2.9 + ip.y * 1.7);
          transformed.z += flutter * 0.052 * uWindStrength * tip * tip;
          transformed.y += flutter * 0.015 * uWindStrength * tip;
        #endif`
      );
  };
  leafMat.customProgramCacheKey = () => 'leaf-tunnel-wind-v2';
  const stemGeo = new THREE.CylinderGeometry(0.014, 0.022, 1, 6);
  stemGeo.translate(0, 0.5, 0);
  const stemMat = new THREE.MeshStandardMaterial({ color: '#2f6b3a', roughness: 0.72 });
  const fruitGeo = createTomatoFruitGeometry();
  const fruitMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.22,
    metalness: 0.04,
  });

  const plantSpacing = compact ? 0.88 : 0.68;
  const branchesPerPlant = compact ? 5 : 7;
  const leafletsPerBranch = 3;
  const rowStart = TUNNEL_Z_ENTRANCE - 0.8;
  const rowEnd = zExit + 1.2;
  const plantsPerRow = Math.floor((rowStart - rowEnd) / plantSpacing);
  const plantTotal = plantsPerRow * 2;

  const stems = new THREE.InstancedMesh(stemGeo, stemMat, plantTotal);
  const stakeGeo = new THREE.CylinderGeometry(0.011, 0.014, 1, 6);
  stakeGeo.translate(0, 0.5, 0);
  const stakeMat = new THREE.MeshStandardMaterial({ color: '#9E855B', roughness: 0.88 });
  const stakes = new THREE.InstancedMesh(stakeGeo, stakeMat, plantTotal);

  const emitterGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.028, 6);
  const emitterMat = new THREE.MeshStandardMaterial({ color: '#1CA3A8', roughness: 0.35 });
  const emitters = new THREE.InstancedMesh(emitterGeo, emitterMat, plantTotal);

  const leaves = new THREE.InstancedMesh(
    leafGeo,
    leafMat,
    plantTotal * branchesPerPlant * leafletsPerBranch
  );
  const maxFruit = plantTotal * 4;
  const fruits = new THREE.InstancedMesh(fruitGeo, fruitMat, maxFruit);

  const blossomGeo = new THREE.OctahedronGeometry(0.022, 0);
  const blossomMat = new THREE.MeshStandardMaterial({
    color: '#F9D84A',
    emissive: new THREE.Color('#7A6208'),
    emissiveIntensity: 0.25,
    roughness: 0.5,
  });
  const maxBlossoms = plantTotal * 3;
  const blossoms = new THREE.InstancedMesh(blossomGeo, blossomMat, maxBlossoms);

  // Authentic greenhouse yellow IPM sticky traps hung near upper trellis wire
  const trapGeo = new THREE.BoxGeometry(0.008, 0.16, 0.11);
  const trapMat = new THREE.MeshStandardMaterial({
    color: '#F5CE3E',
    roughness: 0.35,
    emissive: new THREE.Color('#6E5606'),
    emissiveIntensity: 0.18,
  });
  const maxTraps = 18;
  const stickyTraps = new THREE.InstancedMesh(trapGeo, trapMat, maxTraps);

  const toColors = (list: string[]) => list.map((c) => new THREE.Color(c));
  // Young crown leaves are bright yellow-green, mid canopy fresh green, lower leaves deeper.
  const youngLeaf = toColors(['#78c850', '#6cc24a', '#86d15c', '#62b947']);
  const midLeaf = toColors(['#4fae52', '#43a24a', '#58b85a', '#3d9644', '#4aa84e']);
  const deepLeaf = toColors(['#2f7a3a', '#357f3c', '#3b8a41']);
  const senescentLeaf = toColors(['#a3a13b', '#b0a845', '#8f9a3a']);
  const leafColor = new THREE.Color();
  const fruitPalette = ['#d8392b', '#e24a2c', '#ef7d2e', '#8dbb4f'].map(
    (c) => new THREE.Color(c)
  );

  const twinePositions: number[] = [];
  const euler = new THREE.Euler(0, 0, 0, 'YZX');
  const quat = new THREE.Quaternion();
  const scaleVec = new THREE.Vector3();
  const posVec = new THREE.Vector3();
  const mat4 = new THREE.Matrix4();
  let plantIdx = 0;
  let leafIdx = 0;
  let fruitIdx = 0;
  let blossomIdx = 0;
  let trapIdx = 0;

  // Inspection bays: keep the row clear right behind each specimen so it reads cleanly.
  const bayCenters = TOMATO_DISEASE_CLASSES.map((_, i) => ({
    side: i % 2 === 0 ? -1 : 1,
    z: STATION_FIRST_Z - i * STATION_SPACING,
  }));

  for (let row = 0; row < 2; row++) {
    const side = row === 0 ? -1 : 1;
    for (let i = 0; i < plantsPerRow; i++) {
      const px = side * 1.58 + (rand() - 0.5) * 0.08;
      const pz = rowStart - i * plantSpacing - (row === 1 ? plantSpacing * 0.5 : 0);
      if (bayCenters.some((b) => b.side === side && Math.abs(b.z - pz) < 1.05)) {
        continue;
      }
      const h = 1.85 + rand() * 0.4;

      dummy.position.set(px, 0.26, pz);
      dummy.rotation.set((rand() - 0.5) * 0.06, 0, (rand() - 0.5) * 0.06);
      dummy.scale.set(1, h - 0.26, 1);
      dummy.updateMatrix();
      stems.setMatrixAt(plantIdx, dummy.matrix);

      // Natural bamboo support stake right beside the stem
      dummy.position.set(px + side * 0.055, 0.26, pz + 0.03);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(1, Math.min(2.15, h + 0.08) - 0.26, 1);
      dummy.updateMatrix();
      stakes.setMatrixAt(plantIdx, dummy.matrix);

      // Drip emitter nozzle on the irrigation lateral beside each plant
      dummy.position.set(side * 1.58 - side * 0.26, 0.296, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      emitters.setMatrixAt(plantIdx, dummy.matrix);

      twinePositions.push(px, h, pz, side * 1.58, 2.55, pz);

      const yawOffset = rand() * Math.PI * 2;
      for (let b = 0; b < branchesPerPlant; b++) {
        const tb = (b + 0.5) / branchesPerPlant;
        const by = 0.45 + tb * (h - 0.6) + (rand() - 0.5) * 0.08;
        const yaw = yawOffset + b * 2.399;
        const branchScale = (1.35 + rand() * 0.45) * (1.1 - tb * 0.3);
        const dirX = Math.cos(yaw);
        const dirZ = -Math.sin(yaw);
        const lower = tb < 0.2;

        for (let l = 0; l < leafletsPerBranch; l++) {
          const reach = 0.03 + l * 0.13 * branchScale;
          const droop = -0.22 - l * 0.18 - rand() * 0.2;
          const leafYaw = yaw + (l === 2 ? 0 : l === 0 ? 0.7 : -0.7);
          posVec.set(
            px + dirX * reach,
            by - l * 0.035 * branchScale,
            pz + dirZ * reach
          );
          euler.set((rand() - 0.5) * 0.9, leafYaw, droop);
          quat.setFromEuler(euler);
          scaleVec.setScalar(branchScale * (l === 2 ? 1.05 : 0.86));
          mat4.compose(posVec, quat, scaleVec);
          leaves.setMatrixAt(leafIdx, mat4);
          const palette =
            lower && rand() < 0.35
              ? senescentLeaf
              : tb > 0.72
                ? youngLeaf
                : lower
                  ? deepLeaf
                  : midLeaf;
          leafColor
            .copy(palette[Math.floor(rand() * palette.length)]!)
            .offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.06);
          leaves.setColorAt(leafIdx, leafColor);
          leafIdx++;
        }
      }

      if (i % 2 === 0) {
        const trussY = 0.7 + rand() * 0.55;
        const trussYaw = rand() * Math.PI * 2;
        const fruitN = 3 + Math.floor(rand() * 2);
        for (let f = 0; f < fruitN && fruitIdx < maxFruit; f++) {
          const a = trussYaw + f * 0.9;
          dummy.position.set(
            px + Math.cos(a) * (0.11 + f * 0.025),
            trussY - f * 0.055,
            pz - Math.sin(a) * (0.11 + f * 0.025)
          );
          dummy.rotation.set(0, rand() * 3, 0);
          dummy.scale.setScalar(1.15 + rand() * 0.35);
          dummy.updateMatrix();
          fruits.setMatrixAt(fruitIdx, dummy.matrix);
          const ripeness = Math.min(fruitPalette.length - 1, Math.floor(rand() * 4.4));
          fruits.setColorAt(fruitIdx, fruitPalette[ripeness]!);
          fruitIdx++;
        }
      }
      // Bright yellow tomato blossom clusters in upper/mid canopy
      if (i % 3 !== 2 && blossomIdx < maxBlossoms) {
        const flN = 1 + Math.floor(rand() * 2);
        for (let fl = 0; fl < flN && blossomIdx < maxBlossoms; fl++) {
          const fa = rand() * Math.PI * 2;
          dummy.position.set(
            px + Math.cos(fa) * 0.14,
            1.28 + rand() * (h - 1.4),
            pz - Math.sin(fa) * 0.14
          );
          dummy.rotation.set(rand() * 2, rand() * 2, rand() * 2);
          dummy.scale.setScalar(0.85 + rand() * 0.45);
          dummy.updateMatrix();
          blossoms.setMatrixAt(blossomIdx++, dummy.matrix);
        }
      }

      // Subtle yellow IPM sticky trap hung periodically near the upper trellis wire
      if (i > 1 && i % 10 === 3 && trapIdx < maxTraps) {
        dummy.position.set(side * 1.38, 2.34, pz);
        dummy.rotation.set(0, side * 0.25, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        stickyTraps.setMatrixAt(trapIdx++, dummy.matrix);
        twinePositions.push(side * 1.38, 2.42, pz, side * 1.58, 2.55, pz);
      }

      plantIdx++;
    }
  }
  stems.count = plantIdx;
  stakes.count = plantIdx;
  emitters.count = plantIdx;
  leaves.count = leafIdx;
  fruits.count = fruitIdx;
  blossoms.count = blossomIdx;
  stickyTraps.count = trapIdx;
  [stems, stakes, emitters, leaves, fruits, blossoms, stickyTraps].forEach((m) => {
    m.frustumCulled = false;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  group.add(stems, stakes, emitters, leaves, fruits, blossoms, stickyTraps);

  const twineGeo = new THREE.BufferGeometry();
  twineGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([...twinePositions, ...cablePositions], 3)
  );
  const twine = new THREE.LineSegments(
    twineGeo,
    new THREE.LineBasicMaterial({ color: '#A79A7C', transparent: true, opacity: 0.7 })
  );
  group.add(twine);

  // ---------- Open sunlit rear exit threshold (leading smoothly into the valley meadow & hills) ----------
  const exitThreshold = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 4.4),
    new THREE.MeshStandardMaterial({ map: apronGravelTex, roughness: 0.96 })
  );
  exitThreshold.rotation.x = -Math.PI / 2;
  exitThreshold.position.set(0, -0.008, zExit - 2.2);
  group.add(exitThreshold);

  // Two stepping slabs continuing out of the rear doorway into the valley meadow
  for (let si = 0; si < 3; si++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.03, 0.54), stoneSlabMat);
    slab.position.set(si % 2 === 0 ? 0.03 : -0.03, 0.004, zExit - 0.9 - si * 0.92);
    slab.rotation.y = (rand() - 0.5) * 0.05;
    group.add(slab);
  }

  // ---------- Specimen stations ----------
  const glowTex = createGlowTexture();
  textures.push(glowTex);
  const poleMat = new THREE.MeshStandardMaterial({
    color: '#E7ECE4',
    roughness: 0.28,
    metalness: 0.7,
  });
  const clipMat = new THREE.MeshStandardMaterial({ color: '#174C38', roughness: 0.4 });
  const petioleMat = new THREE.MeshStandardMaterial({ color: '#3a7a3f', roughness: 0.6 });
  const specimenGeo = createCurvedTomatoLeafGeometry(SPECIMEN_SIZE, SPECIMEN_SIZE, 6, 4);
  specimenGeo.translate(-SPECIMEN_SIZE / 2, 0, 0);
  const markerGeo = new THREE.RingGeometry(0.034, 0.046, 28);

  const stations: TunnelStation[] = TOMATO_DISEASE_CLASSES.map((disease, i) => {
    const side: 1 | -1 = i % 2 === 0 ? -1 : 1;
    const z = STATION_FIRST_Z - i * STATION_SPACING;
    const anchor = new THREE.Vector3(side * 0.98, 1.42, z);
    const yaw = -side * (Math.PI / 2 - 0.6);
    const normal = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));

    const pivot = new THREE.Group();
    pivot.position.copy(anchor);
    pivot.rotation.y = yaw;
    group.add(pivot);

    const swayer = new THREE.Group();
    swayer.rotation.z = 0.1;
    pivot.add(swayer);

    const flipper = new THREE.Group();
    swayer.add(flipper);

    const frontTex = createSymptomLeafTexture(disease, false);
    const backTex = createSymptomLeafTexture(disease, true);
    textures.push(frontTex, backTex);
    const front = new THREE.Mesh(
      specimenGeo,
      new THREE.MeshStandardMaterial({
        map: frontTex,
        alphaTest: 0.5,
        side: THREE.FrontSide,
        roughness: 0.5,
        metalness: 0.02,
      })
    );
    const back = new THREE.Mesh(
      specimenGeo,
      new THREE.MeshStandardMaterial({
        map: backTex,
        alphaTest: 0.5,
        side: THREE.BackSide,
        roughness: 0.62,
        metalness: 0.02,
      })
    );
    flipper.add(front, back);

    // Attach petiole to `swayer` (NOT `flipper`) so the stem stays firmly gripped in its clip
    // even when the leaf rotates 180° to inspect the underside.
    const petiole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.012, 0.2, 6),
      petioleMat
    );
    petiole.rotation.z = Math.PI / 2 - 0.35;
    petiole.position.set(-SPECIMEN_SIZE / 2 - 0.08, -0.03, 0);
    swayer.add(petiole);

    const markerMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const markers = LESION_POINTS[disease].map(([cx, cy]) => {
      const m = new THREE.Mesh(markerGeo, markerMat);
      m.position.copy(leafLocalPoint(cx, cy, SPECIMEN_SIZE));
      m.layers.set(PHONE_ONLY_LAYER);
      flipper.add(m);
      return m;
    });

    // Mounting pole + clip, planted at the petiole tip
    pivot.updateMatrixWorld(true);
    const petioleTip = new THREE.Vector3(-SPECIMEN_SIZE / 2 - 0.14, -0.06, 0);
    swayer.localToWorld(petioleTip);
    const poleHeight = petioleTip.y - 0.02;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, poleHeight, 10), poleMat);
    pole.position.set(petioleTip.x, poleHeight / 2, petioleTip.z);
    group.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.03, 20), poleMat);
    base.position.set(petioleTip.x, 0.015, petioleTip.z);
    group.add(base);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.06), clipMat);
    clip.position.set(petioleTip.x, poleHeight + 0.01, petioleTip.z);
    group.add(clip);

    // Station tag plate facing the aisle
    const tagTex = createStationTagTexture(i, disease);
    textures.push(tagTex);
    const tag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.158),
      new THREE.MeshBasicMaterial({ map: tagTex, transparent: true, alphaTest: 0.5 })
    );
    const tagYaw = -side * (Math.PI / 2 - 0.75);
    tag.rotation.y = tagYaw;
    tag.position.set(
      petioleTip.x + Math.sin(tagYaw) * 0.035,
      0.78,
      petioleTip.z + Math.cos(tagYaw) * 0.035
    );
    group.add(tag);

    // Floor light pool
    const padMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: LIME,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(side * 0.55, 0.008, z + 0.1);
    group.add(pad);

    return {
      disease,
      side,
      z,
      anchor,
      normal,
      flipper,
      swayer,
      markerMat,
      markers,
      padMat,
    };
  });

  // ---------- Floating sunlit dust / pollen bokeh motes (100% GPU vertex-animated) ----------
  const softGlowTex = createSoftGlowDiscTexture();
  textures.push(softGlowTex);
  const dustCount = compact ? 190 : 380;
  const dustBase = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustBase[i * 3] = (rand() - 0.5) * 4.8;
    dustBase[i * 3 + 1] = 0.25 + rand() * 2.85;
    dustBase[i * 3 + 2] = TUNNEL_Z_ENTRANCE + 0.5 - rand() * (tunnelLength + 1.0);
    dustSeeds[i] = i * 1.11;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustBase, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeeds, 1));
  const dustMat = new THREE.PointsMaterial({
    map: softGlowTex,
    color: '#FFFDF0',
    size: 0.058,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  dustMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.uniforms.uWindStrength = windStrength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSeed;\nuniform float uWindTime;\nuniform float uWindStrength;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.x += sin(uWindTime * 0.28 + aSeed) * (0.09 + 0.06 * uWindStrength);
        transformed.y += sin(uWindTime * 0.36 + aSeed * 1.7) * 0.12;
        transformed.z += cos(uWindTime * 0.24 + aSeed * 0.9) * (0.06 * uWindStrength);`
      );
  };
  dustMat.customProgramCacheKey = () => 'leaf-tunnel-dust-v2';
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  group.add(dust);

  // ---------- Specular light glints ("efek kilatan cahaya") twinkling inside sunbeams & dew ----------
  const glintTex = createLightGlintTexture();
  textures.push(glintTex);
  const glintCount = compact ? 55 : 110;
  const glintBase = new Float32Array(glintCount * 3);
  const glintSeeds = new Float32Array(glintCount);
  for (let i = 0; i < glintCount; i++) {
    glintBase[i * 3] = (rand() - 0.5) * 4.2;
    glintBase[i * 3 + 1] = 0.55 + rand() * 2.55;
    glintBase[i * 3 + 2] = TUNNEL_Z_ENTRANCE - rand() * tunnelLength;
    glintSeeds[i] = rand() * 62.8;
  }
  const glintGeo = new THREE.BufferGeometry();
  glintGeo.setAttribute('position', new THREE.BufferAttribute(glintBase, 3));
  glintGeo.setAttribute('aSeed', new THREE.BufferAttribute(glintSeeds, 1));
  const glintMat = new THREE.PointsMaterial({
    map: glintTex,
    color: '#FFF9DF',
    size: 0.14,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  glintMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSeed;\nuniform float uWindTime;\nvarying float vTwinkle;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.x += sin(uWindTime * 0.45 + aSeed) * 0.08;
        transformed.y += cos(uWindTime * 0.38 + aSeed * 1.3) * 0.07;
        float pulse = 0.5 + 0.5 * sin(uWindTime * 2.3 + aSeed * 3.1);
        vTwinkle = pow(pulse, 3.0);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTwinkle;')
      .replace(
        '#include <dithering_fragment>',
        'gl_FragColor.a *= (0.12 + 0.88 * vTwinkle);\n#include <dithering_fragment>'
      );
  };
  glintMat.customProgramCacheKey = () => 'leaf-tunnel-glints';
  const glints = new THREE.Points(glintGeo, glintMat);
  glints.frustumCulled = false;
  glints.renderOrder = 4;
  group.add(glints);

  // ---------- Volumetric cinematic sunbeams / god rays slanting through the greenhouse arches ----------
  const godRayTex = createGodRayTexture();
  textures.push(godRayTex);
  const sunShaftGeo = new THREE.PlaneGeometry(2.45, 4.9);
  const sunShafts: TunnelSunShaft[] = [];
  const shaftCount = compact ? 6 : 9;
  for (let i = 0; i < shaftCount; i++) {
    const baseOpacity = 0.14 + (i % 3) * 0.032;
    const mat = new THREE.MeshBasicMaterial({
      map: godRayTex,
      color: new THREE.Color('#FFF4D4'),
      transparent: true,
      opacity: baseOpacity,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(sunShaftGeo, mat);
    const zPos = TUNNEL_Z_ENTRANCE - 2.6 - (i / Math.max(1, shaftCount - 1)) * (tunnelLength - 6.5);
    mesh.position.set(0.55 + ((i % 2 === 0 ? 1 : -1) * 0.25), 2.15, zPos);
    mesh.rotation.set(0.06, -0.22 + (i % 2) * 0.12, 0.44);
    mesh.renderOrder = 3;
    group.add(mesh);
    sunShafts.push({ mesh, mat, baseOpacity, phase: i * 0.95 });
  }

  // ---------- Sculpted, feathered, 2-joint articulated 3D highland birds ----------
  const birdBodyGeo = createSculptedBirdBodyGeometry();
  const birdBeakGeo = new THREE.ConeGeometry(0.015, 0.075, 6);
  birdBeakGeo.rotateX(Math.PI / 2);
  const birdTailGeo = createBirdTailGeometry();
  const leftInnerGeo = createBirdInnerWingGeometry(-1);
  const leftOuterGeo = createBirdOuterWingGeometry(-1);
  const rightInnerGeo = createBirdInnerWingGeometry(1);
  const rightOuterGeo = createBirdOuterWingGeometry(1);

  const birdVariants: ReadonlyArray<'swallow' | 'dove' | 'swift'> = ['swallow', 'dove', 'swift'];
  const birdPlumageMats = birdVariants.map((variant) => {
    const tex = createBirdPlumageTexture(variant);
    textures.push(tex);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
  });
  const birdBeakMat = new THREE.MeshStandardMaterial({
    color: '#4B3A26',
    roughness: 0.55,
    metalness: 0.08,
  });

  const birds: TunnelBird[] = [];
  const birdCount = compact ? 6 : 8;
  for (let i = 0; i < birdCount; i++) {
    const bGroup = new THREE.Group();
    const bodyGroup = new THREE.Group();
    const plumageMat = birdPlumageMats[i % birdPlumageMats.length]!;

    const body = new THREE.Mesh(birdBodyGeo, plumageMat);
    const beak = new THREE.Mesh(birdBeakGeo, birdBeakMat);
    beak.position.set(0, 0.006, 0.285);
    const tail = new THREE.Mesh(birdTailGeo, plumageMat);
    tail.position.set(0, 0.008, -0.20);

    // 2-joint articulated left wing (shoulder -> wrist -> primary wingtip)
    const leftInner = new THREE.Group();
    leftInner.position.set(-0.045, 0.022, 0.02);
    const leftInnerMesh = new THREE.Mesh(leftInnerGeo, plumageMat);
    const leftOuter = new THREE.Group();
    leftOuter.position.set(-0.34, 0.014, 0);
    const leftOuterMesh = new THREE.Mesh(leftOuterGeo, plumageMat);
    leftOuter.add(leftOuterMesh);
    leftInner.add(leftInnerMesh, leftOuter);

    // 2-joint articulated right wing
    const rightInner = new THREE.Group();
    rightInner.position.set(0.045, 0.022, 0.02);
    const rightInnerMesh = new THREE.Mesh(rightInnerGeo, plumageMat);
    const rightOuter = new THREE.Group();
    rightOuter.position.set(0.34, 0.014, 0);
    const rightOuterMesh = new THREE.Mesh(rightOuterGeo, plumageMat);
    rightOuter.add(rightOuterMesh);
    rightInner.add(rightInnerMesh, rightOuter);

    bodyGroup.add(body, beak, tail, leftInner, rightInner);
    bGroup.add(bodyGroup);

    // Natural graceful highland bird scale (refined so birds look realistic, not oversized silhouettes)
    const sc = 0.88 + rand() * 0.36;
    bGroup.scale.setScalar(sc);
    group.add(bGroup);

    birds.push({
      group: bGroup,
      bodyGroup,
      leftInner,
      leftOuter,
      rightInner,
      rightOuter,
      tail,
      baseX: (i % 2 === 0 ? -1 : 1) * (2.6 + rand() * 4.2),
      baseY: 6.2 + (i % 4) * 1.05 + rand() * 0.85,
      baseZ: TUNNEL_Z_ENTRANCE - 12 - i * 5.2,
      rx: 8.5 + rand() * 6.5,
      rz: 10.5 + rand() * 9.0,
      speed: 0.16 + rand() * 0.08,
      phase: (i / birdCount) * Math.PI * 2 + rand() * 0.4,
      flapSpeed: 6.2 + rand() * 1.8,
      glidePhase: rand() * Math.PI * 2,
      scale: sc,
    });
  }

  // ---------- Living exterior world: 2 spinning hillside wind turbines / windmills ----------
  const windmillTowerMat = new THREE.MeshStandardMaterial({
    color: '#EEF3EC',
    roughness: 0.38,
    metalness: 0.25,
  });
  const windmillBladeMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.28,
    metalness: 0.15,
  });
  const windmillAccentMat = new THREE.MeshStandardMaterial({
    color: '#1D9A5C',
    roughness: 0.4,
    metalness: 0.2,
  });
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.08, 0);
  bladeShape.lineTo(0.11, 0);
  bladeShape.quadraticCurveTo(0.16, 1.5, 0.03, 3.6);
  bladeShape.lineTo(-0.03, 3.6);
  bladeShape.quadraticCurveTo(-0.1, 1.4, -0.08, 0);
  const windmillBladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.04,
    bevelEnabled: false,
  });
  windmillBladeGeo.translate(0, 0, -0.02);

  const windmills: TunnelWindmill[] = [];
  const windmillSpecs = [
    { x: 9.2, z: zExit - 12, scale: 1.15, yaw: -0.3, speedMul: 1.35 },
    { x: -10.8, z: zExit - 20, scale: 1.3, yaw: 0.25, speedMul: 1.12 },
  ];
  windmillSpecs.forEach((ws) => {
    const wg = new THREE.Group();
    wg.position.set(ws.x, -0.05, ws.z);
    wg.rotation.y = ws.yaw;
    wg.scale.setScalar(ws.scale);
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.36, 9.2, 12),
      windmillTowerMat
    );
    tower.position.y = 4.6;
    wg.add(tower);
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.55, 12),
      windmillAccentMat
    );
    collar.position.y = 6.2;
    wg.add(collar);
    const nacelle = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.52, 1.18),
      windmillTowerMat
    );
    nacelle.position.set(0, 9.25, 0.12);
    wg.add(nacelle);
    const rotor = new THREE.Group();
    rotor.position.set(0, 9.25, 0.72);
    const hub = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      windmillAccentMat
    );
    rotor.add(hub);
    for (let bi = 0; bi < 3; bi++) {
      const bWrap = new THREE.Group();
      bWrap.rotation.z = (bi * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(windmillBladeGeo, windmillBladeMat);
      blade.rotation.y = 0.14;
      bWrap.add(blade);
      rotor.add(bWrap);
    }
    wg.add(rotor);
    group.add(wg);
    windmills.push({ rotor, speedMul: ws.speedMul });
  });

  // ---------- Living exterior world: autonomous 3D agricultural patrol drone ----------
  const droneGroup = new THREE.Group();
  const droneBodyMat = new THREE.MeshStandardMaterial({
    color: '#F4F7F2',
    roughness: 0.3,
    metalness: 0.35,
  });
  const droneDarkMat = new THREE.MeshStandardMaterial({
    color: '#1E2D27',
    roughness: 0.42,
    metalness: 0.55,
  });
  const droneGreenMat = new THREE.MeshStandardMaterial({
    color: '#1D9A5C',
    roughness: 0.32,
    metalness: 0.2,
  });
  const droneHull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.52), droneBodyMat);
  const droneStripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.045, 0.22), droneGreenMat);
  droneStripe.position.y = 0.05;
  const droneCameraPod = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), droneDarkMat);
  droneCameraPod.position.set(0, -0.1, 0.12);
  droneGroup.add(droneHull, droneStripe, droneCameraPod);

  const droneRotors: THREE.Mesh[] = [];
  const armGeo = new THREE.BoxGeometry(0.55, 0.035, 0.045);
  const rotorGeo = new THREE.BoxGeometry(0.38, 0.012, 0.045);
  const rotorMat = new THREE.MeshBasicMaterial({
    color: '#2C3D35',
    transparent: true,
    opacity: 0.72,
  });
  const droneArmOffsets: ReadonlyArray<readonly [number, number]> = [
    [-0.36, -0.36],
    [0.36, -0.36],
    [-0.36, 0.36],
    [0.36, 0.36],
  ];
  droneArmOffsets.forEach(([ax, az]) => {
    const arm = new THREE.Mesh(armGeo, droneDarkMat);
    arm.position.set(ax * 0.55, 0.02, az * 0.55);
    arm.rotation.y = Math.atan2(ax, az);
    droneGroup.add(arm);
    const motor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.045, 0.08, 8),
      droneDarkMat
    );
    motor.position.set(ax, 0.06, az);
    droneGroup.add(motor);
    const blade = new THREE.Mesh(rotorGeo, rotorMat);
    blade.position.set(ax, 0.11, az);
    droneGroup.add(blade);
    droneRotors.push(blade);
  });
  const droneBeaconMat = new THREE.MeshBasicMaterial({ color: '#6BF593' });
  const droneBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), droneBeaconMat);
  droneBeacon.position.set(0, 0.1, -0.18);
  droneGroup.add(droneBeacon);
  const droneBeamMat = new THREE.MeshBasicMaterial({
    color: '#8FF5B0',
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const droneBeam = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 2.8, 14, 1, true),
    droneBeamMat
  );
  droneBeam.position.set(0, -1.5, 0.08);
  droneGroup.add(droneBeam);
  droneGroup.position.set(-5.8, 4.9, -14);
  group.add(droneGroup);
  const drone: TunnelAgriDrone = {
    group: droneGroup,
    rotors: droneRotors,
    beaconMat: droneBeaconMat,
    beamMat: droneBeamMat,
  };

  // ---------- Living exterior world: animated rotary farm irrigation sprinklers ----------
  const sprinklers: TunnelSprinkler[] = [];
  const sprinklerStandMat = new THREE.MeshStandardMaterial({
    color: '#4E5E54',
    roughness: 0.45,
    metalness: 0.55,
  });
  const sprinklerSpecs = [
    { x: -5.35, z: -8.5, phase: 0.0 },
    { x: 5.35, z: -15.5, phase: 1.7 },
    { x: -5.35, z: -26.5, phase: 3.1 },
    { x: 5.35, z: -34.5, phase: 4.5 },
  ];
  sprinklerSpecs.forEach((sp) => {
    const sg = new THREE.Group();
    sg.position.set(sp.x, 0.18, sp.z);
    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, 0.85, 8),
      sprinklerStandMat
    );
    riser.position.y = 0.42;
    sg.add(riser);
    const head = new THREE.Group();
    head.position.y = 0.86;
    const nozzleBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.04, 0.04),
      brassMat
    );
    head.add(nozzleBar);
    const sprayMat = new THREE.MeshBasicMaterial({
      map: softGlowTex,
      color: new THREE.Color('#E3F6FF'),
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    [-1, 1].forEach((dir) => {
      const jet = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.85, 10, 1, true), sprayMat);
      jet.position.set(dir * 0.92, 0.14, 0);
      jet.rotation.z = -dir * 1.28;
      head.add(jet);
    });
    sg.add(head);
    group.add(sg);
    sprinklers.push({ head, sprayMat, phase: sp.phase });
  });

  // ---------- Living interior world: painted swallowtail & monarch 3D butterflies ----------
  const bLeftGeo = createButterflyWingGeometry(-1);
  const bRightGeo = createButterflyWingGeometry(1);
  const bBodyGeo = new THREE.CapsuleGeometry(0.0055, 0.048, 4, 6);
  bBodyGeo.rotateX(Math.PI / 2);
  const bBodyMat = new THREE.MeshStandardMaterial({ color: '#241D17', roughness: 0.82 });
  const bAntennaGeo = new THREE.CylinderGeometry(0.001, 0.0014, 0.028, 4);
  const bfPalettes: ReadonlyArray<'birdwing' | 'limeSwallowtail' | 'monarch'> = [
    'birdwing',
    'limeSwallowtail',
    'monarch',
  ];
  const butterflyWingMats = bfPalettes.map((pal) => {
    const tex = createButterflyWingTexture(pal);
    textures.push(tex);
    return new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.35,
      roughness: 0.48,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
  });
  const butterflies: TunnelButterfly[] = [];
  const butterflyCount = compact ? 5 : 8;
  for (let i = 0; i < butterflyCount; i++) {
    const bfGroup = new THREE.Group();
    const wMat = butterflyWingMats[i % butterflyWingMats.length]!;
    const body = new THREE.Mesh(bBodyGeo, bBodyMat);
    const lAnt = new THREE.Mesh(bAntennaGeo, bBodyMat);
    lAnt.position.set(-0.006, 0.008, 0.036);
    lAnt.rotation.set(0.55, 0, 0.34);
    const rAnt = new THREE.Mesh(bAntennaGeo, bBodyMat);
    rAnt.position.set(0.006, 0.008, 0.036);
    rAnt.rotation.set(0.55, 0, -0.34);
    const lWing = new THREE.Mesh(bLeftGeo, wMat);
    const rWing = new THREE.Mesh(bRightGeo, wMat);
    bfGroup.add(body, lAnt, rAnt, lWing, rWing);
    bfGroup.scale.setScalar(0.95 + (i % 3) * 0.16);
    group.add(bfGroup);
    butterflies.push({
      group: bfGroup,
      leftWing: lWing,
      rightWing: rWing,
      baseX: (i % 2 === 0 ? -1 : 1) * (0.52 + rand() * 0.62),
      baseY: 1.05 + rand() * 0.85,
      baseZ: TUNNEL_Z_ENTRANCE - 3.5 - (i / butterflyCount) * (tunnelLength - 7),
      ampX: 0.42 + rand() * 0.35,
      ampY: 0.24 + rand() * 0.22,
      ampZ: 1.15 + rand() * 0.9,
      speed: 0.48 + rand() * 0.32,
      phase: rand() * Math.PI * 2,
      flapSpeed: 12.0 + rand() * 4.2,
    });
  }

  // ---------- Living interior world: fuzzy 3D greenhouse pollinator bumblebees ----------
  const beeTex = createBeeBodyTexture();
  textures.push(beeTex);
  const beeBodyGeo = new THREE.CapsuleGeometry(0.013, 0.022, 5, 8);
  beeBodyGeo.rotateX(Math.PI / 2);
  const beeBodyMat = new THREE.MeshStandardMaterial({
    map: beeTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const beeWingGeo = new THREE.CircleGeometry(0.022, 8);
  beeWingGeo.scale(1.35, 0.65, 1);
  beeWingGeo.rotateX(-Math.PI / 2);
  const beeWingMat = new THREE.MeshPhysicalMaterial({
    color: '#F4FAFF',
    transparent: true,
    opacity: 0.42,
    roughness: 0.15,
    metalness: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bees: TunnelBee[] = [];
  const beeCount = compact ? 3 : 5;
  for (let i = 0; i < beeCount; i++) {
    const beeGroup = new THREE.Group();
    const bBody = new THREE.Mesh(beeBodyGeo, beeBodyMat);
    const lWing = new THREE.Mesh(beeWingGeo, beeWingMat);
    lWing.position.set(-0.018, 0.011, 0.002);
    const rWing = new THREE.Mesh(beeWingGeo, beeWingMat);
    rWing.position.set(0.018, 0.011, 0.002);
    beeGroup.add(bBody, lWing, rWing);
    group.add(beeGroup);
    bees.push({
      group: beeGroup,
      leftWing: lWing,
      rightWing: rWing,
      baseX: (i % 2 === 0 ? -1 : 1) * (1.18 + rand() * 0.28),
      baseY: 1.15 + rand() * 0.58,
      baseZ: TUNNEL_Z_ENTRANCE - 4.2 - (i / beeCount) * (tunnelLength - 9),
      phase: rand() * Math.PI * 2,
      speed: 1.15 + rand() * 0.55,
    });
  }

  // ---------- Living interior world: periodic cooling mist plumes from overhead brass nozzles ----------
  const mistMat = new THREE.MeshBasicMaterial({
    map: softGlowTex,
    color: new THREE.Color('#F2FAFF'),
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mistGeo = new THREE.PlaneGeometry(0.85, 0.85);
  const mistSpecs: TunnelMistSpec[] = [];
  [-1, 1].forEach((side) => {
    for (let z = TUNNEL_Z_ENTRANCE - 3.2; z > zExit + 3.2; z -= 6.4) {
      mistSpecs.push({
        x: side * 1.48,
        y: 2.66,
        z,
        phase: rand(),
        speed: 0.22 + rand() * 0.1,
      });
    }
  });
  const mistMesh = new THREE.InstancedMesh(mistGeo, mistMat, mistSpecs.length);
  mistMesh.frustumCulled = false;
  mistMesh.renderOrder = 3;
  group.add(mistMesh);

  // ---------- Living exterior world: tumbling sunlit wind-blown leaves drifting outside the glass walls ----------
  const windLeafGeo = new THREE.PlaneGeometry(0.16, 0.09);
  const windLeafMat = new THREE.MeshStandardMaterial({
    color: '#7EC850',
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const windLeafCount = compact ? 36 : 64;
  const windLeaves = new THREE.InstancedMesh(windLeafGeo, windLeafMat, windLeafCount);
  const windLeafPalette = ['#8CD658', '#68B844', '#C9D94C', '#E8B84A'].map(
    (c) => new THREE.Color(c)
  );
  const windLeafSpecs: TunnelAtmosphereAssets['windLeafSpecs'] = [];
  for (let i = 0; i < windLeafCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    windLeafSpecs.push({
      x: side * (3.6 + rand() * 7.2),
      y: 0.8 + rand() * 5.2,
      z: TUNNEL_Z_ENTRANCE + 2 - rand() * (tunnelLength + 12),
      speedX: (0.45 + rand() * 0.65) * (i % 3 === 0 ? -1 : 1),
      speedY: 0.35 + rand() * 0.45,
      speedZ: 0.9 + rand() * 1.1,
      spin: 1.8 + rand() * 2.8,
      phase: rand() * Math.PI * 2,
      scale: 0.75 + rand() * 0.75,
    });
    windLeaves.setColorAt(i, windLeafPalette[i % windLeafPalette.length]!);
  }
  if (windLeaves.instanceColor) windLeaves.instanceColor.needsUpdate = true;
  windLeaves.frustumCulled = false;
  group.add(windLeaves);

  // ---------- 100% GPU-animated diagonal 3D rain streaks (zero per-frame CPU buffer updates) ----------
  const rainCount = compact ? 240 : 460;
  const rainPositions = new Float32Array(rainCount * 2 * 3);
  const rainMeta = new Float32Array(rainCount * 2 * 3); // [seed, speed, isBottomVertex]
  for (let i = 0; i < rainCount; i++) {
    // Place drops across the sky, flanking sides, above the arched roof, and softly through portals
    const band = i % 4;
    let rx: number;
    let rz: number;
    if (band === 0) {
      rx = (rand() > 0.5 ? 1 : -1) * (TUNNEL_RADIUS + 0.4 + rand() * 9.5);
      rz = TUNNEL_Z_ENTRANCE + 4 - rand() * (tunnelLength + 14);
    } else if (band === 1) {
      rx = (rand() - 0.5) * 16;
      rz = TUNNEL_Z_ENTRANCE + 1.5 - rand() * (tunnelLength + 16);
    } else if (band === 2) {
      // Mist/rain visible outside the entrance & rear valley exit
      rx = (rand() - 0.5) * 10;
      rz = i % 8 === 2 ? TUNNEL_Z_ENTRANCE + 0.4 + rand() * 6 : zExit - 1 - rand() * 14;
    } else {
      rx = (rand() - 0.5) * 5.2;
      rz = TUNNEL_Z_ENTRANCE - rand() * tunnelLength;
    }
    const ry = rand() * 14.0;
    const seed = rand() * 10.0;
    const speed = 13.5 + rand() * 6.0;
    for (let v = 0; v < 2; v++) {
      const idx = (i * 2 + v) * 3;
      rainPositions[idx] = rx;
      rainPositions[idx + 1] = ry;
      rainPositions[idx + 2] = rz;
      rainMeta[idx] = seed;
      rainMeta[idx + 1] = speed;
      rainMeta[idx + 2] = v; // 0 = top of streak, 1 = bottom of streak
    }
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  rainGeo.setAttribute('aRainMeta', new THREE.BufferAttribute(rainMeta, 3));
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: windTime,
      uWindStrength: windStrength,
      uOpacity: rainOpacity,
      uLightning: lightningFlash,
    },
    vertexShader: `
      attribute vec3 aRainMeta;
      uniform float uTime;
      uniform float uWindStrength;
      uniform float uOpacity;
      varying float vTip;
      varying float vFade;
      void main() {
        float seed = aRainMeta.x;
        float spd = aRainMeta.y;
        float isBot = aRainMeta.z;
        vTip = isBot;
        float span = 14.5;
        float y = mod(position.y - uTime * spd - seed * 2.0, span);
        // Keep streaks outside the roof skin volume cleanly above/around the arch
        vec3 p = position;
        p.y = y + 0.15;
        float windSlant = 0.14 * uWindStrength;
        p.x += (span - y) * windSlant * 0.12 - isBot * (0.14 * windSlant + 0.04);
        p.y -= isBot * (0.58 + 0.16 * uWindStrength);
        // Gently fade rain that would cross straight through interior dry canopy center
        float insideArch = step(abs(p.x), 2.85) * step(p.y, 3.35) * step(p.z, 2.2) * step(-44.0, p.z);
        vFade = (1.0 - insideArch * 0.72) * smoothstep(0.0, 1.4, p.y) * smoothstep(14.5, 11.5, p.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform float uLightning;
      varying float vTip;
      varying float vFade;
      void main() {
        if (uOpacity < 0.01) discard;
        vec3 col = mix(vec3(0.76, 0.88, 0.96), vec3(0.95, 0.98, 1.0), uLightning);
        float a = uOpacity * vFade * mix(0.18, 0.78, vTip);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.renderOrder = 4;
  group.add(rainLines);

  // ---------- 3D forked sky lightning bolts for dramatic storm atmosphere ----------
  const boltConfigs = [
    { seed: 701, x: -7.5, y: 5.5, z: zExit - 26, h: 24, spread: 4.2 },
    { seed: 919, x: 9.2, y: 6.0, z: tunnelMidZ - 14, h: 22, spread: 3.8 },
    { seed: 1337, x: -2.0, y: 7.0, z: zExit - 38, h: 26, spread: 4.6 },
  ];
  const lightningBolts: TunnelLightningBolt[] = boltConfigs.map((cfg) => {
    const geo = createForkedLightningGeometry(cfg.seed, cfg.h, cfg.spread);
    const coreMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#F2FAFF'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const haloMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#7CC8FF'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const core = new THREE.LineSegments(geo, coreMat);
    core.position.set(cfg.x, cfg.y, cfg.z);
    core.renderOrder = 5;
    const halo = new THREE.LineSegments(geo, haloMat);
    halo.position.set(cfg.x + 0.14, cfg.y, cfg.z - 0.12);
    halo.scale.set(1.03, 1.0, 1.03);
    halo.renderOrder = 4;
    group.add(core, halo);
    return { core, halo, coreMat, haloMat };
  });

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) geos.add(mesh.geometry);
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach((x) => mats.add(x));
      else if (m) mats.add(m);
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    [
      stems,
      stakes,
      emitters,
      leaves,
      fruits,
      blossoms,
      stickyTraps,
      hoops,
      legs,
      archBands,
      neighborHoops,
      lampBars,
      lampHousings,
      mistNozzles,
      cloudMeshes,
      extTrunks,
      extBranches,
      extCanopyVolumes,
      extCanopies,
      extPineTiers,
      extBushes,
      extCropFoliage,
      extRowStakes,
      fencePosts,
      grassTufts,
      splashMesh,
      mistMesh,
      windLeaves,
    ].forEach((m) => m.dispose());
  };

  // Apply maximum GPU anisotropic filtering & crisp trilinear mipmaps across every texture
  textures.forEach((tex) => {
    tex.anisotropy = maxAnisotropy;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
  });

  const atmosphere: TunnelAtmosphereAssets = {
    windStrength,
    rainOpacity,
    wetness,
    lightningFlash,
    skyMat,
    sunDiscMat,
    sunHaloMat,
    sunVisualGroup,
    mountainNearMat,
    mountainFarMat,
    cloudLobeMat,
    farCloudMat,
    aisleMat,
    floorMat,
    soilMat,
    mulchMat,
    skinMat,
    lampMat,
    sensorLedMat,
    dustMat,
    glintMat,
    puddleMat,
    reflectionMat,
    splashMat,
    splashMesh,
    splashSpecs,
    mistMat,
    mistMesh,
    mistSpecs,
    sunShafts,
    birds,
    butterflies,
    bees,
    windmills,
    drone,
    sprinklers,
    windLeaves,
    windLeafSpecs,
    rainLines,
    lightningBolts,
  };

  return { group, stations, zExit, windTime, clouds, dust, atmosphere, dispose };
}
