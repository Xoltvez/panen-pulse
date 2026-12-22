import * as THREE from 'three';
import {
  TOMATO_DISEASE_CLASSES,
  type TomatoDiseaseClass,
} from '@/types/domain';

export interface PlantStation3D {
  index: number;
  diseaseClass: TomatoDiseaseClass;
  accentHex: number;
  curveT: number;
  plantPos: THREE.Vector3;
  walkStopPos: THREE.Vector3;
  leafWorldPos: THREE.Vector3;
  hitMeshes: THREE.Object3D[];
  beaconRing: THREE.Mesh;
}

export interface GardenAssets {
  group: THREE.Group;
  trailCurve: THREE.CatmullRomCurve3;
  stations: PlantStation3D[];
  swayingPlants: THREE.Group[];
  dustParticles: THREE.Points;
  rainDrops: THREE.Points;
  updateWeatherPost: (
    tempC: number | null,
    humidity: number | null,
    conditionLabel: string,
    source: string
  ) => void;
  updateSky: (rainMix: number, elapsed: number) => void;
  updateLivingElements: (elapsed: number, dt: number) => void;
  clampFarmerPosition: (pos: THREE.Vector3) => void;
  dispose: () => void;
}

/**
 * Generates a tileable procedural sunlit grass & highland meadow texture with wildflower flecks.
 */
function createMeadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#489643';
    ctx.fillRect(0, 0, 256, 256);

    const tones = ['#3c8539', '#54a94b', '#66ba54', '#337632', '#78ca5c'];
    for (let i = 0; i < 980; i++) {
      ctx.fillStyle = tones[i % tones.length]!;
      const x = (i * 73) % 256;
      const y = (i * 137 + Math.sin(i) * 40 + 256) % 256;
      const w = 3 + (i % 5);
      const h = 6 + (i % 7);
      ctx.fillRect(x, y, w, h);
    }

    // Tiny sunlit clover & meadow wildflower dots
    const wildColors = [
      'rgba(255, 224, 92, 0.72)',
      'rgba(255, 255, 255, 0.65)',
      'rgba(255, 146, 178, 0.58)',
    ];
    for (let i = 0; i < 55; i++) {
      ctx.fillStyle = wildColors[i % wildColors.length]!;
      ctx.beginPath();
      ctx.arc((i * 109) % 256, (i * 173) % 256, 1.8 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

/**
 * Generates a realistic volcanic humus soil texture (Andosol Lembang).
 */
function createSoilTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#38261b';
    ctx.fillRect(0, 0, 256, 256);

    const tones = ['#2b1c13', '#463022', '#523929', '#23160f', '#6b5341'];
    for (let i = 0; i < 1050; i++) {
      ctx.fillStyle = tones[i % tones.length]!;
      const x = (i * 97) % 256;
      const y = (i * 53) % 256;
      const r = 2 + (i % 4);
      ctx.fillRect(x, y, r, r);
    }
    // Subtle organic compost / perlite specks
    ctx.fillStyle = 'rgba(215, 204, 184, 0.35)';
    for (let i = 0; i < 90; i++) {
      ctx.fillRect((i * 149) % 256, (i * 83) % 256, 1.5, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 9);
  return tex;
}

/**
 * Generates a crisp warm woven agro-groundsheet texture for the greenhouse floor.
 */
function createGravelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#eae5d8';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle woven polypropylene groundsheet fiber pattern
    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(205, 198, 182, 0.34)' : 'rgba(248, 245, 236, 0.38)';
      ctx.fillRect(0, y, 256, 4);
    }
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? 'rgba(196, 190, 174, 0.24)' : 'rgba(252, 249, 242, 0.28)';
      ctx.fillRect(x, 0, 4, 256);
    }

    // Bright emerald alignment guide stripe typical of modern greenhouse weedmats
    ctx.fillStyle = 'rgba(38, 168, 108, 0.28)';
    ctx.fillRect(0, 126, 256, 3);
    ctx.fillRect(126, 0, 3, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 11);
  return tex;
}

/**
 * Generates a furrowed natural tree bark texture for highland pines & broadleaf trunks.
 */
function createBarkTexture(): THREE.CanvasTexture {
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
      const x = (i * 43) % 256;
      const y = (i * 89) % 256;
      ctx.fillRect(x, y, 2 + (i % 4), 12 + (i % 22));
    }
    // Subtle highland moss/lichen flecks near bark crevices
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
 * Generates a vibrant dappled botanical foliage cluster texture so tree canopies & crop bushes
 * glow with sunlit leaf clumps and lively depth.
 */
function createCanopyFoliageTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5c9c56';
    ctx.fillRect(0, 0, 256, 256);

    const leafShades = [
      '#468242',
      '#58994f',
      '#6db45c',
      '#84ca68',
      '#9ad975',
      '#3d753b',
    ];
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = leafShades[i % leafShades.length]!;
      const cx = (i * 79) % 256;
      const cy = (i * 113) % 256;
      const rx = 4 + (i % 6);
      const ry = 3 + (i % 5);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, (i % 7) * 0.45, 0, Math.PI * 2);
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
 * Generates a warm golden honey-cedar timber plank grain texture for raised beds and framing.
 */
function createWoodGrainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#b48250';
    ctx.fillRect(0, 0, 256, 256);

    const grainShades = ['#9e6d3f', '#c2905c', '#8f5f35', '#cf9f6a'];
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = grainShades[i % grainShades.length]!;
      ctx.fillRect((i * 97) % 256, (i * 37) % 256, 18 + (i % 34), 2);
    }
    // Horizontal plank join lines
    ctx.fillStyle = 'rgba(62, 36, 18, 0.34)';
    ctx.fillRect(0, 84, 256, 2);
    ctx.fillRect(0, 170, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

/**
 * Sculpts a smooth, organic botanical foliage volume (non-faceted!) with multi-octave
 * displacement and top-lit / bottom-shadowed vertex ambient occlusion.
 */
function createOrganicCrownGeometry(
  rx: number,
  ry: number,
  rz: number,
  detail = 3,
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

    // Smooth organic billowing foliage tufts (never spiky or flat-coned)
    const bump =
      1 +
      0.14 * Math.sin(nx * 3.7 + seed) * Math.cos(nz * 3.5 - seed * 0.7) +
      0.09 * Math.sin(ny * 4.6 + nz * 2.9 + seed * 1.3) +
      0.06 * Math.cos(nx * 6.2 - ny * 5.1);

    // Flatten underside slightly like real tree boughs
    const yShape = ny < 0 ? ny * 0.72 : ny;

    pos.setXYZ(i, nx * rx * bump, yShape * ry * bump, nz * rz * bump);

    // Vertex AO + sunlit canopy crown gradient (multiplied with material map & instanceColor)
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
 * Generates an alpha-cutout serrated tomato leaflet texture with realistic midrib,
 * lateral veins, and authentic botanical symptoms per disease class.
 */
function createTomatoLeafTexture(
  diseaseClass: TomatoDiseaseClass | 'FoliageDark'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, 256, 160);

    // Serrated tomato leaflet silhouette from base (x=10,y=80) to tip (x=246,y=80)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(10, 80);
    const lobesTop: Array<[number, number, number, number]> = [
      [38, 44, 58, 34],
      [74, 24, 98, 22],
      [118, 16, 144, 20],
      [168, 22, 194, 34],
      [216, 48, 246, 80],
    ];
    lobesTop.forEach(([cx, cy, ex, ey]) => {
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      if (ex < 240) {
        ctx.lineTo(ex - 4, ey + 7);
      }
    });
    const lobesBottom: Array<[number, number, number, number]> = [
      [216, 112, 194, 126],
      [168, 138, 144, 140],
      [118, 144, 98, 138],
      [74, 136, 58, 126],
      [38, 116, 10, 80],
    ];
    lobesBottom.forEach(([cx, cy, ex, ey]) => {
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      if (ex > 20) {
        ctx.lineTo(ex + 4, ey - 7);
      }
    });
    ctx.closePath();
    ctx.clip();

    // Base chlorophyll gradient
    const grad = ctx.createLinearGradient(10, 20, 246, 140);
    if (diseaseClass === 'FoliageDark') {
      grad.addColorStop(0, '#1e5b3a');
      grad.addColorStop(0.55, '#276f46');
      grad.addColorStop(1, '#1a4f32');
    } else if (diseaseClass === 'Leaf Mold') {
      grad.addColorStop(0, '#2e7d47');
      grad.addColorStop(0.6, '#4c9450');
      grad.addColorStop(1, '#3a8044');
    } else {
      grad.addColorStop(0, '#246b3f');
      grad.addColorStop(0.5, '#318a52');
      grad.addColorStop(1, '#23683d');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 160);

    // Subtle mesophyll shading along center
    const midShade = ctx.createRadialGradient(125, 80, 8, 125, 80, 95);
    midShade.addColorStop(0, 'rgba(184, 233, 134, 0.16)');
    midShade.addColorStop(1, 'rgba(12, 38, 22, 0.18)');
    ctx.fillStyle = midShade;
    ctx.fillRect(0, 0, 256, 160);

    // Botanical disease symptoms painted directly onto the leaf lamina
    if (diseaseClass === 'Early Blight') {
      const spots: Array<[number, number, number]> = [
        [148, 62, 22],
        [102, 102, 16],
        [182, 94, 13],
      ];
      spots.forEach(([sx, sy, sr]) => {
        ctx.fillStyle = 'rgba(232, 198, 56, 0.88)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr * 1.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#5a361e';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();

        // Concentric target-like rings (Alternaria solani signature)
        ctx.strokeStyle = '#2f1a0d';
        ctx.lineWidth = 1.6;
        for (let r = 4; r < sr; r += 4.5) {
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
    } else if (diseaseClass === 'Late Blight') {
      // Large water-soaked dark brown/olive irregular marginal blight (Phytophthora infestans)
      ctx.fillStyle = 'rgba(158, 178, 82, 0.75)';
      ctx.beginPath();
      ctx.ellipse(176, 52, 56, 36, 0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#382b27';
      ctx.beginPath();
      ctx.ellipse(184, 48, 46, 28, 0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4a3c33';
      ctx.beginPath();
      ctx.ellipse(118, 116, 34, 20, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (diseaseClass === 'Bacterial Spot') {
      // Numerous small dark water-soaked specks with yellow halos
      const specks: Array<[number, number, number]> = [
        [86, 58, 4.5],
        [116, 48, 5],
        [142, 68, 4],
        [168, 56, 5.5],
        [132, 98, 5],
        [162, 104, 4.2],
        [98, 106, 4.8],
        [192, 78, 4.5],
        [152, 84, 3.8],
      ];
      specks.forEach(([bx, by, br]) => {
        ctx.fillStyle = 'rgba(230, 204, 68, 0.85)';
        ctx.beginPath();
        ctx.arc(bx, by, br * 1.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#2b1d14';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (diseaseClass === 'Leaf Mold') {
      // Diffuse pale greenish-yellow upper leaf patches (Passalora fulva)
      const patches: Array<[number, number, number]> = [
        [136, 56, 24],
        [168, 96, 22],
        [98, 94, 20],
        [184, 64, 16],
      ];
      patches.forEach(([px, py, pr]) => {
        const pGrad = ctx.createRadialGradient(px, py, 2, px, py, pr);
        pGrad.addColorStop(0, 'rgba(226, 218, 84, 0.95)');
        pGrad.addColorStop(0.65, 'rgba(196, 198, 78, 0.75)');
        pGrad.addColorStop(1, 'rgba(196, 198, 78, 0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (diseaseClass === 'Target Spot') {
      // Zoned brown lesions with lighter tan centers (Corynespora cassiicola)
      const targets: Array<[number, number, number]> = [
        [146, 66, 18],
        [112, 102, 15],
        [184, 88, 12],
      ];
      targets.forEach(([tx, ty, tr]) => {
        ctx.fillStyle = 'rgba(222, 194, 72, 0.72)';
        ctx.beginPath();
        ctx.arc(tx, ty, tr * 1.25, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#5c3922';
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#8c6243';
        ctx.beginPath();
        ctx.arc(tx, ty, tr * 0.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#382010';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tx, ty, tr * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      });
    }

    // Prominent central midrib + lateral leaf veins
    ctx.strokeStyle = 'rgba(168, 218, 138, 0.62)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(12, 80);
    ctx.quadraticCurveTo(130, 78, 238, 80);
    ctx.stroke();

    ctx.lineWidth = 1.3;
    ctx.strokeStyle = 'rgba(168, 218, 138, 0.42)';
    const veinPairs = [46, 78, 112, 146, 178, 206];
    veinPairs.forEach((vx, idx) => {
      const span = 36 - idx * 3.2;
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
  return tex;
}

/**
 * Creates a naturally curved 3D leaflet geometry (arched along length and cupped across width)
 * anchored at x = 0 (petiole base) extending to x = +length.
 */
function createCurvedLeafGeometry(length = 0.32, width = 0.19): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(length, width, 6, 4);
  geo.translate(length / 2, 0, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = x / length;
    // Natural botanical arch + tip droop + subtle V-cupping across the midrib
    const archZ = Math.sin(t * Math.PI) * 0.028 - t * t * 0.036;
    const cupZ = Math.abs(y / (width * 0.5)) * 0.012;
    pos.setZ(i, archZ + cupZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a realistic sky dome with atmospheric gradient, warm solar glow, and drifting clouds.
 */
function createRealisticSkyDome(): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
} {
  const geo = new THREE.SphereGeometry(54, 32, 20);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uRainMix: { value: 0 },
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
      uniform float uRainMix;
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

        // Vibrant sunlit tropical highland morning sky palette
        vec3 sunnyZenith = vec3(0.10, 0.48, 0.90);
        vec3 sunnyMid = vec3(0.36, 0.78, 0.98);
        vec3 sunnyHorizon = vec3(0.97, 0.94, 0.80);

        // Rainy / overcast highland mist palette
        vec3 rainyZenith = vec3(0.36, 0.48, 0.58);
        vec3 rainyMid = vec3(0.56, 0.68, 0.76);
        vec3 rainyHorizon = vec3(0.76, 0.84, 0.85);

        vec3 zenith = mix(sunnyZenith, rainyZenith, uRainMix);
        vec3 midSky = mix(sunnyMid, rainyMid, uRainMix);
        vec3 horizon = mix(sunnyHorizon, rainyHorizon, uRainMix);

        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.26, h));
        col = mix(col, zenith, smoothstep(0.22, 0.86, h));

        // Warm golden solar scattering & bright sunlit disc
        float sunAmt = max(dot(dir, uSunDir), 0.0);
        float sunGlow = pow(sunAmt, 8.0) * 0.42 + pow(sunAmt, 140.0) * 0.85;
        col += vec3(1.0, 0.91, 0.66) * sunGlow * (1.0 - uRainMix * 0.82);

        // Subtle pastel atmospheric rainbow arc opposite the sun
        float antiSun = dot(dir, -uSunDir);
        float bowBand = smoothstep(0.71, 0.745, antiSun) * (1.0 - smoothstep(0.745, 0.78, antiSun));
        float bowT = clamp((antiSun - 0.71) / 0.07, 0.0, 1.0);
        vec3 rainbowCol = 0.5 + 0.5 * cos(6.28318 * (bowT * 0.85 + vec3(0.0, 0.33, 0.67)));
        col += rainbowCol * bowBand * smoothstep(0.04, 0.24, dir.y) * 0.16 * (1.0 - uRainMix * 0.4);

        // Fluffy sunlit cumulus clouds above horizon
        if (dir.y > 0.03) {
          vec2 uv = dir.xz / (dir.y + 0.18) * 1.45;
          uv += vec2(uTime * 0.012, uTime * 0.006);
          float n = fbm(uv);
          float cloudThreshold = mix(0.51, 0.36, uRainMix);
          float cloudMask = smoothstep(cloudThreshold, cloudThreshold + 0.23, n) * smoothstep(0.03, 0.2, dir.y);
          vec3 cloudBright = mix(vec3(1.0, 0.99, 0.96), vec3(0.78, 0.83, 0.87), uRainMix);
          vec3 cloudShadow = mix(vec3(0.76, 0.87, 0.98), vec3(0.54, 0.62, 0.68), uRainMix);
          vec3 cloudCol = mix(cloudShadow, cloudBright, smoothstep(0.45, 0.78, n));
          col = mix(col, cloudCol, cloudMask * 0.82);
        }

        // Lush ground bounce below horizon
        if (dir.y < 0.0) {
          col = mix(horizon, vec3(0.28, 0.56, 0.28), smoothstep(0.0, -0.15, dir.y));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, material);
  return { mesh, material };
}

/**
 * Builds the 360-degree Lembang highland mountain silhouette ring surrounding the farm.
 */
function createHighlandMountainRing(): THREE.Mesh {
  const radialSegs = 96;
  const innerR = 37;
  const outerR = 48;
  const geo = new THREE.RingGeometry(innerR, outerR, radialSegs, 4);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const lowColor = new THREE.Color(0x3ea84e);
  const midColor = new THREE.Color(0x288f7a);
  const peakColor = new THREE.Color(0x6c8fd9);
  const tempCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const theta = Math.atan2(z, x);
    const t = THREE.MathUtils.clamp((r - innerR) / (outerR - innerR), 0, 1);

    // Multi-ridge mountain profile inspired by Tangkuban Perahu & Burangrang
    const ridge =
      Math.sin(theta * 3.0 + 0.6) * 2.4 +
      Math.cos(theta * 5.0 - 1.1) * 1.45 +
      Math.sin(theta * 9.0 + 2.0) * 0.55 +
      4.2;
    const arch = Math.sin(t * Math.PI);
    const height = Math.max(0, ridge * arch) - 0.15;
    pos.setY(i, height);

    const hNorm = THREE.MathUtils.clamp(height / 7.2, 0, 1);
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
      roughness: 0.92,
    })
  );
}

/**
 * Builds surrounding outdoor mulched farm beds, crossed bamboo A-frame tomato trellises,
 * realistic multi-branch highland pine & broadleaf trees, and indoor tomato seedling propagation benches.
 */
function buildSurroundingFarmWorld(
  parent: THREE.Group,
  soilTex: THREE.Texture,
  barkTex: THREE.Texture,
  canopyTex: THREE.Texture,
  woodTex: THREE.Texture
): THREE.Object3D[] {
  const disposables: THREE.Object3D[] = [];
  const dummy = new THREE.Object3D();

  // 1. Outdoor Raised Silver-Black Plastic Mulch Beds (Bedengan Mulsa Hitam-Perak Lembang)
  const mulchMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8cc,
    roughness: 0.28,
    metalness: 0.44,
  });
  const mulchSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x262a2c,
    roughness: 0.55,
    metalness: 0.12,
  });
  const bedSoilMat = new THREE.MeshStandardMaterial({
    map: soilTex,
    bumpMap: soilTex,
    bumpScale: 0.015,
    roughness: 0.95,
  });

  const fieldRowCoords: Array<[number, number, number, number]> = [
    // [centerX, centerZ, lengthX, lengthZ]
    [-7.2, 0, 1.38, 11.5],
    [-9.6, 0, 1.38, 11.5],
    [-12.0, 0, 1.38, 11.5],
    [7.2, 0, 1.38, 11.5],
    [9.6, 0, 1.38, 11.5],
    [12.0, 0, 1.38, 11.5],
    [0, -8.2, 9.6, 1.38],
    [0, -10.6, 9.6, 1.38],
  ];

  const outdoorPlantSpots: Array<[number, number, boolean]> = [];

  fieldRowCoords.forEach(([cx, cz, lx, lz]) => {
    const soilBase = new THREE.Mesh(
      new THREE.BoxGeometry(lx, 0.18, lz),
      bedSoilMat
    );
    soilBase.position.set(cx, 0.09, cz);
    soilBase.receiveShadow = true;
    parent.add(soilBase);

    // Dark tucked plastic mulch skirt + reflective silver domed top sheet
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(lx * 0.96, 0.06, lz * 0.98),
      mulchSkirtMat
    );
    skirt.position.set(cx, 0.19, cz);
    parent.add(skirt);

    const isZRow = lz > lx;
    const domeGeo = new THREE.CylinderGeometry(
      0.62,
      0.66,
      isZRow ? lz * 0.97 : lx * 0.97,
      10,
      1,
      false,
      0,
      Math.PI
    );
    if (isZRow) {
      domeGeo.rotateZ(-Math.PI / 2);
      domeGeo.rotateY(Math.PI / 2);
    } else {
      domeGeo.rotateZ(-Math.PI / 2);
    }
    domeGeo.scale(isZRow ? 1 : 1, 0.14, isZRow ? 1 : 1);
    const mulchTop = new THREE.Mesh(domeGeo, mulchMat);
    mulchTop.position.set(cx, 0.21, cz);
    mulchTop.receiveShadow = true;
    parent.add(mulchTop);

    if (isZRow) {
      for (let z = -lz * 0.42; z <= lz * 0.42; z += 1.35) {
        outdoorPlantSpots.push([cx - 0.24, cz + z, true]);
        outdoorPlantSpots.push([cx + 0.24, cz + z, true]);
      }
    } else {
      for (let x = -lx * 0.42; x <= lx * 0.42; x += 1.35) {
        outdoorPlantSpots.push([cx + x, cz - 0.24, false]);
        outdoorPlantSpots.push([cx + x, cz + 0.24, false]);
      }
    }
  });

  // Sculpted organic outdoor tomato bushes + crossed A-frame bamboo stakes + fruit clusters
  const bushCount = outdoorPlantSpots.length;
  const bushGeo = createOrganicCrownGeometry(0.28, 0.42, 0.28, 1, 1.7);
  const foliageSharedMat = new THREE.MeshStandardMaterial({
    map: canopyTex,
    bumpMap: canopyTex,
    bumpScale: 0.024,
    vertexColors: true,
    roughness: 0.78,
  });
  const bushInst = new THREE.InstancedMesh(bushGeo, foliageSharedMat, bushCount);
  bushInst.receiveShadow = true;

  const stakeGeo = new THREE.CylinderGeometry(0.016, 0.022, 1.48, 7);
  const stakeMat = new THREE.MeshStandardMaterial({
    color: 0xb59663,
    roughness: 0.82,
  });
  const stakeInst = new THREE.InstancedMesh(stakeGeo, stakeMat, bushCount);

  const holeGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.02, 10);
  const holeInst = new THREE.InstancedMesh(holeGeo, bedSoilMat, bushCount);

  const berryGeo = new THREE.SphereGeometry(0.05, 10, 10);
  berryGeo.scale(1.06, 0.92, 1.06);
  const berryMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.04,
  });
  const berryInst = new THREE.InstancedMesh(berryGeo, berryMat, bushCount * 2);

  const outdoorBerryPalette = [
    new THREE.Color(0xf02e26), // Ruby red
    new THREE.Color(0xff771c), // Bright tangerine
    new THREE.Color(0xffc926), // Golden cherry
    new THREE.Color(0xe63529), // Classic scarlet
  ];

  const tint = new THREE.Color();
  outdoorPlantSpots.forEach(([px, pz, isZRow], idx) => {
    const isRightSide = idx % 2 === 1;
    const scale = 0.82 + ((idx * 17) % 5) * 0.07;

    // Dark soil punch-hole in silver mulch
    dummy.position.set(px, 0.295, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    holeInst.setMatrixAt(idx, dummy.matrix);

    // Organic leafy tomato bush (vibrant sunlit emerald & spring greens)
    dummy.position.set(px, 0.56 * scale + 0.14, pz);
    dummy.rotation.set(0, idx * 1.3, 0);
    dummy.scale.set(scale, scale * 1.15, scale);
    dummy.updateMatrix();
    bushInst.setMatrixAt(idx, dummy.matrix);
    tint.setHSL(0.32 + ((idx % 5) - 2) * 0.014, 0.62, 0.48 + (idx % 3) * 0.035);
    bushInst.setColorAt(idx, tint);

    // Traditional Indonesian crossed A-frame bamboo stake (Ajir Silang Segitiga)
    const lean = isRightSide ? 0.19 : -0.19;
    dummy.position.set(px, 0.92, pz);
    dummy.rotation.set(isZRow ? 0 : -lean, 0, isZRow ? lean : 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    stakeInst.setMatrixAt(idx, dummy.matrix);

    // Paired vibrant tomato fruits per bush (ruby red, tangerine & golden cherry accents)
    dummy.position.set(px + (isRightSide ? 0.14 : -0.14), 0.52, pz + 0.08);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.95 + (idx % 3) * 0.12);
    dummy.updateMatrix();
    berryInst.setMatrixAt(idx * 2, dummy.matrix);
    berryInst.setColorAt(idx * 2, outdoorBerryPalette[idx % outdoorBerryPalette.length]!);

    dummy.position.set(px + (isRightSide ? 0.1 : -0.1), 0.68, pz - 0.09);
    dummy.scale.setScalar(0.82 + ((idx + 1) % 3) * 0.1);
    dummy.updateMatrix();
    berryInst.setMatrixAt(idx * 2 + 1, dummy.matrix);
    berryInst.setColorAt(
      idx * 2 + 1,
      outdoorBerryPalette[(idx + 1) % outdoorBerryPalette.length]!
    );
  });
  holeInst.instanceMatrix.needsUpdate = true;
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  stakeInst.instanceMatrix.needsUpdate = true;
  berryInst.instanceMatrix.needsUpdate = true;
  if (berryInst.instanceColor) berryInst.instanceColor.needsUpdate = true;
  parent.add(holeInst, bushInst, stakeInst, berryInst);

  // 1B. Colorful Companion Refugia Wildflowers (Marigold, Cosmos, Lavender, Zinnia) & Sunflowers
  const flowerCoords: Array<[number, number]> = [];
  // Border strips visible right outside both greenhouse glass walls
  for (let z = -5.0; z <= 5.0; z += 0.55) {
    flowerCoords.push([-5.15 + Math.sin(z * 3.1) * 0.24, z]);
    flowerCoords.push([5.15 + Math.cos(z * 2.7) * 0.24, z]);
  }
  // Welcoming colorful flower borders along front farm entry lane
  for (let z = 5.7; z <= 12.6; z += 0.52) {
    flowerCoords.push([-2.15 + Math.sin(z * 2.3) * 0.28, z]);
    flowerCoords.push([2.15 + Math.cos(z * 2.9) * 0.28, z]);
    flowerCoords.push([-2.75 + Math.cos(z * 3.5) * 0.24, z + 0.22]);
    flowerCoords.push([2.75 + Math.sin(z * 3.1) * 0.24, z + 0.22]);
  }
  // Back greenhouse floral bed
  for (let x = -4.2; x <= 4.2; x += 0.56) {
    flowerCoords.push([x, -5.85 + Math.sin(x * 2.4) * 0.24]);
  }

  const flowerCount = flowerCoords.length;
  const flowerStemGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.42, 5);
  const flowerStemMat = new THREE.MeshStandardMaterial({
    color: 0x3b9b49,
    roughness: 0.7,
  });
  const flowerStemInst = new THREE.InstancedMesh(
    flowerStemGeo,
    flowerStemMat,
    flowerCount
  );

  const flowerHeadGeo = new THREE.DodecahedronGeometry(0.115, 0);
  flowerHeadGeo.scale(1.15, 0.55, 1.15);
  const flowerHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.02,
  });
  const flowerHeadInst = new THREE.InstancedMesh(
    flowerHeadGeo,
    flowerHeadMat,
    flowerCount
  );

  const flowerCenterGeo = new THREE.SphereGeometry(0.048, 7, 7);
  const flowerCenterMat = new THREE.MeshStandardMaterial({
    color: 0xffe44d,
    roughness: 0.45,
  });
  const flowerCenterInst = new THREE.InstancedMesh(
    flowerCenterGeo,
    flowerCenterMat,
    flowerCount
  );

  const flowerPalette = [
    new THREE.Color(0xff8c1a), // Vibrant Marigold Orange (Tagetes)
    new THREE.Color(0xffd62e), // Sunny Golden Yellow
    new THREE.Color(0xf74d98), // Bright Magenta Cosmos
    new THREE.Color(0x9b6bff), // Highland Lavender Purple
    new THREE.Color(0xff6464), // Warm Coral Zinnia
    new THREE.Color(0x3fb8ff), // Sky Blue Forget-me-not
    new THREE.Color(0xffa726), // Warm Tangerine
  ];

  flowerCoords.forEach(([fx, fz], idx) => {
    const h = 0.72 + ((idx * 19) % 7) * 0.1;
    const yaw = idx * 1.17;
    const tiltX = Math.sin(idx * 2.1) * 0.12;
    const tiltZ = Math.cos(idx * 1.9) * 0.12;

    dummy.position.set(fx, 0.2 * h, fz);
    dummy.rotation.set(tiltX, yaw, tiltZ);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    flowerStemInst.setMatrixAt(idx, dummy.matrix);

    const headY = 0.41 * h;
    dummy.position.set(fx + tiltZ * 0.1, headY, fz - tiltX * 0.1);
    dummy.rotation.set(tiltX * 1.4, yaw, tiltZ * 1.4);
    dummy.scale.setScalar(0.85 + (idx % 4) * 0.16);
    dummy.updateMatrix();
    flowerHeadInst.setMatrixAt(idx, dummy.matrix);
    flowerHeadInst.setColorAt(idx, flowerPalette[idx % flowerPalette.length]!);

    dummy.position.set(fx + tiltZ * 0.1, headY + 0.032, fz - tiltX * 0.1);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(0.85 + (idx % 4) * 0.14);
    dummy.updateMatrix();
    flowerCenterInst.setMatrixAt(idx, dummy.matrix);
  });
  flowerStemInst.instanceMatrix.needsUpdate = true;
  flowerHeadInst.instanceMatrix.needsUpdate = true;
  if (flowerHeadInst.instanceColor) flowerHeadInst.instanceColor.needsUpdate = true;
  flowerCenterInst.instanceMatrix.needsUpdate = true;
  parent.add(flowerStemInst, flowerHeadInst, flowerCenterInst);

  // Tall Cheerful Sunflowers flanking the greenhouse entrance & corners
  const sunflowerSpots: Array<[number, number, number]> = [
    [-4.85, 5.45, 0.25],
    [-4.3, 5.85, 0.1],
    [4.85, 5.45, -0.25],
    [4.3, 5.85, -0.1],
    [-5.4, -4.8, 0.4],
    [5.4, -4.8, -0.4],
    [-2.5, 12.6, 0.15],
    [2.5, 12.6, -0.15],
  ];
  const sfStemMat = new THREE.MeshStandardMaterial({ color: 0x3b8f42, roughness: 0.72 });
  const sfPetalMat = new THREE.MeshStandardMaterial({ color: 0xffcf24, roughness: 0.42 });
  const sfCoreMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.8 });
  sunflowerSpots.forEach(([sx, sz, rotY], sIdx) => {
    const sfGroup = new THREE.Group();
    const stemH = 1.38 + (sIdx % 3) * 0.22;
    sfGroup.position.set(sx, 0, sz);
    sfGroup.rotation.y = rotY;

    const sfStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.034, stemH, 7),
      sfStemMat
    );
    sfStem.position.y = stemH / 2;
    sfGroup.add(sfStem);

    const sfHead = new THREE.Group();
    sfHead.position.set(0, stemH, 0.04);
    sfHead.rotation.x = 0.22;

    const sfPetals = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.22, 0.045, 12),
      sfPetalMat
    );
    sfPetals.rotation.x = Math.PI / 2;
    sfHead.add(sfPetals);

    const sfCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.06, 12),
      sfCoreMat
    );
    sfCore.rotation.x = Math.PI / 2;
    sfCore.position.z = 0.01;
    sfHead.add(sfCore);

    sfGroup.add(sfHead);
    parent.add(sfGroup);
  });

  // Terracotta Flower Planters flanking the greenhouse front entry
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xd96b43,
    roughness: 0.65,
  });
  const potFlowerColors = [0xff8c1a, 0xffd426, 0xf74d98];
  [-3.95, 3.95].forEach((px, pIdx) => {
    const potGroup = new THREE.Group();
    potGroup.position.set(px, 0, 5.15);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.22, 0.44, 14),
      terracottaMat
    );
    pot.position.y = 0.22;
    pot.castShadow = true;
    potGroup.add(pot);

    const potRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.032, 8, 16),
      terracottaMat
    );
    potRim.rotation.x = Math.PI / 2;
    potRim.position.y = 0.43;
    potGroup.add(potRim);

    const foliageBush = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 8),
      sfStemMat
    );
    foliageBush.scale.set(1.15, 0.78, 1.15);
    foliageBush.position.y = 0.56;
    potGroup.add(foliageBush);

    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + pIdx * 0.5;
      const bloom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.085, 0),
        new THREE.MeshStandardMaterial({
          color: potFlowerColors[(k + pIdx) % potFlowerColors.length],
          roughness: 0.4,
        })
      );
      bloom.position.set(Math.cos(ang) * 0.16, 0.72 + (k % 2) * 0.06, Math.sin(ang) * 0.16);
      potGroup.add(bloom);
    }

    parent.add(potGroup);
  });

  // 2. Rustic Weathered Timber Perimeter Ranch Fence
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    bumpMap: woodTex,
    bumpScale: 0.012,
    color: 0x8d6e4e,
    roughness: 0.86,
  });
  const fencePosts: Array<[number, number]> = [];
  for (let x = -14; x <= 14; x += 2.8) {
    fencePosts.push([x, -13.5]);
    if (Math.abs(x) > 2.9) fencePosts.push([x, 13.5]);
  }
  for (let z = -10.8; z <= 10.8; z += 2.7) {
    fencePosts.push([-14, z], [14, z]);
  }
  const postInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.055, 0.068, 1.12, 8),
    woodMat,
    fencePosts.length
  );
  fencePosts.forEach(([fx, fz], idx) => {
    dummy.position.set(fx, 0.56, fz);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  parent.add(postInst);

  const addFenceRail = (x: number, z: number, len: number, rotY: number) => {
    [0.42, 0.82].forEach((ry) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.065, 0.042),
        woodMat
      );
      rail.position.set(x, ry, z);
      rail.rotation.y = rotY;
      parent.add(rail);
    });
  };
  addFenceRail(0, -13.5, 28, 0);
  addFenceRail(-9.8, 13.5, 8.4, 0);
  addFenceRail(9.8, 13.5, 8.4, 0);
  addFenceRail(-14, 0, 27, Math.PI / 2);
  addFenceRail(14, 0, 27, Math.PI / 2);

  // Compacted stone farm entry lane leading from front gate to greenhouse
  const entryPath = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 8.6),
    new THREE.MeshStandardMaterial({ color: 0xcbc5b7, roughness: 0.92 })
  );
  entryPath.rotation.x = -Math.PI / 2;
  entryPath.position.set(0, 0.012, 9.5);
  entryPath.receiveShadow = true;
  parent.add(entryPath);

  // 3. Irrigation Water & Fertigation Storage Tower (Tandon Air Kebun) at back-left
  const towerGroup = new THREE.Group();
  towerGroup.position.set(-7.6, 0, -6.2);
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x435049,
    metalness: 0.55,
    roughness: 0.4,
  });
  const towerLegs: Array<[number, number]> = [
    [-0.55, -0.55],
    [0.55, -0.55],
    [-0.55, 0.55],
    [0.55, 0.55],
  ];
  towerLegs.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.058, 2.25, 8),
      legMat
    );
    leg.position.set(lx, 1.12, lz);
    towerGroup.add(leg);
  });
  // Cross-bracing on tower frame
  [0.85, 1.65].forEach((by) => {
    const braceX = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.035, 0.035), legMat);
    braceX.position.set(0, by, 0.55);
    const braceX2 = braceX.clone();
    braceX2.position.z = -0.55;
    const braceZ = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 1.14), legMat);
    braceZ.position.set(0.55, by, 0);
    const braceZ2 = braceZ.clone();
    braceZ2.position.x = -0.55;
    towerGroup.add(braceX, braceX2, braceZ, braceZ2);
  });
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 1.58, 24),
    new THREE.MeshStandardMaterial({
      color: 0x179978,
      roughness: 0.24,
      metalness: 0.16,
    })
  );
  tank.position.y = 2.98;
  towerGroup.add(tank);
  const tankStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.815, 0.815, 0.16, 24),
    new THREE.MeshStandardMaterial({ color: 0xb8e986, roughness: 0.35 })
  );
  tankStripe.position.y = 3.1;
  towerGroup.add(tankStripe);
  const tankCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.84, 0.32, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f7058, roughness: 0.32 })
  );
  tankCap.position.y = 3.92;
  towerGroup.add(tankCap);
  parent.add(towerGroup);

  // 4. Realistic Multi-Species Highland Trees (Organic Tropical Pines + Billowing Broadleaf Shade Trees)
  // Completely replaces geometric cones with bark-textured trunks, wooden limbs, and sculpted organic foliage!
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    roughness: 0.92,
  });
  const treeFoliageMat = new THREE.MeshStandardMaterial({
    map: canopyTex,
    vertexColors: true,
    roughness: 0.82,
  });

  const pineCount = 34;
  const broadleafCount = 24;
  const totalTrees = pineCount + broadleafCount;

  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.26, 2.9, 10);
  const rootFlareGeo = new THREE.CylinderGeometry(0.22, 0.4, 0.48, 9);
  const branchLimbGeo = new THREE.CylinderGeometry(0.035, 0.075, 1.15, 7);

  // Layered cloud-like Pinus merkusii bough pads & billowing broadleaf canopy domes
  const pinePadGeo = createOrganicCrownGeometry(1.42, 0.62, 1.36, 2, 0.6);
  const broadleafCrownGeo = createOrganicCrownGeometry(1.48, 1.12, 1.42, 2, 2.4);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, totalTrees);
  const flareInst = new THREE.InstancedMesh(rootFlareGeo, barkMat, totalTrees);
  const limbInst = new THREE.InstancedMesh(branchLimbGeo, barkMat, totalTrees * 3);
  const pinePadInst = new THREE.InstancedMesh(pinePadGeo, treeFoliageMat, pineCount * 4);
  const broadleafInst = new THREE.InstancedMesh(
    broadleafCrownGeo,
    treeFoliageMat,
    broadleafCount * 4
  );

  pinePadInst.receiveShadow = true;
  broadleafInst.receiveShadow = true;

  let pineIdx = 0;
  let broadIdx = 0;

  for (let i = 0; i < totalTrees; i++) {
    const angle = (i / totalTrees) * Math.PI * 2 + ((i % 4) - 1.5) * 0.045;
    const radius = 16.4 + ((i * 31) % 16);
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const s = 0.86 + ((i * 17) % 7) * 0.13;
    const isPine = i % 5 !== 1 && i % 5 !== 3 && pineIdx < pineCount;
    const usePine = isPine || broadIdx >= broadleafCount;

    const trunkH = usePine ? 1.32 * s : 0.96 * s;
    const leanX = Math.sin(i * 2.1) * 0.045;
    const leanZ = Math.cos(i * 1.7) * 0.045;

    // Textured bark trunk + natural root flare
    dummy.position.set(tx, 1.42 * trunkH, tz);
    dummy.rotation.set(leanX, angle, leanZ);
    dummy.scale.set(s, trunkH, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 0.22 * s, tz);
    dummy.rotation.set(0, angle * 1.3, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    flareInst.setMatrixAt(i, dummy.matrix);

    // 3 primary wooden limbs branching outward into the foliage canopy
    for (let b = 0; b < 3; b++) {
      const bAng = angle + (b * Math.PI * 2) / 3 + 0.4;
      const limbY = (usePine ? 2.45 : 2.05) * s + b * 0.28 * s;
      dummy.position.set(
        tx + Math.cos(bAng) * 0.34 * s,
        limbY,
        tz + Math.sin(bAng) * 0.34 * s
      );
      dummy.rotation.set(
        Math.sin(bAng) * 0.68,
        bAng,
        -Math.cos(bAng) * 0.68
      );
      dummy.scale.setScalar(s * 0.92);
      dummy.updateMatrix();
      limbInst.setMatrixAt(i * 3 + b, dummy.matrix);
    }

    if (usePine && pineIdx < pineCount) {
      // 4 asymmetric cloud-layered highland pine needle bough tiers
      const tiers: Array<[number, number, number, number, number]> = [
        [0.0, 2.35, 0.0, 1.12, 0.95],
        [0.24, 3.05, -0.18, 0.92, 0.92],
        [-0.2, 3.68, 0.16, 0.74, 0.88],
        [0.05, 4.22, -0.04, 0.52, 0.85],
      ];
      tiers.forEach(([ox, oy, oz, radScale, hScale], tIdx) => {
        const slot = pineIdx * 4 + tIdx;
        dummy.position.set(tx + ox * s, oy * s, tz + oz * s);
        dummy.rotation.set(leanX * 0.6, angle + tIdx * 1.15, leanZ * 0.6);
        dummy.scale.set(s * radScale, s * hScale, s * radScale);
        dummy.updateMatrix();
        pinePadInst.setMatrixAt(slot, dummy.matrix);

        tint.setHSL(
          0.34 + ((i % 5) - 2) * 0.015,
          0.52,
          0.44 + tIdx * 0.038 + (i % 3) * 0.022
        );
        pinePadInst.setColorAt(slot, tint);
      });
      pineIdx++;
    } else if (broadIdx < broadleafCount) {
      // 4 overlapping billowing leafy lobes — mix of lush emerald + flowering tropical trees!
      const lobes: Array<[number, number, number, number]> = [
        [0, 3.15, 0, 1.06],
        [0.68, 2.65, 0.42, 0.78],
        [-0.64, 2.72, 0.38, 0.82],
        [0.08, 2.68, -0.68, 0.8],
      ];
      // Periodically sprinkle flowering highland accent trees (Bougainvillea Pink, Golden Cassia, Jacaranda Lavender)
      const floweringMode = broadIdx % 5;
      lobes.forEach(([ox, oy, oz, lScale], lIdx) => {
        const slot = broadIdx * 4 + lIdx;
        dummy.position.set(tx + ox * s, oy * s, tz + oz * s);
        dummy.rotation.set(lIdx * 0.25, angle + lIdx * 1.4, -lIdx * 0.2);
        dummy.scale.setScalar(s * lScale);
        dummy.updateMatrix();
        broadleafInst.setMatrixAt(slot, dummy.matrix);

        if (floweringMode === 1) {
          // Soft blooming coral-magenta bougainvillea crown
          tint.setHSL(0.92 + lIdx * 0.012, 0.72, 0.64 + (lIdx === 0 ? 0.05 : 0));
        } else if (floweringMode === 3) {
          // Golden trumpet / cassia sunlit yellow canopy
          tint.setHSL(0.13 + lIdx * 0.008, 0.84, 0.58 + (lIdx === 0 ? 0.05 : 0));
        } else if (floweringMode === 4 && lIdx < 2) {
          // Lavender jacaranda crown highlight
          tint.setHSL(0.74, 0.62, 0.68);
        } else {
          tint.setHSL(
            0.31 + ((i % 4) - 1.5) * 0.018,
            0.58,
            0.46 + (lIdx === 0 ? 0.06 : 0) + (i % 3) * 0.025
          );
        }
        broadleafInst.setColorAt(slot, tint);
      });
      broadIdx++;
    }
  }

  trunkInst.instanceMatrix.needsUpdate = true;
  flareInst.instanceMatrix.needsUpdate = true;
  limbInst.instanceMatrix.needsUpdate = true;
  pinePadInst.instanceMatrix.needsUpdate = true;
  broadleafInst.instanceMatrix.needsUpdate = true;
  if (pinePadInst.instanceColor) pinePadInst.instanceColor.needsUpdate = true;
  if (broadleafInst.instanceColor) broadleafInst.instanceColor.needsUpdate = true;
  parent.add(trunkInst, flareInst, limbInst, pinePadInst, broadleafInst);

  // 5. Greenhouse Side-Wall Tomato Seedling Propagation Benches (Meja Semai & Pembibitan Tomat)
  // Positioned at x = ±3.88 (safely outside the farmer's walking trail x ∈ [-2.35, +2.35])
  const benchMetalMat = new THREE.MeshStandardMaterial({
    color: 0xcdd5d8,
    metalness: 0.65,
    roughness: 0.3,
  });
  const trayPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x1d2420,
    roughness: 0.45,
    metalness: 0.1,
  });
  const growLightGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfff3db,
  });

  const nurseryBenchConfigs: Array<[number, number]> = [
    [-3.88, -1.55],
    [-3.88, 1.65],
    [3.88, -1.55],
    [3.88, 1.65],
  ];

  const seedlingLocations: Array<[number, number, number]> = [];

  nurseryBenchConfigs.forEach(([bx, bz]) => {
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);

    // Tabletop frame + wire-mesh propagation surface (0.72m wide x 2.35m long, height 0.76m)
    const topFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.045, 2.38),
      benchMetalMat
    );
    topFrame.position.y = 0.76;
    topFrame.castShadow = true;
    topFrame.receiveShadow = true;
    bench.add(topFrame);

    // Lower storage shelf
    const lowShelf = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.03, 2.28),
      benchMetalMat
    );
    lowShelf.position.y = 0.22;
    bench.add(lowShelf);

    // 4 galvanized legs + overhead propagation misting/grow-light arch
    const legOffsets: Array<[number, number]> = [
      [-0.33, -1.12],
      [0.33, -1.12],
      [-0.33, 1.12],
      [0.33, 1.12],
    ];
    legOffsets.forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.76, 8),
        benchMetalMat
      );
      leg.position.set(lx, 0.38, lz);
      bench.add(leg);
    });

    // Overhead horticultural LED & misting bar at y = 1.36m
    [-1.02, 1.02].forEach((uz) => {
      const upright = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.62, 6),
        benchMetalMat
      );
      upright.position.set(0, 1.07, uz);
      bench.add(upright);
    });
    const lightHood = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.032, 2.12),
      benchMetalMat
    );
    lightHood.position.set(0, 1.38, 0);
    bench.add(lightHood);

    const ledStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.09, 2.04),
      growLightGlowMat
    );
    ledStrip.rotation.x = Math.PI / 2;
    ledStrip.position.set(0, 1.362, 0);
    bench.add(ledStrip);

    // 3 Black Multi-Cell Seedling Trays per bench filled with peat plugs
    [-0.74, 0, 0.74].forEach((tz) => {
      const tray = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.048, 0.66),
        trayPlasticMat
      );
      tray.position.set(0, 0.805, tz);
      tray.castShadow = true;
      bench.add(tray);

      const peatPlugBed = new THREE.Mesh(
        new THREE.BoxGeometry(0.53, 0.016, 0.61),
        bedSoilMat
      );
      peatPlugBed.position.set(0, 0.826, tz);
      bench.add(peatPlugBed);

      // Populate grid of young tomato seedlings (3 x 4 = 12 seedlings per tray)
      [-0.17, 0, 0.17].forEach((sx) => {
        [-0.21, -0.07, 0.07, 0.21].forEach((sz) => {
          seedlingLocations.push([bx + sx, 0.835, bz + tz + sz]);
        });
      });
    });

    // Cocopeat / organic compost substrate sack stored neatly on lower shelf
    const sack = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.68),
      new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.72 })
    );
    sack.scale.set(1, 0.88, 1);
    sack.position.set(0, 0.3, -0.52);
    bench.add(sack);

    parent.add(bench);
  });

  // Instanced young tomato seedlings across all 12 propagation trays (144 seedlings in 2 draw calls!)
  const seedlingCount = seedlingLocations.length;
  const sproutStemInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.004, 0.005, 0.085, 5),
    new THREE.MeshStandardMaterial({ color: 0x4c9a52, roughness: 0.65 }),
    seedlingCount
  );
  const cotyledonGeo = new THREE.SphereGeometry(0.028, 7, 5);
  cotyledonGeo.scale(1.55, 0.22, 0.72);
  const cotyledonInst = new THREE.InstancedMesh(
    cotyledonGeo,
    new THREE.MeshStandardMaterial({ color: 0x3b8c47, roughness: 0.5 }),
    seedlingCount * 2
  );

  seedlingLocations.forEach(([sx, sy, sz], idx) => {
    const hVar = 0.78 + ((idx * 11) % 5) * 0.1;
    const yaw = (idx * 1.37) % (Math.PI * 2);

    dummy.position.set(sx, sy + 0.042 * hVar, sz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, hVar, 1);
    dummy.updateMatrix();
    sproutStemInst.setMatrixAt(idx, dummy.matrix);

    // Pair of young opposite cotyledon leaves
    dummy.position.set(
      sx + Math.cos(yaw) * 0.024,
      sy + 0.08 * hVar,
      sz + Math.sin(yaw) * 0.024
    );
    dummy.rotation.set(0.15, yaw, -0.22);
    dummy.scale.setScalar(0.85 + (idx % 3) * 0.12);
    dummy.updateMatrix();
    cotyledonInst.setMatrixAt(idx * 2, dummy.matrix);

    dummy.position.set(
      sx - Math.cos(yaw) * 0.024,
      sy + 0.08 * hVar,
      sz - Math.sin(yaw) * 0.024
    );
    dummy.rotation.set(-0.15, yaw, 0.22);
    dummy.updateMatrix();
    cotyledonInst.setMatrixAt(idx * 2 + 1, dummy.matrix);
  });
  sproutStemInst.instanceMatrix.needsUpdate = true;
  cotyledonInst.instanceMatrix.needsUpdate = true;
  parent.add(sproutStemInst, cotyledonInst);

  // 6. Colorful Harvest Crates overflowing with Ripe Heirloom Tomatoes in Greenhouse Corners
  const cratePalette = [0x26a69a, 0xf29f38, 0xe8684a, 0x3b9b5c];
  const crateSpots: Array<[number, number, number]> = [
    [-3.68, -4.2, 0.25],
    [3.68, -4.15, -0.3],
    [3.72, 4.05, 0.18],
    [-3.72, 4.05, -0.22],
  ];
  const crateTomInst = new THREE.InstancedMesh(
    berryGeo,
    berryMat,
    crateSpots.length * 6
  );
  let crateTomIdx = 0;
  crateSpots.forEach(([cx, cz, rot], spotIdx) => {
    const crateMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: cratePalette[spotIdx % cratePalette.length],
      roughness: 0.68,
    });
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.34, 0.44),
      crateMat
    );
    crate.position.set(cx, 0.18, cz);
    crate.rotation.y = rot;
    crate.castShadow = true;
    crate.receiveShadow = true;
    parent.add(crate);

    for (let k = 0; k < 6; k++) {
      dummy.position.set(
        cx + ((k % 3) - 1) * 0.14,
        0.36,
        cz + (Math.floor(k / 3) - 0.5) * 0.12
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1.04);
      dummy.updateMatrix();
      crateTomInst.setMatrixAt(crateTomIdx, dummy.matrix);
      crateTomInst.setColorAt(
        crateTomIdx,
        outdoorBerryPalette[(k + spotIdx) % outdoorBerryPalette.length]!
      );
      crateTomIdx++;
    }
  });
  crateTomInst.instanceMatrix.needsUpdate = true;
  if (crateTomInst.instanceColor) crateTomInst.instanceColor.needsUpdate = true;
  parent.add(crateTomInst);

  disposables.push(
    holeInst,
    bushInst,
    stakeInst,
    berryInst,
    flowerStemInst,
    flowerHeadInst,
    flowerCenterInst,
    crateTomInst,
    postInst,
    trunkInst,
    flareInst,
    limbInst,
    pinePadInst,
    broadleafInst,
    sproutStemInst,
    cotyledonInst
  );
  return disposables;
}

function createTomatoPlantStation(
  stationIndex: number,
  facingAngleY: number,
  foliageLeafGeo: THREE.BufferGeometry,
  heroLeafGeo: THREE.BufferGeometry,
  healthyLeafMat: THREE.MeshStandardMaterial,
  darkLeafMat: THREE.MeshStandardMaterial,
  stationHeroLeafMat: THREE.MeshStandardMaterial
): {
  plant: THREE.Group;
  hitMeshes: THREE.Object3D[];
  beaconRing: THREE.Mesh;
  localLeafOffset: THREE.Vector3;
} {
  const plant = new THREE.Group();
  plant.rotation.y = facingAngleY;

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x2c6b43,
    roughness: 0.72,
  });
  const stakeMat = new THREE.MeshStandardMaterial({
    color: 0xb59465,
    roughness: 0.82,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: 0xd9c29c,
    roughness: 0.9,
  });
  const tomatoRedMat = new THREE.MeshStandardMaterial({
    color: 0xf02b24,
    roughness: 0.16,
    metalness: 0.05,
  });
  const tomatoOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xff781f,
    roughness: 0.2,
    metalness: 0.04,
  });
  const tomatoGreenMat = new THREE.MeshStandardMaterial({
    color: 0x8ad636,
    roughness: 0.24,
  });
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffe033,
    roughness: 0.42,
    emissive: 0x664d00,
    emissiveIntensity: 0.22,
  });

  // Natural node-ringed bamboo stake + taut vertical high-wire greenhouse twine + stem clips
  const stake = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.026, 1.66, 8),
    stakeMat
  );
  stake.position.set(-0.075, 0.83, -0.045);
  stake.castShadow = true;
  plant.add(stake);

  const parentTmp = new THREE.Object3D();
  const childTmp = new THREE.Object3D();
  parentTmp.add(childTmp);

  const bambooNodeMat = new THREE.MeshStandardMaterial({
    color: 0x937648,
    roughness: 0.85,
  });
  const nodeRingY = [0.32, 0.68, 1.04, 1.4];
  const nodeRingInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.024, 0.0045, 6, 12),
    bambooNodeMat,
    nodeRingY.length
  );
  nodeRingY.forEach((ny, idx) => {
    childTmp.position.set(-0.075, ny, -0.045);
    childTmp.rotation.set(Math.PI / 2, 0, 0);
    childTmp.scale.setScalar(1);
    childTmp.updateMatrix();
    nodeRingInst.setMatrixAt(idx, childTmp.matrix);
  });
  nodeRingInst.instanceMatrix.needsUpdate = true;
  plant.add(nodeRingInst);

  // Taut white greenhouse trellis twine ascending to the overhead high-wire (y = 2.23 local -> 2.52m world)
  const twineMat = new THREE.MeshStandardMaterial({
    color: 0xeeece4,
    roughness: 0.65,
  });
  const trellisTwine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0045, 0.0045, 2.23, 6),
    twineMat
  );
  trellisTwine.position.set(0.008, 1.115, 0.005);
  plant.add(trellisTwine);

  // White horticultural vine clips securing tomato stem to twine & stake
  const clipMat = new THREE.MeshStandardMaterial({
    color: 0xf4f5f0,
    roughness: 0.4,
  });
  const clipY = [0.45, 0.85, 1.22];
  const clipInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.036, 0.007, 6, 12),
    clipMat,
    clipY.length
  );
  const tieInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.05, 0.006, 6, 12),
    tieMat,
    clipY.length
  );
  clipY.forEach((ty, idx) => {
    childTmp.position.set(0.004, ty, 0.004);
    childTmp.rotation.set(Math.PI / 2, 0, 0);
    childTmp.scale.setScalar(1);
    childTmp.updateMatrix();
    clipInst.setMatrixAt(idx, childTmp.matrix);

    childTmp.position.set(-0.035, ty - 0.05, -0.02);
    childTmp.updateMatrix();
    tieInst.setMatrixAt(idx, childTmp.matrix);
  });
  clipInst.instanceMatrix.needsUpdate = true;
  tieInst.instanceMatrix.needsUpdate = true;
  plant.add(clipInst, tieInst);

  // Slightly organic main vine stem
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.02, 0.38, 0.015),
    new THREE.Vector3(-0.015, 0.78, -0.01),
    new THREE.Vector3(0.018, 1.15, 0.012),
    new THREE.Vector3(0, 1.44, 0),
  ]);
  const stem = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 12, 0.028, 8, false),
    stemMat
  );
  stem.castShadow = true;
  plant.add(stem);

  // Compound pinnate tomato branches (5 tiers, rich canopy) batched into InstancedMeshes
  const branchLevels = [0.32, 0.54, 0.76, 1.02, 1.24];
  const rachisInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.008, 0.013, 0.32, 6),
    stemMat,
    16
  );
  const darkLeafInst = new THREE.InstancedMesh(
    foliageLeafGeo,
    darkLeafMat,
    64
  );
  const healthyLeafInst = new THREE.InstancedMesh(
    foliageLeafGeo,
    healthyLeafMat,
    16
  );

  let rachisIdx = 0;
  let darkLeafIdx = 0;
  let healthyLeafIdx = 0;

  const leaflets: Array<[number, number, number, number, number]> = [
    [0.09, 0.03, 0.045, 1.05, 0.68],
    [0.09, 0.03, -0.045, -1.05, 0.68],
    [0.18, 0.055, 0.05, 0.78, 0.82],
    [0.18, 0.055, -0.05, -0.78, 0.82],
    [0.25, 0.072, 0, 0, 1.0],
  ];

  branchLevels.forEach((y, levelIdx) => {
    const branchCount = levelIdx === 2 ? 4 : 3;
    for (let i = 0; i < branchCount; i++) {
      const angle = levelIdx * 1.24 + (i * Math.PI * 2) / branchCount + 0.35;
      parentTmp.position.set(0, y, 0);
      parentTmp.rotation.set(0, angle, 0);
      parentTmp.scale.setScalar(1);

      childTmp.position.set(0.14, 0.04, 0);
      childTmp.rotation.set(0, 0, -Math.PI / 2.45);
      childTmp.scale.setScalar(1);
      parentTmp.updateMatrixWorld(true);
      rachisInst.setMatrixAt(rachisIdx++, childTmp.matrixWorld);

      leaflets.forEach(([lx, ly, lz, rotY, sc], idx) => {
        childTmp.position.set(lx, ly, lz);
        childTmp.rotation.set(-Math.PI / 2 + 0.22, rotY, 0);
        childTmp.scale.setScalar(sc * (1 - levelIdx * 0.04));
        parentTmp.updateMatrixWorld(true);
        if (idx === 4) {
          healthyLeafInst.setMatrixAt(healthyLeafIdx++, childTmp.matrixWorld);
        } else {
          darkLeafInst.setMatrixAt(darkLeafIdx++, childTmp.matrixWorld);
        }
      });
    }
  });
  rachisInst.instanceMatrix.needsUpdate = true;
  darkLeafInst.instanceMatrix.needsUpdate = true;
  healthyLeafInst.instanceMatrix.needsUpdate = true;
  plant.add(rachisInst, darkLeafInst, healthyLeafInst);

  // Prominent Scannable Target Leaf Group facing outward toward the walkway
  const targetLeafGroup = new THREE.Group();
  targetLeafGroup.position.set(0, 0.94, 0);

  const heroPetiole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.017, 0.34, 8),
    stemMat
  );
  heroPetiole.rotation.z = -Math.PI / 2.15;
  heroPetiole.position.set(0.15, 0.02, 0);
  targetLeafGroup.add(heroPetiole);

  const mainBlade = new THREE.Mesh(heroLeafGeo, stationHeroLeafMat);
  mainBlade.position.set(0.24, 0.055, 0);
  mainBlade.rotation.x = -Math.PI / 2 + 0.36;
  mainBlade.scale.setScalar(1.18);
  mainBlade.castShadow = true;
  mainBlade.userData = { stationIndex };
  targetLeafGroup.add(mainBlade);

  [-0.075, 0.075].forEach((zSide) => {
    const sideBlade = new THREE.Mesh(foliageLeafGeo, stationHeroLeafMat);
    sideBlade.position.set(0.16, 0.038, zSide);
    sideBlade.rotation.x = -Math.PI / 2 + 0.3;
    sideBlade.rotation.y = zSide > 0 ? -0.75 : 0.75;
    sideBlade.scale.setScalar(0.78);
    sideBlade.userData = { stationIndex };
    targetLeafGroup.add(sideBlade);
  });

  const hitSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitSphere.position.set(0.44, 0.06, 0);
  hitSphere.userData = { stationIndex };
  targetLeafGroup.add(hitSphere);

  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.228, 28),
    new THREE.MeshBasicMaterial({
      color: 0xb8e986,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    })
  );
  beaconRing.position.set(0.45, 0.13, 0);
  beaconRing.rotation.x = -Math.PI / 2 + 0.35;
  beaconRing.userData = { stationIndex };
  targetLeafGroup.add(beaconRing);

  plant.add(targetLeafGroup);

  // Realistic Tomato Fruit Trusses (Curved Peduncle Truss Stems + Star Sepal Calyx + Ripening Stages)
  const trussCurves: THREE.CatmullRomCurve3[] = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.01, 0.54, 0.01),
      new THREE.Vector3(0.09, 0.51, 0.07),
      new THREE.Vector3(0.16, 0.43, 0.11),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.01, 0.73, 0.01),
      new THREE.Vector3(-0.09, 0.70, 0.07),
      new THREE.Vector3(-0.15, 0.62, 0.12),
    ]),
  ];
  trussCurves.forEach((tc) => {
    const peduncle = new THREE.Mesh(
      new THREE.TubeGeometry(tc, 8, 0.007, 6, false),
      stemMat
    );
    plant.add(peduncle);
  });

  const fruits: Array<[number, number, number, 'red' | 'orange' | 'green', number]> = [
    [0.13, 0.48, 0.11, 'red', 1.06],
    [0.18, 0.42, 0.06, 'red', 0.96],
    [0.11, 0.40, 0.14, 'orange', 0.88],
    [-0.13, 0.68, 0.11, 'red', 1.02],
    [-0.16, 0.62, 0.05, 'orange', 0.92],
    [-0.10, 0.60, 0.15, 'green', 0.82],
    [0.09, 0.86, -0.12, 'green', 0.78],
  ];
  const fruitGeo = new THREE.SphereGeometry(0.054, 16, 14);
  fruitGeo.scale(1.08, 0.9, 1.08);
  const sepalGeo = new THREE.ConeGeometry(0.008, 0.032, 4);
  sepalGeo.rotateZ(Math.PI / 2.3);
  sepalGeo.translate(0.014, 0, 0);

  const sepalInst = new THREE.InstancedMesh(
    sepalGeo,
    stemMat,
    fruits.length * 5
  );
  let sepalIdx = 0;

  fruits.forEach(([fx, fy, fz, ripeness, sc]) => {
    const mat =
      ripeness === 'red'
        ? tomatoRedMat
        : ripeness === 'orange'
          ? tomatoOrangeMat
          : tomatoGreenMat;
    const fruit = new THREE.Mesh(fruitGeo, mat);
    fruit.position.set(fx, fy, fz);
    fruit.scale.setScalar(sc);
    fruit.castShadow = true;
    plant.add(fruit);

    // 5-pointed star botanical tomato calyx crown
    for (let sIdx = 0; sIdx < 5; sIdx++) {
      childTmp.position.set(fx, fy + 0.046 * sc, fz);
      childTmp.rotation.set(0, (sIdx * Math.PI * 2) / 5, 0);
      childTmp.scale.setScalar(sc);
      childTmp.updateMatrix();
      sepalInst.setMatrixAt(sepalIdx++, childTmp.matrix);
    }
  });
  sepalInst.instanceMatrix.needsUpdate = true;
  plant.add(sepalInst);

  // Realistic 5-petaled yellow tomato flowers (Solanum lycopersicum) near upper canopy
  const antherMat = new THREE.MeshStandardMaterial({
    color: 0xe09f1f,
    roughness: 0.45,
  });
  const petalGeo = new THREE.ConeGeometry(0.009, 0.026, 4);
  petalGeo.rotateZ(-Math.PI / 2.1);
  petalGeo.translate(0.013, 0, 0);

  const blossomSpots: Array<[number, number, number]> = [
    [0.12, 1.18, 0.09],
    [-0.1, 1.26, -0.08],
    [0.08, 1.32, -0.06],
  ];
  const petalInst = new THREE.InstancedMesh(
    petalGeo,
    flowerMat,
    blossomSpots.length * 5
  );
  const antherInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.006, 0.018, 6),
    antherMat,
    blossomSpots.length
  );
  let petalIdx = 0;

  blossomSpots.forEach(([bx, by, bz], fIdx) => {
    parentTmp.position.set(bx, by, bz);
    parentTmp.rotation.set(0.45, bx * 6, 0.25);
    parentTmp.scale.setScalar(1);

    for (let pIdx = 0; pIdx < 5; pIdx++) {
      childTmp.position.set(0, 0, 0);
      childTmp.rotation.set(0, (pIdx * Math.PI * 2) / 5, 0);
      childTmp.scale.setScalar(1);
      parentTmp.updateMatrixWorld(true);
      petalInst.setMatrixAt(petalIdx++, childTmp.matrixWorld);
    }

    childTmp.position.set(0, -0.006, 0);
    childTmp.rotation.set(Math.PI, 0, 0);
    childTmp.scale.setScalar(1);
    parentTmp.updateMatrixWorld(true);
    antherInst.setMatrixAt(fIdx, childTmp.matrixWorld);
  });
  petalInst.instanceMatrix.needsUpdate = true;
  antherInst.instanceMatrix.needsUpdate = true;
  plant.add(petalInst, antherInst);

  const localLeafOffset = new THREE.Vector3(0.45, 0.98, 0);
  return {
    plant,
    hitMeshes: [mainBlade, hitSphere, beaconRing],
    beaconRing,
    localLeafOffset,
  };
}

export function buildGardenEnvironment(): GardenAssets {
  const group = new THREE.Group();
  const swayingPlants: THREE.Group[] = [];
  const stations: PlantStation3D[] = [];
  const generatedTextures: THREE.Texture[] = [];

  // 1. Sky Dome & Lembang Mountain Horizon
  const sky = createRealisticSkyDome();
  group.add(sky.mesh);

  const mountains = createHighlandMountainRing();
  group.add(mountains);

  // 2. Textured Highland Meadow Terrain + Woven Greenhouse Weedmat Floor
  const meadowTex = createMeadowTexture();
  const soilTex = createSoilTexture();
  const gravelTex = createGravelTexture();
  const barkTex = createBarkTexture();
  const canopyTex = createCanopyFoliageTexture();
  const woodTex = createWoodGrainTexture();
  generatedTextures.push(
    meadowTex,
    soilTex,
    gravelTex,
    barkTex,
    canopyTex,
    woodTex
  );

  const meadowGround = new THREE.Mesh(
    new THREE.CircleGeometry(50, 64),
    new THREE.MeshStandardMaterial({
      map: meadowTex,
      roughness: 0.94,
    })
  );
  meadowGround.rotation.x = -Math.PI / 2;
  meadowGround.receiveShadow = true;
  group.add(meadowGround);

  // Woven polypropylene greenhouse groundsheet floor
  const greenhouseFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(9.0, 11.2),
    new THREE.MeshStandardMaterial({
      map: gravelTex,
      roughness: 0.86,
    })
  );
  greenhouseFloor.rotation.x = -Math.PI / 2;
  greenhouseFloor.position.y = 0.008;
  greenhouseFloor.receiveShadow = true;
  group.add(greenhouseFloor);

  // Surrounding outdoor farm rows, realistic highland trees, propagation benches & harvest crates
  buildSurroundingFarmWorld(group, soilTex, barkTex, canopyTex, woodTex);

  // 3. Commercial Tomato Cultivation Bed + Cocopeat Grow-Bag Slabs + Fertigation System
  const bedFrameMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    bumpMap: woodTex,
    bumpScale: 0.015,
    color: 0x9b7954,
    roughness: 0.8,
  });
  const bedCapMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0xb79670,
    roughness: 0.74,
  });
  const bracketMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2c3531,
    metalness: 0.65,
    roughness: 0.35,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    map: soilTex,
    bumpMap: soilTex,
    bumpScale: 0.022,
    roughness: 0.95,
  });
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0x1e2622,
    roughness: 0.34,
    metalness: 0.28,
  });
  const pvcHeaderMat = new THREE.MeshStandardMaterial({
    color: 0x7d8a8e,
    roughness: 0.32,
    metalness: 0.25,
  });
  const valveRedMat = new THREE.MeshStandardMaterial({
    color: 0xc93528,
    roughness: 0.3,
  });
  const growSlabMat = new THREE.MeshStandardMaterial({
    color: 0xf1f3ee,
    roughness: 0.36,
    metalness: 0.05,
  });
  const rootCollarMat = new THREE.MeshStandardMaterial({
    color: 0x222825,
    roughness: 0.5,
  });
  const emitterBlueMat = new THREE.MeshStandardMaterial({
    color: 0x2b7bbf,
    roughness: 0.35,
  });

  const centerFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.14, 0.28, 6.24),
    bedFrameMat
  );
  centerFrame.position.set(0, 0.14, 0);
  centerFrame.castShadow = true;
  centerFrame.receiveShadow = true;
  group.add(centerFrame);

  // Galvanized steel corner reinforcement brackets on raised cultivation bed
  const bedCorners: Array<[number, number]> = [
    [-1.075, -3.125],
    [1.075, -3.125],
    [-1.075, 3.125],
    [1.075, 3.125],
  ];
  bedCorners.forEach(([cx, cz]) => {
    const cornerBrace = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.27, 0.08),
      bracketMetalMat
    );
    cornerBrace.position.set(cx, 0.14, cz);
    group.add(cornerBrace);
  });

  // Timber rim lip around raised bed
  const rimLip = new THREE.Mesh(
    new THREE.BoxGeometry(2.22, 0.035, 6.32),
    bedCapMat
  );
  rimLip.position.set(0, 0.285, 0);
  rimLip.receiveShadow = true;
  group.add(rimLip);

  const centerSoil = new THREE.Mesh(
    new THREE.BoxGeometry(1.94, 0.045, 6.04),
    soilMat
  );
  centerSoil.position.set(0, 0.282, 0);
  centerSoil.receiveShadow = true;
  group.add(centerSoil);

  // PVC Fertigation Manifold Header Pipe + Red Ball Valves at back end of bed (z = -2.92)
  const headerPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 1.32, 10),
    pvcHeaderMat
  );
  headerPipe.rotation.z = Math.PI / 2;
  headerPipe.position.set(0, 0.33, -2.92);
  group.add(headerPipe);

  [-0.78, 0.78].forEach((px) => {
    // Main PE lateral drip irrigation line running along outside of grow slabs
    const dripLine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 5.82, 8),
      pipeMat
    );
    dripLine.rotation.x = Math.PI / 2;
    dripLine.position.set(px, 0.318, 0);
    group.add(dripLine);

    // Red fertigation shutoff valve connecting header to lateral line
    const valveBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.06, 8),
      pvcHeaderMat
    );
    valveBody.rotation.x = Math.PI / 2;
    valveBody.position.set(px, 0.33, -2.84);
    group.add(valveBody);

    const valveHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.014, 0.022),
      valveRedMat
    );
    valveHandle.position.set(px, 0.358, -2.84);
    group.add(valveHandle);
  });

  // 6 White-UV Hydroponic Cocopeat Grow-Bag Slabs + Propagation Cubes + Micro-Dripper Spaghetti Stakes
  const slabPlantCoords: Array<[number, number]> = [
    [0.6, 2.05],
    [0.6, 0.0],
    [0.6, -2.05],
    [-0.6, -2.05],
    [-0.6, 0.0],
    [-0.6, 2.05],
  ];
  slabPlantCoords.forEach(([sx, sz]) => {
    // White UV-stabilized cocopeat slab pillow
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.068, 0.92),
      growSlabMat
    );
    slab.position.set(sx, 0.322, sz);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);

    // Propagation rockwool/cocopeat starter block collar around plant stem base
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.096, 0.055, 12),
      rootCollarMat
    );
    collar.position.set(sx, 0.365, sz);
    group.add(collar);

    const cocoCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.078, 0.058, 12),
      soilMat
    );
    cocoCore.position.set(sx, 0.367, sz);
    group.add(cocoCore);

    // Curved micro-dripper capillary tube from lateral PE pipe into root collar + blue emitter stake
    const sideSign = sx >= 0 ? 1 : -1;
    const tubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sideSign * 0.78, 0.32, sz + 0.08),
      new THREE.Vector3(sx + sideSign * 0.12, 0.42, sz + 0.06),
      new THREE.Vector3(sx + sideSign * 0.05, 0.38, sz + 0.03),
    ]);
    const microTube = new THREE.Mesh(
      new THREE.TubeGeometry(tubeCurve, 8, 0.004, 5, false),
      pipeMat
    );
    group.add(microTube);

    const emitterStake = new THREE.Mesh(
      new THREE.ConeGeometry(0.011, 0.05, 6),
      emitterBlueMat
    );
    emitterStake.rotation.x = Math.PI;
    emitterStake.position.set(sx + sideSign * 0.05, 0.375, sz + 0.03);
    group.add(emitterStake);
  });

  // Overhead High-Wire Greenhouse Crop Support System + White Roller-Hooks above both rows
  const highWireMat = new THREE.MeshStandardMaterial({
    color: 0xbac4c8,
    metalness: 0.75,
    roughness: 0.25,
  });
  const rollerHookMat = new THREE.MeshStandardMaterial({
    color: 0xf5f6f2,
    roughness: 0.35,
  });
  [-0.6, 0.6].forEach((wx) => {
    const highWire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 10.4, 6),
      highWireMat
    );
    highWire.rotation.x = Math.PI / 2;
    highWire.position.set(wx, 2.52, 0);
    group.add(highWire);
  });
  slabPlantCoords.forEach(([sx, sz]) => {
    const rollerSpool = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.075, 0.095),
      rollerHookMat
    );
    rollerSpool.position.set(sx + 0.008, 2.49, sz + 0.005);
    group.add(rollerSpool);
  });

  // 4. Walking Loop & Natural Stone Pavers
  const trackOuter = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 3.25, 56),
    new THREE.MeshStandardMaterial({
      color: 0xe6e4dc,
      roughness: 0.88,
      side: THREE.DoubleSide,
    })
  );
  trackOuter.rotation.x = -Math.PI / 2;
  trackOuter.position.y = 0.014;
  trackOuter.scale.set(1.0, 1.4, 1);
  trackOuter.receiveShadow = true;
  group.add(trackOuter);

  const trailCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(2.2, 0, 2.8),
      new THREE.Vector3(2.35, 0, 0),
      new THREE.Vector3(2.2, 0, -2.8),
      new THREE.Vector3(0, 0, -4.35),
      new THREE.Vector3(-2.2, 0, -2.8),
      new THREE.Vector3(-2.35, 0, 0),
      new THREE.Vector3(-2.2, 0, 2.8),
      new THREE.Vector3(0, 0, 4.35),
    ],
    true,
    'catmullrom',
    0.5
  );

  const paverMat = new THREE.MeshStandardMaterial({
    color: 0xc8c5ba,
    roughness: 0.85,
  });
  const paverCount = 28;
  const paverInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.92, 0.026, 0.54),
    paverMat,
    paverCount
  );
  paverInst.receiveShadow = true;
  const paverDummy = new THREE.Object3D();
  for (let i = 0; i < paverCount; i++) {
    const t = i / paverCount;
    const pt = trailCurve.getPointAt(t);
    const tangent = trailCurve.getTangentAt(t);
    paverDummy.position.set(pt.x, 0.022, pt.z);
    paverDummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
    paverDummy.updateMatrix();
    paverInst.setMatrixAt(i, paverDummy.matrix);
  }
  paverInst.instanceMatrix.needsUpdate = true;
  group.add(paverInst);

  // 5. Realistic Curved Barrel-Vault Galvanized Steel Greenhouse
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd8dfe2,
    roughness: 0.28,
    metalness: 0.68,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xc7c6be,
    roughness: 0.88,
  });
  const roofCanopyMat = new THREE.MeshStandardMaterial({
    color: 0xf4faf6,
    transparent: true,
    opacity: 0.18,
    roughness: 0.12,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Low concrete foundation walls along left & right sides of greenhouse
  [-4.45, 4.45].forEach((wx) => {
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.32, 11.1),
      curbMat
    );
    curb.position.set(wx, 0.16, 0);
    curb.receiveShadow = true;
    group.add(curb);
  });

  // 5 Curved Arch Trusses + Side Columns
  const archZPositions = [-5.2, -2.6, 0, 2.6, 5.2];
  const vaultCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.45, 2.45, 0),
    new THREE.Vector3(-3.1, 3.55, 0),
    new THREE.Vector3(0, 4.05, 0),
    new THREE.Vector3(3.1, 3.55, 0),
    new THREE.Vector3(4.45, 2.45, 0),
  ]);
  const archRibGeo = new THREE.TubeGeometry(vaultCurve, 24, 0.042, 8, false);

  archZPositions.forEach((zPos) => {
    [-4.45, 4.45].forEach((xPos) => {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.05, 2.45, 8),
        steelMat
      );
      col.position.set(xPos, 1.225, zPos);
      group.add(col);
    });

    const archRib = new THREE.Mesh(archRibGeo, steelMat);
    archRib.position.z = zPos;
    group.add(archRib);

    // Horizontal tie-chord truss beam for structural realism
    const chord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 8.85, 6),
      steelMat
    );
    chord.rotation.z = Math.PI / 2;
    chord.position.set(0, 2.52, zPos);
    group.add(chord);
  });

  // Longitudinal purlins running the length of the greenhouse roof
  const purlinOffsets: Array<[number, number]> = [
    [-4.45, 2.45],
    [-2.5, 3.68],
    [0, 4.05],
    [2.5, 3.68],
    [4.45, 2.45],
  ];
  purlinOffsets.forEach(([px, py]) => {
    const purlin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 10.5, 8),
      steelMat
    );
    purlin.rotation.x = Math.PI / 2;
    purlin.position.set(px, py, 0);
    group.add(purlin);
  });

  // Extruded curved UV polycarbonate roof canopy
  const canopyPts = vaultCurve.getPoints(20);
  const canopyGeo = new THREE.BufferGeometry();
  const canopyVerts: number[] = [];
  for (let i = 0; i < canopyPts.length - 1; i++) {
    const a = canopyPts[i]!;
    const b = canopyPts[i + 1]!;
    canopyVerts.push(
      a.x, a.y + 0.03, -5.25,
      b.x, b.y + 0.03, -5.25,
      a.x, a.y + 0.03, 5.25,
      b.x, b.y + 0.03, -5.25,
      b.x, b.y + 0.03, 5.25,
      a.x, a.y + 0.03, 5.25
    );
  }
  canopyGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(canopyVerts, 3)
  );
  canopyGeo.computeVertexNormals();
  const roofCanopy = new THREE.Mesh(canopyGeo, roofCanopyMat);
  group.add(roofCanopy);

  // 5B. Cheerful Colorful Greenhouse Overhead Bunting Pennants (strung along upper arch chords)
  const pennantColors = [
    0xff6b6b, // Coral Red
    0xffb82e, // Marigold Gold
    0x38c976, // Fresh Emerald
    0x3eb8ff, // Sky Cerulean
    0xb07cff, // Soft Lavender
    0xff7ac3, // Rose Blossom
  ];
  const pennantShape = new THREE.Shape();
  pennantShape.moveTo(-0.11, 0);
  pennantShape.lineTo(0.11, 0);
  pennantShape.lineTo(0, -0.22);
  pennantShape.closePath();
  const pennantGeo = new THREE.ShapeGeometry(pennantShape);
  const pennantMats = pennantColors.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.55,
        side: THREE.DoubleSide,
      })
  );
  const buntingGroups: THREE.Group[] = [];
  [-2.6, 0, 2.6].forEach((bz, rowIdx) => {
    const buntingRow = new THREE.Group();
    const flagCount = 13;
    for (let f = 0; f < flagCount; f++) {
      const u = f / (flagCount - 1);
      const fx = THREE.MathUtils.lerp(-3.75, 3.75, u);
      const sag = Math.sin(u * Math.PI) * 0.16;
      const flag = new THREE.Mesh(
        pennantGeo,
        pennantMats[(f + rowIdx * 2) % pennantMats.length]!
      );
      flag.position.set(fx, 2.52 - sag, bz);
      buntingRow.add(flag);
    }
    group.add(buntingRow);
    buntingGroups.push(buntingRow);
  });

  // 6. Live 3D Environmental Weather Post at front-center of raised bed
  const weatherPostGroup = new THREE.Group();
  weatherPostGroup.position.set(0, 0.28, 2.85);
  const poleMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.03, 1.05, 10),
    steelMat
  );
  poleMesh.position.y = 0.52;
  poleMesh.castShadow = true;
  weatherPostGroup.add(poleMesh);

  const boardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.48, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x13241b,
      roughness: 0.32,
      metalness: 0.2,
    })
  );
  boardFrame.position.set(0, 1.05, 0);
  boardFrame.castShadow = true;
  weatherPostGroup.add(boardFrame);

  const wCanvas = document.createElement('canvas');
  wCanvas.width = 320;
  wCanvas.height = 180;
  const wCtx = wCanvas.getContext('2d');
  const wTex = new THREE.CanvasTexture(wCanvas);
  wTex.colorSpace = THREE.SRGBColorSpace;
  generatedTextures.push(wTex);

  const wScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.42),
    new THREE.MeshBasicMaterial({ map: wTex })
  );
  wScreen.position.set(0, 1.05, 0.022);
  weatherPostGroup.add(wScreen);

  const wScreenBack = wScreen.clone();
  wScreenBack.position.z = -0.022;
  wScreenBack.rotation.y = Math.PI;
  weatherPostGroup.add(wScreenBack);
  group.add(weatherPostGroup);

  let lastWeatherKey = '';
  const updateWeatherPost = (
    tempC: number | null,
    humidity: number | null,
    conditionLabel: string,
    source: string
  ) => {
    const key = `${tempC}_${humidity}_${conditionLabel}_${source}`;
    if (key === lastWeatherKey || !wCtx) return;
    lastWeatherKey = key;

    wCtx.fillStyle = '#FFFFFF';
    wCtx.fillRect(0, 0, wCanvas.width, wCanvas.height);

    wCtx.fillStyle = '#174C38';
    wCtx.fillRect(0, 0, wCanvas.width, 40);

    wCtx.fillStyle = '#B8E986';
    wCtx.font = 'bold 15px sans-serif';
    wCtx.textAlign = 'center';
    wCtx.fillText(`CUACA NYATA · ${source.toUpperCase()}`, wCanvas.width / 2, 26);

    wCtx.fillStyle = '#18231D';
    wCtx.font = 'bold 42px sans-serif';
    const tempText = tempC !== null ? `${tempC}°C` : '--°C';
    const rhText = humidity !== null ? `${humidity}%` : '--%';
    wCtx.fillText(`${tempText} · ${rhText}`, wCanvas.width / 2, 102);

    wCtx.fillStyle = '#5E6D64';
    wCtx.font = '600 18px sans-serif';
    wCtx.fillText(conditionLabel, wCanvas.width / 2, 146);

    wTex.needsUpdate = true;
  };
  updateWeatherPost(null, null, 'Menghubungkan Open-Meteo...', 'Open-Meteo');

  // 7. Six Realistic Botanical Tomato Plant Stations with Textured Serrated Leaves
  const foliageLeafGeo = createCurvedLeafGeometry(0.28, 0.17);
  const heroLeafGeo = createCurvedLeafGeometry(0.36, 0.22);

  const healthyLeafTex = createTomatoLeafTexture('Healthy');
  const darkLeafTex = createTomatoLeafTexture('FoliageDark');
  generatedTextures.push(healthyLeafTex, darkLeafTex);

  const healthyLeafMat = new THREE.MeshStandardMaterial({
    map: healthyLeafTex,
    alphaTest: 0.42,
    roughness: 0.44,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const darkLeafMat = new THREE.MeshStandardMaterial({
    map: darkLeafTex,
    alphaTest: 0.42,
    roughness: 0.52,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });

  const stationConfigs: Array<{
    curveT: number;
    plantPos: THREE.Vector3;
    facingY: number;
  }> = [
    { curveT: 0.05, plantPos: new THREE.Vector3(0.6, 0.29, 2.05), facingY: 0 },
    { curveT: 0.17, plantPos: new THREE.Vector3(0.6, 0.29, 0.0), facingY: 0 },
    { curveT: 0.29, plantPos: new THREE.Vector3(0.6, 0.29, -2.05), facingY: 0 },
    {
      curveT: 0.55,
      plantPos: new THREE.Vector3(-0.6, 0.29, -2.05),
      facingY: Math.PI,
    },
    {
      curveT: 0.67,
      plantPos: new THREE.Vector3(-0.6, 0.29, 0.0),
      facingY: Math.PI,
    },
    {
      curveT: 0.79,
      plantPos: new THREE.Vector3(-0.6, 0.29, 2.05),
      facingY: Math.PI,
    },
  ];

  const stationAccentHexes: Record<TomatoDiseaseClass, number> = {
    Healthy: 0x2ee68a,
    'Early Blight': 0xffb72b,
    'Late Blight': 0xff5a5f,
    'Bacterial Spot': 0xff8433,
    'Leaf Mold': 0xffe44d,
    'Target Spot': 0xf062b8,
  };

  stationConfigs.forEach((cfg, idx) => {
    const diseaseClass = TOMATO_DISEASE_CLASSES[idx] ?? 'Healthy';
    const accentHex = stationAccentHexes[diseaseClass] ?? 0xb8e986;
    const diseaseTex =
      diseaseClass === 'Healthy'
        ? healthyLeafTex
        : createTomatoLeafTexture(diseaseClass);
    if (diseaseClass !== 'Healthy') {
      generatedTextures.push(diseaseTex);
    }

    const stationHeroLeafMat = new THREE.MeshStandardMaterial({
      map: diseaseTex,
      alphaTest: 0.42,
      roughness: 0.4,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    const { plant, hitMeshes, beaconRing, localLeafOffset } =
      createTomatoPlantStation(
        idx,
        cfg.facingY,
        foliageLeafGeo,
        heroLeafGeo,
        healthyLeafMat,
        darkLeafMat,
        stationHeroLeafMat
      );

    (beaconRing.material as THREE.MeshBasicMaterial).color.setHex(accentHex);

    plant.position.copy(cfg.plantPos);
    group.add(plant);
    swayingPlants.push(plant);

    const rotatedOffset = localLeafOffset
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), cfg.facingY);
    const leafWorldPos = cfg.plantPos.clone().add(rotatedOffset);
    const walkStopPos = trailCurve.getPointAt(cfg.curveT);

    stations.push({
      index: idx,
      diseaseClass,
      accentHex,
      curveT: cfg.curveT,
      plantPos: cfg.plantPos.clone(),
      walkStopPos,
      leafWorldPos,
      hitMeshes,
      beaconRing,
    });
  });

  // 8. Luminous Multicolor Pollen Sparkles, Animated Colorful Butterflies & Rain Particles
  const particleCount = 80;
  const positions = new Float32Array(particleCount * 3);
  const particleColors = new Float32Array(particleCount * 3);
  const motePalette = [
    new THREE.Color(0xfff08a), // Sunlit Gold
    new THREE.Color(0xa6f7b4), // Fresh Mint
    new THREE.Color(0x9be4ff), // Sky Dew
    new THREE.Color(0xffc0d9), // Blossom Pink
  ];
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 9.0;
    positions[i * 3 + 1] = 0.45 + Math.random() * 3.1;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 10.6;
    const mc = motePalette[i % motePalette.length]!;
    particleColors[i * 3] = mc.r;
    particleColors[i * 3 + 1] = mc.g;
    particleColors[i * 3 + 2] = mc.b;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
  const particleMat = new THREE.PointsMaterial({
    vertexColors: true,
    size: 0.056,
    transparent: true,
    opacity: 0.78,
  });
  const dustParticles = new THREE.Points(particleGeo, particleMat);
  group.add(dustParticles);

  // 8 Animated Colorful Butterflies fluttering gently around the greenhouse & companion flowers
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
  }

  const wingGeo = new THREE.CircleGeometry(0.068, 7);
  wingGeo.scale(1.25, 0.82, 1);
  wingGeo.translate(0.068, 0, 0);
  const butterflyBodyGeo = new THREE.CapsuleGeometry(0.011, 0.05, 4, 6);
  butterflyBodyGeo.rotateX(Math.PI / 2);
  const butterflyBodyMat = new THREE.MeshStandardMaterial({
    color: 0x231f20,
    roughness: 0.6,
  });

  const butterflySpecs: Array<{
    color: number;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    y: number;
    speed: number;
    phase: number;
  }> = [
    { color: 0xff7e1a, cx: 1.5, cz: 1.6, rx: 1.4, rz: 1.9, y: 1.38, speed: 0.52, phase: 0.0 },
    { color: 0x2ec4ff, cx: -1.6, cz: -1.2, rx: 1.5, rz: 1.8, y: 1.52, speed: 0.46, phase: 1.3 },
    { color: 0xffe033, cx: 0.0, cz: 3.1, rx: 2.1, rz: 1.2, y: 1.26, speed: 0.58, phase: 2.4 },
    { color: 0xff4fa3, cx: -1.8, cz: 2.1, rx: 1.3, rz: 1.6, y: 1.44, speed: 0.49, phase: 3.7 },
    { color: 0xb57aff, cx: 1.9, cz: -2.0, rx: 1.3, rz: 1.5, y: 1.62, speed: 0.44, phase: 4.8 },
    { color: 0xff9f2e, cx: -4.9, cz: 1.0, rx: 0.9, rz: 2.6, y: 1.05, speed: 0.55, phase: 0.8 },
    { color: 0x4de6a8, cx: 4.9, cz: -0.6, rx: 0.9, rz: 2.4, y: 1.12, speed: 0.5, phase: 2.9 },
    { color: 0xff6289, cx: 0.2, cz: -3.4, rx: 2.0, rz: 1.1, y: 1.48, speed: 0.47, phase: 5.5 },
  ];

  const butterflies: ButterflyActor[] = butterflySpecs.map((spec) => {
    const bRoot = new THREE.Group();
    const wingMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 0.16,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });
    const bBody = new THREE.Mesh(butterflyBodyGeo, butterflyBodyMat);
    bRoot.add(bBody);

    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.rotation.x = Math.PI / 2;
    bRoot.add(rightWing);

    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.rotation.x = Math.PI / 2;
    leftWing.scale.x = -1;
    bRoot.add(leftWing);

    group.add(bRoot);
    return {
      root: bRoot,
      leftWing,
      rightWing,
      centerX: spec.cx,
      centerZ: spec.cz,
      radiusX: spec.rx,
      radiusZ: spec.rz,
      baseY: spec.y,
      speed: spec.speed,
      phase: spec.phase,
    };
  });

  const rainCount = 140;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 14.0;
    rainPositions[i * 3 + 1] = 0.3 + Math.random() * 5.0;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 14.0;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0x9ec5e8,
    size: 0.055,
    transparent: true,
    opacity: 0.6,
  });
  const rainDrops = new THREE.Points(rainGeo, rainMat);
  rainDrops.visible = false;
  group.add(rainDrops);

  const updateSky = (rainMix: number, elapsed: number) => {
    sky.material.uniforms.uRainMix!.value = rainMix;
    sky.material.uniforms.uTime!.value = elapsed;
  };

  const updateLivingElements = (elapsed: number, _dt: number) => {
    void _dt;
    // Animate colorful butterflies gliding along gentle figure-8 botanical loops
    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i]!;
      const t = elapsed * b.speed + b.phase;
      const nx = b.centerX + Math.sin(t) * b.radiusX;
      const nz = b.centerZ + Math.sin(t * 0.72) * Math.cos(t * 0.5) * b.radiusZ * 1.35;
      const ny = b.baseY + Math.sin(t * 2.4 + i) * 0.22;

      const dx = nx - b.root.position.x;
      const dz = nz - b.root.position.z;
      b.root.position.set(nx, ny, nz);
      if (dx * dx + dz * dz > 1e-7) {
        b.root.rotation.y = Math.atan2(dx, dz);
      }

      const flap = Math.sin(elapsed * 15 + b.phase * 3) * 0.78;
      b.rightWing.rotation.z = flap;
      b.leftWing.rotation.z = -flap;
    }

    // Subtle sunlit breeze sway on overhead bunting pennants
    for (let i = 0; i < buntingGroups.length; i++) {
      const row = buntingGroups[i]!;
      row.rotation.x = Math.sin(elapsed * 1.6 + i * 1.1) * 0.035;
    }
  };

  const clampFarmerPosition = (pos: THREE.Vector3) => {
    pos.x = THREE.MathUtils.clamp(pos.x, -3.18, 3.18);
    pos.z = THREE.MathUtils.clamp(pos.z, -4.65, 4.65);

    const bedHalfW = 1.38;
    const bedHalfD = 3.45;
    if (Math.abs(pos.x) < bedHalfW && Math.abs(pos.z) < bedHalfD) {
      const pushX = bedHalfW - Math.abs(pos.x);
      const pushZ = bedHalfD - Math.abs(pos.z);
      if (pushX < pushZ) {
        pos.x = pos.x >= 0 ? bedHalfW : -bedHalfW;
      } else {
        pos.z = pos.z >= 0 ? bedHalfD : -bedHalfD;
      }
    }
  };

  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        if (!disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        mats.forEach((m) => {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        });
      }
    });
    generatedTextures.forEach((t) => t.dispose());
    foliageLeafGeo.dispose();
    heroLeafGeo.dispose();
    pennantGeo.dispose();
    wingGeo.dispose();
    butterflyBodyGeo.dispose();
  };

  return {
    group,
    trailCurve,
    stations,
    swayingPlants,
    dustParticles,
    rainDrops,
    updateWeatherPost,
    updateSky,
    updateLivingElements,
    clampFarmerPosition,
    dispose,
  };
}
