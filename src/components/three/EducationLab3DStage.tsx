import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AlertTriangle } from 'lucide-react';
import { createCurvedTomatoLeafGeometry } from './buildFarmPlotEnvironment';
import {
  buildAirflowStreams,
  buildDetailedTomatoPlant,
  buildDripAndSplashRig,
  buildSmartphoneScannerProp,
  buildSoilBed,
  createSharedBotanicalAssets,
  createSymptomLeafTexture,
  createThreeStage,
} from './education3dShared';
import type { TomatoDiseaseClass } from '@/types/domain';

function WebGLFallback() {
  return (
    <div className="flex h-48 sm:h-52 flex-col items-center justify-center rounded-2xl bg-[#EEF4EE] p-5 text-center">
      <AlertTriangle className="h-7 w-7 text-[#D99A35]" />
      <p className="mt-2 text-xs font-semibold text-[#18231D]">
        Browser belum mendukung tampilan 3D WebGL
      </p>
    </div>
  );
}

function StageHud({
  topLeft,
  topRight,
  bottomRight,
}: {
  topLeft?: string;
  topRight?: string;
  bottomRight?: string;
}) {
  return (
    <>
      {topLeft && (
        <div className="pointer-events-none absolute top-2.5 left-2.5">
          <span className="inline-flex items-center rounded-full border border-white/80 bg-white/88 px-2.5 py-1 text-[11px] font-semibold text-[#174C38] backdrop-blur-md shadow-xs">
            {topLeft}
          </span>
        </div>
      )}
      {topRight && (
        <div className="pointer-events-none absolute top-2.5 right-2.5">
          <span className="inline-flex items-center rounded-full border border-white/80 bg-white/88 px-2.5 py-1 text-[11px] font-medium text-[#5E6D64] italic backdrop-blur-md shadow-xs">
            {topRight}
          </span>
        </div>
      )}
      {bottomRight && (
        <div className="pointer-events-none absolute bottom-2.5 right-2.5">
          <span className="inline-flex items-center rounded-full border border-[#174C38]/20 bg-[#174C38]/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md shadow-xs">
            {bottomRight}
          </span>
        </div>
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. PHOTO ANGLE 3D STAGE                                                    */
/* -------------------------------------------------------------------------- */

export type PhotoAngleMode = 'optimal' | 'backlight' | 'too-far';

export function PhotoAngle3DStage({ mode }: { mode: PhotoAngleMode }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const modeRef = useRef<PhotoAngleMode>(mode);
  modeRef.current = mode;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const stage = createThreeStage(container, [0.58, 0.94, 1.38], [0.1, 0.72, 0.08], {
      minDistance: 0.95,
      maxDistance: 3.4,
    });
    if (!stage) {
      setWebglUnsupported(true);
      return;
    }

    const { scene, camera, controls, sunLight, fillLight, startLoop, dispose } = stage;
    const assets = createSharedBotanicalAssets();

    scene.add(buildSoilBed(1.15, 0.95, 0.2, assets));

    const plant = buildDetailedTomatoPlant(assets, {
      x: -0.05,
      z: 0,
      yaw: 0.22,
      scale: 0.96,
      prunedLower: false,
      withBambooStake: true,
      fruitCount: 2,
    });
    plant.group.position.y = 0.18;
    if (plant.heroLeaf) {
      plant.heroLeaf.position.y = 0.54;
      plant.heroLeaf.rotation.y = -0.92;
      plant.heroLeaf.rotation.z = 0.08;
    }
    scene.add(plant.group);

    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 18, 18),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    sunOrb.position.set(-0.62, 1.32, 0.28);
    scene.add(sunOrb);

    const phoneProp = buildSmartphoneScannerProp();
    phoneProp.group.position.set(0.32, 0.72, 0.46);
    phoneProp.group.rotation.set(-0.18, 0.42, 0.04);
    scene.add(phoneProp.group);

    const sunGoal = new THREE.Vector3();
    const camGoal = new THREE.Vector3(0.58, 0.94, 1.38);
    const targetGoal = new THREE.Vector3(0.1, 0.72, 0.08);
    let camTransitionActive = false;
    let prevMode: PhotoAngleMode | null = null;

    const onControlStart = () => {
      camTransitionActive = false;
    };
    controls.addEventListener('start', onControlStart);

    startLoop((elapsed) => {
      const m = modeRef.current;
      plant.canopyPivot.rotation.z = Math.sin(elapsed * 1.4) * 0.018;

      if (m !== prevMode) {
        const isFirst = prevMode === null;
        prevMode = m;
        if (m === 'backlight') {
          phoneProp.reticleMat.color.set('#f87171');
          phoneProp.beamMat.color.set('#f59e0b');
          phoneProp.barMat.color.set('#fca5a5');
          sunLight.position.set(0.1, 2.2, -2.5);
          fillLight.intensity = 0.12;
          sunLight.intensity = 1.65;
          scene.background = new THREE.Color('#f7efe2');
        } else {
          phoneProp.reticleMat.color.set(m === 'optimal' ? '#b8e986' : '#f87171');
          phoneProp.beamMat.color.set(m === 'optimal' ? '#4ade80' : '#f59e0b');
          phoneProp.barMat.color.set(m === 'optimal' ? '#86efac' : '#fca5a5');
          sunLight.position.set(2.4, 3.8, 2.2);
          fillLight.intensity = 0.55;
          sunLight.intensity = 2.25;
          scene.background = new THREE.Color('#eef4ee');
        }

        if (m === 'too-far') {
          camGoal.set(0.95, 1.36, 2.52);
          targetGoal.set(0, 0.62, 0);
        } else {
          camGoal.set(0.58, 0.94, 1.38);
          targetGoal.set(0.1, 0.72, 0.08);
        }
        camTransitionActive = !isFirst;
      }

      sunGoal.set(
        m === 'backlight' ? 0.05 : -0.62,
        m === 'backlight' ? 1.24 : 1.32,
        m === 'backlight' ? -0.65 : 0.28
      );
      sunOrb.position.lerp(sunGoal, 0.1);
      sunOrb.scale.setScalar(m === 'backlight' ? 1.35 : 1.0);

      if (camTransitionActive) {
        camera.position.lerp(camGoal, 0.08);
        controls.target.lerp(targetGoal, 0.08);
        if (
          camera.position.distanceTo(camGoal) < 0.02 &&
          controls.target.distanceTo(targetGoal) < 0.02
        ) {
          camTransitionActive = false;
        }
      }

      phoneProp.group.position.y = 0.72 + Math.sin(elapsed * 1.8) * 0.015;
      phoneProp.scanBar.visible = m === 'optimal';
      phoneProp.scanBar.position.y = Math.sin(elapsed * 2.4) * 0.068;
      phoneProp.beamMat.opacity = m === 'optimal'
        ? 0.12 + (Math.sin(elapsed * 3.0) + 1) * 0.04
        : 0.06;
    });

    return () => {
      controls.removeEventListener('start', onControlStart);
      dispose();
      assets.woodTex.dispose();
      assets.soilTex.dispose();
      assets.leafletTex.dispose();
    };
  }, []);

  if (webglUnsupported) return <WebGLFallback />;

  return (
    <div className="relative h-52 sm:h-56 w-full overflow-hidden rounded-2xl border border-[#DCE5DA] bg-[#EEF4EE]">
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />
      <StageHud
        topLeft={mode === 'too-far' ? 'Jarak: > 60 cm' : 'Jarak: 15–25 cm'}
        bottomRight={
          mode === 'optimal'
            ? 'Cahaya Merata'
            : mode === 'backlight'
              ? 'Silau Backlight'
              : 'Objek Terlalu Kecil'
        }
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. SPORE & MICROCLIMATE 3D STAGE                                           */
/* -------------------------------------------------------------------------- */

export function SporeMicroclimate3DStage({
  rh,
  spacing,
  sporeCount,
  isHighRisk,
}: {
  rh: number;
  spacing: 'wide' | 'dense';
  sporeCount: number;
  isHighRisk: boolean;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const stateRef = useRef({ rh, spacing, sporeCount, isHighRisk });
  stateRef.current = { rh, spacing, sporeCount, isHighRisk };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const stage = createThreeStage(container, [0.05, 0.96, 1.82], [0, 0.68, 0], {
      minDistance: 1.0,
      maxDistance: 3.3,
    });
    if (!stage) {
      setWebglUnsupported(true);
      return;
    }

    const { scene, startLoop, dispose } = stage;
    const assets = createSharedBotanicalAssets();

    scene.add(buildSoilBed(1.75, 0.95, 0.2, assets));

    const leftPlant = buildDetailedTomatoPlant(assets, {
      x: -0.46,
      z: 0,
      yaw: 0.4,
      scale: 0.92,
      prunedLower: false,
      withBambooStake: true,
      fruitCount: 2,
    });
    leftPlant.group.position.y = 0.18;
    scene.add(leftPlant.group);

    const rightPlant = buildDetailedTomatoPlant(assets, {
      x: 0.46,
      z: 0.02,
      yaw: -0.65,
      scale: 0.94,
      prunedLower: false,
      withBambooStake: true,
      fruitCount: 2,
    });
    rightPlant.group.position.y = 0.18;
    scene.add(rightPlant.group);

    const airflow = buildAirflowStreams();
    scene.add(airflow.group);

    // 7 animated 3D fungal spores in the middle canopy corridor
    const sporeMat = new THREE.MeshStandardMaterial({
      color: '#d97706',
      emissive: '#92400e',
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const sporeGeo = new THREE.SphereGeometry(0.022, 12, 12);
    const sporePositions: Array<[number, number, number]> = [
      [0, 0.72, 0.06],
      [-0.12, 0.58, -0.05],
      [0.14, 0.64, 0.08],
      [-0.06, 0.88, 0.02],
      [0.1, 0.48, -0.08],
      [-0.16, 0.78, 0.1],
      [0.04, 0.56, 0.12],
    ];
    const spores = sporePositions.map(([sx, sy, sz], idx) => {
      const mesh = new THREE.Mesh(sporeGeo, sporeMat);
      mesh.position.set(sx, sy, sz);
      scene.add(mesh);
      return { mesh, baseX: sx, baseY: sy, baseZ: sz, phase: idx * 0.9 };
    });

    startLoop((elapsed) => {
      const { rh: curRh, spacing: curSpacing, sporeCount: curCount, isHighRisk: high } =
        stateRef.current;

      const targetX = curSpacing === 'dense' ? 0.2 : 0.48;
      leftPlant.group.position.x += (-targetX - leftPlant.group.position.x) * 0.1;
      rightPlant.group.position.x += (targetX - rightPlant.group.position.x) * 0.1;

      leftPlant.canopyPivot.rotation.z = Math.sin(elapsed * 1.5) * 0.02;
      rightPlant.canopyPivot.rotation.z = Math.sin(elapsed * 1.5 + 0.8) * 0.02;

      const windOpacity = curSpacing === 'wide' ? 0.38 : 0.1;
      airflow.ribbonMat.opacity += (windOpacity - airflow.ribbonMat.opacity) * 0.1;
      const windSpeedMul = curSpacing === 'wide' ? 1.0 : 0.32;

      airflow.particles.forEach((p) => {
        const t = (elapsed * p.speed * windSpeedMul + p.phase) % 1;
        p.curve.getPointAt(t, p.mesh.position);
        const s = (0.65 + Math.sin(t * Math.PI) * 0.55) * (curSpacing === 'wide' ? 1 : 0.5);
        p.mesh.scale.setScalar(s);
      });

      sporeMat.color.set(high ? '#dc2626' : '#d97706');
      spores.forEach((sp, i) => {
        sp.mesh.visible = i < curCount;
        sp.mesh.position.set(
          sp.baseX + Math.sin(elapsed * 1.4 + sp.phase) * 0.04,
          sp.baseY + Math.cos(elapsed * 1.7 + sp.phase) * 0.035,
          sp.baseZ + Math.sin(elapsed * 1.2 + sp.phase) * 0.03
        );
      });

      // Subtle mist density modulation based on humidity %
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.near = 6.2 - ((curRh - 55) / 40) * 3.0;
        scene.fog.far = 14 - ((curRh - 55) / 40) * 5.2;
      }
    });

    return () => {
      dispose();
      assets.woodTex.dispose();
      assets.soilTex.dispose();
      assets.leafletTex.dispose();
    };
  }, []);

  if (webglUnsupported) return <WebGLFallback />;

  return (
    <div className="relative h-52 sm:h-56 w-full overflow-hidden rounded-2xl border border-[#DCE5DA] bg-[#EEF4EE]">
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />
      <StageHud
        topLeft={
          spacing === 'wide' ? 'Aliran Udara Lancar' : 'Udara Terjebak Lembap'
        }
        bottomRight={`RH ${rh}%`}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. LEAF SYMPTOM 3D SPECIMEN STAGE                                          */
/* -------------------------------------------------------------------------- */

export function LeafSymptom3DStage({
  disease,
  underside,
  titleLabel,
  scientificName,
}: {
  disease: TomatoDiseaseClass;
  underside: boolean;
  titleLabel: string;
  scientificName: string;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglUnsupported, setWebglUnsupported] = useState(false);

  const undersideRef = useRef(underside);
  undersideRef.current = underside;

  const updateTexRef = useRef<((cls: TomatoDiseaseClass) => void) | null>(null);

  useEffect(() => {
    updateTexRef.current?.(disease);
  }, [disease]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const stage = createThreeStage(container, [0.02, 0.2, 0.66], [0.02, 0.02, 0], {
      minDistance: 0.45,
      maxDistance: 1.4,
      maxPolarAngle: Math.PI - 0.25,
    });
    if (!stage) {
      setWebglUnsupported(true);
      return;
    }

    const { scene, startLoop, dispose } = stage;

    const leafPivot = new THREE.Group();
    leafPivot.position.set(-0.18, 0.02, 0);
    scene.add(leafPivot);

    // Botanical petiole stem
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0, 0),
      new THREE.Vector3(0.0, 0.004, 0),
      new THREE.Vector3(0.03, 0, 0),
    ]);
    const stemMesh = new THREE.Mesh(
      new THREE.TubeGeometry(stemCurve, 8, 0.007, 8, false),
      new THREE.MeshStandardMaterial({ color: '#145338', roughness: 0.7 })
    );
    stemMesh.castShadow = true;
    leafPivot.add(stemMesh);

    const bladeGeo = createCurvedTomatoLeafGeometry(0.42, 0.28);
    let upperTex = createSymptomLeafTexture(disease, false);
    let lowerTex = createSymptomLeafTexture(disease, true);

    const upperMat = new THREE.MeshStandardMaterial({
      map: upperTex,
      alphaTest: 0.2,
      transparent: true,
      side: THREE.FrontSide,
      roughness: 0.48,
      metalness: 0.03,
    });
    const lowerMat = new THREE.MeshStandardMaterial({
      map: lowerTex,
      alphaTest: 0.2,
      transparent: true,
      side: THREE.BackSide,
      roughness: 0.65,
      metalness: 0.01,
    });

    const upperMesh = new THREE.Mesh(bladeGeo, upperMat);
    upperMesh.position.set(0.015, 0, 0.001);
    upperMesh.castShadow = true;
    upperMesh.receiveShadow = true;
    leafPivot.add(upperMesh);

    const lowerMesh = new THREE.Mesh(bladeGeo, lowerMat);
    lowerMesh.position.set(0.015, 0, -0.001);
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    leafPivot.add(lowerMesh);

    updateTexRef.current = (cls: TomatoDiseaseClass) => {
      const nextUpper = createSymptomLeafTexture(cls, false);
      const nextLower = createSymptomLeafTexture(cls, true);
      upperTex.dispose();
      lowerTex.dispose();
      upperTex = nextUpper;
      lowerTex = nextLower;
      upperMat.map = upperTex;
      lowerMat.map = lowerTex;
      upperMat.needsUpdate = true;
      lowerMat.needsUpdate = true;
    };

    // Slight base tilt so curved 3D depth & cupped surface shine under light
    leafPivot.rotation.z = 0.03;

    startLoop((elapsed) => {
      const targetRotX = undersideRef.current ? Math.PI - 0.22 : -0.34;
      leafPivot.rotation.x += (targetRotX - leafPivot.rotation.x) * 0.14;
      leafPivot.rotation.y = Math.sin(elapsed * 1.45) * 0.12;
      leafPivot.rotation.z = 0.03 + Math.cos(elapsed * 1.1) * 0.03;
    });

    return () => {
      updateTexRef.current = null;
      dispose();
      upperTex.dispose();
      lowerTex.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (webglUnsupported) return <WebGLFallback />;

  return (
    <div className="relative h-52 sm:h-56 w-full overflow-hidden rounded-2xl border border-[#DCE5DA] bg-[#EEF4EE]">
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />
      <StageHud
        topLeft={titleLabel}
        topRight={scientificName}
        bottomRight={underside ? 'Sisi Bawah Daun' : 'Sisi Atas Daun'}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. WATERING & LOWER-LEAF PRUNING 3D STAGE                                  */
/* -------------------------------------------------------------------------- */

export function WateringPruning3DStage({
  waterMethod,
  prunedLower,
}: {
  waterMethod: 'root' | 'overhead';
  prunedLower: boolean;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglUnsupported, setWebglUnsupported] = useState(false);

  const stateRef = useRef({ waterMethod, prunedLower });
  stateRef.current = { waterMethod, prunedLower };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const stage = createThreeStage(container, [0.14, 0.84, 1.92], [0.02, 0.64, 0], {
      minDistance: 0.95,
      maxDistance: 3.4,
    });
    if (!stage) {
      setWebglUnsupported(true);
      return;
    }

    const { scene, startLoop, dispose } = stage;
    const assets = createSharedBotanicalAssets();

    scene.add(buildSoilBed(1.25, 0.95, 0.2, assets));

    const plant = buildDetailedTomatoPlant(assets, {
      x: 0,
      z: 0,
      yaw: -0.25,
      scale: 1.0,
      prunedLower: stateRef.current.prunedLower,
      withBambooStake: true,
      fruitCount: 2,
    });
    plant.group.position.y = 0.18;
    scene.add(plant.group);

    const rig = buildDripAndSplashRig();
    scene.add(rig.group);

    startLoop((elapsed) => {
      const { waterMethod: wm, prunedLower: pruned } = stateRef.current;

      plant.lowerFoliageGroup.visible = !pruned;
      plant.pruneScarsGroup.visible = pruned;
      rig.clearanceGuideGroup.visible = pruned;
      rig.rootWaterGroup.visible = wm === 'root';
      rig.overheadWaterGroup.visible = wm === 'overhead';

      plant.canopyPivot.rotation.z = Math.sin(elapsed * 1.3) * 0.018;

      if (wm === 'root') {
        rig.droplets.forEach((d) => {
          const t = (elapsed * 0.95 + d.phase) % 1;
          const ease = t * t;
          d.mesh.position.set(
            -0.145 + t * 0.11 + d.offsetX,
            0.24 - ease * 0.045,
            0.032 + d.offsetZ
          );
          const s = t > 0.88 ? 1 - (t - 0.88) * 6 : 1;
          d.mesh.scale.set(0.85 * s, 1.35 * s, 0.85 * s);
        });
        const pulse = 0.96 + Math.sin(elapsed * 2.6) * 0.05;
        rig.wetPatch.scale.set(pulse, pulse, 1);
      } else {
        rig.raindrops.forEach((r) => {
          const t = (elapsed * 1.15 + r.phase) % 1;
          r.mesh.position.set(r.x, 1.35 - t * 1.12, r.z);
        });
        rig.mudSplashes.forEach((m) => {
          const t = (elapsed * 1.3 + m.phase) % 1;
          const arcY = Math.sin(t * Math.PI) * 0.22;
          const rDist = 0.06 + t * m.radius;
          m.mesh.position.set(
            Math.cos(m.angle) * rDist,
            0.19 + arcY,
            Math.sin(m.angle) * rDist
          );
          m.mesh.scale.setScalar(0.6 + Math.sin(t * Math.PI) * 0.6);
        });
      }
    });

    return () => {
      dispose();
      assets.woodTex.dispose();
      assets.soilTex.dispose();
      assets.leafletTex.dispose();
    };
  }, []);

  if (webglUnsupported) return <WebGLFallback />;

  return (
    <div className="relative h-52 sm:h-56 w-full overflow-hidden rounded-2xl border border-[#DCE5DA] bg-[#EEF4EE]">
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />
      <StageHud
        topLeft={waterMethod === 'root' ? 'Siram Pangkal Akar' : 'Siram Dari Atas'}
        bottomRight={prunedLower ? '+25 cm bersih' : 'Daun Menyentuh Tanah'}
      />
    </div>
  );
}
