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
  /** Entrance sign; scaled by the scene so it always fits narrow portrait screens. */
  banner: THREE.Mesh;
  zExit: number;
  /** Seconds fed to the foliage wind shader; the scene advances it every frame. */
  windTime: { value: number };
  dust: THREE.Points;
  dustBase: Float32Array;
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
  h: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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
    176
  );
}

function createBannerTexture() {
  return createLabelTexture(
    (ctx, w, h) => {
      roundRect(ctx, 4, 4, w - 8, h - 8, 44);
      ctx.fillStyle = '#10241A';
      ctx.fill();
      ctx.fillStyle = '#B8E986';
      ctx.beginPath();
      ctx.arc(80, h / 2, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 54px ${FONT_STACK}`;
      ctx.textBaseline = 'middle';
      ctx.fillText('LORONG INSPEKSI DAUN', 124, h / 2 + 2);
    },
    1024,
    150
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

function leafLocalPoint(cx: number, cy: number, size: number): THREE.Vector3 {
  const u = cx / 512;
  const y = (0.5 - cy / 512) * size;
  const archZ = Math.sin(u * Math.PI) * 0.032 - u * u * 0.048;
  const cupZ = Math.abs(y / (size * 0.5)) * 0.014;
  return new THREE.Vector3(u * size - size / 2, y, archZ + cupZ + 0.014);
}

export function buildLeafTunnel(opts: { compact: boolean }): LeafTunnelAssets {
  const { compact } = opts;
  const rand = mulberry32(20261222);
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];

  const stationCount = TOMATO_DISEASE_CLASSES.length;
  const lastStationZ = STATION_FIRST_Z - (stationCount - 1) * STATION_SPACING;
  const zExit = lastStationZ - 8;
  const tunnelLength = TUNNEL_Z_ENTRANCE - zExit;
  const tunnelMidZ = (TUNNEL_Z_ENTRANCE + zExit) / 2;

  // ---------- Ground & aisle ----------
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(60, tunnelLength + 60),
    new THREE.MeshStandardMaterial({ color: '#CFD9C6', roughness: 1 })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.01, tunnelMidZ);
  group.add(outerGround);

  const aisle = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, tunnelLength),
    new THREE.MeshStandardMaterial({ color: '#E4E8DE', roughness: 0.92 })
  );
  aisle.rotation.x = -Math.PI / 2;
  aisle.position.set(0, 0.002, tunnelMidZ);
  group.add(aisle);

  // Aisle guide strips (soft forest lines leading the eye down the tunnel)
  const stripMat = new THREE.MeshBasicMaterial({ color: '#9FC79A' });
  [-0.68, 0.68].forEach((x) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.035, tunnelLength), stripMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.004, tunnelMidZ);
    group.add(strip);
  });

  // ---------- Raised beds with silver-black plastic mulch ----------
  const soilTex = createSoilTexture();
  soilTex.wrapS = THREE.RepeatWrapping;
  soilTex.wrapT = THREE.RepeatWrapping;
  soilTex.repeat.set(1, tunnelLength / 1.5);
  textures.push(soilTex);
  const soilMat = new THREE.MeshStandardMaterial({ map: soilTex, roughness: 0.96 });
  const mulchMat = new THREE.MeshStandardMaterial({
    color: '#C9CFC7',
    roughness: 0.42,
    metalness: 0.35,
  });
  const bedLength = tunnelLength - 1.2;
  [-1, 1].forEach((side) => {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.24, bedLength), soilMat);
    bed.position.set(side * 1.58, 0.12, tunnelMidZ - 0.2);
    group.add(bed);
    const mulch = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.012, bedLength - 0.1), mulchMat);
    mulch.position.set(side * 1.58, 0.246, tunnelMidZ - 0.2);
    group.add(mulch);
  });

  // ---------- Hoop-house frame (instanced) ----------
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#F4F7F2',
    roughness: 0.32,
    metalness: 0.55,
  });
  const hoopGeo = new THREE.TorusGeometry(TUNNEL_RADIUS, 0.03, 6, 44, Math.PI);
  const legGeo = new THREE.CylinderGeometry(0.03, 0.03, TUNNEL_WALL, 6);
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
  const purlinGeo = new THREE.CylinderGeometry(0.018, 0.018, tunnelLength, 6);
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

  // Translucent polycarbonate skin (half cylinder + low side walls)
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#F6FBF3',
    roughness: 0.18,
    metalness: 0,
    transparent: true,
    opacity: 0.2,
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
  [-1, 1].forEach((side) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(tunnelLength, TUNNEL_WALL), skinMat);
    wall.rotation.y = Math.PI / 2;
    wall.position.set(side * (TUNNEL_RADIUS + 0.02), TUNNEL_WALL / 2, tunnelMidZ);
    wall.renderOrder = 2;
    group.add(wall);
  });

  // Trellis wires above each plant row
  const wireMat = new THREE.MeshBasicMaterial({ color: '#B9C2B4' });
  const wireGeo = new THREE.CylinderGeometry(0.006, 0.006, bedLength, 4);
  wireGeo.rotateX(Math.PI / 2);
  [-1, 1].forEach((side) => {
    const wire = new THREE.Mesh(wireGeo, wireMat);
    wire.position.set(side * 1.58, 2.55, tunnelMidZ - 0.2);
    group.add(wire);
  });

  // Hanging grow-light bars along the ridge
  const lampMat = new THREE.MeshBasicMaterial({ color: '#FFF8E6' });
  const lampHousingMat = new THREE.MeshStandardMaterial({ color: '#2B3A31', roughness: 0.5 });
  const lampCount = Math.floor(tunnelLength / 4.8);
  const lampBars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.025, 1.1), lampMat, lampCount);
  const lampHousings = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.15, 0.05, 1.16),
    lampHousingMat,
    lampCount
  );
  const cablePositions: number[] = [];
  for (let i = 0; i < lampCount; i++) {
    const z = TUNNEL_Z_ENTRANCE - 2.4 - i * 4.8;
    dummy.position.set(0, 2.9, z);
    dummy.rotation.set(0, 0, 0);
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

  // ---------- Tomato rows (instanced stems, leaflets, fruit & twine) ----------
  const leafletTex = createTomatoLeafletTexture();
  textures.push(leafletTex);
  const leafGeo = createCurvedTomatoLeafGeometry(0.28, 0.175);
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
  const windTime = { value: 0 };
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
  const stemGeo = new THREE.CylinderGeometry(0.014, 0.022, 1, 5);
  stemGeo.translate(0, 0.5, 0);
  const stemMat = new THREE.MeshStandardMaterial({ color: '#2f6b3a', roughness: 0.72 });
  const fruitGeo = createTomatoFruitGeometry();
  const fruitMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    roughness: 0.2,
    clearcoat: 0.8,
    clearcoatRoughness: 0.16,
  });

  const plantSpacing = compact ? 0.82 : 0.6;
  const branchesPerPlant = compact ? 6 : 9;
  const leafletsPerBranch = 3;
  const rowStart = TUNNEL_Z_ENTRANCE - 0.8;
  const rowEnd = zExit + 1.2;
  const plantsPerRow = Math.floor((rowStart - rowEnd) / plantSpacing);
  const plantTotal = plantsPerRow * 2;

  const stems = new THREE.InstancedMesh(stemGeo, stemMat, plantTotal);
  const leaves = new THREE.InstancedMesh(
    leafGeo,
    leafMat,
    plantTotal * branchesPerPlant * leafletsPerBranch
  );
  const maxFruit = plantTotal * 4;
  const fruits = new THREE.InstancedMesh(fruitGeo, fruitMat, maxFruit);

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

      dummy.position.set(px, 0.24, pz);
      dummy.rotation.set((rand() - 0.5) * 0.06, 0, (rand() - 0.5) * 0.06);
      dummy.scale.set(1, h - 0.24, 1);
      dummy.updateMatrix();
      stems.setMatrixAt(plantIdx, dummy.matrix);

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
      plantIdx++;
    }
  }
  stems.count = plantIdx;
  leaves.count = leafIdx;
  fruits.count = fruitIdx;
  [stems, leaves, fruits].forEach((m) => {
    m.frustumCulled = false;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  group.add(stems, leaves, fruits);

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

  // ---------- Entrance banner & exit light ----------
  const bannerTex = createBannerTexture();
  textures.push(bannerTex);
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.38),
    new THREE.MeshBasicMaterial({ map: bannerTex, transparent: true, alphaTest: 0.5 })
  );
  banner.position.set(0, 2.62, TUNNEL_Z_ENTRANCE + 0.04);
  group.add(banner);

  const exitMat = new THREE.MeshBasicMaterial({ color: '#FBFDF8', fog: false });
  const exitArch = new THREE.Mesh(new THREE.CircleGeometry(TUNNEL_RADIUS, 40, 0, Math.PI), exitMat);
  exitArch.position.set(0, TUNNEL_WALL, zExit);
  const exitWall = new THREE.Mesh(
    new THREE.PlaneGeometry(TUNNEL_RADIUS * 2, TUNNEL_WALL),
    exitMat
  );
  exitWall.position.set(0, TUNNEL_WALL / 2, zExit);
  group.add(exitArch, exitWall);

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
  const specimenGeo = createCurvedTomatoLeafGeometry(SPECIMEN_SIZE, SPECIMEN_SIZE);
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

    const petiole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.012, 0.2, 6),
      petioleMat
    );
    petiole.rotation.z = Math.PI / 2 - 0.35;
    petiole.position.set(-SPECIMEN_SIZE / 2 - 0.08, -0.03, 0);
    flipper.add(petiole);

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

  // ---------- Floating pollen / dust motes ----------
  const dustCount = compact ? 220 : 520;
  const dustBase = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustBase[i * 3] = (rand() - 0.5) * 4.6;
    dustBase[i * 3 + 1] = 0.3 + rand() * 2.6;
    dustBase[i * 3 + 2] = TUNNEL_Z_ENTRANCE - rand() * tunnelLength;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustBase.slice(), 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: '#FFFDF0',
      size: 0.022,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
  );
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
    [stems, leaves, fruits, hoops, legs, lampBars, lampHousings].forEach((m) => m.dispose());
  };

  return { group, stations, banner, zExit, windTime, dust, dustBase, dispose };
}
