import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createBarkTexture,
  createCanopyFoliageTexture,
  createCloudPuffGeometry,
  createOrganicCrownGeometry,
} from './buildFarmPlotEnvironment';

export interface LivingGardenSharedAssets {
  barkTex: THREE.CanvasTexture;
  canopyTex: THREE.CanvasTexture;
  pineCrownGeo: THREE.BufferGeometry;
  broadCrownGeo: THREE.BufferGeometry;
  bushCrownGeo: THREE.BufferGeometry;
}

export interface LivingGardenWorld {
  group: THREE.Group;
  shared: LivingGardenSharedAssets;
  update: (elapsed: number) => void;
  dispose: () => void;
}

interface CloudClusterMeta {
  baseAngle: number;
  radius: number;
  baseY: number;
  scale: number;
  speed: number;
  puffOffsets: Array<[number, number, number, number, number, number]>;
}

interface ButterflyActor {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

interface BirdActor {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  orbitRadius: number;
  baseY: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

/**
 * Deterministic rolling sunlit highland meadow height:
 * perfectly flat inside r <= 12.5 so any raised-bed yard sits seamlessly grounded,
 * then rises smoothly into soft lush rolling hills toward the horizon.
 */
export function sampleMeadowHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= 14.5) return -0.04;
  const t = THREE.MathUtils.clamp((r - 14.5) / 28, 0, 1);
  const smooth = t * t * (3 - 2 * t);
  const undulation =
    Math.sin(x * 0.048 + 0.4) * Math.cos(z * 0.044 - 0.3) * 0.95 +
    Math.sin((x * 0.65 - z * 0.75) * 0.032 + 1.2) * 0.65 +
    0.75;
  return -0.04 + Math.max(0, undulation) * smooth;
}

/**
 * Bright, fresh sunlit highland meadow grass texture.
 */
function createSunlitMeadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#68a249';
    ctx.fillRect(0, 0, 256, 256);

    const tones = ['#5a933e', '#73ae51', '#7eb95a', '#4f8636', '#89c362'];
    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle = tones[i % tones.length]!;
      const x = (i * 73) % 256;
      const y = (i * 137 + Math.sin(i) * 40 + 256) % 256;
      ctx.fillRect(x, y, 3 + (i % 4), 5 + (i % 7));
    }
    // Tiny sunlit clover/petal sparkles
    const specks = ['rgba(255,248,205,0.45)', 'rgba(255,224,112,0.4)'];
    for (let i = 0; i < 75; i++) {
      ctx.fillStyle = specks[i % specks.length]!;
      ctx.fillRect((i * 151) % 256, (i * 89) % 256, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Full 360-degree bright blue daytime sky dome with warm solar glow and subtle high cirrus clouds.
 */
function createExpansiveSkyDome(): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
} {
  const geo = new THREE.SphereGeometry(165, 36, 24);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.18, 0.17, -0.97).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        vec3 zenith  = vec3(0.17, 0.53, 0.90);
        vec3 midSky  = vec3(0.46, 0.78, 0.98);
        vec3 horizon = vec3(0.84, 0.94, 1.00);

        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.16, h));
        col = mix(col, zenith, smoothstep(0.14, 0.65, h));

        // Soft warm sunlit glow & solar disc
        float sunAmt = max(dot(dir, uSunDir), 0.0);
        float sunHalo = pow(sunAmt, 10.0) * 0.24 + pow(sunAmt, 64.0) * 0.35;
        float sunDisc = smoothstep(0.9968, 0.9988, sunAmt) * 0.85;
        col += vec3(1.0, 0.96, 0.84) * (sunHalo + sunDisc);

        // Expansive drifting wispy cloud veil across all 360 degrees of the sky
        if (dir.y > 0.015) {
          vec2 uv = dir.xz / (dir.y + 0.22) * 1.35;
          vec2 driftA = uv + vec2(uTime * 0.011, uTime * 0.005);
          vec2 driftB = uv * 1.85 - vec2(uTime * 0.007, -uTime * 0.009);
          float n1 = fbm(driftA);
          float n2 = fbm(driftB);
          float n = n1 * 0.68 + n2 * 0.32;
          float cloudMask = smoothstep(0.49, 0.74, n) * smoothstep(0.015, 0.16, dir.y);
          vec3 cloudBright = vec3(1.0, 1.0, 0.99);
          vec3 cloudTint = vec3(0.84, 0.92, 0.98);
          vec3 cloudCol = mix(cloudTint, cloudBright, smoothstep(0.48, 0.78, n));
          col = mix(col, cloudCol, cloudMask * 0.72);
        }

        if (dir.y < 0.0) {
          col = mix(horizon, vec3(0.45, 0.67, 0.38), smoothstep(0.0, -0.14, dir.y));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return { mesh: new THREE.Mesh(geo, material), material };
}

/**
 * Builds the persistent 360-degree sunlit living sky, drifting volumetric 3D clouds,
 * seamless rolling highland meadow, fluttering butterflies, and soaring sky birds.
 */
export function createLivingGardenWorld(): LivingGardenWorld {
  const group = new THREE.Group();

  const meadowTex = createSunlitMeadowTexture();
  const barkTex = createBarkTexture();
  const canopyTex = createCanopyFoliageTexture();
  const pineCrownGeo = createOrganicCrownGeometry(1.38, 0.62, 1.32, 2, 0.7);
  const broadCrownGeo = createOrganicCrownGeometry(1.42, 1.08, 1.38, 2, 2.5);
  const bushCrownGeo = createOrganicCrownGeometry(0.68, 0.46, 0.64, 1, 4.1);

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  // 1. Expansive 360-degree Sky Dome
  const sky = createExpansiveSkyDome();
  ownedGeos.push(sky.mesh.geometry);
  ownedMats.push(sky.material);
  group.add(sky.mesh);

  // 2. Fluffy Volumetric 3D Cumulus Clouds Surrounding All 360 Degrees
  const cloudClusters: CloudClusterMeta[] = [];
  const puffsPerCluster = 5;

  // Scenic horizon-to-mid-sky ring (20 fluffy cumulus clouds visible across the upper sky right on load)
  for (let i = 0; i < 20; i++) {
    cloudClusters.push({
      baseAngle: (i / 20) * Math.PI * 2 + ((i % 3) - 1) * 0.09,
      radius: 36 + ((i * 19) % 30),
      baseY: 5.0 + ((i * 11) % 34) * 0.11,
      scale: 1.15 + (i % 4) * 0.28,
      speed: 0.008 + (i % 3) * 0.003,
      puffOffsets: [
        [0, 0.28, 0, 2.0, 1.08, 1.4],
        [-1.48, -0.02, 0.22, 1.42, 0.88, 1.14],
        [1.52, 0.04, -0.18, 1.48, 0.9, 1.18],
        [0.48, 0.62, 0.42, 1.2, 0.92, 1.06],
        [-0.58, 0.52, -0.4, 1.14, 0.84, 1.02],
      ],
    });
  }
  // High overhead sky cloud canopy (14 clusters filling the upper 360-degree dome)
  for (let i = 0; i < 14; i++) {
    cloudClusters.push({
      baseAngle: (i / 14) * Math.PI * 2 + 0.24,
      radius: 18 + ((i * 13) % 34),
      baseY: 11.2 + ((i * 7) % 52) * 0.14,
      scale: 1.3 + (i % 3) * 0.32,
      speed: 0.0065 + (i % 3) * 0.0025,
      puffOffsets: [
        [0, 0.2, 0, 2.1, 0.95, 1.45],
        [-1.55, -0.04, 0.25, 1.48, 0.82, 1.15],
        [1.6, 0.02, -0.2, 1.52, 0.84, 1.2],
        [0.52, 0.54, 0.35, 1.24, 0.84, 1.06],
        [-0.6, 0.45, -0.38, 1.18, 0.78, 1.02],
      ],
    });
  }

  const cloudGeo = createCloudPuffGeometry();
  const cloudMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.94,
    fog: false,
  });
  ownedGeos.push(cloudGeo);
  ownedMats.push(cloudMat);

  const cloudInst = new THREE.InstancedMesh(
    cloudGeo,
    cloudMat,
    cloudClusters.length * puffsPerCluster
  );
  cloudInst.frustumCulled = false;
  group.add(cloudInst);

  const cloudDummy = new THREE.Object3D();
  const syncClouds = (elapsed: number) => {
    for (let cIdx = 0; cIdx < cloudClusters.length; cIdx++) {
      const cl = cloudClusters[cIdx]!;
      const ang = cl.baseAngle + elapsed * cl.speed;
      const cx = Math.cos(ang) * cl.radius;
      const cz = Math.sin(ang) * cl.radius;
      const cosA = Math.cos(-ang + Math.PI / 2);
      const sinA = Math.sin(-ang + Math.PI / 2);

      for (let pIdx = 0; pIdx < cl.puffOffsets.length; pIdx++) {
        const [ox, oy, oz, sx, sy, sz] = cl.puffOffsets[pIdx]!;
        const rx = ox * cosA - oz * sinA;
        const rz = ox * sinA + oz * cosA;
        cloudDummy.position.set(
          cx + rx * cl.scale,
          cl.baseY + oy * cl.scale,
          cz + rz * cl.scale
        );
        cloudDummy.rotation.set(0, -ang + pIdx * 0.4, 0);
        cloudDummy.scale.set(sx * cl.scale, sy * cl.scale, sz * cl.scale);
        cloudDummy.updateMatrix();
        cloudInst.setMatrixAt(
          cIdx * puffsPerCluster + pIdx,
          cloudDummy.matrix
        );
      }
    }
    cloudInst.instanceMatrix.needsUpdate = true;
  };
  syncClouds(0);

  // 3. Seamless Rolling Sunlit Highland Meadow Ground
  const terrainGeo = new THREE.PlaneGeometry(280, 280, 68, 68);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const tCols = new Float32Array(tPos.count * 3);
  const flatCol = new THREE.Color(0xffffff);
  const hillCol = new THREE.Color(0xd7efc4);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const y = sampleMeadowHeight(x, z);
    tPos.setY(i, y);
    const hT = THREE.MathUtils.clamp((y + 0.04) / 3.2, 0, 1);
    tmpCol.lerpColors(flatCol, hillCol, hT * 0.55);
    tCols[i * 3] = tmpCol.r;
    tCols[i * 3 + 1] = tmpCol.g;
    tCols[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: meadowTex,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });
  ownedGeos.push(terrainGeo);
  ownedMats.push(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 4. Living Garden Butterflies Fluttering Around the Beds & Wildflowers
  const butterflyWingGeo = new THREE.PlaneGeometry(0.11, 0.085);
  butterflyWingGeo.translate(0.055, 0, 0);
  ownedGeos.push(butterflyWingGeo);

  const butterflyColors = [0xffd54f, 0xfff8e1, 0xffab76, 0xffe066, 0xfff3c4, 0xffc857];
  const butterflies: ButterflyActor[] = [];
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: butterflyColors[i % butterflyColors.length]!,
      side: THREE.DoubleSide,
    });
    ownedMats.push(mat);

    const root = new THREE.Group();
    const leftWing = new THREE.Mesh(butterflyWingGeo, mat);
    const rightWing = new THREE.Mesh(butterflyWingGeo, mat);
    rightWing.scale.x = -1;
    root.add(leftWing, rightWing);
    group.add(root);

    const ang = (i / 6) * Math.PI * 2;
    butterflies.push({
      root,
      leftWing,
      rightWing,
      centerX: Math.cos(ang) * (1.8 + (i % 3) * 1.3),
      centerZ: Math.sin(ang) * (1.6 + (i % 2) * 1.4),
      radiusX: 1.4 + (i % 3) * 0.55,
      radiusZ: 1.2 + ((i + 1) % 3) * 0.5,
      baseY: 1.15 + (i % 3) * 0.32,
      speed: 0.42 + (i % 3) * 0.14,
      phase: i * 1.35,
      flapSpeed: 13.5 + (i % 3) * 2.2,
    });
  }

  // 5. Soaring Highland Birds Gliding High Across the Sky
  const birdWingGeo = new THREE.PlaneGeometry(0.42, 0.13);
  birdWingGeo.translate(0.21, 0, 0);
  const birdMat = new THREE.MeshBasicMaterial({
    color: 0x263a35,
    side: THREE.DoubleSide,
    fog: false,
  });
  ownedGeos.push(birdWingGeo);
  ownedMats.push(birdMat);

  const birds: BirdActor[] = [];
  for (let i = 0; i < 5; i++) {
    const root = new THREE.Group();
    const leftWing = new THREE.Mesh(birdWingGeo, birdMat);
    const rightWing = new THREE.Mesh(birdWingGeo, birdMat);
    rightWing.scale.x = -1;
    root.add(leftWing, rightWing);
    group.add(root);

    birds.push({
      root,
      leftWing,
      rightWing,
      orbitRadius: 19 + i * 5.2,
      baseY: 8.2 + (i % 3) * 1.9,
      speed: 0.085 + (i % 3) * 0.022,
      phase: (i / 5) * Math.PI * 2,
      flapSpeed: 5.4 + (i % 3) * 0.7,
    });
  }

  const update = (elapsed: number) => {
    if (sky.material.uniforms.uTime) {
      sky.material.uniforms.uTime.value = elapsed;
    }
    syncClouds(elapsed);

    for (const b of butterflies) {
      const t = elapsed * b.speed + b.phase;
      const nx = b.centerX + Math.sin(t) * b.radiusX;
      const nz = b.centerZ + Math.sin(t * 1.5 + 0.6) * b.radiusZ;
      const ny = b.baseY + Math.sin(t * 2.6) * 0.24;
      const dx = Math.cos(t) * b.radiusX * b.speed;
      const dz = Math.cos(t * 1.5 + 0.6) * b.radiusZ * b.speed * 1.5;

      b.root.position.set(nx, ny, nz);
      b.root.rotation.y = Math.atan2(dx, dz);
      const flap = Math.sin(elapsed * b.flapSpeed + b.phase) * 0.85;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    for (const bird of birds) {
      const ang = elapsed * bird.speed + bird.phase;
      const bx = Math.cos(ang) * bird.orbitRadius;
      const bz = Math.sin(ang) * bird.orbitRadius;
      const by = bird.baseY + Math.sin(ang * 2.0 + bird.phase) * 0.65;
      bird.root.position.set(bx, by, bz);
      bird.root.rotation.y = -ang;
      const flap = Math.sin(elapsed * bird.flapSpeed + bird.phase) * 0.42;
      bird.leftWing.rotation.z = flap;
      bird.rightWing.rotation.z = -flap;
    }
  };

  const dispose = () => {
    cloudInst.dispose();
    ownedGeos.forEach((g) => g.dispose());
    ownedMats.forEach((m) => m.dispose());
    meadowTex.dispose();
    barkTex.dispose();
    canopyTex.dispose();
    pineCrownGeo.dispose();
    broadCrownGeo.dispose();
    bushCrownGeo.dispose();
  };

  return {
    group,
    shared: {
      barkTex,
      canopyTex,
      pineCrownGeo,
      broadCrownGeo,
      bushCrownGeo,
    },
    update,
    dispose,
  };
}

/**
 * Builds the grounded farm yard, fence, raised-bed trim, garden shed, water tower,
 * flowering meadow bushes, and 360-degree layered realistic 3D trees all around the farm.
 */
export function buildDiorama(
  group: THREE.Group,
  beds: number,
  length: number,
  shared: LivingGardenSharedAssets
) {
  const width = (beds - 1) * 2.4 + 3.4;
  const depth = length + 2.15;
  const X = width / 2;
  const Z = depth / 2;
  const maxHalf = Math.max(X, Z);

  let seed = 823;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }

  // Grounded sunlit lawn yard with low warm-timber border seated cleanly on the meadow
  const lawnBorder = new THREE.Mesh(
    new RoundedBoxGeometry(width + 0.24, 0.14, depth + 0.24, 2, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xa67346, roughness: 0.92 })
  );
  lawnBorder.position.y = -0.08;
  lawnBorder.receiveShadow = true;
  group.add(lawnBorder);

  const lawnPad = new THREE.Mesh(
    new RoundedBoxGeometry(width, 0.12, depth, 2, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x79b24e, roughness: 0.95 })
  );
  lawnPad.position.y = -0.055;
  lawnPad.receiveShadow = true;
  group.add(lawnPad);

  const batches = {
    box: new THREE.BoxGeometry(),
    rock: new THREE.DodecahedronGeometry(0.5, 0),
    blade: new THREE.ConeGeometry(0.5, 1, 4),
    ball: new THREE.SphereGeometry(0.5, 9, 7),
  };
  type Shape = keyof typeof batches;
  const items = new Map<
    Shape,
    { matrix: THREE.Matrix4; color: THREE.Color }[]
  >();
  const obj = new THREE.Object3D();

  function add(
    shape: Shape,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    yaw = 0
  ) {
    obj.position.set(x, y, z);
    obj.rotation.set(0, yaw, tilt);
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    if (!items.has(shape)) items.set(shape, []);
    items
      .get(shape)!
      .push({ matrix: obj.matrix.clone(), color: new THREE.Color(color) });
  }

  const cream = 0xfff0d4;
  const oak = 0xb37540;

  // Perimeter white-and-oak garden fence (left, back, right + welcoming front corner wings)
  for (const side of [-1, 1]) {
    const x = side * (X - 0.16);
    const count = Math.ceil(depth / 1.2);
    for (let j = 0; j <= count; j++) {
      const z = -Z + 0.2 + ((depth - 0.4) * j) / count;
      add('box', cream, x, 0.245, z, 0.085, 0.49, 0.085);
      add('box', oak, x, 0.5, z, 0.105, 0.035, 0.105);
    }
    for (const y of [0.16, 0.36]) {
      add('box', cream, x, y, 0, 0.048, 0.082, depth - 0.4);
    }
  }
  for (const y of [0.16, 0.36]) {
    add('box', cream, 0, y, -Z + 0.18, width - 0.32, 0.082, 0.048);
  }
  const backPosts = Math.ceil(width / 1.15);
  for (let j = 1; j < backPosts; j++) {
    const px = (j / backPosts - 0.5) * (width - 0.32);
    add('box', cream, px, 0.245, -Z + 0.18, 0.085, 0.49, 0.085);
    add('box', oak, px, 0.5, -Z + 0.18, 0.105, 0.035, 0.105);
  }
  // Short flanking front wing fences leaving a wide welcoming garden entryway
  if (width >= 4.2) {
    const wingLen = Math.min(1.25, (width - 2.2) * 0.42);
    for (const side of [-1, 1]) {
      const wx = side * (X - 0.16 - wingLen / 2);
      for (const y of [0.16, 0.36]) {
        add('box', cream, wx, y, Z - 0.18, wingLen, 0.082, 0.048);
      }
      const gatePostX = side * (X - 0.16 - wingLen);
      add('box', cream, gatePostX, 0.27, Z - 0.18, 0.095, 0.54, 0.095);
      add('box', oak, gatePostX, 0.55, Z - 0.18, 0.12, 0.04, 0.12);
    }
  }

  // Stepping stone garden walkway leading from front entrance out into the sunlit meadow
  for (let s = 0; s < 10; s++) {
    const pz = Z + 0.25 + s * 0.68;
    const px = Math.sin(s * 0.38) * 0.32;
    const py = sampleMeadowHeight(px, pz) + 0.025;
    add(
      'box',
      s % 2 ? 0xd9cdb1 : 0xcec0a2,
      px,
      py,
      pz,
      0.72 + (s % 2) * 0.12,
      0.045,
      0.48,
      0,
      Math.cos(s * 0.5) * 0.12
    );
  }

  // Raised bed rims, corner posts, center stepping stones, and soil pebbles
  for (let b = 0; b < beds; b++) {
    const bx = (b - (beds - 1) / 2) * 2.4;
    for (const side of [-1, 1]) {
      add('box', 0xe3a566, bx + 0.73 * side, 0.293, 0, 0.065, 0.055, length + 0.06);
      add('box', 0xe3a566, bx, 0.293, (length / 2) * side, 1.5, 0.055, 0.065);
      for (const end of [-1, 1]) {
        add(
          'box',
          oak,
          bx + side * 0.74,
          0.17,
          (end * length) / 2,
          0.115,
          0.34,
          0.115
        );
      }
    }
    if (b < beds - 1) {
      const steps = Math.ceil(length / 0.6) + 2;
      for (let i = 0; i < steps; i++) {
        const z = (i - (steps - 1) / 2) * 0.55;
        add(
          'box',
          i % 2 ? 0xd9cdb0 : 0xcebfa1,
          bx + 1.2,
          0.015,
          z,
          0.58,
          0.044,
          0.46,
          0,
          (rand() - 0.5) * 0.12
        );
      }
    }
    for (let i = 0; i < 65; i++) {
      const scale = 0.018 + rand() * 0.036;
      add(
        'rock',
        i % 2 ? 0x986e4c : 0x775338,
        bx + (rand() - 0.5) * 1.23,
        0.304,
        (rand() - 0.5) * (length - 0.15),
        scale,
        scale * 0.58,
        scale
      );
    }
  }

  // Yard border grass tufts, pebbles, and bright marigold/daisy flowers
  for (let i = 0; i < Math.floor((width + depth) * 16); i++) {
    const side = rand() < 0.5 ? 1 : -1;
    const x =
      i % 2 ? (X - 0.11 - rand() * 0.43) * side : (rand() - 0.5) * (width - 0.22);
    const z =
      i % 2 ? (rand() - 0.5) * (depth - 0.26) : (Z - 0.09 - rand() * 0.35) * side;
    if (side === 1 && z > Z - 0.55 && Math.abs(x) < 0.85) continue;
    const h = 0.07 + rand() * 0.13;
    if (i % 6 === 0) {
      add(
        'rock',
        i % 4 ? 0xb5b2a0 : 0xd9cbb0,
        x,
        0.025,
        z,
        h * 1.25,
        h * 0.72,
        h,
        rand()
      );
    } else {
      for (let j = -1; j <= 1; j++) {
        add(
          'blade',
          j ? 0x4c913e : 0x7ab436,
          x + 0.025 * j,
          h * 0.35,
          z,
          0.055,
          h,
          0.052,
          -j * 0.58,
          rand() * 3
        );
      }
      if (i % 4 === 0) {
        add(
          'ball',
          [0xffcb3b, 0xfff8e6, 0xff9b71][i % 3]!,
          x,
          h * 0.82,
          z,
          0.082,
          0.058,
          0.082
        );
      }
    }
  }

  // Slatted wooden harvest crate filled with ripe tomatoes (front-left)
  const cx = -X + 0.84;
  const cz = Z - 0.58;
  for (const sign of [-1, 1]) {
    for (const y of [0.075, 0.18, 0.285]) {
      add('box', 0xe89c4c, cx, y, cz + sign * 0.23, 0.67, 0.082, 0.04);
      add('box', 0xe89c4c, cx + sign * 0.32, y, cz, 0.04, 0.082, 0.43);
    }
    for (const end of [-1, 1]) {
      add('box', oak, cx + sign * 0.3, 0.17, cz + end * 0.2, 0.05, 0.34, 0.05);
    }
  }
  for (let i = 0; i < 12; i++) {
    const tx = cx + ((i % 4) - 1.5) * 0.14;
    const tz = cz + (Math.floor(i / 4) - 1) * 0.135;
    const ty = 0.3 + rand() * 0.054;
    add('ball', i % 3 ? 0xee4423 : 0xff8227, tx, ty, tz, 0.15, 0.145, 0.15);
    add('blade', 0x438337, tx, ty + 0.08, tz, 0.072, 0.055, 0.068);
  }

  // Turquoise rain-water barrel with iron hoops (front-right)
  const bxBarrel = X - 0.5;
  const bzBarrel = Z - 0.56;
  for (let j = 0; j < 14; j++) {
    const rad = (j * Math.PI) / 7;
    add(
      'box',
      j % 2 ? 0x3d8882 : 0x347873,
      bxBarrel + 0.25 * Math.sin(rad),
      0.32,
      bzBarrel + 0.25 * Math.cos(rad),
      0.12,
      0.64,
      0.025,
      0,
      rad
    );
    for (const y of [0.12, 0.54]) {
      add(
        'box',
        0x33494a,
        bxBarrel + 0.26 * Math.sin(rad),
        y,
        bzBarrel + 0.26 * Math.cos(rad),
        0.122,
        0.032,
        0.03,
        0,
        rad
      );
    }
  }
  add('ball', 0x80d6e6, bxBarrel, 0.59, bzBarrel, 0.5, 0.04, 0.5);

  // Cozy Timber Garden Shed (Saung Kebun) nestled outside back-left fence
  const shedX = -(X + 3.4);
  const shedZ = -(Z + 1.5);
  const shedY = sampleMeadowHeight(shedX, shedZ);
  const shedGroup = new THREE.Group();
  shedGroup.position.set(shedX, shedY, shedZ);
  shedGroup.rotation.y = 0.34;
  const shedWallMat = new THREE.MeshStandardMaterial({
    color: 0xe9d8be,
    roughness: 0.88,
  });
  const shedTimberMat = new THREE.MeshStandardMaterial({
    color: 0x8c5b34,
    roughness: 0.85,
  });
  const shedRoofMat = new THREE.MeshStandardMaterial({
    color: 0xb65536,
    roughness: 0.78,
  });
  const shedBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 1.55, 1.75),
    shedWallMat
  );
  shedBody.position.y = 0.82;
  shedBody.castShadow = true;
  shedBody.receiveShadow = true;
  shedGroup.add(shedBody);

  const shedBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 0.14, 2.05),
    shedTimberMat
  );
  shedBase.position.y = 0.07;
  shedBase.receiveShadow = true;
  shedGroup.add(shedBase);

  const shedDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 1.18, 0.06),
    shedTimberMat
  );
  shedDoor.position.set(-0.32, 0.68, 0.88);
  shedGroup.add(shedDoor);

  const shedWin = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.48, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xaedcf5, roughness: 0.25 })
  );
  shedWin.position.set(0.48, 0.96, 0.88);
  shedGroup.add(shedWin);

  const roofGeo = new THREE.ConeGeometry(1.78, 0.92, 4);
  roofGeo.rotateY(Math.PI / 4);
  const shedRoof = new THREE.Mesh(roofGeo, shedRoofMat);
  shedRoof.position.y = 2.02;
  shedRoof.scale.set(1.06, 1, 0.95);
  shedRoof.castShadow = true;
  shedGroup.add(shedRoof);
  group.add(shedGroup);

  // Elevated Green Irrigation Water Tank (Tandon Air Kebun) outside back-right fence
  const tankX = X + 3.2;
  const tankZ = -(Z + 1.8);
  const tankY = sampleMeadowHeight(tankX, tankZ);
  const towerGroup = new THREE.Group();
  towerGroup.position.set(tankX, tankY, tankZ);
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x4c5c55,
    metalness: 0.45,
    roughness: 0.45,
  });
  for (const [lx, lz] of [
    [-0.42, -0.42],
    [0.42, -0.42],
    [-0.42, 0.42],
    [0.42, 0.42],
  ] as const) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.048, 1.75, 7),
      steelMat
    );
    leg.position.set(lx, 0.88, lz);
    leg.castShadow = true;
    towerGroup.add(leg);
  }
  const tankPlatform = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 0.08, 1.02),
    steelMat
  );
  tankPlatform.position.y = 1.74;
  towerGroup.add(tankPlatform);

  const tankBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 1.18, 18),
    new THREE.MeshStandardMaterial({
      color: 0x1b6647,
      roughness: 0.32,
      metalness: 0.14,
    })
  );
  tankBody.position.y = 2.34;
  tankBody.castShadow = true;
  towerGroup.add(tankBody);

  const tankCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.6, 0.24, 18),
    new THREE.MeshStandardMaterial({ color: 0x134b34, roughness: 0.38 })
  );
  tankCap.position.y = 3.04;
  towerGroup.add(tankCap);
  group.add(towerGroup);

  // Rustic wooden garden bench outside right meadow edge
  const benchX = X + 2.15;
  const benchZ = 0.65;
  const benchY = sampleMeadowHeight(benchX, benchZ);
  add('box', oak, benchX, benchY + 0.34, benchZ, 0.38, 0.06, 1.18);
  add('box', 0x7d4f2d, benchX, benchY + 0.17, benchZ - 0.44, 0.3, 0.34, 0.08);
  add('box', 0x7d4f2d, benchX, benchY + 0.17, benchZ + 0.44, 0.3, 0.34, 0.08);

  // Outer meadow wildflower clusters & grass blades scattered across ALL 360 degrees
  const flowerColors = [0xffcf40, 0xfff8e8, 0xff9276, 0xc9a8ff, 0xffe066];
  for (let i = 0; i < 150; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = maxHalf + 1.4 + rand() * 14.5;
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad;
    if (Math.abs(fx) < X + 0.65 && Math.abs(fz) < Z + 0.65) continue;
    if (Math.hypot(fx - shedX, fz - shedZ) < 1.9) continue;
    if (Math.hypot(fx - tankX, fz - tankZ) < 1.3) continue;
    if (fz > Z && Math.abs(fx) < 1.05 && fz < Z + 7.2) continue;

    const fy = sampleMeadowHeight(fx, fz);
    const h = 0.14 + rand() * 0.18;
    for (let j = -1; j <= 1; j++) {
      add(
        'blade',
        j ? 0x4b913d : 0x76b33e,
        fx + j * 0.05,
        fy + h * 0.45,
        fz + (j % 2) * 0.04,
        0.09,
        h,
        0.09,
        -j * 0.38,
        rand() * Math.PI
      );
    }
    if (i % 2 === 0) {
      const col = flowerColors[i % flowerColors.length]!;
      for (let p = 0; p < 3; p++) {
        add(
          'ball',
          col,
          fx + (rand() - 0.5) * 0.24,
          fy + h * 0.92 + rand() * 0.05,
          fz + (rand() - 0.5) * 0.24,
          0.095,
          0.075,
          0.095
        );
      }
    }
  }

  // Commit small instanced diorama props (fence, stones, crate, barrel, flowers)
  for (const [shape, list] of items) {
    const mesh = new THREE.InstancedMesh(
      batches[shape],
      new THREE.MeshStandardMaterial({
        roughness: shape === 'ball' ? 0.45 : 0.88,
      }),
      list.length
    );
    list.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.castShadow = shape === 'box';
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // =========================================================================
  // 360-DEGREE LUSH REALISTIC 3D TREES & FLOWERING MEADOW SHRUBS
  // Distributed ALL AROUND (left, right, back, and foreground flanks)
  // =========================================================================
  const barkMat = new THREE.MeshStandardMaterial({
    map: shared.barkTex,
    roughness: 0.92,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    map: shared.canopyTex,
    vertexColors: true,
    roughness: 0.8,
  });

  // 1) Lush Multi-Lobe Flowering Bushes around ALL sides outside the fence
  const bushPositions: Array<{ x: number; y: number; z: number; s: number }> = [];
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    const rad = maxHalf + 1.35 + rand() * 8.5;
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad;
    if (Math.abs(bx) < X + 0.55 && Math.abs(bz) < Z + 0.55) continue;
    if (Math.hypot(bx - shedX, bz - shedZ) < 1.9) continue;
    if (Math.hypot(bx - tankX, bz - tankZ) < 1.4) continue;
    if (bz > Z && Math.abs(bx) < 1.3 && bz < Z + 7.5) continue;
    bushPositions.push({
      x: bx,
      y: sampleMeadowHeight(bx, bz),
      z: bz,
      s: 0.62 + rand() * 0.72,
    });
  }

  if (bushPositions.length > 0) {
    // Clone shared bush geometry only as a reference? Note disposeGroupResources disposes geometries in plotGroup,
    // so we clone shared geometries for plotGroup meshes so shared geometries stay alive across bed resizes!
    const bushInst = new THREE.InstancedMesh(
      shared.bushCrownGeo.clone(),
      foliageMat,
      bushPositions.length
    );
    const tint = new THREE.Color();
    bushPositions.forEach((b, idx) => {
      obj.position.set(b.x, b.y + 0.24 * b.s, b.z);
      obj.rotation.set(0, idx * 1.15, 0);
      obj.scale.set(b.s * 1.12, b.s * 0.9, b.s);
      obj.updateMatrix();
      bushInst.setMatrixAt(idx, obj.matrix);
      tint.setHSL(0.3 + (idx % 4) * 0.016, 0.52, 0.44 + (idx % 3) * 0.045);
      bushInst.setColorAt(idx, tint);
    });
    bushInst.receiveShadow = true;
    bushInst.instanceMatrix.needsUpdate = true;
    if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
    group.add(bushInst);
  }

  // 2) 360-Degree Layered Highland Pines & Broadleaf Shade Trees (3 concentric rings)
  interface TreeSpec {
    x: number;
    y: number;
    z: number;
    s: number;
    usePine: boolean;
    angle: number;
  }
  const treeSpecs: TreeSpec[] = [];

  const tryAddTree = (
    tx: number,
    tz: number,
    s: number,
    usePine: boolean,
    angle: number,
    isInnerRing: boolean
  ) => {
    // Never overlap raised beds, fence, shed, water tower, or front gravel path
    if (Math.abs(tx) < X + 1.8 && Math.abs(tz) < Z + 1.8) return;
    if (Math.hypot(tx - shedX, tz - shedZ) < 2.6) return;
    if (Math.hypot(tx - tankX, tz - tankZ) < 2.2) return;
    if (tz > Z && Math.abs(tx) < 1.85 && tz < Z + 8.5) return;

    // Keep ONLY the narrow immediate front-right default camera sightline wedge clear in the inner ring
    // so trees frame left, right, back, and front-left vividly without clipping the camera lens on load
    if (isInnerRing && angle > 0.82 && angle < 1.46) {
      return;
    }

    treeSpecs.push({
      x: tx,
      y: sampleMeadowHeight(tx, tz),
      z: tz,
      s,
      usePine,
      angle,
    });
  };

  // Ring 1: Close scenic trees flanking Left, Right, Back, and Foreground-Left Corners
  const ring1Count = 26;
  for (let i = 0; i < ring1Count; i++) {
    const ang = (i / ring1Count) * Math.PI * 2 + (rand() - 0.5) * 0.12;
    const rad = maxHalf + 3.2 + rand() * 2.6;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    tryAddTree(tx, tz, 0.64 + rand() * 0.3, i % 3 === 0, ang, true);
  }

  // Ring 2: Full 360-degree Mid Grove (safely beyond default camera orbit radius)
  const ring2Count = 36;
  for (let i = 0; i < ring2Count; i++) {
    const ang = (i / ring2Count) * Math.PI * 2 + (rand() - 0.5) * 0.12;
    const rad = maxHalf + 11.2 + rand() * 8.5;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    tryAddTree(tx, tz, 0.88 + rand() * 0.44, i % 5 !== 1 && i % 5 !== 3, ang, false);
  }

  // Ring 3: Full 360-degree Distant Woodland Horizon Grove
  const ring3Count = 38;
  for (let i = 0; i < ring3Count; i++) {
    const ang = (i / ring3Count) * Math.PI * 2 + (rand() - 0.5) * 0.1;
    const rad = maxHalf + 22 + rand() * 18;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    tryAddTree(tx, tz, 1.05 + rand() * 0.6, i % 2 === 0, ang, false);
  }

  const pineList = treeSpecs.filter((t) => t.usePine);
  const broadList = treeSpecs.filter((t) => !t.usePine);

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.11, 0.25, 2.75, 8),
    barkMat,
    Math.max(1, treeSpecs.length)
  );
  const flareInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.21, 0.38, 0.44, 8),
    barkMat,
    Math.max(1, treeSpecs.length)
  );
  const pinePadInst = new THREE.InstancedMesh(
    shared.pineCrownGeo.clone(),
    foliageMat,
    Math.max(1, pineList.length * 4)
  );
  const broadleafInst = new THREE.InstancedMesh(
    shared.broadCrownGeo.clone(),
    foliageMat,
    Math.max(1, broadList.length * 4)
  );

  trunkInst.castShadow = true;
  pinePadInst.castShadow = true;
  pinePadInst.receiveShadow = true;
  broadleafInst.castShadow = true;
  broadleafInst.receiveShadow = true;

  const tint = new THREE.Color();
  let pineIdx = 0;
  let broadIdx = 0;

  treeSpecs.forEach((tr, i) => {
    const trunkH = tr.usePine ? 1.24 * tr.s : 0.92 * tr.s;
    const leanX = Math.sin(i * 2.1) * 0.04;
    const leanZ = Math.cos(i * 1.7) * 0.04;

    obj.position.set(tr.x, tr.y + 1.32 * trunkH, tr.z);
    obj.rotation.set(leanX, tr.angle, leanZ);
    obj.scale.set(tr.s, trunkH, tr.s);
    obj.updateMatrix();
    trunkInst.setMatrixAt(i, obj.matrix);

    obj.position.set(tr.x, tr.y + 0.18 * tr.s, tr.z);
    obj.rotation.set(0, tr.angle * 1.3, 0);
    obj.scale.setScalar(tr.s);
    obj.updateMatrix();
    flareInst.setMatrixAt(i, obj.matrix);

    if (tr.usePine) {
      const tiers: Array<[number, number, number, number, number]> = [
        [0.0, 2.15, 0.0, 1.12, 0.94],
        [0.2, 2.84, -0.16, 0.92, 0.9],
        [-0.18, 3.45, 0.14, 0.72, 0.86],
        [0.04, 3.98, -0.04, 0.5, 0.82],
      ];
      tiers.forEach(([ox, oy, oz, radScale, hScale], tIdx) => {
        const slot = pineIdx * 4 + tIdx;
        obj.position.set(tr.x + ox * tr.s, tr.y + oy * tr.s, tr.z + oz * tr.s);
        obj.rotation.set(leanX * 0.5, tr.angle + tIdx * 1.15, leanZ * 0.5);
        obj.scale.set(tr.s * radScale, tr.s * hScale, tr.s * radScale);
        obj.updateMatrix();
        pinePadInst.setMatrixAt(slot, obj.matrix);

        tint.setHSL(
          0.35 + ((i % 5) - 2) * 0.012,
          0.42,
          0.42 + tIdx * 0.04 + (i % 3) * 0.02
        );
        pinePadInst.setColorAt(slot, tint);
      });
      pineIdx += 1;
    } else {
      const lobes: Array<[number, number, number, number]> = [
        [0, 2.95, 0, 1.08],
        [0.64, 2.48, 0.4, 0.8],
        [-0.62, 2.55, 0.36, 0.82],
        [0.08, 2.52, -0.64, 0.82],
      ];
      lobes.forEach(([ox, oy, oz, lScale], lIdx) => {
        const slot = broadIdx * 4 + lIdx;
        obj.position.set(tr.x + ox * tr.s, tr.y + oy * tr.s, tr.z + oz * tr.s);
        obj.rotation.set(lIdx * 0.25, tr.angle + lIdx * 1.4, -lIdx * 0.2);
        obj.scale.setScalar(tr.s * lScale);
        obj.updateMatrix();
        broadleafInst.setMatrixAt(slot, obj.matrix);

        tint.setHSL(
          0.31 + ((i % 5) - 2) * 0.016,
          0.5,
          0.46 + (lIdx === 0 ? 0.06 : 0) + (i % 3) * 0.025
        );
        broadleafInst.setColorAt(slot, tint);
      });
      broadIdx += 1;
    }
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  flareInst.instanceMatrix.needsUpdate = true;
  pinePadInst.instanceMatrix.needsUpdate = true;
  broadleafInst.instanceMatrix.needsUpdate = true;
  if (pinePadInst.instanceColor) pinePadInst.instanceColor.needsUpdate = true;
  if (broadleafInst.instanceColor)
    broadleafInst.instanceColor.needsUpdate = true;

  group.add(trunkInst, flareInst, pinePadInst, broadleafInst);
}
