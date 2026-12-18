import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AlertTriangle, MousePointerClick } from 'lucide-react';
import {
  buildOuterFarmBackdrop,
  buildPlantingTent,
  createCurvedTomatoLeafGeometry,
  createTomatoCalyxGeometry,
  createTomatoFlowerGeometry,
  createTomatoFruitGeometry,
} from './buildFarmPlotEnvironment';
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

const DISEASE_FOLIAGE_HEX: Record<TomatoDiseaseClass, number> = {
  Healthy: 0x2f8a48,
  'Early Blight': 0x7b8036,
  'Late Blight': 0x566446,
  'Bacterial Spot': 0x697c3e,
  'Leaf Mold': 0x6f8735,
  'Target Spot': 0x8c7738,
};

function createBedSignTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 200;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(23, 76, 56, 0.92)';
    ctx.beginPath();
    ctx.roundRect(6, 6, 188, 60, 30);
    ctx.fill();
    ctx.strokeStyle = 'rgba(184, 233, 134, 0.9)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 100, 37);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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

function disposePlotTree(
  root: THREE.Object3D,
  sharedTextures: Set<THREE.Texture>
) {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const rawMat = (mesh as { material?: THREE.Material | THREE.Material[] })
      .material;
    const mats = Array.isArray(rawMat) ? rawMat : rawMat ? [rawMat] : [];
    for (const m of mats) {
      if (disposedMats.has(m)) continue;
      disposedMats.add(m);
      const map = (m as { map?: THREE.Texture | null }).map;
      if (map && !sharedTextures.has(map)) {
        map.dispose();
      }
      const bumpMap = (m as { bumpMap?: THREE.Texture | null }).bumpMap;
      if (bumpMap && !sharedTextures.has(bumpMap)) {
        bumpMap.dispose();
      }
      m.dispose();
    }
  });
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
    hoveredIndex !== null ? placements[hoveredIndex] ?? null : null;
  const hoveredSlot =
    hoveredIndex !== null ? layout.slots[hoveredIndex] ?? null : null;
  const selectedPlacement =
    selectedSlotIndex !== null ? placements[selectedSlotIndex] ?? null : null;

  const flyTargetRef = useRef<{ active: boolean; pos: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(0, 0.55, 0),
  });

  useEffect(() => {
    if (selectedSlotIndex !== null && placements[selectedSlotIndex]) {
      const p = placements[selectedSlotIndex]!;
      flyTargetRef.current.pos.set(p.x, 0.6, p.z);
      flyTargetRef.current.active = true;
    }
  }, [selectedSlotIndex, placements]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'default',
      });
    } catch {
      setWebglUnsupported(true);
      return;
    }

    const isMobile = window.innerWidth < 768;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2)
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
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd8ead6);
    scene.fog = new THREE.Fog(0xd8ead6, 34, 80);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.36;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      44,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      130
    );

    const span = Math.max(bedCount * 2.4, rowsPerBed * 0.92, 4.4);
    const camDist = span * 0.92 + 2.6;
    camera.position.set(camDist * 0.62, camDist * 0.34 + 1.1, camDist * 0.78);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.4;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.target.set(0, 0.72, 0);
    controls.update();

    const hemi = new THREE.HemisphereLight(0xf3faf5, 0x4f6d44, 1.1);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff4de, 1.5);
    sun.position.set(9, 15, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 42;
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // Rich highland farm environment (meadow, rolling hills, wooden fences, trees, water tank, clouds)
    const outerBackdrop = buildOuterFarmBackdrop();
    scene.add(outerBackdrop.group);

    const sharedTextures = new Set<THREE.Texture>([
      outerBackdrop.woodTex,
      outerBackdrop.soilTex,
      outerBackdrop.weedmatTex,
      outerBackdrop.leafletTex,
    ]);

    const plotGroup = new THREE.Group();
    scene.add(plotGroup);

    // Dynamic greenhouse planting tent sized to the user's bedengan layout
    buildPlantingTent(plotGroup, bedCount, rowsPerBed, {
      weedmatTex: outerBackdrop.weedmatTex,
    });

    const woodMat = new THREE.MeshStandardMaterial({
      map: outerBackdrop.woodTex,
      bumpMap: outerBackdrop.woodTex,
      bumpScale: 0.014,
      color: 0x9b7954,
      roughness: 0.8,
    });
    const soilMat = new THREE.MeshStandardMaterial({
      map: outerBackdrop.soilTex,
      bumpMap: outerBackdrop.soilTex,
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
    const stakeMat = new THREE.MeshStandardMaterial({
      color: 0xb79964,
      roughness: 0.85,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x357a3a,
      roughness: 0.72,
    });
    const calyxMat = new THREE.MeshStandardMaterial({
      color: 0x2f6d31,
      roughness: 0.7,
    });
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.18,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });

    const bedW = 1.48;
    const bedH = 0.28;
    const bedL = Math.max(1.8, rowsPerBed * 0.92 + 0.55);
    const bedPitch = 2.4;

    for (let b = 0; b < bedCount; b++) {
      const bx = (b - (bedCount - 1) / 2) * bedPitch;

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(bedW, bedH, bedL),
        woodMat
      );
      frame.position.set(bx, bedH / 2, 0);
      frame.castShadow = true;
      frame.receiveShadow = true;
      plotGroup.add(frame);

      const soilTop = new THREE.Mesh(
        new THREE.BoxGeometry(bedW - 0.1, 0.04, bedL - 0.1),
        soilMat
      );
      soilTop.position.set(bx, bedH + 0.005, 0);
      soilTop.receiveShadow = true;
      plotGroup.add(soilTop);

      // Drip irrigation line down center of each raised bed
      const dripPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, bedL - 0.16, 8),
        pipeMat
      );
      dripPipe.rotation.x = Math.PI / 2;
      dripPipe.position.set(bx, bedH + 0.036, 0);
      plotGroup.add(dripPipe);

      const signSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createBedSignTexture(`Bedengan ${b + 1}`),
          transparent: true,
          depthTest: false,
        })
      );
      signSprite.position.set(bx, 0.56, bedL / 2 + 0.42);
      signSprite.scale.set(0.95, 0.34, 1);
      plotGroup.add(signSprite);
    }

    const leafGeo = createCurvedTomatoLeafGeometry();
    const fruitGeo = createTomatoFruitGeometry();
    const calyxGeo = createTomatoCalyxGeometry();
    const flowerGeo = createTomatoFlowerGeometry();
    const holeGeo = new THREE.CylinderGeometry(0.165, 0.165, 0.025, 20);
    const emptyRingGeo = new THREE.RingGeometry(0.17, 0.215, 24);
    const stakeGeo = new THREE.CylinderGeometry(0.018, 0.022, 1.12, 8);
    const stemGeo = new THREE.CylinderGeometry(0.024, 0.034, 0.72, 8);
    const hitGeo = new THREE.CylinderGeometry(0.36, 0.36, 1.4, 12);

    const emptyRingMat = new THREE.MeshBasicMaterial({
      color: 0xd9ccb8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitInst = new THREE.InstancedMesh(hitGeo, hitMat, totalSlots);

    const dummy = new THREE.Object3D();
    const diseasePins: THREE.Sprite[] = [];

    for (let i = 0; i < totalSlots; i++) {
      const p = placements[i]!;
      const slot = layout.slots[i];

      // Clickable hit collider
      dummy.position.set(p.x, bedH + 0.65, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      hitInst.setMatrixAt(i, dummy.matrix);

      // Soil hole
      const hole = new THREE.Mesh(holeGeo, holeSoilMat);
      hole.position.set(p.x, bedH + 0.024, p.z);
      hole.receiveShadow = true;
      plotGroup.add(hole);

      if (!slot) {
        const ring = new THREE.Mesh(emptyRingGeo, emptyRingMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(p.x, bedH + 0.042, p.z);
        plotGroup.add(ring);
        continue;
      }

      const phenology = predictPlantPhenology(slot);
      const heightFactor =
        phenology.stage === 'seedling'
          ? 0.48
          : phenology.stage === 'vegetative'
            ? 0.76
            : 1.05;

      // Bamboo stake
      const stake = new THREE.Mesh(stakeGeo, stakeMat);
      stake.position.set(p.x - 0.07, bedH + 0.56, p.z - 0.05);
      stake.castShadow = true;
      plotGroup.add(stake);

      // Main stem
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.scale.set(1, heightFactor, 1);
      stem.position.set(p.x, bedH + 0.36 * heightFactor, p.z);
      stem.castShadow = true;
      plotGroup.add(stem);

      // Realistic veined compound tomato leaves
      const leafMat = new THREE.MeshStandardMaterial({
        map: outerBackdrop.leafletTex,
        color: DISEASE_FOLIAGE_HEX[slot.disease] ?? 0x2f8a48,
        roughness: 0.58,
        side: THREE.DoubleSide,
      });
      const leafTiers = phenology.stage === 'seedling' ? 5 : 9;
      for (let l = 0; l < leafTiers; l++) {
        const angle = (l / leafTiers) * Math.PI * 2 + i * 0.75;
        const tierY = bedH + (0.16 + (l / leafTiers) * 0.58) * heightFactor;
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.set(p.x, tierY, p.z);
        leaf.rotation.set(0.3 + (l % 2) * 0.12, angle, 0.12);
        const s = (0.4 + (l % 3) * 0.09) * Math.max(0.68, heightFactor);
        leaf.scale.set(s, s, s);
        leaf.castShadow = true;
        plotGroup.add(leaf);
      }

      // Flowers when flowering or fruiting
      if (
        phenology.stage === 'flowering' ||
        phenology.stage === 'fruiting'
      ) {
        for (let fl = 0; fl < 3; fl++) {
          const fa = fl * 2.1 + i * 0.9;
          const flower = new THREE.Mesh(flowerGeo, flowerMat);
          flower.position.set(
            p.x + Math.cos(fa) * 0.14,
            bedH + (0.48 + fl * 0.08) * heightFactor,
            p.z + Math.sin(fa) * 0.14
          );
          flower.scale.setScalar(0.55);
          plotGroup.add(flower);
        }
      }

      // Fruit trusses when fruiting or harvest
      if (phenology.stage === 'fruiting' || phenology.stage === 'harvest') {
        const fruitMat = new THREE.MeshStandardMaterial({
          color: phenology.stage === 'harvest' ? 0xd93829 : 0x7bc244,
          roughness: 0.26,
          metalness: 0.04,
        });
        for (let f = 0; f < 4; f++) {
          const fa = f * 1.58 + i;
          const fx = p.x + Math.cos(fa) * 0.15;
          const fy = bedH + 0.32 + f * 0.085;
          const fz = p.z + Math.sin(fa) * 0.15;

          const fruit = new THREE.Mesh(fruitGeo, fruitMat);
          fruit.position.set(fx, fy, fz);
          fruit.scale.setScalar(0.062);
          fruit.castShadow = true;
          plotGroup.add(fruit);

          const calyx = new THREE.Mesh(calyxGeo, calyxMat);
          calyx.position.set(fx, fy + 0.055, fz);
          calyx.scale.setScalar(0.55);
          plotGroup.add(calyx);
        }
      }

      // Floating alert badge if currently diseased
      if (slot.disease !== 'Healthy') {
        const pin = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: createSlotBadgeTexture('!', '#DC2626'),
            transparent: true,
            depthTest: false,
          })
        );
        pin.position.set(p.x, bedH + 1.15, p.z);
        pin.scale.set(0.36, 0.17, 1);
        pin.userData = { baseY: bedH + 1.15, phase: i * 0.8 };
        plotGroup.add(pin);
        diseasePins.push(pin);
      }
    }

    hitInst.instanceMatrix.needsUpdate = true;
    plotGroup.add(hitInst);

    // Interactive Hover Ring
    const hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.31, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      })
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.visible = false;
    plotGroup.add(hoverRing);

    // Interactive Selected Ring + Floating Pin Beacon + Label
    const selectedRing = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.35, 36),
      new THREE.MeshBasicMaterial({
        color: 0x1d9a5c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.96,
      })
    );
    selectedRing.rotation.x = -Math.PI / 2;
    selectedRing.visible = false;
    plotGroup.add(selectedRing);

    const selectedBeacon = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.24, 16),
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

    // Pointer raycasting (distinguishing tap vs orbit drag)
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

      outerBackdrop.updateAtmosphere(elapsed);

      const hov = hoveredIdxRef.current;
      if (hov !== null && placements[hov]) {
        const hp = placements[hov]!;
        hoverRing.position.set(hp.x, bedH + 0.048, hp.z);
        hoverRing.visible = true;
      } else {
        hoverRing.visible = false;
      }

      const sel = selectedIdxRef.current;
      syncSelectedBadgeTexture(sel);
      if (sel !== null && placements[sel]) {
        const sp = placements[sel]!;
        selectedRing.position.set(sp.x, bedH + 0.052, sp.z);
        selectedRing.scale.setScalar(1.0 + Math.sin(elapsed * 4.5) * 0.08);
        selectedRing.visible = true;

        const bounceY = bedH + 1.24 + Math.sin(elapsed * 4) * 0.07;
        selectedBeacon.position.set(sp.x, bounceY, sp.z);
        selectedBeacon.rotation.y = elapsed * 2.2;
        selectedBeacon.visible = true;

        selectedLabelSprite.position.set(sp.x, bounceY + 0.3, sp.z);
        selectedLabelSprite.visible = true;
      } else {
        selectedRing.visible = false;
        selectedBeacon.visible = false;
        selectedLabelSprite.visible = false;
      }

      for (const pin of diseasePins) {
        const { baseY, phase } = pin.userData as {
          baseY: number;
          phase: number;
        };
        pin.position.y = baseY + Math.sin(elapsed * 3 + phase) * 0.04;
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
      disposePlotTree(plotGroup, sharedTextures);
      outerBackdrop.dispose();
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
    <div className="relative h-[270px] sm:h-[310px] w-full overflow-hidden rounded-xl border border-[#DCE3D9] bg-[#D8EAD6]">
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
            <span className="h-2 w-2 rounded-full bg-[#269B68]" />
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
