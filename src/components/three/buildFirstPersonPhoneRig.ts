import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * First-person "viewmodel" for the Leaf Inspection Tunnel: two hands holding a smartphone.
 * The phone screen shows a live render-to-texture feed from a camera at the phone's rear lens,
 * overlaid with a viewfinder UI. The UI only shows the station label and the inspection step:
 * it never displays a diagnosis, confidence or any other model output.
 */

export const PHONE_W = 0.072;
export const PHONE_H = 0.152;
export const PHONE_D = 0.0085;

const SCREEN_W = PHONE_W - 0.0052;
const SCREEN_H = PHONE_H - 0.0062;
const UI_CANVAS_W = 320;
const UI_CANVAS_H = Math.round((UI_CANVAS_W * SCREEN_H) / SCREEN_W);
const FONT_STACK = "'Plus Jakarta Sans', Inter, system-ui, sans-serif";
const VIEWFINDER_TOP_PX = 132;
const VIEWFINDER_H_RATIO = 0.46;

export type PhoneUiMode = 'standby' | 'inspect';

export interface FirstPersonPhoneRig {
  /** Root placed in camera space every frame (lives in its own overlay scene). */
  root: THREE.Group;
  /** Rear-lens anchor used to position the phone's preview camera. */
  lens: THREE.Object3D;
  phoneCam: THREE.PerspectiveCamera;
  renderTarget: THREE.WebGLRenderTarget;
  scanLine: THREE.Mesh;
  scanLineMat: THREE.MeshBasicMaterial;
  /** Local Y range (top, bottom) of the on-screen viewfinder, for the scan sweep. */
  scanRange: [number, number];
  /**
   * 0 = one-handed (right hand only, while walking), 1 = both hands gripping (while scanning).
   * The left hand slides in from below-left along its forearm.
   */
  setGrip: (twoHanded: number) => void;
  setUi: (mode: PhoneUiMode, title: string, step: string) => void;
  dispose: () => void;
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Rounded-rect screen geometry with UVs normalised to 0..1 across its bounds. */
function createScreenGeometry(): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(roundedRectShape(SCREEN_W, SCREEN_H, 0.0072), 10);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / SCREEN_W + 0.5, pos.getY(i) / SCREEN_H + 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

function canvasRoundRect(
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

function drawPhoneUi(
  ctx: CanvasRenderingContext2D,
  mode: PhoneUiMode,
  title: string,
  step: string
) {
  const w = UI_CANVAS_W;
  const h = UI_CANVAS_H;
  ctx.clearRect(0, 0, w, h);

  // Top & bottom scrims so the UI stays legible over the live feed
  const top = ctx.createLinearGradient(0, 0, 0, 120);
  top.addColorStop(0, 'rgba(8,20,14,0.55)');
  top.addColorStop(1, 'rgba(8,20,14,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, 120);

  // App pill
  canvasRoundRect(ctx, 20, 26, 196, 40, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.fillStyle = mode === 'inspect' ? '#1D9A5C' : '#9AA49D';
  ctx.beginPath();
  ctx.arc(42, 46, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#174C38';
  ctx.font = `700 17px ${FONT_STACK}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('PANENPULSE', 58, 47);

  // Viewfinder brackets
  const fx = 34;
  const fy = VIEWFINDER_TOP_PX;
  const fw = w - 68;
  const fh = h * VIEWFINDER_H_RATIO;
  const arm = 34;
  ctx.strokeStyle = mode === 'inspect' ? '#B8E986' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  (
    [
      [fx, fy, 1, 1],
      [fx + fw, fy, -1, 1],
      [fx, fy + fh, 1, -1],
      [fx + fw, fy + fh, -1, -1],
    ] as const
  ).forEach(([x, y, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * arm);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * arm, y);
    ctx.stroke();
  });

  // Bottom info panel
  const panelY = h - 196;
  canvasRoundRect(ctx, 18, panelY, w - 36, 150, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.fill();

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#718078';
  ctx.font = `700 13px ${FONT_STACK}`;
  ctx.fillText(mode === 'inspect' ? 'MODE INSPEKSI' : 'SIAGA', 40, panelY + 34);

  ctx.fillStyle = '#18231D';
  ctx.font = `700 22px ${FONT_STACK}`;
  ctx.fillText(title, 40, panelY + 66, w - 80);

  ctx.fillStyle = '#174C38';
  ctx.font = `600 17px ${FONT_STACK}`;
  ctx.fillText(step, 40, panelY + 96, w - 80);

  ctx.fillStyle = '#9AA49D';
  ctx.font = `500 13px ${FONT_STACK}`;
  ctx.fillText('Ilustrasi edukasi, bukan prediksi AI', 40, panelY + 128, w - 80);

  // Shutter hint
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w / 2, h - 24, 14, 0, Math.PI * 2);
  ctx.stroke();
}

/** Capsule spanning from a to b, used for fingers and forearms. */
function capsuleBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.001, dir.length());
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, len, 4, 10), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function ellipsoid(
  center: THREE.Vector3,
  radii: THREE.Vector3,
  material: THREE.Material,
  rotZ = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), material);
  mesh.position.copy(center);
  mesh.scale.copy(radii);
  mesh.rotation.z = rotZ;
  return mesh;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * Right hand gripping the phone's right edge: palm & fingers wrap the back, thumb rests
 * on the lower front bezel, forearm and shirt sleeve run down toward the viewer.
 * The left hand is the same group mirrored on X.
 */
function buildGripHand(
  skin: THREE.Material,
  skinShade: THREE.Material,
  sleeve: THREE.Material,
  cuff: THREE.Material
): THREE.Group {
  const hand = new THREE.Group();
  const ex = PHONE_W / 2;
  const back = -PHONE_D / 2;

  // Palm cupping the back-right edge + heel of the hand
  hand.add(ellipsoid(v(ex + 0.004, -0.044, back - 0.011), v(0.021, 0.04, 0.013), skin, 0.12));
  hand.add(ellipsoid(v(ex + 0.008, -0.078, back - 0.008), v(0.024, 0.024, 0.016), skin, 0.3));

  // Four fingers wrapping behind the phone (visible as knuckles along the edge)
  [-0.004, -0.021, -0.038, -0.054].forEach((y, i) => {
    const r = 0.0072 - i * 0.0004;
    hand.add(capsuleBetween(v(ex + 0.006, y, back - 0.012), v(ex - 0.03, y + 0.004, back - 0.008), r, skinShade));
    hand.add(ellipsoid(v(ex + 0.0045, y, back - 0.007), v(r * 1.15, r * 1.1, r * 1.2), skin));
  });

  // Thumb: base on the palm, two segments resting on the front bezel
  // Thumb rests on the side bezel so it never covers the live viewfinder.
  const thumbBase = v(ex + 0.008, -0.07, back + 0.002);
  const thumbMid = v(ex + 0.001, -0.056, PHONE_D / 2 + 0.003);
  const thumbTip = v(ex - 0.006, -0.043, PHONE_D / 2 + 0.0045);
  hand.add(capsuleBetween(thumbBase, thumbMid, 0.0078, skin));
  hand.add(capsuleBetween(thumbMid, thumbTip, 0.0068, skin));
  hand.add(ellipsoid(thumbTip, v(0.007, 0.0072, 0.005), skin));

  // Wrist, forearm and sleeve heading down/outward toward the camera
  const wrist = v(ex + 0.012, -0.098, back - 0.006);
  const elbowDir = v(0.32, -0.78, 0.54).normalize();
  const forearmEnd = wrist.clone().addScaledVector(elbowDir, 0.36);
  hand.add(capsuleBetween(wrist, forearmEnd, 0.021, skin));

  const cuffStart = wrist.clone().addScaledVector(elbowDir, 0.07);
  const cuffEnd = wrist.clone().addScaledVector(elbowDir, 0.085);
  hand.add(capsuleBetween(cuffStart, cuffEnd, 0.031, cuff));
  const sleeveEnd = wrist.clone().addScaledVector(elbowDir, 0.5);
  hand.add(capsuleBetween(cuffEnd, sleeveEnd, 0.034, sleeve));

  return hand;
}

export function buildFirstPersonPhoneRig(opts: {
  compact: boolean;
  maxAnisotropy?: number;
  msaaSamples?: number;
}): FirstPersonPhoneRig {
  const { compact, maxAnisotropy = 8, msaaSamples = 0 } = opts;
  const root = new THREE.Group();
  const textures: THREE.Texture[] = [];

  const phone = new THREE.Group();
  root.add(phone);

  // ---------- Phone body ----------
  const chassisMat = new THREE.MeshStandardMaterial({
    color: '#1A211D',
    roughness: 0.32,
    metalness: 0.55,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#A8B1AB',
    roughness: 0.22,
    metalness: 0.9,
  });
  const frame = new THREE.Mesh(
    new RoundedBoxGeometry(PHONE_W + 0.0016, PHONE_H + 0.0016, PHONE_D * 0.62, 4, 0.0095),
    frameMat
  );
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(PHONE_W, PHONE_H, PHONE_D, 4, 0.009),
    chassisMat
  );
  phone.add(frame, body);

  // Side buttons on the left frame
  const buttonGeo = new THREE.BoxGeometry(0.0016, 0.014, 0.003);
  [0.04, 0.022].forEach((y) => {
    const btn = new THREE.Mesh(buttonGeo, frameMat);
    btn.position.set(-PHONE_W / 2 - 0.0012, y, 0);
    phone.add(btn);
  });

  // Rear camera bump (seen when the phone is lowered at an angle)
  const bump = new THREE.Mesh(
    new RoundedBoxGeometry(0.03, 0.03, 0.003, 2, 0.006),
    chassisMat
  );
  bump.position.set(-0.016, PHONE_H / 2 - 0.022, -PHONE_D / 2 - 0.0012);
  phone.add(bump);
  const lens = new THREE.Object3D();
  lens.position.set(-0.016, PHONE_H / 2 - 0.022, -PHONE_D / 2 - 0.004);
  phone.add(lens);

  // ---------- Live screen (crisp & fast, zero heavy HalfFloat MSAA resolve stall) ----------
  const rtW = compact ? 260 : 380;
  const rtH = Math.round((rtW * SCREEN_H) / SCREEN_W);
  const renderTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
    type: THREE.HalfFloatType,
    samples: msaaSamples,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  renderTarget.texture.colorSpace = THREE.LinearSRGBColorSpace;
  renderTarget.texture.anisotropy = Math.min(8, maxAnisotropy);

  const phoneCam = new THREE.PerspectiveCamera(74, SCREEN_W / SCREEN_H, 0.03, 280);

  const screenGeo = createScreenGeometry();
  const screenMat = new THREE.MeshBasicMaterial({ map: renderTarget.texture });
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.z = PHONE_D / 2 + 0.0003;
  phone.add(screen);

  // 2x Retina backing canvas for razor-sharp phone viewfinder HUD & typography
  const uiScale = 2;
  const uiCanvas = document.createElement('canvas');
  uiCanvas.width = UI_CANVAS_W * uiScale;
  uiCanvas.height = UI_CANVAS_H * uiScale;
  const uiCtx = uiCanvas.getContext('2d');
  uiCtx?.scale(uiScale, uiScale);
  const uiTex = new THREE.CanvasTexture(uiCanvas);
  uiTex.colorSpace = THREE.SRGBColorSpace;
  uiTex.anisotropy = maxAnisotropy;
  uiTex.minFilter = THREE.LinearMipmapLinearFilter;
  uiTex.magFilter = THREE.LinearFilter;
  textures.push(uiTex);
  const ui = new THREE.Mesh(
    screenGeo,
    new THREE.MeshBasicMaterial({
      map: uiTex,
      transparent: true,
      toneMapped: false,
      depthWrite: false,
    })
  );
  ui.position.z = PHONE_D / 2 + 0.0006;
  ui.renderOrder = 1;
  phone.add(ui);

  const scanLineMat = new THREE.MeshBasicMaterial({
    color: '#B8E986',
    transparent: true,
    opacity: 0,
    toneMapped: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const scanLine = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W * 0.78, 0.0018), scanLineMat);
  scanLine.position.z = PHONE_D / 2 + 0.0009;
  scanLine.renderOrder = 2;
  phone.add(scanLine);

  // Soft glow trailing above the sweep line (child of the line, so it follows it and
  // inherits its fade through a shared opacity update in the scene).
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 4;
  glowCanvas.height = 64;
  const glowCtx = glowCanvas.getContext('2d');
  if (glowCtx) {
    const g = glowCtx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(184,233,134,0)');
    g.addColorStop(1, 'rgba(184,233,134,1)');
    glowCtx.fillStyle = g;
    glowCtx.fillRect(0, 0, 4, 64);
  }
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  textures.push(glowTex);
  const scanGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0,
    toneMapped: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const scanGlow = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W * 0.78, 0.016), scanGlowMat);
  scanGlow.position.set(0, 0.008, -0.0001);
  scanGlow.renderOrder = 2;
  scanLine.add(scanGlow);
  // Keep the glow's opacity in step with the line without another field on the rig.
  scanLine.onBeforeRender = () => {
    scanGlowMat.opacity = scanLineMat.opacity * 0.45;
  };

  // Glass sheen (lightweight standard material for zero extra physical clearcoat shader cost)
  const glass = new THREE.Mesh(
    screenGeo,
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.03,
      roughness: 0.08,
      metalness: 0.05,
      depthWrite: false,
    })
  );
  glass.position.z = PHONE_D / 2 + 0.0011;
  glass.renderOrder = 3;
  phone.add(glass);

  // ---------- Hands ----------
  const skin = new THREE.MeshStandardMaterial({ color: '#A86E4B', roughness: 0.62, metalness: 0 });
  const skinShade = new THREE.MeshStandardMaterial({ color: '#955F3F', roughness: 0.66, metalness: 0 });
  const sleeve = new THREE.MeshStandardMaterial({ color: '#2E5B45', roughness: 0.88, metalness: 0 });
  const cuff = new THREE.MeshStandardMaterial({ color: '#234636', roughness: 0.9, metalness: 0 });

  const rightHand = buildGripHand(skin, skinShade, sleeve, cuff);
  const leftHand = buildGripHand(skin, skinShade, sleeve, cuff);
  leftHand.scale.x = -1;
  // Separate (unmirrored) carrier so the left hand can slide in/out along its forearm.
  const leftCarrier = new THREE.Group();
  leftCarrier.add(leftHand);
  phone.add(rightHand, leftCarrier);

  const leftOut = new THREE.Vector3(-0.15, -0.3, 0.2);
  const setGrip = (twoHanded: number) => {
    const t = Math.min(1, Math.max(0, twoHanded));
    const away = 1 - t * t * (3 - 2 * t);
    leftCarrier.position.copy(leftOut).multiplyScalar(away);
    leftCarrier.rotation.z = -0.35 * away;
    leftCarrier.visible = t > 0.01;
  };
  setGrip(0);

  let lastUiKey = '';
  const setUi = (mode: PhoneUiMode, title: string, step: string) => {
    const key = `${mode}|${title}|${step}`;
    if (key === lastUiKey || !uiCtx) return;
    lastUiKey = key;
    drawPhoneUi(uiCtx, mode, title, step);
    uiTex.needsUpdate = true;
  };
  setUi('standby', 'Arahkan ke daun', 'Susuri lorong perlahan');

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) geos.add(mesh.geometry);
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach((x) => mats.add(x));
      else if (m) mats.add(m);
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    renderTarget.dispose();
  };

  const scanRange: [number, number] = [
    (0.5 - VIEWFINDER_TOP_PX / UI_CANVAS_H) * SCREEN_H - 0.004,
    (0.5 - VIEWFINDER_TOP_PX / UI_CANVAS_H - VIEWFINDER_H_RATIO) * SCREEN_H + 0.004,
  ];

  return {
    root,
    lens,
    phoneCam,
    renderTarget,
    scanLine,
    scanLineMat,
    scanRange,
    setGrip,
    setUi,
    dispose,
  };
}
