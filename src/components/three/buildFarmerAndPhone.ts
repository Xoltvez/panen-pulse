import * as THREE from 'three';
import type { TomatoDiseaseClass } from '@/types/domain';
import { DISEASE_GUIDES } from '@/data/diseases';

export type PhoneScreenMode = 'standby' | 'scanning' | 'complete';

export interface FarmerRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  phoneMesh: THREE.Group;
  phoneHitMeshes: THREE.Object3D[];
  phoneCameraLens: THREE.Object3D;
  scanCone: THREE.Mesh;
  scanBeam: THREE.Mesh;
  scanBrackets: THREE.Group;
  applyWalkGait: (speedRatio: number, walkCyclePhase: number) => void;
  applyScanRaisePose: (
    liftProgress: number,
    elapsed: number,
    aimTiltRad?: number
  ) => void;
  resetIdlePose: (lerpAlpha?: number) => void;
  updatePhoneScreen: (
    mode: PhoneScreenMode,
    progress: number,
    stationClass?: TomatoDiseaseClass
  ) => void;
  dispose: () => void;
}

function createRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.0025,
    bevelThickness: 0.0025,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function drawPhoneCanvas(
  ctx: CanvasRenderingContext2D,
  mode: PhoneScreenMode,
  progress: number,
  stationClass: TomatoDiseaseClass
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const guide = DISEASE_GUIDES[stationClass];

  // Crisp OLED dark-forest app background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, mode === 'standby' ? '#133A2A' : '#0B1812');
  bgGrad.addColorStop(1, '#08120D');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Status bar + Dynamic Island
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('09:41', 26, 28);

  ctx.fillStyle = '#030604';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 48, 12, 96, 22, 11);
  ctx.fill();

  // Battery icon on top-right
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(w - 48, 17, 22, 11);
  ctx.fillStyle = '#B8E986';
  ctx.fillRect(w - 46, 19, 16, 7);

  // App Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#B8E986';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('PANENPULSE AI', w / 2, 62);

  if (mode === 'standby') {
    ctx.fillStyle = 'rgba(184,233,134,0.14)';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 28, 56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#B8E986';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 28, 38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#174C38';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('SCAN', w / 2, h / 2 - 21);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Siap Memindai Daun', w / 2, h / 2 + 58);
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '400 14px sans-serif';
    ctx.fillText('Dekati tanaman & tekan [E]', w / 2, h / 2 + 84);
    return;
  }

  // Camera Viewfinder Preview Frame inside Phone Screen
  const boxX = 24;
  const boxY = 80;
  const boxW = w - 48;
  const boxH = mode === 'complete' ? 210 : 280;

  ctx.fillStyle = '#14291E';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 20);
  ctx.fill();

  // Stylized Botanical Leaf inside phone camera preview
  const leafCx = w / 2;
  const leafCy = boxY + boxH / 2;
  ctx.save();
  ctx.translate(leafCx, leafCy);
  ctx.rotate(0.24);
  ctx.fillStyle = stationClass === 'Leaf Mold' ? '#4C9450' : '#2A854E';
  ctx.beginPath();
  ctx.ellipse(0, 0, 48, 76, 0, 0, Math.PI * 2);
  ctx.fill();

  // Midrib vein
  ctx.strokeStyle = 'rgba(196,240,156,0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 68);
  ctx.lineTo(0, -68);
  ctx.stroke();

  // Symptom lesion marker on leaf preview
  if (stationClass !== 'Healthy') {
    const spotCol =
      stationClass === 'Late Blight'
        ? '#3B2B28'
        : stationClass === 'Leaf Mold'
          ? '#DCD452'
          : '#6B3F21';
    ctx.fillStyle = 'rgba(234,202,68,0.8)';
    ctx.beginPath();
    ctx.arc(14, -12, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = spotCol;
    ctx.beginPath();
    ctx.arc(14, -12, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Viewfinder Corner Brackets
  ctx.strokeStyle = mode === 'complete' ? '#B8E986' : '#68B984';
  ctx.lineWidth = 4;
  const len = 22;
  const corners: Array<[number, number, number, number]> = [
    [boxX + 14, boxY + 14, 1, 1],
    [boxX + boxW - 14, boxY + 14, -1, 1],
    [boxX + 14, boxY + boxH - 14, 1, -1],
    [boxX + boxW - 14, boxY + boxH - 14, -1, -1],
  ];
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * len);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * len, cy);
    ctx.stroke();
  });

  if (mode === 'scanning') {
    const lineY = boxY + 18 + progress * (boxH - 36);
    ctx.strokeStyle = '#B8E986';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(boxX + 16, lineY);
    ctx.lineTo(boxX + boxW - 16, lineY);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(
      `Menganalisis Daun... ${Math.round(progress * 100)}%`,
      w / 2,
      boxY + boxH + 46
    );

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '500 13px sans-serif';
    ctx.fillText('MobileNetV3Small · 224×224 ONNX', w / 2, boxY + boxH + 72);

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(32, boxY + boxH + 92, w - 64, 12, 6);
    ctx.fill();

    ctx.fillStyle = '#B8E986';
    ctx.beginPath();
    ctx.roundRect(
      32,
      boxY + boxH + 92,
      Math.max(16, (w - 64) * progress),
      12,
      6
    );
    ctx.fill();
    return;
  }

  // COMPLETE MODE: Rich Diagnosis Result Card directly on the 3D Phone Display!
  const cardY = boxY + boxH + 16;
  const cardH = h - cardY - 22;
  ctx.fillStyle = '#13281D';
  ctx.beginPath();
  ctx.roundRect(20, cardY, w - 40, cardH, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(184,233,134,0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Severity status pill
  const isHealthy = guide.severity === 'healthy';
  const isDanger = guide.severity === 'danger';
  ctx.fillStyle = isHealthy
    ? 'rgba(38,155,104,0.28)'
    : isDanger
      ? 'rgba(214,91,88,0.28)'
      : 'rgba(217,154,53,0.28)';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 78, cardY + 16, 156, 26, 13);
  ctx.fill();

  ctx.fillStyle = isHealthy ? '#7CE8B0' : isDanger ? '#FCA5A5' : '#FCD34D';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(
    isHealthy
      ? '✓ DAUN SEHAT'
      : isDanger
        ? '⚠ RISIKO TINGGI'
        : '⚠ GEJALA TERDETEKSI',
    w / 2,
    cardY + 34
  );

  // Detected Disease Class Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(stationClass, w / 2, cardY + 72);

  ctx.fillStyle = '#B8E986';
  ctx.font = '600 14px sans-serif';
  const indoShort = guide.indonesianName.split('(')[0]?.trim() ?? guide.indonesianName;
  ctx.fillText(indoShort, w / 2, cardY + 96);

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = 'italic 12px sans-serif';
  const sciShort = guide.scientificName.split('(')[0]?.trim() ?? '';
  ctx.fillText(sciShort, w / 2, cardY + 118);

  // Interactive CTA Pill on 3D Phone Screen
  ctx.fillStyle = '#B8E986';
  ctx.beginPath();
  ctx.roundRect(36, cardY + cardH - 52, w - 72, 36, 18);
  ctx.fill();

  ctx.fillStyle = '#174C38';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('Ketuk · Detail & Penanganan', w / 2, cardY + cardH - 29);
}

export function buildFarmerAndPhone(): FarmerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe2af88,
    roughness: 0.62,
  });
  const skinShadowMat = new THREE.MeshStandardMaterial({
    color: 0xd49d75,
    roughness: 0.65,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf5,
    roughness: 0.72,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x1b8759,
    roughness: 0.58,
  });
  const backpackMat = new THREE.MeshStandardMaterial({
    color: 0xf08c2e,
    roughness: 0.65,
  });
  const hatRibbonMat = new THREE.MeshStandardMaterial({
    color: 0xe85a47,
    roughness: 0.58,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x2f5b87,
    roughness: 0.78,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x7c4f2b,
    roughness: 0.72,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0xf2ca74,
    roughness: 0.74,
  });

  function makeLeg(xOffset: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.68, 0);

    const leg = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.088, 0.42, 6, 12),
      pantsMat
    );
    leg.position.y = -0.28;
    leg.castShadow = true;
    pivot.add(leg);

    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.13, 0.24),
      bootMat
    );
    boot.position.set(0, -0.58, 0.045);
    boot.castShadow = true;
    pivot.add(boot);

    return pivot;
  }

  const leftLeg = makeLeg(-0.12);
  const rightLeg = makeLeg(0.12);
  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.2, 0.42, 8, 16),
    shirtMat
  );
  torso.position.y = 0.96;
  torso.castShadow = true;
  body.add(torso);

  const vest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.215, 0.22, 0.44, 16),
    vestMat
  );
  vest.position.y = 0.95;
  vest.castShadow = true;
  body.add(vest);

  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.3, 0.12),
    backpackMat
  );
  backpack.position.set(0, 0.98, -0.22);
  backpack.castShadow = true;
  body.add(backpack);

  const backpackStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.27, 0.055, 0.128),
    new THREE.MeshStandardMaterial({ color: 0xb8e986, roughness: 0.5 })
  );
  backpackStripe.position.set(0, 1.03, -0.22);
  body.add(backpackStripe);

  const head = new THREE.Group();
  head.position.set(0, 1.38, 0);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), skinMat);
  skull.castShadow = true;
  head.add(skull);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x18231d });
  [-0.055, 0.055].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeMat);
    eye.position.set(ex, 0.02, 0.145);
    head.add(eye);
  });

  const brim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.025, 24),
    hatMat
  );
  brim.position.y = 0.1;
  brim.castShadow = true;
  head.add(brim);

  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.18, 0.13, 20),
    hatMat
  );
  crown.position.y = 0.17;
  crown.castShadow = true;
  head.add(crown);

  const ribbon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.182, 0.184, 0.035, 20),
    hatRibbonMat
  );
  ribbon.position.y = 0.12;
  head.add(ribbon);

  body.add(head);

  // Left Arm
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.26, 1.14, 0);
  const leftUpperSleeve = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.062, 0.16, 6, 12),
    shirtMat
  );
  leftUpperSleeve.position.y = -0.11;
  leftUpperSleeve.castShadow = true;
  leftArm.add(leftUpperSleeve);

  const leftForearm = new THREE.Group();
  leftForearm.position.set(0, -0.21, 0);
  const leftLowerArm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.048, 0.15, 6, 10),
    skinMat
  );
  leftLowerArm.position.y = -0.1;
  leftLowerArm.castShadow = true;
  leftForearm.add(leftLowerArm);
  const leftHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 10, 10),
    skinMat
  );
  leftHand.position.y = -0.21;
  leftForearm.add(leftHand);
  leftArm.add(leftForearm);
  body.add(leftArm);

  // Right Arm + Realistic Wrist & Hand-Gripping-Smartphone Assembly
  const rightArm = new THREE.Group();
  rightArm.position.set(0.26, 1.14, 0);
  const rightUpperSleeve = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.062, 0.16, 6, 12),
    shirtMat
  );
  rightUpperSleeve.position.y = -0.11;
  rightUpperSleeve.castShadow = true;
  rightArm.add(rightUpperSleeve);

  const rightForearm = new THREE.Group();
  rightForearm.position.set(0, -0.21, 0);
  rightForearm.rotation.x = -0.28;
  const rightLowerArm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.044, 0.142, 6, 10),
    skinMat
  );
  rightLowerArm.position.y = -0.094;
  rightLowerArm.castShadow = true;
  rightForearm.add(rightLowerArm);

  // Smooth wrist joint sphere at the end of forearm
  const rightWrist = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 10, 10),
    skinMat
  );
  rightWrist.position.set(0, -0.195, 0.012);
  rightForearm.add(rightWrist);

  // phoneMesh pivots at the wrist, with deviceOffsetY placing the entire smartphone chassis
  // cleanly ABOVE the wrist joint so neither forearm nor wrist ever intersects or occludes the OLED screen
  const phoneMesh = new THREE.Group();
  phoneMesh.position.set(-0.032, -0.212, 0.004);
  phoneMesh.rotation.set(1.68, -0.15, 0);

  // Entire phone bottom edge (0.245 - 0.1825 = +0.0625) sits >6cm above the wrist pivot
  const deviceOffsetY = 0.245;
  const phoneW = 0.192;
  const phoneH = 0.365;
  const phoneD = 0.018;

  const phoneChassisGeo = createRoundedBoxGeometry(phoneW, phoneH, phoneD, 0.026);
  const phoneBody = new THREE.Mesh(
    phoneChassisGeo,
    new THREE.MeshStandardMaterial({
      color: 0x1b2620,
      roughness: 0.24,
      metalness: 0.78,
    })
  );
  phoneBody.position.y = deviceOffsetY;
  phoneBody.castShadow = true;
  phoneMesh.add(phoneBody);

  // Rear Triple-Camera Island (+Z side facing the tomato leaf)
  const camIslandGeo = createRoundedBoxGeometry(0.072, 0.078, 0.008, 0.014);
  const cameraModule = new THREE.Mesh(
    camIslandGeo,
    new THREE.MeshStandardMaterial({
      color: 0x2a3630,
      roughness: 0.2,
      metalness: 0.85,
    })
  );
  cameraModule.position.set(-0.044, deviceOffsetY + 0.118, 0.012);
  phoneMesh.add(cameraModule);

  const lensRingMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6a0,
    metalness: 0.9,
    roughness: 0.18,
  });
  const lensGlassMat = new THREE.MeshStandardMaterial({
    color: 0x070d0a,
    metalness: 0.95,
    roughness: 0.05,
  });
  const lensCoords: Array<[number, number]> = [
    [-0.06, deviceOffsetY + 0.134],
    [-0.06, deviceOffsetY + 0.102],
    [-0.03, deviceOffsetY + 0.118],
  ];
  lensCoords.forEach(([lx, ly]) => {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.006, 12),
      lensRingMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(lx, ly, 0.017);
    phoneMesh.add(ring);

    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.007, 12),
      lensGlassMat
    );
    glass.rotation.x = Math.PI / 2;
    glass.position.set(lx, ly, 0.0175);
    phoneMesh.add(glass);
  });

  const phoneCameraLens = new THREE.Object3D();
  phoneCameraLens.position.set(-0.02, deviceOffsetY + 0.08, 0.035);
  phoneMesh.add(phoneCameraLens);

  // High-DPI Front OLED Screen (-Z side facing the farmer)
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(canvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  if (ctx) drawPhoneCanvas(ctx, 'standby', 0, 'Healthy');
  screenTex.needsUpdate = true;

  const screenPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.174, 0.342),
    new THREE.MeshBasicMaterial({ map: screenTex })
  );
  screenPlane.position.set(0, deviceOffsetY, -0.0118);
  screenPlane.rotation.y = Math.PI;
  phoneMesh.add(screenPlane);

  // --- ANATOMICAL HAND GRIP (Strictly behind +Z backplate & hugging ±X outer side bezels!) ---
  const handGripGroup = new THREE.Group();

  // 1a. Heel-of-palm bridge connecting wrist (below phone bottom y=0.0625) smoothly behind the backplate (+Z)
  const wristBridge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.032, 0.045, 6, 10),
    skinMat
  );
  wristBridge.position.set(0.024, 0.032, 0.016);
  wristBridge.rotation.set(0.42, 0, 0.22);
  handGripGroup.add(wristBridge);

  // 1b. Palm & Thenar pad resting strictly behind the lower backplate (+Z = +0.028, NEVER crossing -Z screen!)
  const palmPad = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.036, 0.088, 6, 10),
    skinMat
  );
  palmPad.position.set(0.016, deviceOffsetY - 0.115, 0.028);
  palmPad.rotation.z = 0.2;
  palmPad.scale.set(1.16, 1, 0.54);
  handGripGroup.add(palmPad);

  // 2. Four curled fingers wrapping around the LEFT (-X) outer frame bezel on the lower-middle half
  const fingerYOffsets: Array<[number, number]> = [
    [-0.035, 0.96], // Index finger
    [-0.072, 1.02], // Middle finger
    [-0.108, 0.96], // Ring finger
    [-0.142, 0.84], // Pinky finger
  ];
  fingerYOffsets.forEach(([fy, fScale]) => {
    // Back knuckle bridge behind phone (+Z)
    const proximal = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.013 * fScale, 0.075, 5, 8),
      skinShadowMat
    );
    proximal.position.set(-0.048, deviceOffsetY + fy, 0.023);
    proximal.rotation.z = Math.PI / 2;
    handGripGroup.add(proximal);

    // Curled fingertip hugging ONLY the -X metallic side rail (x = -0.102, z = 0.001)
    const distalTip = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0135 * fScale, 0.018, 5, 8),
      skinMat
    );
    distalTip.position.set(-0.102, deviceOffsetY + fy, 0.001);
    distalTip.rotation.x = Math.PI / 2;
    handGripGroup.add(distalTip);
  });

  // 3. Articulated Thumb wrapping around the RIGHT (+X) outer frame bezel (resting on side button)
  const thumbMetacarpal = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0165, 0.058, 6, 8),
    skinMat
  );
  thumbMetacarpal.position.set(0.078, deviceOffsetY - 0.132, 0.02);
  thumbMetacarpal.rotation.set(0.32, 0, -0.5);
  handGripGroup.add(thumbMetacarpal);

  const thumbTip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0155, 0.032, 6, 8),
    skinMat
  );
  thumbTip.position.set(0.103, deviceOffsetY - 0.078, 0.001);
  thumbTip.rotation.set(0.15, 0, 0.08);
  handGripGroup.add(thumbTip);

  phoneMesh.add(handGripGroup);

  const scanCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.64, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x68b984,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  scanCone.rotation.x = -Math.PI / 2;
  scanCone.position.set(-0.02, deviceOffsetY + 0.08, 0.34);
  scanCone.visible = false;
  phoneMesh.add(scanCone);

  rightForearm.add(phoneMesh);
  rightArm.add(rightForearm);
  body.add(rightArm);

  const scanBeam = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.52),
    new THREE.MeshBasicMaterial({
      color: 0x269b68,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  scanBeam.rotation.x = -Math.PI / 2;
  scanBeam.visible = false;

  const scanBrackets = new THREE.Group();
  const bracketMat = new THREE.MeshBasicMaterial({
    color: 0xb8e986,
    side: THREE.DoubleSide,
  });
  const scanRing = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.285, 36, 1, 0, Math.PI * 1.65),
    bracketMat
  );
  scanRing.rotation.x = -Math.PI / 2;
  scanBrackets.add(scanRing);
  scanBrackets.visible = false;

  // Expressive continuous procedural walking kinematics
  const applyWalkGait = (speedRatio: number, walkCyclePhase: number) => {
    const amp = Math.min(1, Math.max(0.2, speedRatio));
    const stride = Math.sin(walkCyclePhase);
    leftLeg.rotation.x = stride * 0.62 * amp;
    rightLeg.rotation.x = -stride * 0.62 * amp;
    leftArm.rotation.x = -stride * 0.48 * amp;
    leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0.04, 0.2);
    leftForearm.rotation.x = THREE.MathUtils.lerp(
      leftForearm.rotation.x,
      -0.28 - Math.max(0, -stride) * 0.2 * amp,
      0.22
    );
    rightArm.rotation.x = THREE.MathUtils.lerp(
      rightArm.rotation.x,
      stride * 0.36 * amp,
      0.24
    );
    rightArm.rotation.y = THREE.MathUtils.lerp(rightArm.rotation.y, 0, 0.22);
    rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, -0.05, 0.2);
    rightForearm.rotation.x = THREE.MathUtils.lerp(
      rightForearm.rotation.x,
      -0.3,
      0.22
    );
    phoneMesh.rotation.x = THREE.MathUtils.lerp(
      phoneMesh.rotation.x,
      1.68,
      0.22
    );
    phoneMesh.rotation.y = THREE.MathUtils.lerp(phoneMesh.rotation.y, -0.15, 0.22);
    phoneMesh.rotation.z = THREE.MathUtils.lerp(phoneMesh.rotation.z, 0, 0.22);
    body.position.y = Math.abs(Math.sin(walkCyclePhase)) * 0.048 * amp;
    body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, 0.03 * amp, 0.16);
    body.rotation.z = Math.cos(walkCyclePhase) * 0.032 * amp;
    head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0, 0.18);
    head.rotation.y = Math.sin(walkCyclePhase * 0.5) * 0.14 * amp;
  };

  // Realistic shoulder + elbow + wrist phone-raise posture when scanning a plant
  const applyScanRaisePose = (
    liftProgress: number,
    elapsed: number,
    aimTiltRad = 0
  ) => {
    const t = THREE.MathUtils.clamp(liftProgress, 0, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    const microSteady = Math.sin(elapsed * 2.1) * 0.008 * eased;

    leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.2);
    rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.2);
    body.position.y = THREE.MathUtils.lerp(body.position.y, 0, 0.2);
    body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, 0, 0.2);
    body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, 0.05 * eased, 0.14);

    head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0.08 * eased, 0.14);
    head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, 0.06 * eased, 0.14);

    rightArm.rotation.x = THREE.MathUtils.lerp(
      rightArm.rotation.x,
      -0.7 * eased + microSteady,
      0.18
    );
    rightArm.rotation.y = THREE.MathUtils.lerp(
      rightArm.rotation.y,
      -0.24 * eased,
      0.18
    );
    rightArm.rotation.z = THREE.MathUtils.lerp(
      rightArm.rotation.z,
      -0.08,
      0.18
    );

    rightForearm.rotation.x = THREE.MathUtils.lerp(
      rightForearm.rotation.x,
      THREE.MathUtils.lerp(-0.28, -1.04 + aimTiltRad * 0.35, eased),
      0.2
    );

    // Orient smartphone upright toward leaf with unobstructed OLED screen facing farmer
    phoneMesh.rotation.x = THREE.MathUtils.lerp(
      phoneMesh.rotation.x,
      THREE.MathUtils.lerp(1.68, 1.72 + aimTiltRad * 0.55, eased),
      0.2
    );
    phoneMesh.rotation.y = THREE.MathUtils.lerp(
      phoneMesh.rotation.y,
      THREE.MathUtils.lerp(-0.15, 0.12, eased),
      0.2
    );
    phoneMesh.rotation.z = THREE.MathUtils.lerp(
      phoneMesh.rotation.z,
      0.04 * eased,
      0.2
    );

    leftArm.rotation.x = THREE.MathUtils.lerp(
      leftArm.rotation.x,
      -0.42 * eased,
      0.14
    );
    leftArm.rotation.z = THREE.MathUtils.lerp(
      leftArm.rotation.z,
      0.1 * eased,
      0.14
    );
    leftForearm.rotation.x = THREE.MathUtils.lerp(
      leftForearm.rotation.x,
      THREE.MathUtils.lerp(-0.24, -0.78, eased),
      0.14
    );
  };

  const resetIdlePose = (lerpAlpha = 0.18) => {
    leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, lerpAlpha);
    rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, lerpAlpha);
    leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0, lerpAlpha);
    leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0.04, lerpAlpha);
    leftForearm.rotation.x = THREE.MathUtils.lerp(
      leftForearm.rotation.x,
      -0.24,
      lerpAlpha
    );
    rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -0.1, lerpAlpha);
    rightArm.rotation.y = THREE.MathUtils.lerp(rightArm.rotation.y, 0, lerpAlpha);
    rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, -0.05, lerpAlpha);
    rightForearm.rotation.x = THREE.MathUtils.lerp(
      rightForearm.rotation.x,
      -0.32,
      lerpAlpha
    );
    phoneMesh.rotation.x = THREE.MathUtils.lerp(
      phoneMesh.rotation.x,
      1.68,
      lerpAlpha
    );
    phoneMesh.rotation.y = THREE.MathUtils.lerp(
      phoneMesh.rotation.y,
      -0.15,
      lerpAlpha
    );
    phoneMesh.rotation.z = THREE.MathUtils.lerp(
      phoneMesh.rotation.z,
      0,
      lerpAlpha
    );
    body.position.y = THREE.MathUtils.lerp(body.position.y, 0, lerpAlpha);
    body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, 0, lerpAlpha);
    body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, 0, lerpAlpha);
    head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0, lerpAlpha);
    head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, 0, lerpAlpha);
  };

  let lastMode: PhoneScreenMode | null = null;
  let lastProgressStep = -1;
  let lastClass: TomatoDiseaseClass | null = null;

  const updatePhoneScreen = (
    mode: PhoneScreenMode,
    progress: number,
    stationClass: TomatoDiseaseClass = 'Healthy'
  ) => {
    const quantized = Math.round(progress * 24);
    if (
      mode === lastMode &&
      quantized === lastProgressStep &&
      stationClass === lastClass
    ) {
      return;
    }
    lastMode = mode;
    lastProgressStep = quantized;
    lastClass = stationClass;
    if (ctx) {
      drawPhoneCanvas(ctx, mode, progress, stationClass);
      screenTex.needsUpdate = true;
    }
  };

  const dispose = () => {
    phoneChassisGeo.dispose();
    camIslandGeo.dispose();
    screenTex.dispose();
  };

  return {
    root,
    body,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    leftForearm,
    rightArm,
    rightForearm,
    phoneMesh,
    phoneHitMeshes: [phoneBody, screenPlane],
    phoneCameraLens,
    scanCone,
    scanBeam,
    scanBrackets,
    applyWalkGait,
    applyScanRaisePose,
    resetIdlePose,
    updatePhoneScreen,
    dispose,
  };
}
