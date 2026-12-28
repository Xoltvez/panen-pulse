import * as THREE from 'three';

export interface OuterFarmBackdrop {
  group: THREE.Group;
  woodTex: THREE.CanvasTexture;
  soilTex: THREE.CanvasTexture;
  weedmatTex: THREE.CanvasTexture;
  leafletTex: THREE.CanvasTexture;
  updateAtmosphere: (elapsed: number) => void;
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

/**
 * Generates a tileable highland meadow grass texture.
 */
function createMeadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3f6e3a';
    ctx.fillRect(0, 0, 256, 256);

    const tones = ['#355f31', '#487b41', '#538749', '#2e542b', '#619451'];
    for (let i = 0; i < 950; i++) {
      ctx.fillStyle = tones[i % tones.length]!;
      const x = (i * 73) % 256;
      const y = (i * 137 + Math.sin(i) * 40 + 256) % 256;
      ctx.fillRect(x, y, 3 + (i % 5), 6 + (i % 7));
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(26, 26);
  return tex;
}

/**
 * Generates a woven polypropylene greenhouse weedmat texture with subtle alignment guides.
 */
function createWeedmatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#dad8d0';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle =
        y % 16 === 0
          ? 'rgba(182, 180, 170, 0.36)'
          : 'rgba(236, 235, 228, 0.34)';
      ctx.fillRect(0, y, 256, 4);
    }
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle =
        x % 16 === 0
          ? 'rgba(175, 173, 164, 0.26)'
          : 'rgba(242, 241, 235, 0.24)';
      ctx.fillRect(x, 0, 4, 256);
    }

    ctx.fillStyle = 'rgba(46, 125, 78, 0.22)';
    ctx.fillRect(0, 126, 256, 3);
    ctx.fillRect(126, 0, 3, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/**
 * Generates warm timber plank grain texture for raised bed frames.
 */
export function createWoodGrainTexture(): THREE.CanvasTexture {
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = 256 * scale;
  canvas.height = 256 * scale;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(scale, scale);
    ctx.fillStyle = '#8d6b48';
    ctx.fillRect(0, 0, 256, 256);

    const grainShades = ['#7c5b3b', '#9a7753', '#6e4f32', '#a5835e'];
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = grainShades[i % grainShades.length]!;
      ctx.fillRect((i * 97) % 256, (i * 37) % 256, 18 + (i % 34), 2);
    }
    ctx.fillStyle = 'rgba(42, 28, 16, 0.38)';
    ctx.fillRect(0, 84, 256, 2);
    ctx.fillRect(0, 170, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates dark volcanic humus soil texture (Andosol) for cultivation beds.
 */
export function createSoilTexture(): THREE.CanvasTexture {
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = 256 * scale;
  canvas.height = 256 * scale;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(scale, scale);
    ctx.fillStyle = '#38261b';
    ctx.fillRect(0, 0, 256, 256);

    const tones = ['#2b1c13', '#463022', '#523929', '#23160f', '#6b5341'];
    for (let i = 0; i < 1050; i++) {
      ctx.fillStyle = tones[i % tones.length]!;
      ctx.fillRect((i * 97) % 256, (i * 53) % 256, 2 + (i % 4), 2 + (i % 4));
    }
    ctx.fillStyle = 'rgba(215, 204, 184, 0.35)';
    for (let i = 0; i < 90; i++) {
      ctx.fillRect((i * 149) % 256, (i * 83) % 256, 1.5, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates furrowed natural tree bark texture.
 */
export function createBarkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#4e3828';
    ctx.fillRect(0, 0, 256, 256);

    const barkTones = ['#3b281b', '#5d4431', '#6b4f3a', '#2e1e14', '#553d2b'];
    for (let i = 0; i < 950; i++) {
      ctx.fillStyle = barkTones[i % barkTones.length]!;
      ctx.fillRect(
        (i * 43) % 256,
        (i * 89) % 256,
        2 + (i % 4),
        12 + (i % 22)
      );
    }
    ctx.fillStyle = 'rgba(78, 112, 68, 0.22)';
    for (let i = 0; i < 65; i++) {
      ctx.fillRect((i * 131) % 256, (i * 71) % 256, 4, 6);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

/**
 * Generates dappled botanical leaf cluster texture for realistic tree canopies.
 */
export function createCanopyFoliageTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2d6238';
    ctx.fillRect(0, 0, 256, 256);

    const leafShades = [
      '#1e4928',
      '#285932',
      '#35703f',
      '#438249',
      '#539452',
      '#193d21',
    ];
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = leafShades[i % leafShades.length]!;
      const cx = (i * 79) % 256;
      const cy = (i * 113) % 256;
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy,
        4 + (i % 6),
        3 + (i % 5),
        (i % 7) * 0.45,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Sculpts an organic botanical foliage volume with vertex ambient occlusion.
 */
export function createOrganicCrownGeometry(
  rx: number,
  ry: number,
  rz: number,
  detail = 2,
  seed = 0
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const darkCol = new THREE.Color(0x5c7560);
  const midCol = new THREE.Color(0x9cb596);
  const brightCol = new THREE.Color(0xdcf0c8);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);

    const bump =
      1 +
      0.14 * Math.sin(nx * 3.7 + seed) * Math.cos(nz * 3.5 - seed * 0.7) +
      0.09 * Math.sin(ny * 4.6 + nz * 2.9 + seed * 1.3) +
      0.06 * Math.cos(nx * 6.2 - ny * 5.1);

    const yShape = ny < 0 ? ny * 0.72 : ny;
    pos.setXYZ(i, nx * rx * bump, yShape * ry * bump, nz * rz * bump);

    const shadeT = THREE.MathUtils.clamp((ny + 0.85) / 1.85, 0, 1);
    if (shadeT < 0.5) {
      c.lerpColors(darkCol, midCol, shadeT / 0.5);
    } else {
      c.lerpColors(midCol, brightCol, (shadeT - 0.5) / 0.5);
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a fluffy volumetric cloud puff with flattened convective base and soft blue shadow shading.
 */
export function createCloudPuffGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const shadowBaseCol = new THREE.Color(0xc9ddf0);
  const sunlitTopCol = new THREE.Color(0xffffff);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);

    const billow =
      1 +
      0.12 * Math.sin(nx * 3.1 + nz * 2.3) +
      0.08 * Math.cos(ny * 4.2 - nx * 2.7);
    const yFlat = ny < 0 ? ny * 0.52 : ny * 0.92;
    pos.setXYZ(i, nx * billow, yFlat * billow, nz * billow);

    const t = THREE.MathUtils.clamp((ny + 0.65) / 1.45, 0, 1);
    c.lerpColors(shadowBaseCol, sunlitTopCol, t);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a realistic sky dome with atmospheric gradient, solar glow, and high drifting clouds.
 */
function createRealisticSkyDome(): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
} {
  const geo = new THREE.SphereGeometry(82, 32, 20);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.48, 0.44, 0.36).normalize() },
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
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        vec3 zenith = vec3(0.21, 0.49, 0.78);
        vec3 midSky = vec3(0.52, 0.76, 0.93);
        vec3 horizon = vec3(0.85, 0.92, 0.84);

        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.28, h));
        col = mix(col, zenith, smoothstep(0.24, 0.88, h));

        float sunAmt = max(dot(dir, uSunDir), 0.0);
        float sunGlow = pow(sunAmt, 12.0) * 0.35 + pow(sunAmt, 180.0) * 0.75;
        col += vec3(1.0, 0.93, 0.76) * sunGlow;

        if (dir.y > 0.03) {
          vec2 uv = dir.xz / (dir.y + 0.18) * 1.45;
          uv += vec2(uTime * 0.012, uTime * 0.006);
          float n = fbm(uv);
          float cloudMask = smoothstep(0.53, 0.77, n) * smoothstep(0.03, 0.22, dir.y);
          vec3 cloudBright = vec3(0.99, 0.99, 0.98);
          vec3 cloudShadow = vec3(0.79, 0.86, 0.92);
          vec3 cloudCol = mix(cloudShadow, cloudBright, smoothstep(0.45, 0.8, n));
          col = mix(col, cloudCol, cloudMask * 0.75);
        }

        if (dir.y < 0.0) {
          col = mix(horizon, vec3(0.25, 0.42, 0.24), smoothstep(0.0, -0.15, dir.y));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return { mesh: new THREE.Mesh(geo, material), material };
}

/**
 * Builds 360-degree layered mountain ridge horizon surrounding the farm.
 */
function createHighlandMountainRing(): THREE.Mesh {
  const radialSegs = 96;
  const innerR = 44;
  const outerR = 68;
  const geo = new THREE.RingGeometry(innerR, outerR, radialSegs, 4);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const lowColor = new THREE.Color(0x36643a);
  const midColor = new THREE.Color(0x2f5e49);
  const peakColor = new THREE.Color(0x587f84);
  const tempCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const theta = Math.atan2(z, x);
    const t = THREE.MathUtils.clamp((r - innerR) / (outerR - innerR), 0, 1);

    const ridge =
      Math.sin(theta * 3.0 + 0.6) * 2.8 +
      Math.cos(theta * 5.0 - 1.1) * 1.65 +
      Math.sin(theta * 9.0 + 2.0) * 0.65 +
      4.9;
    const arch = Math.sin(t * Math.PI);
    const height = Math.max(0, ridge * arch) - 0.15;
    pos.setY(i, height);

    const hNorm = THREE.MathUtils.clamp(height / 8.0, 0, 1);
    if (hNorm < 0.45) {
      tempCol.lerpColors(lowColor, midColor, hNorm / 0.45);
    } else {
      tempCol.lerpColors(midColor, peakColor, (hNorm - 0.45) / 0.55);
    }
    colors[i * 3] = tempCol.r;
    colors[i * 3 + 1] = tempCol.g;
    colors[i * 3 + 2] = tempCol.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
    })
  );
}

/**
 * Builds the persistent outdoor world around the custom planting tent:
 * sky dome, drifting 3D cumulus clouds, mountain horizon, grassy meadow,
 * instanced highland pines & broadleaf trees, perimeter timber fence, and water tower.
 */
export function buildOuterFarmBackdrop(): OuterFarmBackdrop {
  const group = new THREE.Group();

  const meadowTex = createMeadowTexture();
  const woodTex = createWoodGrainTexture();
  const soilTex = createSoilTexture();
  const weedmatTex = createWeedmatTexture();
  const barkTex = createBarkTexture();
  const canopyTex = createCanopyFoliageTexture();
  const leafletTex = createTomatoLeafletTexture();
  const textures: THREE.Texture[] = [
    meadowTex,
    woodTex,
    soilTex,
    weedmatTex,
    barkTex,
    canopyTex,
    leafletTex,
  ];

  // 1. Sky Dome
  const sky = createRealisticSkyDome();
  group.add(sky.mesh);

  // 2. Volumetric 3D Drifting Cumulus Clouds (fog: false so distant clouds stay bright white)
  const cloudClusters: CloudClusterMeta[] = [];
  const puffsPerCluster = 5;
  const clusterCount = 14;
  for (let i = 0; i < clusterCount; i++) {
    cloudClusters.push({
      baseAngle: (i / clusterCount) * Math.PI * 2 + (i % 3) * 0.14,
      radius: 23 + ((i * 19) % 21),
      baseY: 8.8 + ((i * 13) % 62) * 0.1,
      scale: 0.95 + (i % 4) * 0.24,
      speed: 0.009 + (i % 3) * 0.0035,
      puffOffsets: [
        [0, 0.25, 0, 1.85, 1.05, 1.35],
        [-1.35, 0.0, 0.22, 1.32, 0.86, 1.12],
        [1.42, 0.05, -0.18, 1.4, 0.88, 1.15],
        [0.45, 0.58, 0.45, 1.15, 0.9, 1.05],
        [-0.55, 0.48, -0.42, 1.1, 0.82, 1.02],
      ],
    });
  }

  const cloudGeo = createCloudPuffGeometry();
  const cloudMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.93,
    fog: false,
  });
  const cloudInst = new THREE.InstancedMesh(
    cloudGeo,
    cloudMat,
    clusterCount * puffsPerCluster
  );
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
        cloudDummy.scale.set(
          sx * cl.scale,
          sy * cl.scale,
          sz * cl.scale
        );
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

  // 3. Mountain Silhouette Ring & Grass Meadow Ground
  const mountains = createHighlandMountainRing();
  group.add(mountains);

  const meadowGround = new THREE.Mesh(
    new THREE.CircleGeometry(70, 64),
    new THREE.MeshStandardMaterial({
      map: meadowTex,
      roughness: 0.94,
    })
  );
  meadowGround.rotation.x = -Math.PI / 2;
  meadowGround.receiveShadow = true;
  group.add(meadowGround);

  // Stone gravel entry walkway leading toward tent entrance
  const entryPath = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 12.0),
    new THREE.MeshStandardMaterial({ color: 0xcbc5b7, roughness: 0.92 })
  );
  entryPath.rotation.x = -Math.PI / 2;
  entryPath.position.set(0, 0.008, 10.5);
  entryPath.receiveShadow = true;
  group.add(entryPath);

  // 4. Perimeter Timber Fence (around 28m x 28m farm yard)
  const fenceMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0x8d6e4e,
    roughness: 0.86,
  });
  const fencePosts: Array<[number, number]> = [];
  for (let x = -14; x <= 14; x += 2.8) {
    fencePosts.push([x, -14.2]);
    if (Math.abs(x) > 2.8) fencePosts.push([x, 14.2]);
  }
  for (let z = -11.4; z <= 11.4; z += 2.85) {
    fencePosts.push([-14, z], [14, z]);
  }
  const postInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.055, 0.068, 1.1, 8),
    fenceMat,
    fencePosts.length
  );
  const dummy = new THREE.Object3D();
  fencePosts.forEach(([fx, fz], idx) => {
    dummy.position.set(fx, 0.55, fz);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  group.add(postInst);

  const addFenceRail = (x: number, z: number, len: number, rotY: number) => {
    [0.42, 0.82].forEach((ry) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.065, 0.042),
        fenceMat
      );
      rail.position.set(x, ry, z);
      rail.rotation.y = rotY;
      group.add(rail);
    });
  };
  addFenceRail(0, -14.2, 28, 0);
  addFenceRail(-9.8, 14.2, 8.4, 0);
  addFenceRail(9.8, 14.2, 8.4, 0);
  addFenceRail(-14, 0, 28.4, Math.PI / 2);
  addFenceRail(14, 0, 28.4, Math.PI / 2);

  // 5. Farm Irrigation Water Storage Tower (Tandon Air Kebun) at back-left
  const towerGroup = new THREE.Group();
  towerGroup.position.set(-11.4, 0, -9.8);
  const towerSteelMat = new THREE.MeshStandardMaterial({
    color: 0x435049,
    metalness: 0.55,
    roughness: 0.4,
  });
  (
    [
      [-0.55, -0.55],
      [0.55, -0.55],
      [-0.55, 0.55],
      [0.55, 0.55],
    ] as const
  ).forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.058, 2.25, 8),
      towerSteelMat
    );
    leg.position.set(lx, 1.12, lz);
    towerGroup.add(leg);
  });
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 1.58, 20),
    new THREE.MeshStandardMaterial({
      color: 0x1b563d,
      roughness: 0.28,
      metalness: 0.18,
    })
  );
  tank.position.y = 2.98;
  towerGroup.add(tank);
  const tankCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.83, 0.3, 20),
    new THREE.MeshStandardMaterial({ color: 0x133f2c, roughness: 0.36 })
  );
  tankCap.position.y = 3.92;
  towerGroup.add(tankCap);
  group.add(towerGroup);

  // 6. Realistic Highland Pine & Broadleaf Trees surrounding the farm
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    roughness: 0.92,
  });
  const treeFoliageMat = new THREE.MeshStandardMaterial({
    map: canopyTex,
    vertexColors: true,
    roughness: 0.82,
  });

  const treeSpecs: Array<{
    x: number;
    z: number;
    s: number;
    usePine: boolean;
    angle: number;
  }> = [];
  const totalSlots = 56;
  for (let i = 0; i < totalSlots; i++) {
    const angle = (i / totalSlots) * Math.PI * 2 + ((i % 4) - 1.5) * 0.045;
    const radius = 16.5 + ((i * 29) % 18);
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    // Leave clear front camera & walkway corridor around +Z
    if (tz > 11 && Math.abs(tx) < 4.5) continue;
    const s = 0.88 + ((i * 17) % 7) * 0.13;
    const usePine = i % 5 !== 1 && i % 5 !== 3;
    treeSpecs.push({ x: tx, z: tz, s, usePine, angle });
  }

  const pineList = treeSpecs.filter((t) => t.usePine);
  const broadList = treeSpecs.filter((t) => !t.usePine);

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.11, 0.26, 2.9, 10),
    barkMat,
    treeSpecs.length
  );
  const flareInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.4, 0.48, 9),
    barkMat,
    treeSpecs.length
  );
  const limbInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.035, 0.075, 1.15, 7),
    barkMat,
    treeSpecs.length * 3
  );
  const pinePadInst = new THREE.InstancedMesh(
    createOrganicCrownGeometry(1.42, 0.62, 1.36, 2, 0.6),
    treeFoliageMat,
    Math.max(1, pineList.length * 4)
  );
  const broadleafInst = new THREE.InstancedMesh(
    createOrganicCrownGeometry(1.48, 1.12, 1.42, 2, 2.4),
    treeFoliageMat,
    Math.max(1, broadList.length * 4)
  );
  pinePadInst.receiveShadow = true;
  broadleafInst.receiveShadow = true;

  const tint = new THREE.Color();
  let pineIdx = 0;
  let broadIdx = 0;

  treeSpecs.forEach((tr, i) => {
    const trunkH = tr.usePine ? 1.32 * tr.s : 0.96 * tr.s;
    const leanX = Math.sin(i * 2.1) * 0.045;
    const leanZ = Math.cos(i * 1.7) * 0.045;

    dummy.position.set(tr.x, 1.42 * trunkH, tr.z);
    dummy.rotation.set(leanX, tr.angle, leanZ);
    dummy.scale.set(tr.s, trunkH, tr.s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tr.x, 0.22 * tr.s, tr.z);
    dummy.rotation.set(0, tr.angle * 1.3, 0);
    dummy.scale.setScalar(tr.s);
    dummy.updateMatrix();
    flareInst.setMatrixAt(i, dummy.matrix);

    for (let b = 0; b < 3; b++) {
      const bAng = tr.angle + (b * Math.PI * 2) / 3 + 0.4;
      const limbY = (tr.usePine ? 2.45 : 2.05) * tr.s + b * 0.28 * tr.s;
      dummy.position.set(
        tr.x + Math.cos(bAng) * 0.34 * tr.s,
        limbY,
        tr.z + Math.sin(bAng) * 0.34 * tr.s
      );
      dummy.rotation.set(
        Math.sin(bAng) * 0.68,
        bAng,
        -Math.cos(bAng) * 0.68
      );
      dummy.scale.setScalar(tr.s * 0.92);
      dummy.updateMatrix();
      limbInst.setMatrixAt(i * 3 + b, dummy.matrix);
    }

    if (tr.usePine) {
      const tiers: Array<[number, number, number, number, number]> = [
        [0.0, 2.35, 0.0, 1.12, 0.95],
        [0.24, 3.05, -0.18, 0.92, 0.92],
        [-0.2, 3.68, 0.16, 0.74, 0.88],
        [0.05, 4.22, -0.04, 0.52, 0.85],
      ];
      tiers.forEach(([ox, oy, oz, radScale, hScale], tIdx) => {
        const slot = pineIdx * 4 + tIdx;
        dummy.position.set(tr.x + ox * tr.s, oy * tr.s, tr.z + oz * tr.s);
        dummy.rotation.set(leanX * 0.6, tr.angle + tIdx * 1.15, leanZ * 0.6);
        dummy.scale.set(tr.s * radScale, tr.s * hScale, tr.s * radScale);
        dummy.updateMatrix();
        pinePadInst.setMatrixAt(slot, dummy.matrix);

        tint.setHSL(
          0.36 + ((i % 5) - 2) * 0.012,
          0.38,
          0.38 + tIdx * 0.035 + (i % 3) * 0.02
        );
        pinePadInst.setColorAt(slot, tint);
      });
      pineIdx++;
    } else {
      const lobes: Array<[number, number, number, number]> = [
        [0, 3.15, 0, 1.06],
        [0.68, 2.65, 0.42, 0.78],
        [-0.64, 2.72, 0.38, 0.82],
        [0.08, 2.68, -0.68, 0.8],
      ];
      lobes.forEach(([ox, oy, oz, lScale], lIdx) => {
        const slot = broadIdx * 4 + lIdx;
        dummy.position.set(tr.x + ox * tr.s, oy * tr.s, tr.z + oz * tr.s);
        dummy.rotation.set(lIdx * 0.25, tr.angle + lIdx * 1.4, -lIdx * 0.2);
        dummy.scale.setScalar(tr.s * lScale);
        dummy.updateMatrix();
        broadleafInst.setMatrixAt(slot, dummy.matrix);

        tint.setHSL(
          0.33 + ((i % 4) - 1.5) * 0.015,
          0.46,
          0.42 + (lIdx === 0 ? 0.05 : 0) + (i % 3) * 0.02
        );
        broadleafInst.setColorAt(slot, tint);
      });
      broadIdx++;
    }
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  flareInst.instanceMatrix.needsUpdate = true;
  limbInst.instanceMatrix.needsUpdate = true;
  pinePadInst.instanceMatrix.needsUpdate = true;
  broadleafInst.instanceMatrix.needsUpdate = true;
  if (pinePadInst.instanceColor) pinePadInst.instanceColor.needsUpdate = true;
  if (broadleafInst.instanceColor)
    broadleafInst.instanceColor.needsUpdate = true;

  group.add(trunkInst, flareInst, limbInst, pinePadInst, broadleafInst);

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!geos.has(obj.geometry)) {
          geos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mList = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        mList.forEach((m) => {
          if (m && !mats.has(m)) {
            mats.add(m);
            m.dispose();
          }
        });
      }
    });
    textures.forEach((t) => t.dispose());
  };

  return {
    group,
    woodTex,
    soilTex,
    weedmatTex,
    leafletTex,
    updateAtmosphere: (elapsed: number) => {
      if (sky.material.uniforms.uTime) {
        sky.material.uniforms.uTime.value = elapsed;
      }
      syncClouds(elapsed);
    },
    dispose,
  };
}

/**
 * Builds a dynamic agricultural planting tent (greenhouse / tenda tanam) sized
 * automatically around the custom number of raised beds and holes per bed.
 */
export function buildPlantingTent(
  plotGroup: THREE.Group,
  bedCount: number,
  rowsPerBed: number,
  textures: { weedmatTex: THREE.Texture }
): void {
  const bedPitch = 2.4;
  const bedWidth = 1.48;
  const bedLength = Math.max(1.8, rowsPerBed * 0.92 + 0.55);
  const bedsSpanX = (bedCount - 1) * bedPitch + bedWidth;

  const tentWidth = Math.max(4.4, bedsSpanX + 2.2);
  const tentLength = Math.max(4.6, bedLength + 2.2);
  const halfW = tentWidth / 2;
  const halfL = tentLength / 2;
  const eaveY = 2.22;
  const apexY = eaveY + Math.min(1.85, 0.85 + tentWidth * 0.095);

  const weedmatMat = new THREE.MeshStandardMaterial({
    map: textures.weedmatTex,
    roughness: 0.86,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xc7c6be,
    roughness: 0.88,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xe3e8ea,
    roughness: 0.28,
    metalness: 0.62,
  });
  const roofCanopyMat = new THREE.MeshStandardMaterial({
    color: 0xf4fbf7,
    transparent: true,
    opacity: 0.18,
    roughness: 0.14,
    metalness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shadeNetMat = new THREE.MeshStandardMaterial({
    color: 0x1e5c3a,
    transparent: true,
    opacity: 0.62,
    roughness: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rolledTarpMat = new THREE.MeshStandardMaterial({
    color: 0xeef4ef,
    roughness: 0.45,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    roughness: 0.6,
  });
  const pegMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.55,
  });

  // 1. Woven Weedmat Tent Floor + Side Foundation Curbs
  const floorPad = new THREE.Mesh(
    new THREE.PlaneGeometry(tentWidth + 0.45, tentLength + 0.45),
    weedmatMat
  );
  floorPad.rotation.x = -Math.PI / 2;
  floorPad.position.y = 0.012;
  floorPad.receiveShadow = true;
  plotGroup.add(floorPad);

  [-halfW, halfW].forEach((wx) => {
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.22, tentLength + 0.18),
      curbMat
    );
    curb.position.set(wx, 0.11, 0);
    curb.receiveShadow = true;
    plotGroup.add(curb);
  });

  // 2. Curved Arch Ribs + Columns + Tie Chords + King-Post Struts
  const archCount = Math.max(3, Math.round(tentLength / 2.4) + 1);
  const vaultCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-halfW, eaveY, 0),
    new THREE.Vector3(-halfW * 0.66, eaveY + (apexY - eaveY) * 0.72, 0),
    new THREE.Vector3(0, apexY, 0),
    new THREE.Vector3(halfW * 0.66, eaveY + (apexY - eaveY) * 0.72, 0),
    new THREE.Vector3(halfW, eaveY, 0),
  ]);
  const archRibGeo = new THREE.TubeGeometry(vaultCurve, 26, 0.038, 8, false);
  const kingHeight = apexY - eaveY - 0.05;

  for (let a = 0; a < archCount; a++) {
    const t = archCount === 1 ? 0.5 : a / (archCount - 1);
    const zPos = -halfL + t * tentLength;

    [-halfW, halfW].forEach((xPos) => {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.046, eaveY, 8),
        steelMat
      );
      col.position.set(xPos, eaveY / 2, zPos);
      plotGroup.add(col);
    });

    const archRib = new THREE.Mesh(archRibGeo, steelMat);
    archRib.position.z = zPos;
    plotGroup.add(archRib);

    const chord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, tentWidth, 6),
      steelMat
    );
    chord.rotation.z = Math.PI / 2;
    chord.position.set(0, eaveY + 0.05, zPos);
    plotGroup.add(chord);

    const kingPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, kingHeight, 6),
      steelMat
    );
    kingPost.position.set(0, eaveY + 0.05 + kingHeight / 2, zPos);
    plotGroup.add(kingPost);
  }

  // 3. Longitudinal Roof Purlins + Overhead Crop Support Wires
  const purlinOffsets: Array<[number, number]> = [
    [-halfW, eaveY],
    [-halfW * 0.58, eaveY + (apexY - eaveY) * 0.76],
    [0, apexY],
    [halfW * 0.58, eaveY + (apexY - eaveY) * 0.76],
    [halfW, eaveY],
  ];
  purlinOffsets.forEach(([px, py]) => {
    const purlin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, tentLength + 0.24, 8),
      steelMat
    );
    purlin.rotation.x = Math.PI / 2;
    purlin.position.set(px, py, 0);
    plotGroup.add(purlin);
  });

  // Wire lines above each cultivation bed
  for (let b = 0; b < bedCount; b++) {
    const bx = (b - (bedCount - 1) / 2) * bedPitch;
    [-0.42, 0.42].forEach((offsetX) => {
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, tentLength - 0.3, 6),
        steelMat
      );
      wire.rotation.x = Math.PI / 2;
      wire.position.set(bx + offsetX, eaveY - 0.1, 0);
      plotGroup.add(wire);
    });
  }

  // 4. Translucent UV Tent Roof Canopy + Green Shade-Net Valence + Rolled-Up Side Tarps
  const canopyPts = vaultCurve.getPoints(22);
  const canopyGeo = new THREE.BufferGeometry();
  const canopyVerts: number[] = [];
  const zBack = -halfL - 0.12;
  const zFront = halfL + 0.12;

  for (let i = 0; i < canopyPts.length - 1; i++) {
    const a = canopyPts[i]!;
    const b = canopyPts[i + 1]!;
    canopyVerts.push(
      a.x, a.y + 0.03, zBack,
      b.x, b.y + 0.03, zBack,
      a.x, a.y + 0.03, zFront,
      b.x, b.y + 0.03, zBack,
      b.x, b.y + 0.03, zFront,
      a.x, a.y + 0.03, zFront
    );
  }
  canopyGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(canopyVerts, 3)
  );
  canopyGeo.computeVertexNormals();
  plotGroup.add(new THREE.Mesh(canopyGeo, roofCanopyMat));

  // Green paranet eave skirts & rolled-up side tent curtains
  [-halfW, halfW].forEach((wx) => {
    const dir = wx > 0 ? 1 : -1;
    const valence = new THREE.Mesh(
      new THREE.PlaneGeometry(tentLength + 0.2, 0.24),
      shadeNetMat
    );
    valence.rotation.y = Math.PI / 2;
    valence.position.set(wx + dir * 0.04, eaveY - 0.12, 0);
    plotGroup.add(valence);

    const rolledTarp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, tentLength + 0.16, 10),
      rolledTarpMat
    );
    rolledTarp.rotation.x = Math.PI / 2;
    rolledTarp.position.set(wx + dir * 0.055, eaveY - 0.24, 0);
    plotGroup.add(rolledTarp);
  });

  // 5. Four Corner Tent Guy-Ropes & Ground Pegs
  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  corners.forEach(([sx, sz]) => {
    const topPt = new THREE.Vector3(sx * halfW, eaveY - 0.06, sz * halfL);
    const botPt = new THREE.Vector3(
      sx * (halfW + 0.72),
      0.04,
      sz * (halfL + 0.48)
    );
    const ropeCurve = new THREE.LineCurve3(topPt, botPt);
    const rope = new THREE.Mesh(
      new THREE.TubeGeometry(ropeCurve, 1, 0.008, 5, false),
      ropeMat
    );
    plotGroup.add(rope);

    const peg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.012, 0.22, 6),
      pegMat
    );
    peg.position.set(botPt.x, 0.09, botPt.z);
    peg.rotation.z = sx * 0.28;
    plotGroup.add(peg);
  });
}

/**
 * Generates an alpha-cutout serrated tomato leaflet texture with neutral-bright lamina
 * shading so per-instance color multiplication preserves disease & chlorophyll hues cleanly.
 */
export function createTomatoLeafletTexture(): THREE.CanvasTexture {
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = 256 * scale;
  canvas.height = 160 * scale;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.scale(scale, scale);
    ctx.clearRect(0, 0, 256, 160);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(8, 80);

    const lobesTop: Array<[number, number, number, number]> = [
      [36, 42, 58, 32],
      [74, 22, 98, 20],
      [118, 14, 144, 18],
      [168, 20, 194, 34],
      [218, 48, 248, 80],
    ];
    lobesTop.forEach(([cx, cy, ex, ey]) => {
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      if (ex < 240) ctx.lineTo(ex - 4, ey + 8);
    });

    const lobesBottom: Array<[number, number, number, number]> = [
      [218, 112, 194, 126],
      [168, 140, 144, 142],
      [118, 146, 98, 140],
      [74, 138, 58, 128],
      [36, 118, 8, 80],
    ];
    lobesBottom.forEach(([cx, cy, ex, ey]) => {
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      if (ex > 20) ctx.lineTo(ex + 4, ey - 8);
    });

    ctx.closePath();
    ctx.clip();

    const grad = ctx.createLinearGradient(8, 20, 248, 140);
    grad.addColorStop(0, '#c6e8ca');
    grad.addColorStop(0.5, '#e8faea');
    grad.addColorStop(1, '#c0e4c4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 160);

    // Subtle midrib & pinnate lateral leaf veins
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(8, 80);
    ctx.lineTo(240, 80);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 175, 136, 0.45)';
    ctx.lineWidth = 1.6;
    [42, 78, 116, 152, 188].forEach((vx, i) => {
      const span = 46 - i * 4.5;
      ctx.beginPath();
      ctx.moveTo(vx, 80);
      ctx.quadraticCurveTo(vx + 16, 80 - span * 0.65, vx + 30, 80 - span);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(vx, 80);
      ctx.quadraticCurveTo(vx + 16, 80 + span * 0.65, vx + 30, 80 + span);
      ctx.stroke();
    });
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

/**
 * Merges multiple non-indexed/indexed BufferGeometries (position + normal) into one geometry
 * so complex composite botanical organs batch into a single InstancedMesh draw call.
 */
function mergeBufferGeometries(
  parts: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const nonIndexed = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position?.count ?? 0;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;

  for (const g of nonIndexed) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    positions.set(pos.array as Float32Array, offset * 3);
    normals.set(norm.array as Float32Array, offset * 3);
    offset += pos.count;
    if (parts.indexOf(g) === -1) g.dispose();
  }
  parts.forEach((p) => p.dispose());

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
}

/**
 * Local fruit anchor coordinates [lx, ly, lz, relativeScale] hanging beneath a drooping truss vine.
 */
export const TRUSS_FRUIT_LOCAL_OFFSETS: ReadonlyArray<
  readonly [number, number, number, number]
> = [
  [0.135, -0.095, 0.04, 1.08],
  [0.205, -0.158, -0.036, 0.98],
  [0.245, -0.238, 0.015, 0.88],
];

/**
 * Creates a naturally arched & cupped tomato leaflet anchored at x = 0 extending toward +X.
 */
export function createCurvedTomatoLeafGeometry(
  length = 0.29,
  width = 0.175,
  segX = 4,
  segY = 2
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(length, width, segX, segY);
  geo.translate(length / 2, 0, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = x / length;
    const archZ = Math.sin(t * Math.PI) * 0.032 - t * t * 0.048;
    const cupZ = Math.abs(y / (width * 0.5)) * 0.014;
    pos.setZ(i, archZ + cupZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a gracefully drooping peduncle truss vine for clustered tomatoes.
 */
export function createTomatoTrussStemGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.11, -0.015, 0),
    new THREE.Vector3(0.2, -0.075, 0.01),
    new THREE.Vector3(0.25, -0.178, -0.008),
  ]);
  return new THREE.TubeGeometry(curve, 10, 0.008, 6, false);
}

/**
 * Creates an oblate tomato fruit geometry with a subtle stem-shoulder dimple.
 */
export function createTomatoFruitGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.056, 14, 12);
  geo.scale(1.08, 0.88, 1.08);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const rXZ = Math.hypot(pos.getX(i), pos.getZ(i));
    if (y > 0.034 && rXZ < 0.032) {
      pos.setY(i, y - (0.032 - rXZ) * 0.25);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a 5-pointed star calyx crown + vertical pedicel stem attaching a hanging tomato to the truss.
 */
export function createTomatoCalyxGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 5; s++) {
    const sepal = new THREE.ConeGeometry(0.008, 0.038, 4);
    sepal.rotateZ(Math.PI / 2.25);
    sepal.translate(0.015, 0.004, 0);
    sepal.rotateY((s * Math.PI * 2) / 5);
    parts.push(sepal);
  }
  const pedicel = new THREE.CylinderGeometry(0.0038, 0.005, 0.074, 5);
  pedicel.translate(0, 0.037, 0);
  parts.push(pedicel);
  return mergeBufferGeometries(parts);
}

/**
 * Creates a 5-petaled yellow star tomato blossom with central anther cone.
 */
export function createTomatoFlowerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let p = 0; p < 5; p++) {
    const petal = new THREE.ConeGeometry(0.009, 0.028, 4);
    petal.rotateZ(-Math.PI / 2.15);
    petal.translate(0.014, 0, 0);
    petal.rotateY((p * Math.PI * 2) / 5);
    parts.push(petal);
  }
  const anther = new THREE.ConeGeometry(0.0055, 0.016, 5);
  anther.rotateX(Math.PI);
  anther.translate(0, -0.005, 0);
  parts.push(anther);
  return mergeBufferGeometries(parts);
}
