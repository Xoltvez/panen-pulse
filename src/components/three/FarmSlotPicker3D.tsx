import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AlertTriangle, MousePointerClick } from 'lucide-react';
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
import { buildDiorama, createLivingGardenWorld } from './farmDiorama';
import { createGardenWind } from './gardenWind';
import {
  BRANCH_NODES,
  DISEASED_CLASSES,
  DISEASE_VISUALS,
  FLOWER_OFFSETS,
  LEAF_NODES,
  STAGE_RANK,
  createDiseaseBadgeSpriteTexture,
  disposeGroupResources,
  type DiseasedClass,
} from './gardenPlantShared';
import {
  TOMATO_VARIETIES,
  getPlantPlacement,
  getPlotGridMetrics,
  predictPlantPhenology,
  type FarmPlotLayout,
} from '@/services/farmPlotStorage';
import { DISEASE_GUIDES } from '@/data/diseases';
import type { TomatoDiseaseClass } from '@/types/domain';
import { cn } from '@/lib/utils';

interface FarmSlotPicker3DProps {
  layout: FarmPlotLayout;
  selectedSlotIndex: number | null;
  onSelectSlot: (index: number | null) => void;
  previewDisease?: TomatoDiseaseClass;
}

function createSlotBadgeTexture(
  label: string,
  bgHex: string,
  textHex = '#FFFFFF'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(6, 6, 148, 52, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = textHex;
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 80, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function FarmSlotPicker3D({
  layout,
  selectedSlotIndex,
  onSelectSlot,
  previewDisease,
}: FarmSlotPicker3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [webglUnsupported, setWebglUnsupported] = useState(false);

  const selectedIdxRef = useRef<number | null>(selectedSlotIndex);
  selectedIdxRef.current = selectedSlotIndex;
  const hoveredIdxRef = useRef<number | null>(hoveredIndex);
  hoveredIdxRef.current = hoveredIndex;
  const onSelectRef = useRef(onSelectSlot);
  onSelectRef.current = onSelectSlot;
  const syncRingsRef = useRef<(() => void) | null>(null);

  const { bedCount, rowsPerBed, totalSlots } = useMemo(
    () => getPlotGridMetrics(layout.bedCount, layout.rowsPerBed),
    [layout.bedCount, layout.rowsPerBed]
  );

  const placements = useMemo(
    () =>
      Array.from({ length: totalSlots }, (_, idx) =>
        getPlantPlacement(idx, bedCount, rowsPerBed)
      ),
    [totalSlots, bedCount, rowsPerBed]
  );

  const hoveredPlacement =
    hoveredIndex !== null ? (placements[hoveredIndex] ?? null) : null;
  const hoveredSlot =
    hoveredIndex !== null ? (layout.slots[hoveredIndex] ?? null) : null;
  const selectedPlacement =
    selectedSlotIndex !== null ? (placements[selectedSlotIndex] ?? null) : null;

  const flyTargetRef = useRef<{ active: boolean; pos: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(0, 0.74, 0),
  });

  useEffect(() => {
    syncRingsRef.current?.();
    if (selectedSlotIndex !== null && placements[selectedSlotIndex]) {
      const p = placements[selectedSlotIndex]!;
      flyTargetRef.current.pos.set(
        p.x,
        layout.slots[selectedSlotIndex] ? 0.72 : 0.42,
        p.z
      );
      flyTargetRef.current.active = true;
    }
  }, [selectedSlotIndex, placements, layout.slots]);

  useEffect(() => {
    syncRingsRef.current?.();
  }, [hoveredIndex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnsupported(true);
      return;
    }

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isMobile ? 1.15 : 1.5)
    );
    renderer.setSize(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight),
      false
    );
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.appendChild(renderer.domElement);

    // Match Kebun Saya 3D sunlit atmosphere (sky dome + 34 cloud clusters + 360° trees + meadow)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd8f0fc);
    scene.fog = new THREE.Fog(0xd8f0fc, 48, 140);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.34;
    roomEnv.dispose();
    pmrem.dispose();

    const aspect =
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(48, aspect, 0.1, 280);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;

    // Exact Kebun Saya camera framing so sky, clouds, trees, and raised beds align identically
    const look = new THREE.Vector3(0, 0.74, 0);
    const dir = new THREE.Vector3(0.44, 0.24, 1.0).normalize();
    const right = new THREE.Vector3().crossVectors(camera.up, dir).normalize();
    const up = new THREE.Vector3().crossVectors(dir, right);
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const xMax = (bedCount - 1) * 1.2 + 1.85;
    const zMax = rowsPerBed * 0.46 + 1.35;
    let camDistance = 0;
    for (const x of [-xMax, xMax]) {
      for (const z of [-zMax, zMax]) {
        for (const y of [-0.2, 1.45]) {
          const corner = new THREE.Vector3(x, y, z).sub(look);
          const size = Math.max(
            Math.abs(corner.dot(right)) / aspect,
            Math.abs(corner.dot(up))
          );
          camDistance = Math.max(
            camDistance,
            corner.dot(dir) + (size / tangent) * 1.06
          );
        }
      }
    }
    camera.position
      .copy(dir)
      .multiplyScalar(camDistance * (aspect > 1.25 ? 0.92 : 1.0))
      .add(look);
    controls.target.copy(look);
    controls.update();

    const hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x5c8742, 1.38);
    scene.add(hemiLight);

    const bedLength = Math.max(1.8, rowsPerBed * 0.92 + 0.55);
    const bedWidth = 1.48;
    const bedPitch = 2.4;
    const shadowExtent = Math.max(8, bedCount * 1.9, bedLength * 1.15);

    const sunLight = new THREE.DirectionalLight(0xfff6e2, 2.08);
    sunLight.position.set(8, 15, -13);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 48;
    sunLight.shadow.camera.left = -shadowExtent;
    sunLight.shadow.camera.right = shadowExtent;
    sunLight.shadow.camera.top = shadowExtent;
    sunLight.shadow.camera.bottom = -shadowExtent;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.018;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xdff0ff, 0.72);
    fillLight.position.set(-7, 7, 10);
    scene.add(fillLight);

    // Living 360° highland garden world (identical to Kebun Saya)
    const livingWorld = createLivingGardenWorld();
    scene.add(livingWorld.group);

    const woodTex = createWoodGrainTexture();
    const soilTex = createSoilTexture();
    const leafletTex = createTomatoLeafletTexture();
    const sharedTextures = new Set<THREE.Texture>([
      woodTex,
      soilTex,
      leafletTex,
      livingWorld.shared.barkTex,
      livingWorld.shared.canopyTex,
    ]);

    const diseaseSpriteMats = Object.fromEntries(
      DISEASED_CLASSES.map((cls) => [
        cls,
        new THREE.SpriteMaterial({
          map: createDiseaseBadgeSpriteTexture(cls),
          transparent: true,
          depthTest: true,
          depthWrite: false,
        }),
      ])
    ) as Record<DiseasedClass, THREE.SpriteMaterial>;

    const wind = createGardenWind();
    const plotGroup = new THREE.Group();
    scene.add(plotGroup);

    // Identical Kebun Saya diorama (warm timber courtyard, walkways, beds, props)
    buildDiorama(plotGroup, bedCount, bedLength, livingWorld.shared);

    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      bumpMap: woodTex,
      bumpScale: 0.014,
      color: 0xfedcb2,
      roughness: 0.8,
    });
    const soilMat = new THREE.MeshStandardMaterial({
      map: soilTex,
      bumpMap: soilTex,
      bumpScale: 0.02,
      roughness: 0.95,
    });
    const holeSoilMat = new THREE.MeshStandardMaterial({
      color: 0x22160f,
      roughness: 0.98,
    });
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0x222a26,
      roughness: 0.4,
      metalness: 0.25,
    });

    for (let b = 0; b < bedCount; b++) {
      const bx = (b - (bedCount - 1) / 2) * bedPitch;

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(bedWidth, 0.28, bedLength),
        woodMat
      );
      frame.position.set(bx, 0.14, 0);
      frame.castShadow = true;
      frame.receiveShadow = true;
      plotGroup.add(frame);

      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(bedWidth - 0.14, 0.04, bedLength - 0.14),
        soilMat
      );
      soil.position.set(bx, 0.285, 0);
      soil.receiveShadow = true;
      plotGroup.add(soil);

      [-0.42, 0.42].forEach((colX) => {
        const drip = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.014, bedLength - 0.2, 6),
          pipeMat
        );
        drip.rotation.x = Math.PI / 2;
        drip.position.set(bx + colX, 0.312, 0);
        plotGroup.add(drip);
      });
    }

    // Instanced botanical tomato plants matching Kebun Saya 1-to-1
    const holeInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.14, 0.15, 0.024, 14),
      holeSoilMat,
      totalSlots
    );

    const stakeInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.016, 0.02, 1.32, 6),
      new THREE.MeshStandardMaterial({ color: 0xb59663, roughness: 0.8 }),
      totalSlots
    );

    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x2e753d,
      roughness: 0.65,
    });
    const stemInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.018, 0.026, 1.12, 7),
      stemMat,
      totalSlots
    );
    stemInst.castShadow = true;

    const branchInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.007, 0.012, 0.24, 6),
      stemMat,
      totalSlots * 4
    );
    branchInst.castShadow = true;

    const leafMat = new THREE.MeshStandardMaterial({
      map: leafletTex,
      alphaTest: 0.42,
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const leafInst = new THREE.InstancedMesh(
      createCurvedTomatoLeafGeometry(0.39, 0.245),
      leafMat,
      totalSlots * 18
    );
    leafInst.castShadow = true;

    const vineMat = new THREE.MeshStandardMaterial({
      color: 0x2c6e38,
      roughness: 0.56,
    });
    const trussStemInst = new THREE.InstancedMesh(
      createTomatoTrussStemGeometry(),
      vineMat,
      totalSlots * 2
    );
    const calyxInst = new THREE.InstancedMesh(
      createTomatoCalyxGeometry(),
      vineMat,
      totalSlots * 6
    );
    const flowerInst = new THREE.InstancedMesh(
      createTomatoFlowerGeometry(),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0x4d3c00,
        roughness: 0.38,
      }),
      totalSlots * 5
    );
    const tomatoInst = new THREE.InstancedMesh(
      createTomatoFruitGeometry(),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.18,
        metalness: 0.06,
      }),
      totalSlots * 6
    );
    tomatoInst.castShadow = true;

    const ringInst = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.268, 0.305, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
      }),
      totalSlots
    );

    const hitInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1, 1, 1, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
      totalSlots
    );

    const alertSprites: THREE.Sprite[] = [];
    const dummy = new THREE.Object3D();
    const colorTmp = new THREE.Color();

    for (let i = 0; i < totalSlots; i++) {
      const p = placements[i]!;
      const slot = layout.slots[i];

      dummy.position.set(p.x, 0.302, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      holeInst.setMatrixAt(i, dummy.matrix);

      colorTmp.setHex(0xffffff);
      for (let l = 0; l < 18; l++) leafInst.setColorAt(i * 18 + l, colorTmp);
      for (let t = 0; t < 6; t++) tomatoInst.setColorAt(i * 6 + t, colorTmp);

      if (!slot) {
        dummy.position.set(p.x, 0, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        stakeInst.setMatrixAt(i, dummy.matrix);
        stemInst.setMatrixAt(i, dummy.matrix);
        for (let b = 0; b < 4; b++) branchInst.setMatrixAt(i * 4 + b, dummy.matrix);
        for (let l = 0; l < 18; l++) leafInst.setMatrixAt(i * 18 + l, dummy.matrix);
        for (let tr = 0; tr < 2; tr++) trussStemInst.setMatrixAt(i * 2 + tr, dummy.matrix);
        for (let f = 0; f < 5; f++) flowerInst.setMatrixAt(i * 5 + f, dummy.matrix);
        for (let t = 0; t < 6; t++) {
          tomatoInst.setMatrixAt(i * 6 + t, dummy.matrix);
          calyxInst.setMatrixAt(i * 6 + t, dummy.matrix);
        }

        dummy.position.set(p.x, 0.315, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.32, 0.08, 0.32);
        dummy.updateMatrix();
        hitInst.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const pred = predictPlantPhenology(slot);
      const stageRank = STAGE_RANK[pred.stage];
      const vis = DISEASE_VISUALS[slot.disease];
      const plantYaw = (i * 1.97) % (Math.PI * 2);

      const hitSpec: [number, number, number] =
        pred.stage === 'seedling'
          ? [0.28, 0.44, 0.5]
          : pred.stage === 'vegetative'
            ? [0.32, 0.8, 0.68]
            : [0.34, 1.12, 0.84];
      dummy.position.set(p.x, hitSpec[2], p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(hitSpec[0], hitSpec[1], hitSpec[0]);
      dummy.updateMatrix();
      hitInst.setMatrixAt(i, dummy.matrix);

      const stakeScaleY = pred.stage === 'seedling' ? 0.55 : 1.0;
      const stemScaleY =
        pred.stage === 'seedling'
          ? 0.28
          : pred.stage === 'vegetative'
            ? 0.64
            : pred.stage === 'flowering'
              ? 0.88
              : 1.0;

      dummy.position.set(p.x - 0.045, 0.3 + 0.66 * stakeScaleY, p.z - 0.04);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, stakeScaleY, 1);
      dummy.updateMatrix();
      stakeInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, 0.3 + 0.56 * stemScaleY, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, stemScaleY, 1);
      dummy.updateMatrix();
      stemInst.setMatrixAt(i, dummy.matrix);

      BRANCH_NODES.forEach(([by, bYaw, bPitch, minRank], bIdx) => {
        const slotIdx = i * 4 + bIdx;
        if (stageRank < minRank) {
          dummy.position.set(p.x, 0.3, p.z);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          branchInst.setMatrixAt(slotIdx, dummy.matrix);
          return;
        }
        const yaw = plantYaw + bYaw;
        const sc = stageRank === minRank ? 0.8 : 1.0;
        dummy.position.set(
          p.x + Math.cos(yaw) * 0.1 * sc,
          0.3 + by,
          p.z - Math.sin(yaw) * 0.1 * sc
        );
        dummy.rotation.set(0, yaw, -Math.PI / 2 + bPitch);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        branchInst.setMatrixAt(slotIdx, dummy.matrix);
      });

      LEAF_NODES.forEach(([ly, lYaw, lPitch, lRoll, lScale, minRank], lIdx) => {
        const slotIdx = i * 18 + lIdx;
        if (stageRank < minRank) {
          dummy.position.set(p.x, 0.3, p.z);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          leafInst.setMatrixAt(slotIdx, dummy.matrix);
          return;
        }
        const yaw = plantYaw + lYaw;
        const stageBoost =
          stageRank >= 3 ? 1.06 : stageRank === 2 ? 0.98 : 0.92;
        const leafColorHex =
          pred.stage === 'seedling'
            ? vis.seedlingHex
            : ly >= 0.65
              ? vis.foliageTopHex
              : vis.foliageHex;
        colorTmp.setHex(leafColorHex);
        colorTmp.offsetHSL(
          ((lIdx % 3) - 1) * 0.008,
          0,
          ((lIdx % 4) - 1.5) * 0.025
        );
        leafInst.setColorAt(slotIdx, colorTmp);

        dummy.position.set(
          p.x + Math.cos(yaw) * 0.02,
          0.3 + ly,
          p.z - Math.sin(yaw) * 0.02
        );
        dummy.rotation.set(lRoll + 1.01, yaw, lPitch, 'YZX');
        dummy.scale.setScalar(lScale * stageBoost);
        dummy.updateMatrix();
        leafInst.setMatrixAt(slotIdx, dummy.matrix);
      });

      const showFlowers =
        pred.stage === 'flowering' || pred.stage === 'fruiting';
      FLOWER_OFFSETS.forEach(([fx, fy, fz], fIdx) => {
        const rx = fx * Math.cos(plantYaw) + fz * Math.sin(plantYaw);
        const rz = -fx * Math.sin(plantYaw) + fz * Math.cos(plantYaw);
        dummy.position.set(p.x + rx, fy, p.z + rz);
        dummy.rotation.set(0.32, plantYaw + fIdx * 1.25, 0.24);
        dummy.scale.setScalar(showFlowers ? 1.0 : 0.0001);
        dummy.updateMatrix();
        flowerInst.setMatrixAt(i * 5 + fIdx, dummy.matrix);
      });

      const showFruits = pred.stage === 'fruiting' || pred.stage === 'harvest';
      const trussConfigs: ReadonlyArray<readonly [number, number]> = [
        [0.72, plantYaw + 0.5],
        [0.95, plantYaw + 3.55],
      ];
      const fruitScaleBase = pred.stage === 'fruiting' ? 1.22 : 1.62;

      trussConfigs.forEach(([trY, trYaw], trIdx) => {
        const trussSlot = i * 2 + trIdx;
        if (!showFruits) {
          dummy.position.set(p.x, 0.3, p.z);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          trussStemInst.setMatrixAt(trussSlot, dummy.matrix);
          for (let f = 0; f < 3; f++) {
            const fSlot = i * 6 + trIdx * 3 + f;
            tomatoInst.setMatrixAt(fSlot, dummy.matrix);
            calyxInst.setMatrixAt(fSlot, dummy.matrix);
          }
          return;
        }

        dummy.position.set(p.x, trY, p.z);
        dummy.rotation.set(0, trYaw, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        trussStemInst.setMatrixAt(trussSlot, dummy.matrix);

        const cosY = Math.cos(trYaw);
        const sinY = Math.sin(trYaw);

        TRUSS_FRUIT_LOCAL_OFFSETS.forEach(([lx, ly, lz, relScale], fIdx) => {
          const fSlot = i * 6 + trIdx * 3 + fIdx;
          const sc = fruitScaleBase * relScale;
          const wx = p.x + lx * cosY + lz * sinY;
          const wy = trY + ly;
          const wz = p.z - lx * sinY + lz * cosY;

          if (pred.stage === 'harvest') {
            colorTmp.setHex(
              slot.disease === 'Healthy' && fIdx === 2
                ? 0xe86a24
                : vis.ripeFruitHex
            );
          } else {
            colorTmp.setHex(
              slot.disease === 'Healthy' && fIdx === 0
                ? 0x9bd14b
                : vis.youngFruitHex
            );
          }
          tomatoInst.setColorAt(fSlot, colorTmp);

          dummy.position.set(wx, wy, wz);
          dummy.rotation.set(0.06, trYaw + fIdx * 0.9, -0.05);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          tomatoInst.setMatrixAt(fSlot, dummy.matrix);

          dummy.position.set(wx, wy + 0.042 * sc, wz);
          dummy.rotation.set(0, trYaw + fIdx * 0.7, 0);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          calyxInst.setMatrixAt(fSlot, dummy.matrix);
        });
      });

      if (slot.disease !== 'Healthy') {
        const sprite = new THREE.Sprite(diseaseSpriteMats[slot.disease]);
        sprite.position.set(p.x, 1.54, p.z);
        sprite.scale.set(0.32, 0.32, 1);
        sprite.userData = { baseY: 1.54, phase: i * 0.8 };
        plotGroup.add(sprite);
        alertSprites.push(sprite);
      }
    }

    const syncRingHighlight = () => {
      const sel = selectedIdxRef.current;
      const hov = hoveredIdxRef.current;
      for (let i = 0; i < totalSlots; i++) {
        const p = placements[i]!;
        const slot = layout.slots[i];
        const isSelected = i === sel;
        const isHovered = i === hov && !isSelected;

        if (!slot) {
          colorTmp.setHex(
            isSelected ? 0xb8e986 : isHovered ? 0xeaffb7 : 0xa38f78
          );
          dummy.scale.setScalar(isSelected ? 1.24 : isHovered ? 1.14 : 0.92);
        } else {
          const vis = DISEASE_VISUALS[slot.disease];
          colorTmp.setHex(
            isSelected ? 0xd1ff54 : isHovered ? 0xebffb3 : vis.ringHex
          );
          dummy.scale.setScalar(isSelected ? 1.28 : isHovered ? 1.14 : 1.0);
        }
        ringInst.setColorAt(i, colorTmp);
        dummy.position.set(p.x, 0.308, p.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        ringInst.setMatrixAt(i, dummy.matrix);
      }
      ringInst.instanceMatrix.needsUpdate = true;
      if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;
    };
    syncRingsRef.current = syncRingHighlight;
    syncRingHighlight();

    holeInst.instanceMatrix.needsUpdate = true;
    stakeInst.instanceMatrix.needsUpdate = true;
    stemInst.instanceMatrix.needsUpdate = true;
    branchInst.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    trussStemInst.instanceMatrix.needsUpdate = true;
    calyxInst.instanceMatrix.needsUpdate = true;
    flowerInst.instanceMatrix.needsUpdate = true;
    tomatoInst.instanceMatrix.needsUpdate = true;
    hitInst.instanceMatrix.needsUpdate = true;
    hitInst.computeBoundingSphere();
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    if (tomatoInst.instanceColor) tomatoInst.instanceColor.needsUpdate = true;

    plotGroup.add(
      holeInst,
      stakeInst,
      stemInst,
      branchInst,
      leafInst,
      trussStemInst,
      calyxInst,
      flowerInst,
      tomatoInst,
      ringInst,
      hitInst
    );

    for (const mesh of [
      stemInst,
      branchInst,
      trussStemInst,
      calyxInst,
      flowerInst,
      tomatoInst,
    ]) {
      wind.attach(mesh);
    }
    wind.attach(leafInst, 0.009);

    // Selected slot floating pin beacon & label
    const selectedBeacon = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.22, 16),
      new THREE.MeshStandardMaterial({
        color: 0xb8e986,
        emissive: 0x1d9a5c,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      })
    );
    selectedBeacon.rotation.x = Math.PI;
    selectedBeacon.visible = false;
    plotGroup.add(selectedBeacon);

    const selectedLabelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, depthTest: false })
    );
    selectedLabelSprite.scale.set(0.76, 0.31, 1);
    selectedLabelSprite.visible = false;
    plotGroup.add(selectedLabelSprite);

    let lastLabelSlot: number | null = null;
    const syncSelectedBadgeTexture = (idx: number | null) => {
      if (idx === lastLabelSlot) return;
      lastLabelSlot = idx;
      const mat = selectedLabelSprite.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      if (idx === null || !placements[idx]) {
        mat.map = null;
        selectedLabelSprite.visible = false;
        return;
      }
      mat.map = createSlotBadgeTexture(placements[idx]!.label, '#174C38');
      mat.needsUpdate = true;
      selectedLabelSprite.visible = true;
    };

    // Pointer raycasting (distinguishing click vs orbit drag)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const pickSlotAtEvent = (e: PointerEvent): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(hitInst, false);
      const idx = hits[0]?.instanceId;
      return typeof idx === 'number' && idx >= 0 && idx < totalSlots
        ? idx
        : null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const idx = pickSlotAtEvent(e);
      if (idx !== hoveredIdxRef.current) {
        hoveredIdxRef.current = idx;
        setHoveredIndex(idx);
      }
    };

    const onPointerLeave = () => {
      if (hoveredIdxRef.current !== null) {
        hoveredIdxRef.current = null;
        setHoveredIndex(null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 8) return;
      const idx = pickSlotAtEvent(e);
      if (idx === null) return;
      onSelectRef.current(selectedIdxRef.current === idx ? null : idx);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;
    let running = false;
    let inViewport = true;

    const renderLoop = () => {
      if (!running) return;
      rafId = requestAnimationFrame(renderLoop);
      const elapsed = clock.elapsedTime;
      clock.getDelta();

      livingWorld.update(elapsed);
      wind.time.value = elapsed;

      const sel = selectedIdxRef.current;
      syncSelectedBadgeTexture(sel);
      if (sel !== null && placements[sel]) {
        const sp = placements[sel]!;
        const hasPlant = Boolean(layout.slots[sel]);
        const bounceBase = hasPlant ? 1.66 : 0.72;
        const bounceY = bounceBase + Math.sin(elapsed * 4) * 0.06;
        selectedBeacon.position.set(sp.x, bounceY, sp.z);
        selectedBeacon.rotation.y = elapsed * 2.2;
        selectedBeacon.visible = true;

        selectedLabelSprite.position.set(sp.x, bounceY + 0.3, sp.z);
        selectedLabelSprite.visible = true;
      } else {
        selectedBeacon.visible = false;
        selectedLabelSprite.visible = false;
      }

      for (const sprite of alertSprites) {
        const { baseY, phase } = sprite.userData as {
          baseY: number;
          phase: number;
        };
        sprite.position.y = baseY + Math.sin(elapsed * 2.6 + phase) * 0.035;
      }

      if (flyTargetRef.current.active) {
        controls.target.lerp(flyTargetRef.current.pos, 0.14);
        if (controls.target.distanceTo(flyTargetRef.current.pos) < 0.03) {
          flyTargetRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    const syncLoop = () => {
      const shouldRun = inViewport && !document.hidden;
      if (shouldRun && !running) {
        running = true;
        clock.getDelta();
        rafId = requestAnimationFrame(renderLoop);
      } else if (!shouldRun && running) {
        running = false;
        cancelAnimationFrame(rafId);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
        syncLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const onVisibility = () => syncLoop();
    document.addEventListener('visibilitychange', onVisibility);
    syncLoop();

    return () => {
      syncRingsRef.current = null;
      running = false;
      cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      const selMat = selectedLabelSprite.material as THREE.SpriteMaterial;
      selMat.map?.dispose();
      selMat.dispose();
      Object.values(diseaseSpriteMats).forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      disposeGroupResources(plotGroup, sharedTextures);
      stemMat.dispose();
      vineMat.dispose();
      leafMat.dispose();
      livingWorld.dispose();
      woodTex.dispose();
      soilTex.dispose();
      leafletTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [bedCount, rowsPerBed, totalSlots, placements, layout]);

  if (webglUnsupported) {
    return (
      <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-[#DCE3D9] bg-[#F7F9F6] p-4 text-center">
        <AlertTriangle className="h-5 w-5 text-[#D99A35]" />
        <p className="mt-1.5 text-xs font-semibold text-[#18231D]">
          Browser tidak mendukung tampilan 3D
        </p>
        <p className="mt-0.5 text-[11px] text-[#718078]">
          Gunakan mode Daftar di pojok kanan atas untuk memilih petak tanaman.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[270px] sm:h-[310px] w-full overflow-hidden rounded-xl border border-[#DCE3D9] bg-[#D8F0FC]">
      <div
        ref={mountRef}
        aria-label="Pemilih posisi tanaman kebun 3D"
        className={cn(
          'h-full w-full',
          hoveredIndex !== null
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
        )}
      />

      {/* Top Floating Hover / Selection Pill */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/80 bg-white/92 px-2.5 py-1 text-[11px] font-medium text-[#18231D] shadow-xs backdrop-blur-sm">
          <MousePointerClick className="h-3.5 w-3.5 shrink-0 text-[#1D9A5C]" />
          {hoveredPlacement ? (
            hoveredSlot ? (
              <span className="truncate">
                <strong>{hoveredPlacement.label}</strong> ·{' '}
                {TOMATO_VARIETIES[hoveredSlot.variety].name} ·{' '}
                {DISEASE_GUIDES[hoveredSlot.disease].indonesianName.split(' (')[0]}
              </span>
            ) : (
              <span className="truncate">
                <strong>{hoveredPlacement.label}</strong> · Lubang Kosong (Klik
                untuk pilih)
              </span>
            )
          ) : selectedPlacement ? (
            <span className="truncate">
              Dipilih: <strong>{selectedPlacement.label}</strong>
              {previewDisease
                ? ` · Akan ditandai ${DISEASE_GUIDES[previewDisease].indonesianName.split(' (')[0]}`
                : ''}
            </span>
          ) : (
            <span className="truncate">
              Putar kebun 3D lalu klik tanaman / petak yang dipindai
            </span>
          )}
        </div>
      </div>

      {/* Bottom Subtle Legend */}
      <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/88 px-2.5 py-1 text-[10px] font-medium text-[#5E6D64] backdrop-blur-sm">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#1D9A5C]" />
            Sehat
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#DC2626]" />
            Bergejala
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#A38F78]" />
            Kosong
          </span>
        </div>
      </div>
    </div>
  );
}
