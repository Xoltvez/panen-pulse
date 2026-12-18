import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AlertTriangle } from 'lucide-react';
import {
  buildAirflowStreams,
  buildDetailedTomatoPlant,
  buildDripAndSplashRig,
  buildSmartphoneScannerProp,
  buildSoilBed,
  createSharedBotanicalAssets,
  createThreeStage,
} from './education3dShared';

export type EducationLessonId = 'photo' | 'humidity' | 'watering';

const LESSON_OVERLAY: Record<
  EducationLessonId,
  { badgeTop: string; badgeBottom?: string }
> = {
  photo: {
    badgeTop: 'Jarak Ideal 15–25 cm',
    badgeBottom: 'Cahaya Samping Merata',
  },
  humidity: {
    badgeTop: 'Jarak Tanam Lega',
    badgeBottom: 'Sirkulasi Udara Lancar',
  },
  watering: {
    badgeTop: 'Siram Pangkal Akar',
    badgeBottom: '+25 cm bersih dari tanah',
  },
};

const LESSON_CAMERA: Record<
  EducationLessonId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  photo: {
    pos: [0.58, 0.94, 1.38],
    target: [0.1, 0.72, 0.08],
  },
  humidity: {
    pos: [0.05, 0.96, 1.82],
    target: [0, 0.68, 0],
  },
  watering: {
    pos: [0.12, 0.74, 1.48],
    target: [0.02, 0.56, 0],
  },
};

export function EducationShowcase3DScene({
  lessonId,
}: {
  lessonId: EducationLessonId;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglUnsupported, setWebglUnsupported] = useState(false);

  const activeLessonRef = useRef<EducationLessonId>(lessonId);
  const switchLessonRef = useRef<((id: EducationLessonId) => void) | null>(null);

  useEffect(() => {
    activeLessonRef.current = lessonId;
    switchLessonRef.current?.(lessonId);
  }, [lessonId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialCam = LESSON_CAMERA[activeLessonRef.current];
    const stage = createThreeStage(container, initialCam.pos, initialCam.target, {
      minDistance: 0.95,
      maxDistance: 3.1,
    });
    if (!stage) {
      setWebglUnsupported(true);
      return;
    }

    const { scene, camera, controls, startLoop, dispose } = stage;
    const assets = createSharedBotanicalAssets();

    // ---------------- LESSON 1: PHOTO ----------------
    const photoGroup = new THREE.Group();
    photoGroup.add(buildSoilBed(1.15, 0.95, 0.2, assets));

    const photoPlant = buildDetailedTomatoPlant(assets, {
      x: -0.05,
      z: 0,
      yaw: 0.22,
      scale: 0.96,
      prunedLower: false,
      withBambooStake: true,
      fruitCount: 2,
    });
    photoPlant.group.position.y = 0.18;
    if (photoPlant.heroLeaf) {
      photoPlant.heroLeaf.position.y = 0.54;
      photoPlant.heroLeaf.rotation.y = -0.92;
      photoPlant.heroLeaf.rotation.z = 0.08;
    }
    photoGroup.add(photoPlant.group);

    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 18, 18),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    sunOrb.position.set(-0.62, 1.32, 0.28);
    photoGroup.add(sunOrb);

    const phoneProp = buildSmartphoneScannerProp();
    phoneProp.group.position.set(0.32, 0.72, 0.46);
    phoneProp.group.rotation.set(-0.18, 0.42, 0.04);
    photoGroup.add(phoneProp.group);
    scene.add(photoGroup);

    // ---------------- LESSON 2: HUMIDITY ----------------
    const humidityGroup = new THREE.Group();
    humidityGroup.add(buildSoilBed(1.75, 0.95, 0.2, assets));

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
    humidityGroup.add(leftPlant.group);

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
    humidityGroup.add(rightPlant.group);

    const airflow = buildAirflowStreams();
    humidityGroup.add(airflow.group);
    scene.add(humidityGroup);

    // ---------------- LESSON 3: WATERING & PRUNING ----------------
    const wateringGroup = new THREE.Group();
    wateringGroup.add(buildSoilBed(1.25, 0.95, 0.2, assets));

    const prunedPlant = buildDetailedTomatoPlant(assets, {
      x: 0,
      z: 0,
      yaw: -0.25,
      scale: 1.0,
      prunedLower: true,
      withBambooStake: true,
      fruitCount: 2,
    });
    prunedPlant.group.position.y = 0.18;
    wateringGroup.add(prunedPlant.group);

    const drip = buildDripAndSplashRig();
    wateringGroup.add(drip.group);
    scene.add(wateringGroup);

    const cameraGoal = {
      active: false,
      pos: new THREE.Vector3(...initialCam.pos),
      target: new THREE.Vector3(...initialCam.target),
    };

    const applyLessonVisibility = (id: EducationLessonId, snapCamera: boolean) => {
      photoGroup.visible = id === 'photo';
      humidityGroup.visible = id === 'humidity';
      wateringGroup.visible = id === 'watering';

      const goal = LESSON_CAMERA[id];
      cameraGoal.pos.set(...goal.pos);
      cameraGoal.target.set(...goal.target);
      if (snapCamera) {
        camera.position.copy(cameraGoal.pos);
        controls.target.copy(cameraGoal.target);
        cameraGoal.active = false;
        controls.update();
      } else {
        cameraGoal.active = true;
      }
    };

    switchLessonRef.current = (id: EducationLessonId) => {
      applyLessonVisibility(id, false);
    };
    applyLessonVisibility(activeLessonRef.current, true);

    startLoop((elapsed) => {
      if (cameraGoal.active) {
        camera.position.lerp(cameraGoal.pos, 0.1);
        controls.target.lerp(cameraGoal.target, 0.1);
        if (
          camera.position.distanceTo(cameraGoal.pos) < 0.01 &&
          controls.target.distanceTo(cameraGoal.target) < 0.01
        ) {
          cameraGoal.active = false;
        }
      }

      photoPlant.canopyPivot.rotation.z = Math.sin(elapsed * 1.4) * 0.018;
      leftPlant.canopyPivot.rotation.z = Math.sin(elapsed * 1.5) * 0.022;
      rightPlant.canopyPivot.rotation.z = Math.sin(elapsed * 1.5 + 0.8) * 0.022;
      prunedPlant.canopyPivot.rotation.z = Math.sin(elapsed * 1.3) * 0.018;

      if (photoGroup.visible) {
        phoneProp.group.position.y = 0.72 + Math.sin(elapsed * 1.8) * 0.016;
        phoneProp.scanBar.position.y = Math.sin(elapsed * 2.4) * 0.068;
        phoneProp.beamMat.opacity = 0.1 + (Math.sin(elapsed * 3.0) + 1) * 0.04;
      }

      if (humidityGroup.visible) {
        airflow.particles.forEach((p) => {
          const t = (elapsed * p.speed + p.phase) % 1;
          p.curve.getPointAt(t, p.mesh.position);
          const s = 0.65 + Math.sin(t * Math.PI) * 0.55;
          p.mesh.scale.setScalar(s);
        });
      }

      if (wateringGroup.visible) {
        drip.droplets.forEach((d) => {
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
        drip.wetPatch.scale.set(pulse, pulse, 1);
      }
    });

    return () => {
      switchLessonRef.current = null;
      dispose();
      assets.woodTex.dispose();
      assets.soilTex.dispose();
      assets.leafletTex.dispose();
    };
  }, []);

  if (webglUnsupported) {
    return (
      <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-[22px] bg-[#EEF4EE] p-6 text-center">
        <AlertTriangle className="h-8 w-8 text-[#D99A35]" />
        <p className="mt-2 text-sm font-semibold text-[#18231D]">
          Browser belum mendukung tampilan 3D WebGL
        </p>
      </div>
    );
  }

  const overlay = LESSON_OVERLAY[lessonId];

  return (
    <div className="relative h-72 sm:h-80 lg:h-[340px] w-full overflow-hidden rounded-[22px] bg-[#EEF4EE]">
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center rounded-full border border-white/80 bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#174C38] backdrop-blur-md shadow-xs">
          {overlay.badgeTop}
        </span>
      </div>

      {overlay.badgeBottom && (
        <div className="pointer-events-none absolute bottom-3 right-3">
          <span className="inline-flex items-center rounded-full border border-[#174C38]/20 bg-[#174C38]/90 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md shadow-xs">
            {overlay.badgeBottom}
          </span>
        </div>
      )}
    </div>
  );
}
