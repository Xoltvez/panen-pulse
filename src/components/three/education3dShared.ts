import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  TRUSS_FRUIT_LOCAL_OFFSETS,
  createCurvedTomatoLeafGeometry,
  createSoilTexture,
  createTomatoCalyxGeometry,
  createTomatoFlowerGeometry,
  createTomatoFruitGeometry,
  createTomatoLeafletTexture,
  createTomatoTrussStemGeometry,
  createWoodGrainTexture,
} from './buildFarmPlotEnvironment';
import type { TomatoDiseaseClass } from '@/types/domain';

export interface SharedBotanicalAssets {
  leafGeo: THREE.BufferGeometry;
  trussStemGeo: THREE.BufferGeometry;
  fruitGeo: THREE.BufferGeometry;
  calyxGeo: THREE.BufferGeometry;
  flowerGeo: THREE.BufferGeometry;
  woodTex: THREE.CanvasTexture;
  soilTex: THREE.CanvasTexture;
  leafletTex: THREE.CanvasTexture;
  stemMat: THREE.MeshStandardMaterial;
  bambooMat: THREE.MeshStandardMaterial;
  twineMat: THREE.MeshStandardMaterial;
  pruneScarMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  soilMat: THREE.MeshStandardMaterial;
  leafMatBright: THREE.MeshStandardMaterial;
  leafMatMid: THREE.MeshStandardMaterial;
  leafMatDeep: THREE.MeshStandardMaterial;
  leafMatLowerYellow: THREE.MeshStandardMaterial;
  ripeFruitMat: THREE.MeshPhysicalMaterial;
  ripeningFruitMat: THREE.MeshPhysicalMaterial;
  flowerMat: THREE.MeshStandardMaterial;
}

export interface PlantBuildOptions {
  x?: number;
  z?: number;
  yaw?: number;
  scale?: number;
  prunedLower?: boolean;
  withBambooStake?: boolean;
  fruitCount?: 1 | 2;
}

export interface BuiltTomatoPlant {
  group: THREE.Group;
  canopyPivot: THREE.Group;
  lowerFoliageGroup: THREE.Group;
  pruneScarsGroup: THREE.Group;
  heroLeaf?: THREE.Group;
}

export function createSharedBotanicalAssets(): SharedBotanicalAssets {
  const woodTex = createWoodGrainTexture();
  const soilTex = createSoilTexture();
  const leafletTex = createTomatoLeafletTexture();

  return {
    leafGeo: createCurvedTomatoLeafGeometry(0.28, 0.175),
    trussStemGeo: createTomatoTrussStemGeometry(),
    fruitGeo: createTomatoFruitGeometry(),
    calyxGeo: createTomatoCalyxGeometry(),
    flowerGeo: createTomatoFlowerGeometry(),
    woodTex,
    soilTex,
    leafletTex,
    stemMat: new THREE.MeshStandardMaterial({
      color: '#2c6b3a',
      roughness: 0.72,
      metalness: 0.02,
    }),
    bambooMat: new THREE.MeshStandardMaterial({
      color: '#b89f68',
      roughness: 0.65,
      metalness: 0.04,
    }),
    twineMat: new THREE.MeshStandardMaterial({
      color: '#8c724d',
      roughness: 0.9,
      metalness: 0,
    }),
    pruneScarMat: new THREE.MeshStandardMaterial({
      color: '#6b7d4c',
      roughness: 0.85,
      metalness: 0,
    }),
    woodMat: new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.86,
      metalness: 0.02,
    }),
    soilMat: new THREE.MeshStandardMaterial({
      map: soilTex,
      roughness: 0.96,
      metalness: 0.01,
    }),
    leafMatBright: new THREE.MeshStandardMaterial({
      map: leafletTex,
      color: '#4ea854',
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.54,
      metalness: 0.02,
    }),
    leafMatMid: new THREE.MeshStandardMaterial({
      map: leafletTex,
      color: '#3c8e45',
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.58,
      metalness: 0.02,
    }),
    leafMatDeep: new THREE.MeshStandardMaterial({
      map: leafletTex,
      color: '#2d7538',
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.02,
    }),
    leafMatLowerYellow: new THREE.MeshStandardMaterial({
      map: leafletTex,
      color: '#a3a13b',
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.68,
      metalness: 0.01,
    }),
    ripeFruitMat: new THREE.MeshPhysicalMaterial({
      color: '#dc2626',
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.88,
      clearcoatRoughness: 0.15,
    }),
    ripeningFruitMat: new THREE.MeshPhysicalMaterial({
      color: '#f97316',
      roughness: 0.24,
      metalness: 0.02,
      clearcoat: 0.72,
      clearcoatRoughness: 0.2,
    }),
    flowerMat: new THREE.MeshStandardMaterial({
      color: '#facc15',
      roughness: 0.45,
      metalness: 0.02,
    }),
  };
}

export function buildSoilBed(
  width: number,
  depth: number,
  height: number,
  assets: SharedBotanicalAssets
): THREE.Group {
  const bed = new THREE.Group();

  const groundMat = new THREE.MeshStandardMaterial({
    color: '#dce6d8',
    roughness: 0.96,
    metalness: 0,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(4.5, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.004;
  ground.receiveShadow = true;
  bed.add(ground);

  const soilHeight = height * 0.88;
  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.08, soilHeight, depth - 0.08),
    assets.soilMat
  );
  soil.position.y = soilHeight / 2;
  soil.receiveShadow = true;
  soil.castShadow = true;
  bed.add(soil);

  const plankThickness = 0.055;
  const fbGeo = new THREE.BoxGeometry(width, height, plankThickness);
  const lrGeo = new THREE.BoxGeometry(
    plankThickness,
    height,
    depth - plankThickness * 2
  );

  const planks: Array<[THREE.BufferGeometry, number, number, number]> = [
    [fbGeo, 0, height / 2, depth / 2 - plankThickness / 2],
    [fbGeo, 0, height / 2, -depth / 2 + plankThickness / 2],
    [lrGeo, -width / 2 + plankThickness / 2, height / 2, 0],
    [lrGeo, width / 2 - plankThickness / 2, height / 2, 0],
  ];
  planks.forEach(([geo, px, py, pz]) => {
    const mesh = new THREE.Mesh(geo, assets.woodMat);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    bed.add(mesh);
  });

  const crumbMat = new THREE.MeshStandardMaterial({
    color: '#4a3525',
    roughness: 0.95,
    metalness: 0,
  });
  const crumbGeo = new THREE.DodecahedronGeometry(0.018, 0);
  const crumbCount = Math.round(width * 22);
  for (let i = 0; i < crumbCount; i++) {
    const rx = (((i * 73) % 100) / 100 - 0.5) * (width - 0.24);
    const rz = (((i * 137) % 100) / 100 - 0.5) * (depth - 0.24);
    const crumb = new THREE.Mesh(crumbGeo, crumbMat);
    crumb.position.set(rx, soilHeight + 0.004, rz);
    crumb.scale.set(
      0.7 + (i % 4) * 0.22,
      0.45 + (i % 3) * 0.15,
      0.8 + (i % 3) * 0.2
    );
    crumb.rotation.set(i * 0.6, i * 1.1, 0);
    crumb.receiveShadow = true;
    bed.add(crumb);
  }

  return bed;
}

export function buildCompoundLeafBranch(
  length: number,
  assets: SharedBotanicalAssets,
  leafMat: THREE.MeshStandardMaterial,
  scale = 1
): THREE.Group {
  const branch = new THREE.Group();

  const rachisCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(length * 0.42, 0.018, 0),
    new THREE.Vector3(length * 0.85, -0.015, 0),
  ]);
  const rachis = new THREE.Mesh(
    new THREE.TubeGeometry(rachisCurve, 8, 0.0055 * scale, 5, false),
    assets.stemMat
  );
  rachis.castShadow = true;
  branch.add(rachis);

  const pairs = [
    { x: length * 0.28, yaw: 0.85, pitch: 0.15, s: 0.72 * scale },
    { x: length * 0.28, yaw: -0.85, pitch: 0.15, s: 0.72 * scale },
    { x: length * 0.58, yaw: 0.75, pitch: 0.08, s: 0.86 * scale },
    { x: length * 0.58, yaw: -0.75, pitch: 0.08, s: 0.86 * scale },
  ];

  pairs.forEach((p) => {
    const leaflet = new THREE.Mesh(assets.leafGeo, leafMat);
    leaflet.position.set(p.x, 0.006, 0);
    leaflet.rotation.set(0.18, p.yaw, p.pitch);
    leaflet.scale.setScalar(p.s);
    leaflet.castShadow = true;
    leaflet.receiveShadow = true;
    branch.add(leaflet);
  });

  const terminal = new THREE.Mesh(assets.leafGeo, leafMat);
  terminal.position.set(length * 0.8, -0.012, 0);
  terminal.rotation.set(0, 0, -0.18);
  terminal.scale.setScalar(0.95 * scale);
  terminal.castShadow = true;
  terminal.receiveShadow = true;
  branch.add(terminal);

  return branch;
}

export function buildFruitingTruss(
  assets: SharedBotanicalAssets,
  ripeRatio = 0.8
): THREE.Group {
  const truss = new THREE.Group();
  const vine = new THREE.Mesh(assets.trussStemGeo, assets.stemMat);
  vine.castShadow = true;
  truss.add(vine);

  TRUSS_FRUIT_LOCAL_OFFSETS.forEach(([fx, fy, fz, relScale], idx) => {
    const fruitGroup = new THREE.Group();
    fruitGroup.position.set(fx, fy, fz);
    fruitGroup.scale.setScalar(relScale * 0.92);

    const isRipe = idx / TRUSS_FRUIT_LOCAL_OFFSETS.length < ripeRatio;
    const berry = new THREE.Mesh(
      assets.fruitGeo,
      isRipe ? assets.ripeFruitMat : assets.ripeningFruitMat
    );
    berry.castShadow = true;
    berry.receiveShadow = true;
    fruitGroup.add(berry);

    const calyx = new THREE.Mesh(assets.calyxGeo, assets.stemMat);
    calyx.position.y = 0.044;
    calyx.castShadow = true;
    fruitGroup.add(calyx);

    truss.add(fruitGroup);
  });

  return truss;
}

export function buildDetailedTomatoPlant(
  assets: SharedBotanicalAssets,
  opts: PlantBuildOptions = {}
): BuiltTomatoPlant {
  const {
    x = 0,
    z = 0,
    yaw = 0,
    scale = 1,
    prunedLower = false,
    withBambooStake = true,
    fruitCount = 2,
  } = opts;

  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = yaw;
  root.scale.setScalar(scale);

  const mound = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.045, 16),
    assets.soilMat
  );
  mound.position.y = 0.02;
  mound.receiveShadow = true;
  root.add(mound);

  if (withBambooStake) {
    const stakeGroup = new THREE.Group();
    stakeGroup.position.set(-0.045, 0, -0.045);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.014, 1.18, 10),
      assets.bambooMat
    );
    pole.position.y = 0.59;
    pole.castShadow = true;
    pole.receiveShadow = true;
    stakeGroup.add(pole);

    [0.24, 0.52, 0.8, 1.04].forEach((ny) => {
      const node = new THREE.Mesh(
        new THREE.TorusGeometry(0.0135, 0.0028, 6, 12),
        assets.bambooMat
      );
      node.rotation.x = Math.PI / 2;
      node.position.y = ny;
      stakeGroup.add(node);
    });

    root.add(stakeGroup);

    [0.36, 0.68].forEach((ty) => {
      const tie = new THREE.Mesh(
        new THREE.TorusGeometry(0.036, 0.0032, 6, 16),
        assets.twineMat
      );
      tie.rotation.x = Math.PI / 2;
      tie.position.set(-0.022, ty, -0.022);
      tie.rotation.z = 0.78;
      root.add(tie);
    });
  }

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.01, 0.28, 0.006),
    new THREE.Vector3(-0.008, 0.62, -0.008),
    new THREE.Vector3(0.008, 0.94, 0.005),
    new THREE.Vector3(0, 1.08, 0),
  ]);
  const mainStem = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 18, 0.015, 8, false),
    assets.stemMat
  );
  mainStem.castShadow = true;
  mainStem.receiveShadow = true;
  root.add(mainStem);

  const canopyPivot = new THREE.Group();
  root.add(canopyPivot);

  // Separate groups so pruning can toggle live without rebuilding meshes
  const pruneScarsGroup = new THREE.Group();
  [
    { y: 0.13, yaw: 0.4 },
    { y: 0.22, yaw: -2.2 },
  ].forEach((stub) => {
    const scar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.007, 0.028, 6),
      assets.pruneScarMat
    );
    scar.position.set(
      Math.cos(stub.yaw) * 0.018,
      stub.y,
      Math.sin(stub.yaw) * 0.018
    );
    scar.rotation.z = -Math.PI / 3;
    scar.rotation.y = stub.yaw;
    pruneScarsGroup.add(scar);
  });
  pruneScarsGroup.visible = prunedLower;
  canopyPivot.add(pruneScarsGroup);

  const lowerFoliageGroup = new THREE.Group();
  const lowerBranches = [
    { y: 0.11, yaw: 0.25, len: 0.27, mat: assets.leafMatLowerYellow, s: 0.88, pitch: -0.22 },
    { y: 0.16, yaw: 2.35, len: 0.28, mat: assets.leafMatLowerYellow, s: 0.9, pitch: -0.18 },
    { y: 0.22, yaw: 4.35, len: 0.25, mat: assets.leafMatDeep, s: 0.84, pitch: -0.12 },
  ];
  lowerBranches.forEach((b) => {
    const branch = buildCompoundLeafBranch(b.len, assets, b.mat, b.s);
    branch.position.set(0, b.y, 0);
    branch.rotation.set(0, b.yaw, b.pitch);
    lowerFoliageGroup.add(branch);
  });
  lowerFoliageGroup.visible = !prunedLower;
  canopyPivot.add(lowerFoliageGroup);

  const upperBranches = [
    { y: 0.42, yaw: 0.9, len: 0.31, mat: assets.leafMatMid, s: 0.96 },
    { y: 0.48, yaw: 3.1, len: 0.32, mat: assets.leafMatDeep, s: 0.98 },
    { y: 0.56, yaw: 5.1, len: 0.3, mat: assets.leafMatBright, s: 0.94 },
    { y: 0.65, yaw: 1.9, len: 0.29, mat: assets.leafMatMid, s: 0.9 },
    { y: 0.74, yaw: 4.0, len: 0.27, mat: assets.leafMatBright, s: 0.84 },
    { y: 0.84, yaw: 0.4, len: 0.24, mat: assets.leafMatBright, s: 0.76 },
    { y: 0.93, yaw: 2.6, len: 0.2, mat: assets.leafMatBright, s: 0.68 },
  ];

  let heroLeaf: THREE.Group | undefined;
  upperBranches.forEach((b, idx) => {
    const branch = buildCompoundLeafBranch(b.len, assets, b.mat, b.s);
    branch.position.set(0, b.y, 0);
    branch.rotation.y = b.yaw;
    canopyPivot.add(branch);
    if (idx === 0) {
      heroLeaf = branch;
    }
  });

  const truss1 = buildFruitingTruss(assets, 1.0);
  truss1.position.set(0, 0.6, 0);
  truss1.rotation.y = -0.35;
  canopyPivot.add(truss1);

  if (fruitCount > 1) {
    const truss2 = buildFruitingTruss(assets, 0.7);
    truss2.position.set(0, 0.78, 0);
    truss2.rotation.y = 2.45;
    truss2.scale.setScalar(0.9);
    canopyPivot.add(truss2);
  }

  [
    [0.08, 0.98, 0.07],
    [-0.07, 1.02, -0.05],
    [0.03, 1.06, -0.06],
  ].forEach(([fx, fy, fz], i) => {
    const flower = new THREE.Mesh(assets.flowerGeo, assets.flowerMat);
    flower.position.set(fx!, fy!, fz!);
    flower.rotation.set(0.35, i * 1.4, 0.2);
    flower.scale.setScalar(1.3);
    canopyPivot.add(flower);
  });

  return { group: root, canopyPivot, lowerFoliageGroup, pruneScarsGroup, heroLeaf };
}

export function buildSmartphoneScannerProp(): {
  group: THREE.Group;
  scanBar: THREE.Mesh;
  scanBeam: THREE.Mesh;
  reticleMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
  barMat: THREE.MeshBasicMaterial;
} {
  const prop = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#1b221e',
    roughness: 0.28,
    metalness: 0.78,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.21, 0.014), bodyMat);
  body.castShadow = true;
  prop.add(body);

  const bumpMat = new THREE.MeshStandardMaterial({
    color: '#111613',
    roughness: 0.2,
    metalness: 0.85,
  });
  const bump = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.008), bumpMat);
  bump.position.set(0.025, 0.065, -0.009);
  prop.add(bump);

  const lensMat = new THREE.MeshPhysicalMaterial({
    color: '#0d2638',
    roughness: 0.08,
    metalness: 0.5,
    clearcoat: 1,
  });
  [0.075, 0.055].forEach((ly) => {
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.005, 14),
      lensMat
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0.025, ly, -0.013);
    prop.add(lens);
  });

  const screenMat = new THREE.MeshBasicMaterial({ color: '#1c5c41' });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.096, 0.192), screenMat);
  screen.position.z = 0.0076;
  prop.add(screen);

  const reticleMat = new THREE.MeshBasicMaterial({
    color: '#b8e986',
    wireframe: true,
  });
  const reticle = new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.064), reticleMat);
  reticle.position.z = 0.0082;
  prop.add(reticle);

  const beamMat = new THREE.MeshBasicMaterial({
    color: '#4ade80',
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scanBeam = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.34, 24, 1, true),
    beamMat
  );
  scanBeam.rotation.x = Math.PI / 2;
  scanBeam.position.set(0.015, 0.03, -0.18);
  prop.add(scanBeam);

  const barMat = new THREE.MeshBasicMaterial({
    color: '#86efac',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scanBar = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.008), barMat);
  scanBar.position.set(0.01, 0, -0.24);
  prop.add(scanBar);

  return { group: prop, scanBar, scanBeam, reticleMat, beamMat, barMat };
}

export function buildAirflowStreams(): {
  group: THREE.Group;
  ribbonMat: THREE.MeshPhysicalMaterial;
  particles: Array<{
    mesh: THREE.Mesh;
    curve: THREE.CatmullRomCurve3;
    phase: number;
    speed: number;
  }>;
} {
  const group = new THREE.Group();
  const particles: Array<{
    mesh: THREE.Mesh;
    curve: THREE.CatmullRomCurve3;
    phase: number;
    speed: number;
  }> = [];

  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.18,
    transparent: true,
    opacity: 0.36,
    roughness: 0.25,
    depthWrite: false,
  });

  const paths = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.78, 0.56, 0.28),
      new THREE.Vector3(-0.28, 0.62, 0.08),
      new THREE.Vector3(0.04, 0.58, -0.02),
      new THREE.Vector3(0.35, 0.66, -0.12),
      new THREE.Vector3(0.82, 0.6, -0.25),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.75, 0.82, -0.18),
      new THREE.Vector3(-0.24, 0.78, 0.02),
      new THREE.Vector3(0.02, 0.84, 0.08),
      new THREE.Vector3(0.32, 0.79, 0.02),
      new THREE.Vector3(0.78, 0.86, -0.14),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.72, 0.42, -0.22),
      new THREE.Vector3(-0.18, 0.48, -0.08),
      new THREE.Vector3(0.12, 0.44, 0.12),
      new THREE.Vector3(0.72, 0.5, 0.22),
    ]),
  ];

  const beadGeo = new THREE.SphereGeometry(0.015, 10, 10);
  const mistMat = new THREE.MeshBasicMaterial({
    color: '#7dd3fc',
    transparent: true,
    opacity: 0.85,
  });

  paths.forEach((curve, idx) => {
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 36, 0.0085, 8, false),
      ribbonMat
    );
    group.add(tube);

    for (let k = 0; k < 4; k++) {
      const bead = new THREE.Mesh(beadGeo, mistMat);
      group.add(bead);
      particles.push({
        mesh: bead,
        curve,
        phase: (idx * 0.23 + k * 0.25) % 1,
        speed: 0.26 + idx * 0.04,
      });
    }
  });

  return { group, ribbonMat, particles };
}

export function buildDripAndSplashRig(): {
  group: THREE.Group;
  rootWaterGroup: THREE.Group;
  overheadWaterGroup: THREE.Group;
  clearanceGuideGroup: THREE.Group;
  droplets: Array<{ mesh: THREE.Mesh; phase: number; offsetX: number; offsetZ: number }>;
  raindrops: Array<{ mesh: THREE.Mesh; phase: number; x: number; z: number }>;
  mudSplashes: Array<{ mesh: THREE.Mesh; phase: number; angle: number; radius: number }>;
  wetPatch: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Root-zone drip irrigation group
  const rootWaterGroup = new THREE.Group();
  const pipeMat = new THREE.MeshStandardMaterial({
    color: '#134e4a',
    roughness: 0.42,
    metalness: 0.25,
  });
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.56, 0.26, 0.12),
    new THREE.Vector3(-0.34, 0.24, 0.08),
    new THREE.Vector3(-0.18, 0.26, 0.04),
  ]);
  const pipe = new THREE.Mesh(
    new THREE.TubeGeometry(pipeCurve, 16, 0.014, 10, false),
    pipeMat
  );
  pipe.castShadow = true;
  rootWaterGroup.add(pipe);

  const nozzleMat = new THREE.MeshStandardMaterial({
    color: '#0f766e',
    roughness: 0.32,
    metalness: 0.45,
  });
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.016, 0.045, 10),
    nozzleMat
  );
  nozzle.rotation.z = -Math.PI / 3;
  nozzle.position.set(-0.165, 0.255, 0.036);
  nozzle.castShadow = true;
  rootWaterGroup.add(nozzle);

  const dropMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.22,
    roughness: 0.05,
    metalness: 0.05,
    clearcoat: 1,
    transparent: true,
    opacity: 0.9,
  });
  const dropGeo = new THREE.SphereGeometry(0.014, 12, 10);
  dropGeo.scale(0.85, 1.35, 0.85);

  const droplets = [0, 0.33, 0.66].map((phase, idx) => {
    const mesh = new THREE.Mesh(dropGeo, dropMat);
    mesh.castShadow = true;
    rootWaterGroup.add(mesh);
    return {
      mesh,
      phase,
      offsetX: (idx - 1) * 0.015,
      offsetZ: idx === 1 ? 0.014 : -0.01,
    };
  });

  const wetMat = new THREE.MeshStandardMaterial({
    color: '#1b110b',
    roughness: 0.28,
    metalness: 0.08,
    transparent: true,
    opacity: 0.82,
  });
  const wetPatch = new THREE.Mesh(new THREE.CircleGeometry(0.145, 24), wetMat);
  wetPatch.rotation.x = -Math.PI / 2;
  wetPatch.position.set(-0.04, 0.201, 0.01);
  wetPatch.receiveShadow = true;
  rootWaterGroup.add(wetPatch);
  group.add(rootWaterGroup);

  // Overhead watering + upward soil spore splash group
  const overheadWaterGroup = new THREE.Group();
  const rainMat = new THREE.MeshPhysicalMaterial({
    color: '#3b82f6',
    emissive: '#2563eb',
    emissiveIntensity: 0.18,
    roughness: 0.08,
    clearcoat: 1,
    transparent: true,
    opacity: 0.85,
  });
  const rainGeo = new THREE.SphereGeometry(0.012, 8, 8);
  rainGeo.scale(0.75, 1.8, 0.75);
  const raindrops = [
    { x: -0.18, z: 0.08, phase: 0.0 },
    { x: 0.04, z: -0.06, phase: 0.22 },
    { x: 0.18, z: 0.05, phase: 0.45 },
    { x: -0.08, z: 0.14, phase: 0.65 },
    { x: 0.12, z: -0.14, phase: 0.82 },
    { x: -0.22, z: -0.08, phase: 0.35 },
  ].map((r) => {
    const mesh = new THREE.Mesh(rainGeo, rainMat);
    overheadWaterGroup.add(mesh);
    return { mesh, ...r };
  });

  const mudMat = new THREE.MeshStandardMaterial({
    color: '#78350f',
    roughness: 0.7,
    metalness: 0,
  });
  const mudGeo = new THREE.SphereGeometry(0.012, 8, 8);
  const mudSplashes = [0, 0.2, 0.42, 0.64, 0.84].map((phase, idx) => {
    const mesh = new THREE.Mesh(mudGeo, mudMat);
    overheadWaterGroup.add(mesh);
    return {
      mesh,
      phase,
      angle: idx * 1.25 + 0.4,
      radius: 0.12 + (idx % 3) * 0.05,
    };
  });
  overheadWaterGroup.visible = false;
  group.add(overheadWaterGroup);

  // Dashed 3D vertical measurement guide showing +25 cm clean lower stem zone
  const clearanceGuideGroup = new THREE.Group();
  const guideMat = new THREE.MeshStandardMaterial({
    color: '#174C38',
    roughness: 0.4,
    metalness: 0.1,
  });
  const gx = 0.24;
  const gz = 0.04;
  for (let i = 0; i < 6; i++) {
    const dash = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.036, 8),
      guideMat
    );
    dash.position.set(gx, 0.23 + i * 0.062, gz);
    clearanceGuideGroup.add(dash);
  }
  [0.2, 0.57].forEach((capY) => {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.05, 8),
      guideMat
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.set(gx - 0.018, capY, gz);
    clearanceGuideGroup.add(cap);
  });
  group.add(clearanceGuideGroup);

  return {
    group,
    rootWaterGroup,
    overheadWaterGroup,
    clearanceGuideGroup,
    droplets,
    raindrops,
    mudSplashes,
    wetPatch,
  };
}

/**
 * Generates an anatomical 1024x1024 HD serrated tomato leaf texture with accurate visual symptoms.
 */
export function createSymptomLeafTexture(
  disease: TomatoDiseaseClass,
  isUnderside: boolean
): THREE.CanvasTexture {
  const size = 512;
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = size * scale;
  canvas.height = size * scale;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(scale, scale);
    ctx.clearRect(0, 0, size, size);

    // Draw serrated tomato leaflet silhouette along X (petiole at x=24, tip at x=492)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(28, size / 2);
    const steps = 40;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = 28 + t * 462;
      const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const serration =
        i > 2 && i < steps - 2 ? (i % 2 === 0 ? 13 : -4) * env : 0;
      const y = size / 2 - env * 145 - serration;
      ctx.lineTo(x, y);
    }
    for (let i = steps - 1; i >= 1; i--) {
      const t = i / steps;
      const x = 28 + t * 462;
      const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const serration =
        i > 2 && i < steps - 2 ? (i % 2 === 0 ? 13 : -4) * env : 0;
      const y = size / 2 + env * 145 + serration;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.clip();

    // Base lamina gradient
    const grad = ctx.createLinearGradient(28, 80, 490, 420);
    if (isUnderside) {
      grad.addColorStop(0, '#9bd398');
      grad.addColorStop(1, '#5fa166');
    } else if (disease === 'Healthy') {
      grad.addColorStop(0, '#4ade80');
      grad.addColorStop(1, '#1D9A5C');
    } else {
      grad.addColorStop(0, '#58c973');
      grad.addColorStop(1, '#1e7647');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Midrib and lateral veins (more prominent on underside)
    ctx.strokeStyle = isUnderside
      ? 'rgba(224, 248, 226, 0.92)'
      : 'rgba(187, 247, 208, 0.58)';
    ctx.lineWidth = isUnderside ? 7 : 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(28, size / 2);
    ctx.lineTo(468, size / 2);
    ctx.stroke();

    const veinPairs = [110, 175, 240, 305, 370, 420];
    veinPairs.forEach((vx, idx) => {
      const span = 122 - idx * 14;
      ctx.lineWidth = isUnderside ? 4.2 : 2.6;
      ctx.beginPath();
      ctx.moveTo(vx, size / 2);
      ctx.quadraticCurveTo(vx + 36, size / 2 - span * 0.55, vx + 64, size / 2 - span);
      ctx.moveTo(vx, size / 2);
      ctx.quadraticCurveTo(vx + 36, size / 2 + span * 0.55, vx + 64, size / 2 + span);
      ctx.stroke();
    });

    // Disease-specific lesions
    if (disease === 'Early Blight') {
      [
        { cx: 215, cy: 205, r: 44 },
        { cx: 325, cy: 300, r: 38 },
      ].forEach((s) => {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.52)';
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.r + 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#6b2f10';
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
        ctx.fill();

        [0.72, 0.44].forEach((ratio) => {
          ctx.strokeStyle = '#c26b27';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(s.cx, s.cy, s.r * ratio, 0, Math.PI * 2);
          ctx.stroke();
        });
      });
    } else if (disease === 'Late Blight') {
      ctx.fillStyle = 'rgba(22, 30, 36, 0.84)';
      ctx.beginPath();
      ctx.ellipse(395, 245, 76, 64, 0.35, 0, Math.PI * 2);
      ctx.fill();
      if (isUnderside) {
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
        ctx.lineWidth = 10;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(375, 245, 58, Math.PI * 0.5, Math.PI * 1.5);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (disease === 'Leaf Mold') {
      [
        { cx: 205, cy: 195, rx: 46, ry: 32 },
        { cx: 315, cy: 192, rx: 42, ry: 28 },
        { cx: 275, cy: 318, rx: 52, ry: 30 },
      ].forEach((p) => {
        ctx.fillStyle = isUnderside
          ? 'rgba(82, 78, 66, 0.88)'
          : 'rgba(253, 224, 71, 0.72)';
        ctx.beginPath();
        ctx.ellipse(p.cx, p.cy, p.rx, p.ry, 0.15, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (disease === 'Target Spot') {
      [
        { x: 185, y: 200, r: 24 },
        { x: 242, y: 310, r: 22 },
        { x: 305, y: 196, r: 27 },
        { x: 368, y: 262, r: 23 },
        { x: 328, y: 332, r: 20 },
      ].forEach((pt) => {
        ctx.fillStyle = '#5c2d16';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9a5b32';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d6a984';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (disease === 'Bacterial Spot') {
      [
        [165, 210],
        [195, 185],
        [248, 305],
        [272, 326],
        [305, 192],
        [326, 220],
        [378, 258],
        [395, 238],
        [226, 265],
      ].forEach(([px, py]) => {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.beginPath();
        ctx.arc(px!, py!, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.arc(px!, py!, 8, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export interface ThreeStageHandle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  sunLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  startLoop: (onFrame: (elapsed: number) => void) => void;
  dispose: () => void;
}

interface RegisteredStage {
  canvas: HTMLCanvasElement;
  ctx2d: CanvasRenderingContext2D;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  getCssSize: () => { w: number; h: number };
  getFrameCb: () => ((elapsed: number) => void) | null;
}

interface SharedRendererPool {
  renderer: THREE.WebGLRenderer;
  pmremGenerator: THREE.PMREMGenerator;
  envTarget: THREE.WebGLRenderTarget;
  bufW: number;
  bufH: number;
  stages: Set<RegisteredStage>;
  rafId: number;
  isLooping: boolean;
  clock: THREE.Clock;
  cleanupTimer: number | null;
  onVisibilityChange: () => void;
}

let sharedPool: SharedRendererPool | null = null;

function ensureSharedPool(): SharedRendererPool | null {
  if (sharedPool) {
    if (sharedPool.cleanupTimer !== null) {
      window.clearTimeout(sharedPool.cleanupTimer);
      sharedPool.cleanupTimer = null;
    }
    return sharedPool;
  }

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    return null;
  }

  const initW = 960;
  const initH = 640;
  renderer.setPixelRatio(1);
  renderer.setSize(initW, initH, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);

  const pool: SharedRendererPool = {
    renderer,
    pmremGenerator,
    envTarget,
    bufW: initW,
    bufH: initH,
    stages: new Set(),
    rafId: 0,
    isLooping: false,
    clock: new THREE.Clock(),
    cleanupTimer: null,
    onVisibilityChange: () => {
      if (document.hidden) {
        pool.isLooping = false;
        cancelAnimationFrame(pool.rafId);
      } else if (pool.stages.size > 0 && !pool.isLooping) {
        startSharedLoop(pool);
      }
    },
  };

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    pool.envTarget.dispose();
    pool.envTarget = pool.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    pool.stages.forEach((st) => {
      st.scene.environment = pool.envTarget.texture;
    });
  });

  document.addEventListener('visibilitychange', pool.onVisibilityChange);
  sharedPool = pool;
  return pool;
}

function startSharedLoop(pool: SharedRendererPool) {
  if (pool.isLooping || document.hidden || pool.stages.size === 0) return;
  pool.isLooping = true;
  if (!pool.clock.running) {
    pool.clock.start();
  }

  const renderFrame = () => {
    if (!pool.isLooping || document.hidden || pool.stages.size === 0) {
      pool.isLooping = false;
      return;
    }
    pool.rafId = requestAnimationFrame(renderFrame);

    const elapsed = pool.clock.getElapsedTime();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    pool.stages.forEach((stage) => {
      const rect = stage.canvas.getBoundingClientRect();
      // Skip rendering only when far outside viewport, keep visible or near-visible stages live
      if (
        rect.width === 0 ||
        rect.height === 0 ||
        rect.bottom < -60 ||
        rect.top > window.innerHeight + 60
      ) {
        return;
      }

      const frameCb = stage.getFrameCb();
      frameCb?.(elapsed);
      stage.controls.update();

      const { w: cssW, h: cssH } = stage.getCssSize();
      const pw = Math.max(1, Math.round(cssW * dpr));
      const ph = Math.max(1, Math.round(cssH * dpr));

      if (stage.canvas.width !== pw || stage.canvas.height !== ph) {
        stage.canvas.width = pw;
        stage.canvas.height = ph;
      }

      if (pw > pool.bufW || ph > pool.bufH) {
        pool.bufW = Math.max(pool.bufW, pw);
        pool.bufH = Math.max(pool.bufH, ph);
        pool.renderer.setSize(pool.bufW, pool.bufH, false);
      }

      pool.renderer.setViewport(0, 0, pw, ph);
      pool.renderer.setScissor(0, 0, pw, ph);
      pool.renderer.setScissorTest(true);
      pool.renderer.render(stage.scene, stage.camera);

      stage.ctx2d.clearRect(0, 0, pw, ph);
      stage.ctx2d.drawImage(
        pool.renderer.domElement,
        0,
        pool.bufH - ph,
        pw,
        ph,
        0,
        0,
        pw,
        ph
      );
    });
  };

  renderFrame();
}

function schedulePoolCleanup(pool: SharedRendererPool) {
  if (pool.stages.size > 0) return;
  pool.isLooping = false;
  cancelAnimationFrame(pool.rafId);

  if (pool.cleanupTimer !== null) {
    window.clearTimeout(pool.cleanupTimer);
  }

  pool.cleanupTimer = window.setTimeout(() => {
    if (sharedPool !== pool || pool.stages.size > 0) return;
    document.removeEventListener('visibilitychange', pool.onVisibilityChange);
    pool.envTarget.dispose();
    pool.pmremGenerator.dispose();
    pool.renderer.dispose();
    pool.renderer.forceContextLoss();
    sharedPool = null;
  }, 1000);
}

export function createThreeStage(
  container: HTMLElement,
  initialCamPos: [number, number, number],
  initialTarget: [number, number, number],
  options: { minDistance?: number; maxDistance?: number; maxPolarAngle?: number } = {}
): ThreeStageHandle | null {
  const pool = ensureSharedPool();
  if (!pool) return null;

  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';

  const ctx2d = canvas.getContext('2d');
  if (!ctx2d) return null;

  let cssW = Math.max(280, container.clientWidth);
  let cssH = Math.max(200, container.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#eef4ee');
  scene.fog = new THREE.Fog('#eef4ee', 5.2, 13.5);
  scene.environment = pool.envTarget.texture;
  scene.environmentIntensity = 0.72;

  const camera = new THREE.PerspectiveCamera(36, cssW / cssH, 0.1, 30);
  camera.position.set(...initialCamPos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = options.minDistance ?? 0.85;
  controls.maxDistance = options.maxDistance ?? 3.2;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = options.maxPolarAngle ?? Math.PI / 2 - 0.05;
  controls.target.set(...initialTarget);
  controls.update();

  const hemiLight = new THREE.HemisphereLight('#f0f9ff', '#5b6f50', 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff8eb', 2.25);
  sunLight.position.set(2.4, 3.8, 2.2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 10;
  sunLight.shadow.camera.left = -1.8;
  sunLight.shadow.camera.right = 1.8;
  sunLight.shadow.camera.top = 1.8;
  sunLight.shadow.camera.bottom = -1.8;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight('#d9f9e6', 0.55);
  fillLight.position.set(-2.2, 1.5, -1.5);
  scene.add(fillLight);

  const resizeObserver = new ResizeObserver(() => {
    cssW = Math.max(240, container.clientWidth);
    cssH = Math.max(180, container.clientHeight);
    camera.aspect = cssW / cssH;
    camera.updateProjectionMatrix();
  });
  resizeObserver.observe(container);

  let frameCb: ((elapsed: number) => void) | null = null;

  const registered: RegisteredStage = {
    canvas,
    ctx2d,
    scene,
    camera,
    controls,
    getCssSize: () => ({ w: cssW, h: cssH }),
    getFrameCb: () => frameCb,
  };
  pool.stages.add(registered);

  const startLoop = (onFrame: (elapsed: number) => void) => {
    frameCb = onFrame;
    startSharedLoop(pool);
  };

  const dispose = () => {
    frameCb = null;
    pool.stages.delete(registered);
    resizeObserver.disconnect();
    controls.dispose();

    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geos.add(obj.geometry);
        const mList = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        mList.forEach((m) => mats.add(m));
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());

    if (canvas.parentNode === container) {
      container.removeChild(canvas);
    }
    schedulePoolCleanup(pool);
  };

  return {
    scene,
    camera,
    controls,
    sunLight,
    fillLight,
    hemiLight,
    startLoop,
    dispose,
  };
}
