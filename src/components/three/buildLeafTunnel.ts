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

export interface LeafTunnelAssets {
  group: THREE.Group;
  stations: TunnelStation[];
  zExit: number;
  /** Seconds fed to the foliage & dust wind shader; the scene advances it every frame. */
  windTime: { value: number };
  /** Soft highland morning clouds drifting gently above the greenhouse complex. */
  clouds: THREE.Group;
  dust: THREE.Points;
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

/** Soft sunlit cumulus cloud billboard texture with warm crest and cool underside shading. */
function createCloudPuffTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const rand = mulberry32(6613);
      const puffs = [
        [0.24, 0.64, 0.18],
        [0.39, 0.5, 0.24],
        [0.54, 0.42, 0.26],
        [0.68, 0.54, 0.21],
        [0.78, 0.65, 0.15],
        [0.46, 0.64, 0.22],
      ];
      puffs.forEach(([px, py, pr]) => {
        const cx = px! * w;
        const cy = py! * h;
        const rad = pr! * w;
        const g = ctx.createRadialGradient(
          cx - rad * 0.12,
          cy - rad * 0.28,
          rad * 0.08,
          cx,
          cy,
          rad
        );
        g.addColorStop(0, 'rgba(255, 255, 252, 0.88)');
        g.addColorStop(0.55, 'rgba(241, 247, 249, 0.56)');
        g.addColorStop(1, 'rgba(210, 226, 236, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      });
      // Soft cool underside haze for realistic volumetric depth
      for (let i = 0; i < 6; i++) {
        const cx = w * (0.28 + i * 0.09 + (rand() - 0.5) * 0.03);
        const cy = h * 0.68;
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.12);
        g.addColorStop(0, 'rgba(176, 200, 214, 0.26)');
        g.addColorStop(1, 'rgba(176, 200, 214, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, h * 0.5, w, h * 0.5);
      }
    },
    512,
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

/** Crisp sunlit highland morning sky gradient dome texture (rich azure-cerulean contrast for 3D clouds). */
function createSkyDomeTexture(): THREE.CanvasTexture {
  return createLabelTexture(
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0.0, '#3B84CC');
      grad.addColorStop(0.2, '#62A8E0');
      grad.addColorStop(0.38, '#9CCCEE');
      grad.addColorStop(0.49, '#D3E8F2');
      grad.addColorStop(0.55, '#DCEAD9');
      grad.addColorStop(1.0, '#8BA977');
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

/** Smoothly sculpted 3D fluffy cumulus puff lobe (indexed SphereGeometry for zero faceting). */
function createSculptedCloudLobeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const topCol = new THREE.Color('#FFFFFF');
  const midCol = new THREE.Color('#F8FBFF');
  const botCol = new THREE.Color('#DCEBF7');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);

    // Smooth continuous billow displacement based on unit sphere coords (keeps UV seam seamless)
    const billow =
      1 +
      0.085 * Math.sin(ox * 3.0 + oy * 2.4) +
      0.06 * Math.cos(oz * 3.4 - ox * 2.0);
    const x = ox * billow * 1.15;
    const z = oz * billow * 1.05;
    const y = (oy < 0 ? oy * 0.52 : oy * 0.84) * billow;
    pos.setXYZ(i, x, y, z);

    const hNorm = Math.min(1, Math.max(0, (oy + 0.85) / 1.75));
    if (hNorm > 0.45) {
      tmp.copy(midCol).lerp(topCol, (hNorm - 0.45) / 0.55);
    } else {
      tmp.copy(botCol).lerp(midCol, hNorm / 0.45);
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

/** Smoothly sculpted 3D foliage crown lobe (indexed SphereGeometry for zero triangular facets). */
function createOrganicCanopyLobeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 12, 9);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const lowCol = new THREE.Color('#4B7D42');
  const midCol = new THREE.Color('#97CC75');
  const highCol = new THREE.Color('#EEFABF');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);

    // Smooth organic canopy undulation (continuous across the sphere seam)
    const ruffle =
      1 +
      0.11 * Math.sin(ox * 3.8 + oz * 3.1) +
      0.08 * Math.cos(oy * 4.2 - ox * 2.6);
    const x = ox * ruffle * 1.14;
    const z = oz * ruffle * 1.14;
    const y = oy * ruffle * (oy < 0 ? 0.72 : 0.94);
    pos.setXYZ(i, x, y, z);

    // Sunlit crown gradient baked into vertex colors (multiplies cleanly with per-instance tree color)
    const shadeT = Math.min(1, Math.max(0, (oy + 0.9) / 1.8 + ox * 0.12));
    if (shadeT > 0.52) {
      tmp.copy(midCol).lerp(highCol, (shadeT - 0.52) / 0.48);
    } else {
      tmp.copy(lowCol).lerp(midCol, shadeT / 0.52);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Smooth scalloped drooping 3D evergreen pine/cemara tier geometry for Indonesian highland silhouette. */
function createPineTierGeometry(): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(1.18, 1.55, 18, 4, false);
  geo.translate(0, 0.775, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const lowCol = new THREE.Color('#477848');
  const highCol = new THREE.Color('#DCF2BA');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = Math.min(1, Math.max(0, y / 1.55));
    const ang = Math.atan2(z, x);
    // Softly scalloped drooping bough fringe near bottom rim
    const scallop = 1 + (1 - t) * 0.14 * Math.sin(ang * 7.0);
    const droop = (1 - t) * (1 - t) * 0.14 * Math.cos(ang * 5.0);
    x *= scallop;
    z *= scallop;
    y -= Math.max(0, droop);
    pos.setXYZ(i, x, y, z);

    tmp.copy(lowCol).lerp(highCol, Math.min(1, t * 0.9 + 0.14));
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

/** Terraced highland meadow & forested hillside texture (Lembang/Dieng style contours & tree clusters). */
function createHillSlopeTexture(): THREE.CanvasTexture {
  const tex = createLabelTexture(
    (ctx, w, h) => {
      // Base sunlit highland chlorophyll gradient (valley deep emerald -> sunlit warm ridge)
      const bg = ctx.createLinearGradient(0, h, 0, 0);
      bg.addColorStop(0.0, '#4F7A44');
      bg.addColorStop(0.45, '#6A9A52');
      bg.addColorStop(0.85, '#86B664');
      bg.addColorStop(1.0, '#97C472');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const rand = mulberry32(4921);

      // Gentle contoured agricultural terraces sweeping across the hillside
      for (let t = 0; t < 18; t++) {
        const ty = h * (0.12 + (t / 18) * 0.84);
        ctx.strokeStyle =
          t % 2 === 0 ? 'rgba(42, 78, 36, 0.22)' : 'rgba(196, 232, 146, 0.22)';
        ctx.lineWidth = 2.5 + rand() * 3.5;
        ctx.beginPath();
        ctx.moveTo(0, ty);
        for (let sx = 1; sx <= 8; sx++) {
          const px = (sx / 8) * w;
          const wave = Math.sin((sx / 8) * Math.PI * 2 + t * 0.65) * (6 + rand() * 7);
          ctx.lineTo(px, ty + wave);
        }
        ctx.stroke();
      }

      // Organic sunlit meadow patches & shaded forest groves across slopes
      const patches = [
        'rgba(34, 72, 34, 0.28)',
        'rgba(48, 92, 42, 0.25)',
        'rgba(112, 162, 68, 0.24)',
        'rgba(154, 196, 94, 0.2)',
        'rgba(38, 82, 44, 0.24)',
      ];
      for (let i = 0; i < 420; i++) {
        const cx = rand() * w;
        const cy = rand() * h;
        const rx = 10 + rand() * 32;
        const ry = 5 + rand() * 14;
        ctx.fillStyle = patches[Math.floor(rand() * patches.length)]!;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine dappled hillside tree-canopy stippling for crisp HD detail
      for (let i = 0; i < 900; i++) {
        const cx = rand() * w;
        const cy = rand() * h;
        const r = 1.8 + rand() * 4.5;
        ctx.fillStyle =
          rand() > 0.45 ? 'rgba(30, 66, 30, 0.26)' : 'rgba(176, 214, 114, 0.22)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    512,
    256
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Builds a smooth undulating elliptical highland hill/mountain silhouette ring surrounding the farm valley. */
function createHighlandRidgeRing(opts: {
  innerRadiusX: number;
  innerRadiusZ: number;
  outerRadiusX: number;
  outerRadiusZ: number;
  baseHeight: number;
  peakAmp: number;
  seed: number;
  radialSegs: number;
  colorLow: string;
  colorHigh: string;
  uvRepeatU?: number;
}): THREE.BufferGeometry {
  const {
    innerRadiusX,
    innerRadiusZ,
    outerRadiusX,
    outerRadiusZ,
    baseHeight,
    peakAmp,
    seed,
    radialSegs,
    colorLow,
    colorHigh,
    uvRepeatU = 8,
  } = opts;
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const rings = 8;

  const cLow = new THREE.Color(colorLow);
  const cHigh = new THREE.Color(colorHigh);
  const cTmp = new THREE.Color();

  for (let r = 0; r <= rings; r++) {
    const rt = r / rings;
    const radX = innerRadiusX + (outerRadiusX - innerRadiusX) * rt;
    const radZ = innerRadiusZ + (outerRadiusZ - innerRadiusZ) * rt;
    // Smooth grounded S-curve profile: sinks slightly underground at rt=0 -> rounded highland crest -> gentle back slope
    const profile =
      rt === 0
        ? 0
        : rt <= 0.72
          ? Math.pow(Math.sin((rt / 0.72) * (Math.PI / 2)), 1.15)
          : 1 - Math.pow((rt - 0.72) / 0.28, 1.6) * 0.32;

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const ang = u * Math.PI * 2;
      const harmonic =
        0.48 +
        0.24 * Math.sin(ang * 3 + seed) +
        0.16 * Math.cos(ang * 5 + seed * 1.7) +
        0.11 * Math.sin(ang * 9 + seed * 2.3) +
        0.05 * Math.cos(ang * 14 + seed * 0.8);
      const y = -0.65 + profile * (baseHeight + peakAmp * harmonic);
      const x = Math.cos(ang) * radX;
      const z = Math.sin(ang) * radZ;
      positions.push(x, y, z);
      uvs.push(u * uvRepeatU, rt);

      const heightNorm = Math.min(1, Math.max(0, (y + 0.65) / (baseHeight + peakAmp * 1.05)));
      cTmp
        .copy(cLow)
        .lerp(cHigh, Math.min(1, Math.max(0, heightNorm * 0.9 + 0.06 * Math.sin(ang * 6 + seed))));
      colors.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      // Inward & upward facing normals toward the valley viewer
      indices.push(a, b, c, b, d, c);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a rich, sculpted multi-peak scenic highland mountain/hill range facing +Z
 * behind the greenhouse exit, grounded cleanly below the meadow with curved valley wings.
 */
function createScenicHillRange(opts: {
  width: number;
  depth: number;
  zFront: number;
  curveForward: number;
  segX: number;
  segZ: number;
  peaks: Array<{ xNorm: number; height: number; spread: number }>;
  baseHeight: number;
  ridgeNoiseAmp: number;
  seed: number;
  colorValley: string;
  colorMid: string;
  colorCrest: string;
  uvRepeatU?: number;
}): THREE.BufferGeometry {
  const {
    width,
    depth,
    zFront,
    curveForward,
    segX,
    segZ,
    peaks,
    baseHeight,
    ridgeNoiseAmp,
    seed,
    colorValley,
    colorMid,
    colorCrest,
    uvRepeatU = 4,
  } = opts;

  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cVal = new THREE.Color(colorValley);
  const cMid = new THREE.Color(colorMid);
  const cCrest = new THREE.Color(colorCrest);
  const cTmp = new THREE.Color();

  // Compute maximum expected elevation for consistent vertical shading
  const peakMax = peaks.reduce((m, p) => Math.max(m, p.height), 0) + baseHeight + ridgeNoiseAmp;

  for (let r = 0; r <= segZ; r++) {
    const v = r / segZ;
    // Grounded front foot (-0.75) -> smooth rolling hill dome crest at v=0.68 -> gentle back slope
    const slopeProfile =
      v === 0
        ? 0
        : v <= 0.68
          ? Math.pow(Math.sin((v / 0.68) * (Math.PI / 2)), 1.2)
          : 1 - Math.pow((v - 0.68) / 0.32, 1.7) * 0.35;

    for (let s = 0; s <= segX; s++) {
      const u = s / segX;
      const xNorm = (u - 0.5) * 2; // -1 .. +1
      const x = xNorm * (width * 0.5);
      // Gentle crescent curve embracing the rear valley so side transitions blend organically
      const z = zFront - v * depth + xNorm * xNorm * curveForward;

      // Soft edge fade only at extreme outer ends so range merges into surrounding hills seamlessly
      const edgeFade = Math.max(0.28, 1 - Math.pow(Math.abs(xNorm), 3.6) * 0.72);

      let ridgeH = baseHeight;
      for (const pk of peaks) {
        const dx = (xNorm - pk.xNorm) / pk.spread;
        ridgeH += pk.height * Math.exp(-dx * dx);
      }
      // Natural undulating ridge sub-hills & gullies
      const undulation =
        ridgeNoiseAmp *
        (0.5 * Math.sin(xNorm * 5.2 + seed) +
          0.32 * Math.cos(xNorm * 9.8 + seed * 1.6) +
          0.18 * Math.sin(xNorm * 16.5 + seed * 2.4 + v * 2.2));

      // Subtle valley gullies carved along the front slope for crisp 3D light-and-shadow relief
      const gully = Math.sin(xNorm * 13 + seed) * Math.sin(v * Math.PI) * (ridgeNoiseAmp * 0.45);
      const targetH = Math.max(1.2, (ridgeH + undulation) * edgeFade + gully);
      const y = -0.75 + slopeProfile * targetH;

      positions.push(x, y, z);
      uvs.push(u * uvRepeatU, v);

      const hNorm = Math.min(1, Math.max(0, (y + 0.75) / Math.max(1, peakMax)));
      if (hNorm < 0.48) {
        cTmp.copy(cVal).lerp(cMid, hNorm / 0.48);
      } else {
        cTmp.copy(cMid).lerp(cCrest, (hNorm - 0.48) / 0.52);
      }
      // Subtle sunlit east-facing highlight (sun sits at +X) so hills have sculpted 3D depth
      const sunTint = Math.sin(xNorm * 7 + seed) * 0.04;
      cTmp.offsetHSL(0, 0, sunTint);
      colors.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }

  const stride = segX + 1;
  for (let r = 0; r < segZ; r++) {
    for (let s = 0; s < segX; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      // Upward (+Y) and forward (+Z) facing triangles
      indices.push(a, b, c, b, d, c);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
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
  const skyTex = createSkyDomeTexture();
  textures.push(skyTex);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(165, 36, 24),
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  skyDome.position.set(0, -3, tunnelMidZ);
  group.add(skyDome);

  // ---------- Smooth, bright sunlit 3D cumulus clouds drifting across open azure sky ----------
  const clouds = new THREE.Group();
  clouds.position.set(0, 0, tunnelMidZ);
  const cloudLobeGeo = createSculptedCloudLobeGeometry();
  const cloudLobeMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    emissive: new THREE.Color('#EAF4FC'),
    emissiveIntensity: 0.58,
    transparent: true,
    opacity: 0.9,
    fog: false,
  });

  interface CloudClusterSpec {
    x: number;
    y: number;
    z: number;
    scale: number;
    puffs: number;
  }
  const cloudSpecs: CloudClusterSpec[] = [];

  // Ring 1: Airy sunlit cumulus clouds circling the valley with generous open azure sky between them
  const ringCloudCount = compact ? 12 : 18;
  for (let i = 0; i < ringCloudCount; i++) {
    const ang = (i / ringCloudCount) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const radX = 34 + rand() * 28;
    const radZ = 42 + rand() * 34;
    cloudSpecs.push({
      x: Math.cos(ang) * radX,
      y: 13.5 + rand() * 8.5,
      z: Math.sin(ang) * radZ,
      scale: 1.35 + rand() * 1.15,
      puffs: 5 + Math.floor(rand() * 3),
    });
  }

  // Ring 2: Sparse high sky-arch clouds drifting softly overhead (never crowding the blue roof view)
  const overheadCloudCount = compact ? 5 : 8;
  for (let i = 0; i < overheadCloudCount; i++) {
    const zPos = -tunnelLength * 0.55 + (i / overheadCloudCount) * (tunnelLength * 1.05) + (rand() - 0.5) * 5;
    const xPos = (i % 2 === 0 ? -1 : 1) * (8 + rand() * 14);
    cloudSpecs.push({
      x: xPos,
      y: 16.5 + rand() * 7.0,
      z: zPos,
      scale: 1.2 + rand() * 0.9,
      puffs: 5 + Math.floor(rand() * 2),
    });
  }

  // Ring 3: Hero scenic fair-weather clouds nicely framed above the distant valley, treeline & rear volcanic peaks
  const rearCloudBaseZ = zExit - tunnelMidZ;
  [
    { x: -16.5, y: 14.2, z: -28, scale: 1.55, puffs: 6 },
    { x: 17.5, y: 13.8, z: -32, scale: 1.6, puffs: 6 },
    { x: -5.5, y: 16.4, z: -44, scale: 1.8, puffs: 7 },
    { x: 11.5, y: 17.5, z: -52, scale: 1.9, puffs: 7 },
    // Scenic clouds floating right above the rear mountain silhouette (visible through exit arch at Titik 05 & 06)
    { x: -14.0, y: 20.5, z: rearCloudBaseZ - 52, scale: 2.0, puffs: 6 },
    { x: 4.5, y: 23.2, z: rearCloudBaseZ - 64, scale: 2.2, puffs: 7 },
    { x: 19.5, y: 19.8, z: rearCloudBaseZ - 56, scale: 1.9, puffs: 6 },
  ].forEach((heroCloud) => cloudSpecs.push(heroCloud));

  const totalCloudPuffs = cloudSpecs.reduce((sum, c) => sum + c.puffs, 0);
  const cloudMeshes = new THREE.InstancedMesh(cloudLobeGeo, cloudLobeMat, totalCloudPuffs);
  const cloudDummy = new THREE.Object3D();
  let cPuffIdx = 0;
  cloudSpecs.forEach((c) => {
    const yaw = rand() * Math.PI;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    for (let p = 0; p < c.puffs; p++) {
      // Fair-weather stretched cumulus profile: wide flat base + gentle sunlit crest
      const frac = c.puffs === 1 ? 0 : p / (c.puffs - 1) - 0.5;
      const lx = frac * 3.2 * c.scale + (rand() - 0.5) * 0.4 * c.scale;
      const lz = (rand() - 0.5) * 1.2 * c.scale;
      const dome = Math.max(0, 1 - Math.abs(frac) * 1.75);
      const ly = dome * 0.62 * c.scale + (rand() - 0.35) * 0.2 * c.scale;

      const rx = (1.05 + dome * 0.55 + rand() * 0.3) * c.scale;
      const ry = (0.52 + dome * 0.42 + rand() * 0.16) * c.scale;
      const rz = (0.85 + dome * 0.4 + rand() * 0.25) * c.scale;

      cloudDummy.position.set(
        c.x + lx * cosY - lz * sinY,
        c.y + ly,
        c.z + lx * sinY + lz * cosY
      );
      cloudDummy.rotation.set(
        (rand() - 0.5) * 0.15,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.12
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

  // Also add soft distant background cloud billboards far near the mountain horizon for depth
  const cloudTex = createCloudPuffTexture();
  textures.push(cloudTex);
  const farCloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.45,
    fog: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const farCloudGeo = new THREE.PlaneGeometry(34, 15);
  const farCloudCount = compact ? 6 : 10;
  for (let i = 0; i < farCloudCount; i++) {
    const fc = new THREE.Mesh(farCloudGeo, farCloudMat);
    const ang = (i / farCloudCount) * Math.PI * 2 + 0.25;
    fc.position.set(
      Math.cos(ang) * (76 + rand() * 14),
      19 + rand() * 10,
      Math.sin(ang) * (94 + rand() * 16)
    );
    fc.lookAt(0, fc.position.y * 0.8, 0);
    clouds.add(fc);
  }

  // Layered elliptical highland hills & distant misty volcanic mountain ridges enclosing the valley
  const hillSlopeTex = createHillSlopeTexture();
  textures.push(hillSlopeTex);

  const nearHillGeo = createHighlandRidgeRing({
    innerRadiusX: 30,
    innerRadiusZ: 64,
    outerRadiusX: 58,
    outerRadiusZ: 98,
    baseHeight: 5.5,
    peakAmp: 9.2,
    seed: 1.4,
    radialSegs: compact ? 64 : 96,
    colorLow: '#568544',
    colorHigh: '#98C472',
    uvRepeatU: 10,
  });
  const nearHills = new THREE.Mesh(
    nearHillGeo,
    new THREE.MeshStandardMaterial({
      map: hillSlopeTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0,
      side: THREE.DoubleSide,
    })
  );
  nearHills.position.set(0, 0, tunnelMidZ);
  group.add(nearHills);

  const farMountainGeo = createHighlandRidgeRing({
    innerRadiusX: 60,
    innerRadiusZ: 98,
    outerRadiusX: 104,
    outerRadiusZ: 146,
    baseHeight: 12.0,
    peakAmp: 17.5,
    seed: 3.7,
    radialSegs: compact ? 64 : 96,
    colorLow: '#64929E',
    colorHigh: '#B6D5DE',
    uvRepeatU: 8,
  });
  const farMountains = new THREE.Mesh(
    farMountainGeo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      fog: false,
      side: THREE.DoubleSide,
    })
  );
  farMountains.position.set(0, 0, tunnelMidZ);
  group.add(farMountains);

  // ---------- Dedicated 3-Layer Scenic Highland Vista directly behind the greenhouse exit ----------
  // Carefully graduated in distance & central valley saddle height so Entrance AND Titik 05/06
  // all frame terraced green foothills -> emerald forested ridges -> blue volcanic peaks -> sky & clouds.

  // Layer 1: Sunlit terraced foothills cradling the open rear meadow with a welcoming central valley dip
  const rearFoothillsGeo = createScenicHillRange({
    width: 112,
    depth: 26,
    zFront: zExit - 17,
    curveForward: 14,
    segX: compact ? 48 : 80,
    segZ: compact ? 10 : 16,
    peaks: [
      { xNorm: -0.56, height: 9.2, spread: 0.3 },
      { xNorm: -0.24, height: 6.4, spread: 0.2 },
      { xNorm: 0.28, height: 7.4, spread: 0.22 },
      { xNorm: 0.64, height: 9.6, spread: 0.3 },
    ],
    baseHeight: 2.4,
    ridgeNoiseAmp: 1.05,
    seed: 2.1,
    colorValley: '#487B3B',
    colorMid: '#6DA64F',
    colorCrest: '#9CD16E',
    uvRepeatU: 5,
  });
  const rearFoothills = new THREE.Mesh(
    rearFoothillsGeo,
    new THREE.MeshStandardMaterial({
      map: hillSlopeTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0,
      side: THREE.DoubleSide,
    })
  );
  group.add(rearFoothills);

  // Layer 2: Lush forested highland emerald ridge rising smoothly above the foothills
  const rearMidRidgeGeo = createScenicHillRange({
    width: 152,
    depth: 30,
    zFront: zExit - 36,
    curveForward: 16,
    segX: compact ? 52 : 84,
    segZ: compact ? 10 : 16,
    peaks: [
      { xNorm: -0.54, height: 15.8, spread: 0.32 },
      { xNorm: -0.22, height: 13.6, spread: 0.21 },
      { xNorm: 0.26, height: 14.4, spread: 0.23 },
      { xNorm: 0.58, height: 17.0, spread: 0.32 },
    ],
    baseHeight: 4.8,
    ridgeNoiseAmp: 1.65,
    seed: 5.4,
    colorValley: '#3B7249',
    colorMid: '#589461',
    colorCrest: '#86BE7E',
    uvRepeatU: 6,
  });
  const rearMidRidge = new THREE.Mesh(
    rearMidRidgeGeo,
    new THREE.MeshStandardMaterial({
      map: hillSlopeTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0,
      fog: false,
      side: THREE.DoubleSide,
    })
  );
  group.add(rearMidRidge);

  // Layer 3: Iconic Javanese blue-teal volcanic mountain peaks rising cleanly through the valley saddle into the azure sky
  const rearVolcanoGeo = createScenicHillRange({
    width: 210,
    depth: 40,
    zFront: zExit - 56,
    curveForward: 20,
    segX: compact ? 56 : 88,
    segZ: compact ? 10 : 16,
    peaks: [
      { xNorm: -0.36, height: 22.0, spread: 0.24 },
      { xNorm: 0.02, height: 27.5, spread: 0.19 },
      { xNorm: 0.44, height: 22.5, spread: 0.25 },
    ],
    baseHeight: 6.5,
    ridgeNoiseAmp: 2.1,
    seed: 8.7,
    colorValley: '#528396',
    colorMid: '#76A9BC',
    colorCrest: '#C8E3EE',
    uvRepeatU: 4,
  });
  const rearVolcanoes = new THREE.Mesh(
    rearVolcanoGeo,
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: new THREE.Color('#74A5B7'),
      emissiveIntensity: 0.36,
      fog: false,
      side: THREE.DoubleSide,
    })
  );
  group.add(rearVolcanoes);

  // Delicate morning valley mist ribbons floating in the saddle between green hills & blue volcanic peaks
  const valleyMistMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.22,
    fog: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  [
    { x: -18, y: 7.5, z: zExit - 46, w: 48, h: 9.5 },
    { x: 16, y: 8.0, z: zExit - 52, w: 54, h: 10.5 },
    { x: 0, y: 6.2, z: zExit - 40, w: 36, h: 7.5 },
  ].forEach((m) => {
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), valleyMistMat);
    mist.position.set(m.x, m.y, m.z);
    group.add(mist);
  });

  // High-detail meadow grass terrain outside the greenhouse (extended cleanly past the rear hills)
  const meadowTex = createMeadowGrassTexture();
  meadowTex.repeat.set(44, 54);
  textures.push(meadowTex);
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 280),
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

  // Shared wind-swaying alpha-tested grass tuft material
  const grassCardMat = new THREE.MeshStandardMaterial({
    map: grassTuftTex,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  grassCardMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 gip = instanceMatrix[3].xyz;
          float gt = clamp(uv.y, 0.0, 1.0);
          transformed.x += sin(uWindTime * 1.9 + gip.x * 0.9 + gip.z * 0.7) * 0.08 * gt * gt;
        #endif`
      );
  };
  grassCardMat.customProgramCacheKey = () => 'tunnel-grass-wind';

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

  // Wind sway shader helper so all 3D tree crowns, pine tiers, and outer leaf boughs breathe naturally
  const attachTreeWind = (mat: THREE.MeshStandardMaterial, cacheKey: string, amp: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 tipPos = instanceMatrix[3].xyz;
            float wave = sin(uWindTime * 0.85 + tipPos.x * 0.22 + tipPos.z * 0.16)
              + 0.42 * sin(uWindTime * 1.9 + tipPos.x * 0.55 - tipPos.z * 0.4);
            float hWeight = clamp((position.y + 1.0) * 0.55, 0.0, 1.35);
            transformed.x += wave * ${amp.toFixed(4)} * hWeight;
            transformed.z += wave * ${(amp * 0.55).toFixed(4)} * hWeight;
          #endif`
        );
    };
    mat.customProgramCacheKey = () => cacheKey;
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

  const treeBoughGeo = createCurvedBoughCardGeometry(2.55);
  const treeBoughMat = new THREE.MeshStandardMaterial({
    map: foliageClusterTex,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.02,
    emissive: new THREE.Color('#214D1D'),
    emissiveIntensity: 0.22,
  });
  attachTreeWind(treeBoughMat, 'tree-bough-wind', 0.115);

  const pineTierGeo = createPineTierGeometry();
  const pineMat = new THREE.MeshStandardMaterial({
    map: canopySurfTex,
    vertexColors: true,
    roughness: 0.8,
    metalness: 0.02,
    emissive: new THREE.Color('#1B4223'),
    emissiveIntensity: 0.2,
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
  const boughsPerBroadleaf = compact ? 5 : 6;
  const branchesPerBroadleaf = 3;
  const tiersPerPine = 4;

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
      const lobeSc = (isCrownApex ? 1.28 : 0.95 + rand() * 0.42) * sc;

      treeDummy.position.set(tx + Math.cos(lAng) * rad, ly, tz + Math.sin(lAng) * rad);
      treeDummy.rotation.set(
        (rand() - 0.5) * 0.3,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.3
      );
      treeDummy.scale.set(lobeSc * 1.08, lobeSc * 0.88, lobeSc * 1.08);
      treeDummy.updateMatrix();
      extCanopyVolumes.setMatrixAt(volIdx, treeDummy.matrix);
      const col = baseCol
        .clone()
        .offsetHSL((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.08, isCrownApex ? 0.08 : (rand() - 0.5) * 0.05);
      extCanopyVolumes.setColorAt(volIdx, col);
      volIdx++;
    }

    // Outer cupped leafy bough sprays wrapping the crown for crisp leaf-by-leaf silhouettes
    for (let c = 0; c < boughsPerBroadleaf; c++) {
      const ang = (c / boughsPerBroadleaf) * Math.PI * 2 + rand() * 0.4;
      const rOut = (1.05 + rand() * 0.45) * sc;
      const by = trunkH + (0.45 + (c % 2) * 0.55 + (rand() - 0.5) * 0.25) * sc;
      treeDummy.position.set(tx + Math.cos(ang) * rOut, by, tz + Math.sin(ang) * rOut);
      treeDummy.rotation.set(0.28 + (rand() - 0.5) * 0.3, ang + Math.PI / 2, (rand() - 0.5) * 0.25);
      const bSc = sc * (0.92 + rand() * 0.36);
      treeDummy.scale.set(bSc, bSc * 0.9, bSc);
      treeDummy.updateMatrix();
      extCanopies.setMatrixAt(boughIdx, treeDummy.matrix);
      const col = baseCol.clone().offsetHSL(0, (rand() - 0.5) * 0.06, 0.05);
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
  const greenhouseFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(TUNNEL_RADIUS * 2 + 0.1, tunnelLength + 1.4),
    new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 0.96 })
  );
  greenhouseFloor.rotation.x = -Math.PI / 2;
  greenhouseFloor.position.set(0, 0.0, tunnelMidZ);
  group.add(greenhouseFloor);

  const walkwayTex = createWalkwayPaverTexture();
  walkwayTex.repeat.set(1, tunnelLength / 1.5);
  textures.push(walkwayTex);
  const aisle = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, tunnelLength + 1.2),
    new THREE.MeshStandardMaterial({ map: walkwayTex, roughness: 0.86 })
  );
  aisle.rotation.x = -Math.PI / 2;
  aisle.position.set(0, 0.008, tunnelMidZ);
  group.add(aisle);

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
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
          float tip = clamp(position.x / 0.28, 0.0, 1.0);
          float gust = 0.55 + 0.45 * sin(uWindTime * 0.5 - ip.z * 0.22);
          float flutter = sin(uWindTime * 1.8 + ip.x * 2.3 + ip.z * 1.3 + ip.y * 3.1) * gust
            + 0.3 * sin(uWindTime * 3.4 + ip.z * 2.9 + ip.y * 1.7);
          transformed.z += flutter * 0.05 * tip * tip;
          transformed.y += flutter * 0.014 * tip;
        #endif`
      );
  };
  leafMat.customProgramCacheKey = () => 'leaf-tunnel-wind';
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

  // ---------- Floating pollen / dust motes (100% GPU vertex-animated, zero per-frame CPU buffer uploads) ----------
  const dustCount = compact ? 160 : 320;
  const dustBase = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustBase[i * 3] = (rand() - 0.5) * 4.6;
    dustBase[i * 3 + 1] = 0.3 + rand() * 2.6;
    dustBase[i * 3 + 2] = TUNNEL_Z_ENTRANCE - rand() * tunnelLength;
    dustSeeds[i] = i * 1.11;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustBase, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeeds, 1));
  const dustMat = new THREE.PointsMaterial({
    color: '#FFFDF0',
    size: 0.022,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  dustMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSeed;\nuniform float uWindTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.x += sin(uWindTime * 0.22 + aSeed) * 0.08;
        transformed.y += sin(uWindTime * 0.31 + aSeed * 1.7) * 0.1;`
      );
  };
  dustMat.customProgramCacheKey = () => 'leaf-tunnel-dust';
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  group.add(dust);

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
    ].forEach((m) => m.dispose());
  };

  // Apply maximum GPU anisotropic filtering & crisp trilinear mipmaps across every texture
  textures.forEach((tex) => {
    tex.anisotropy = maxAnisotropy;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
  });

  return { group, stations, zExit, windTime, clouds, dust, dispose };
}
