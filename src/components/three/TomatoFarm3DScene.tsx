import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Maximize2,
  Minimize2,
  ArrowDown,
  CloudRain,
  Sun,
  Gamepad2,
  ScanLine,
  Smartphone,
  Eye,
} from 'lucide-react';
import {
  buildGardenEnvironment,
  type PlantStation3D,
} from './buildGardenEnvironment';
import { buildFarmerAndPhone } from './buildFarmerAndPhone';
import {
  PhoneScanViewfinderHUD,
  type ScanHudState,
} from './PhoneScanViewfinderHUD';
import {
  VirtualAnalogStick,
  type AnalogVector,
} from './VirtualAnalogStick';
import { fetchOpenMeteoWeather } from '@/services/weatherService';
import {
  TOMATO_DISEASE_CLASSES,
  type TomatoDiseaseClass,
  type WeatherSnapshot,
} from '@/types/domain';
import { cn } from '@/lib/utils';

export type TourControlMode = 'free' | 'auto' | 'inspect';
export type AtmosphereMode = 'live-weather' | 'sunny';

function shortestWrappedDelta(fromT: number, toT: number): number {
  let diff = ((toT - fromT) % 1 + 1) % 1;
  if (diff > 0.5) diff -= 1;
  return diff;
}

function wrapT(t: number): number {
  return ((t % 1) + 1) % 1;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

function findNearestCurveT(
  curve: THREE.CatmullRomCurve3,
  pos: THREE.Vector3
): number {
  let bestT = 0;
  let bestDistSq = Infinity;
  const sample = new THREE.Vector3();
  const steps = 64;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    curve.getPointAt(t, sample);
    const dx = sample.x - pos.x;
    const dz = sample.z - pos.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestT = t;
    }
  }
  return bestT;
}

export function TomatoFarm3DScene({
  allowFullscreen = true,
  inlineFullscreen = false,
  active = true,
  activeControllerRef,
  continueHref,
  className,
}: {
  allowFullscreen?: boolean;
  inlineFullscreen?: boolean;
  active?: boolean;
  activeControllerRef?: MutableRefObject<((active: boolean) => void) | null>;
  continueHref?: string;
  className?: string;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const inlineFullscreenRef = useRef<boolean>(inlineFullscreen);
  inlineFullscreenRef.current = inlineFullscreen;
  const activeRef = useRef<boolean>(active || false);
  const isFullscreenRef = useRef<boolean>(false);
  const syncLoopRef = useRef<(() => void) | null>(null);

  const modeRef = useRef<TourControlMode>('auto');
  const atmosphereRef = useRef<AtmosphereMode>('live-weather');
  const currentTRef = useRef<number>(0.02);
  const targetTRef = useRef<number>(0.05);
  const freePosRef = useRef<THREE.Vector3>(new THREE.Vector3(2.2, 0, 2.8));
  const freeYawRef = useRef<number>(Math.PI);
  const selectedStationIdxRef = useRef<number | null>(0);
  const scanTimerRef = useRef<number>(0);
  const walkPhaseRef = useRef<number>(0);
  const userOrbitingRef = useRef<boolean>(false);
  const stationsRef = useRef<PlantStation3D[]>([]);
  const trailCurveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const phoneLiftRef = useRef<number>(0);
  const povBlendRef = useRef<number>(0);
  const povModeRef = useRef<'phone' | 'external'>('external');
  const scanOpenedForIdxRef = useRef<number | null>(null);
  const isInteractingPhoneRef = useRef<boolean>(false);

  // Input states (WASD + Arrow Keys + Mobile Analog Stick)
  const keysPressedRef = useRef<Record<string, boolean>>({});
  const analogVecRef = useRef<AnalogVector>({ x: 0, y: 0 });
  const hasCurveSliderTargetRef = useRef<boolean>(false);

  const [mode, setMode] = useState<TourControlMode>('auto');
  const [atmosphere, setAtmosphere] = useState<AtmosphereMode>('live-weather');
  const [povMode, setPovMode] = useState<'phone' | 'external'>('external');
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    isFullscreenRef.current = isFullscreen;
    activeRef.current = active || isFullscreen;
    syncLoopRef.current?.();
  }, [active, isFullscreen]);

  useEffect(() => {
    if (!activeControllerRef) return;
    activeControllerRef.current = (nextActive: boolean) => {
      activeRef.current = nextActive || isFullscreenRef.current;
      syncLoopRef.current?.();
    };
    return () => {
      activeControllerRef.current = null;
    };
  }, [activeControllerRef]);
  const [showAnalog, setShowAnalog] = useState(false);
  const [hoveredStation, setHoveredStation] = useState<number | null>(null);
  const [nearbyStationIdx, setNearbyStationIdx] = useState<number | null>(null);
  const [infoCardOpen, setInfoCardOpen] = useState(false);
  const [phaseCaption, setPhaseCaption] = useState('WASD / Analog / Klik daun');
  const [scanHud, setScanHud] = useState<ScanHudState>({
    phase: 'idle',
    povBlend: 0,
    progress: 0,
    diseaseClass: null,
    povMode: 'external',
  });
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const weatherRef = useRef<WeatherSnapshot | null>(null);
  const [webglUnsupported, setWebglUnsupported] = useState(false);

  useEffect(() => {
    fetchOpenMeteoWeather()
      .then((snap) => {
        setWeather(snap);
        weatherRef.current = snap;
      })
      .catch(() => {
        // Keep safe null fallback on telemetry board
      });
  }, []);

  const togglePovMode = useCallback(() => {
    const next: 'phone' | 'external' =
      povModeRef.current === 'phone' ? 'external' : 'phone';
    povModeRef.current = next;
    setPovMode(next);
    userOrbitingRef.current = false;
  }, []);

  const selectStation = useCallback((stationIdx: number) => {
    const station = stationsRef.current[stationIdx];
    if (!station) return;
    if (modeRef.current === 'free' && trailCurveRef.current) {
      currentTRef.current = findNearestCurveT(
        trailCurveRef.current,
        freePosRef.current
      );
    }
    modeRef.current = 'inspect';
    setMode('inspect');
    hasCurveSliderTargetRef.current = false;
    selectedStationIdxRef.current = stationIdx;
    targetTRef.current = station.curveT;
    scanTimerRef.current = 0;
    scanOpenedForIdxRef.current = null;
    isInteractingPhoneRef.current = false;
    userOrbitingRef.current = false;
    setInfoCardOpen(false);
  }, []);

  const handleNextPlant = useCallback(() => {
    const nextIdx = ((selectedStationIdxRef.current ?? -1) + 1) % 6;
    selectStation(nextIdx);
  }, [selectStation]);

  const handleModeSwitch = (nextMode: TourControlMode) => {
    if (modeRef.current === 'free' && trailCurveRef.current) {
      currentTRef.current = findNearestCurveT(
        trailCurveRef.current,
        freePosRef.current
      );
    }
    modeRef.current = nextMode;
    setMode(nextMode);
    userOrbitingRef.current = false;
    hasCurveSliderTargetRef.current = false;
    if (nextMode === 'free') {
      selectedStationIdxRef.current = null;
      scanOpenedForIdxRef.current = null;
      setInfoCardOpen(false);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setShowAnalog(true);
      }
    } else if (nextMode === 'auto') {
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setShowAnalog(false);
      }
      const nextIdx = ((selectedStationIdxRef.current ?? -1) + 1) % 6;
      const station = stationsRef.current[nextIdx];
      if (station) {
        selectedStationIdxRef.current = nextIdx;
        targetTRef.current = station.curveT;
        scanTimerRef.current = 0;
        scanOpenedForIdxRef.current = null;
        isInteractingPhoneRef.current = false;
        setInfoCardOpen(false);
      }
    }
  };

  const toggleAtmosphere = () => {
    const next: AtmosphereMode =
      atmosphereRef.current === 'live-weather' ? 'sunny' : 'live-weather';
    atmosphereRef.current = next;
    setAtmosphere(next);
  };

  // Global keyboard handler (WASD + Arrows for free walking, E/Space for scanning, V for POV toggle, Esc to close fullscreen)
  useEffect(() => {
    const isInputFocused = () => {
      const tag = document.activeElement?.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select';
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
        return;
      }
      if (isInputFocused()) return;

      const k = e.key.toLowerCase();
      if (
        ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)
      ) {
        if (k.startsWith('arrow')) e.preventDefault();
        keysPressedRef.current[k] = true;
        hasCurveSliderTargetRef.current = false;
        if (modeRef.current !== 'free') {
          modeRef.current = 'free';
          setMode('free');
          selectedStationIdxRef.current = null;
          scanOpenedForIdxRef.current = null;
          setInfoCardOpen(false);
          userOrbitingRef.current = false;
        }
      } else if (k === 'v') {
        togglePovMode();
      } else if (k === 'e' || k === ' ') {
        if (nearbyStationIdx !== null) {
          e.preventDefault();
          selectStation(nearbyStationIdx);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isFullscreen, nearbyStationIdx, selectStation, togglePovMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isMobileViewport =
      typeof window !== 'undefined' && window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobileViewport,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnsupported(true);
      return;
    }

    const maxDpr = isMobileViewport
      ? 1.0
      : inlineFullscreenRef.current
        ? 1.2
        : 1.35;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(
      container.clientWidth,
      Math.max(1, container.clientHeight),
      false
    );
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const sunnyHorizon = new THREE.Color(0xd8ead6);
    const rainyHorizon = new THREE.Color(0xc2cecc);
    scene.background = sunnyHorizon.clone();
    scene.fog = new THREE.Fog(0xd8ead6, 24, 58);

    // Precomputed PBR environment reflection map for glossy tomatoes, waxy leaves & steel
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.42;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.08,
      90
    );
    camera.position.set(4.5, 2.5, 4.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = !inlineFullscreenRef.current;
    controls.minDistance = 1.15;
    controls.maxDistance = 11.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;

    const hemiLight = new THREE.HemisphereLight(0xeef7ff, 0x4f6d44, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4dc, 1.55);
    sunLight.position.set(5, 8, 4);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(512, 512);
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 24;
    sunLight.shadow.camera.left = -7;
    sunLight.shadow.camera.right = 7;
    sunLight.shadow.camera.top = 7;
    sunLight.shadow.camera.bottom = -7;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const garden = buildGardenEnvironment();
    scene.add(garden.group);
    stationsRef.current = garden.stations;
    trailCurveRef.current = garden.trailCurve;

    const farmer = buildFarmerAndPhone();
    scene.add(farmer.root);
    scene.add(farmer.scanBeam);
    scene.add(farmer.scanBrackets);

    farmer.phoneHitMeshes.forEach((m) => {
      m.userData = { isPhone: true };
    });
    const allHitMeshes = [
      ...garden.stations.flatMap((s) => s.hitMeshes),
      ...farmer.phoneHitMeshes,
    ];
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const getNormalizedCoords = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (pointerDownPos) return;
      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;

      getNormalizedCoords(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(allHitMeshes, false);
      const hitData = hits[0]?.object.userData;
      const hitIdx =
        typeof hitData?.stationIndex === 'number'
          ? hitData.stationIndex
          : hitData?.isPhone
            ? -1
            : null;
      setHoveredStation((prev) => (prev === hitIdx ? prev : hitIdx));
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      pointerDownPos = null;
      if (Math.hypot(dx, dy) > 6) return;

      getNormalizedCoords(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(allHitMeshes, false);
      const hitData = hits[0]?.object.userData;
      if (typeof hitData?.stationIndex === 'number') {
        selectStation(hitData.stationIndex);
      } else if (hitData?.isPhone && selectedStationIdxRef.current !== null) {
        setInfoCardOpen(true);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (inlineFullscreenRef.current && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        userOrbitingRef.current = true;
        const zoomFactor = e.deltaY > 0 ? 1.08 : 0.92;
        camera.position
          .sub(controls.target)
          .multiplyScalar(zoomFactor)
          .clampLength(1.15, 10.5)
          .add(controls.target);
        return;
      }

      const isHorizontal =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey;
      if (!isHorizontal) return;
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      modeRef.current = 'free';
      setMode('free');
      selectedStationIdxRef.current = null;
      setInfoCardOpen(false);
      userOrbitingRef.current = false;
      hasCurveSliderTargetRef.current = true;
      targetTRef.current = wrapT(targetTRef.current + delta * 0.00028);
    };

    const onControlStart = () => {
      userOrbitingRef.current = true;
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    controls.addEventListener('start', onControlStart);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const clock = new THREE.Clock();
    let frameId = 0;
    let lastCaption = '';
    let lastNearby: number | null = null;
    let lastHudSync = 0;
    let lastHudPhase: ScanHudState['phase'] = 'idle';
    let lastHudPovMode: 'phone' | 'external' = 'phone';
    const desiredCamPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    const camForward = new THREE.Vector3();
    const camRight = new THREE.Vector3();
    const moveDir = new THREE.Vector3();
    const lensWorldPos = new THREE.Vector3();
    const shoulderCamPos = new THREE.Vector3();
    const phoneCamPos = new THREE.Vector3();
    const leafAimVec = new THREE.Vector3();
    const phoneSide = new THREE.Vector3();
    const posOnTrail = new THREE.Vector3();
    const tangentOnTrail = new THREE.Vector3();
    const outwardVec = new THREE.Vector3();
    const toLeafVec = new THREE.Vector3();

    const setCaptionSafe = (text: string) => {
      if (text !== lastCaption) {
        lastCaption = text;
        setPhaseCaption(text);
      }
    };

    const syncScanHudSafe = (
      nowTime: number,
      nextPhase: ScanHudState['phase'],
      nextProgress: number,
      diseaseClass: TomatoDiseaseClass | null
    ) => {
      const povBlend = povBlendRef.current;
      const activePovMode = povModeRef.current;
      const phaseChanged =
        nextPhase !== lastHudPhase || activePovMode !== lastHudPovMode;
      const intervalElapsed = nowTime - lastHudSync > 0.15;

      if (!phaseChanged && (nextPhase === 'idle' || !intervalElapsed)) {
        return;
      }

      lastHudSync = nowTime;
      lastHudPhase = nextPhase;
      lastHudPovMode = activePovMode;
      setScanHud({
        phase: nextPhase,
        povBlend,
        progress: nextProgress,
        diseaseClass,
        povMode: activePovMode,
      });
    };

    let isRunning = false;
    let inViewport = true;
    let lastRainState: boolean | null = null;
    const skyMixState = { rainMix: 0 };

    const stepSimulation = () => {
      const dt = Math.min(0.05, clock.getDelta());
      const nowTime = clock.elapsedTime;
      const elapsed = prefersReducedMotion ? 2.5 : nowTime;
      const isPortrait = camera.aspect < 0.85;
      const baseFov = isPortrait ? 54 : 44;
      const phoneFov = isPortrait ? 40 : 33;
      let desiredFov = baseFov;

      // Sync real Open-Meteo weather into 3D greenhouse atmosphere & telemetry board
      const liveW = weatherRef.current;
      if (liveW) {
        garden.updateWeatherPost(
          liveW.current.temperatureC,
          liveW.current.relativeHumidity,
          liveW.current.conditionLabel,
          liveW.current.source
        );
      }
      const isRaining =
        atmosphereRef.current === 'live-weather' &&
        Boolean(
          liveW &&
          (liveW.current.precipitationMm > 0 ||
            liveW.current.conditionLabel.toLowerCase().includes('hujan') ||
            liveW.current.conditionLabel.toLowerCase().includes('gerimis'))
        );

      if (isRaining !== lastRainState) {
        lastRainState = isRaining;
        gsap.to(skyMixState, {
          rainMix: isRaining ? 1 : 0,
          duration: 1.2,
          ease: 'power2.inOut',
          overwrite: true,
        });
      }

      garden.updateSky(skyMixState.rainMix, elapsed);

      garden.rainDrops.visible = isRaining;
      if (isRaining) {
        const rainAttr = garden.rainDrops.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        for (let i = 0; i < rainAttr.count; i++) {
          let ry = rainAttr.getY(i) - 5.2 * dt;
          if (ry < 0.2) ry = 4.6;
          rainAttr.setY(i, ry);
        }
        rainAttr.needsUpdate = true;
      }
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.lerpColors(
          sunnyHorizon,
          rainyHorizon,
          skyMixState.rainMix
        );
      }
      sunLight.intensity = THREE.MathUtils.lerp(
        1.55,
        0.88,
        skyMixState.rainMix
      );

      // Gentle plant sway & clickable station rings
      garden.swayingPlants.forEach((plant, idx) => {
        plant.rotation.z = Math.sin(elapsed * 1.2 + idx * 0.9) * 0.016;
      });
      garden.stations.forEach((st) => {
        const isTarget =
          selectedStationIdxRef.current === st.index || lastNearby === st.index;
        const scale = isTarget
          ? 1.18 + Math.sin(elapsed * 4) * 0.08
          : 1.0 + Math.sin(elapsed * 2 + st.index) * 0.05;
        st.beaconRing.scale.setScalar(scale);
        (st.beaconRing.material as THREE.MeshBasicMaterial).color.setHex(
          isTarget ? 0x269b68 : 0xb8e986
        );
      });

      garden.dustParticles.position.y = Math.sin(elapsed * 0.55) * 0.09;
      garden.dustParticles.rotation.y = elapsed * 0.025;

      // Read WASD / Arrow Keys + Virtual Analog Input
      const keys = keysPressedRef.current;
      let inputX = analogVecRef.current.x;
      let inputY = analogVecRef.current.y;
      if (keys['d'] || keys['arrowright']) inputX += 1;
      if (keys['a'] || keys['arrowleft']) inputX -= 1;
      if (keys['s'] || keys['arrowdown']) inputY += 1;
      if (keys['w'] || keys['arrowup']) inputY -= 1;

      const inputMag = Math.hypot(inputX, inputY);
      if (inputMag > 1) {
        inputX /= inputMag;
        inputY /= inputMag;
      }
      const hasDirectControl = inputMag > 0.08;

      if (hasDirectControl) {
        // Direct 360-degree camera-relative free walking (WASD / Analog Stick)
        if (modeRef.current !== 'free') {
          modeRef.current = 'free';
          setMode('free');
          selectedStationIdxRef.current = null;
          scanOpenedForIdxRef.current = null;
          setInfoCardOpen(false);
        }
        hasCurveSliderTargetRef.current = false;

        phoneLiftRef.current = THREE.MathUtils.lerp(phoneLiftRef.current, 0, 0.18);
        povBlendRef.current = THREE.MathUtils.lerp(povBlendRef.current, 0, 0.16);

        camera.getWorldDirection(camForward);
        camForward.y = 0;
        if (camForward.lengthSq() < 0.001) camForward.set(0, 0, -1);
        camForward.normalize();
        camRight.set(-camForward.z, 0, camForward.x);

        moveDir
          .set(0, 0, 0)
          .addScaledVector(camForward, -inputY)
          .addScaledVector(camRight, inputX)
          .normalize();

        const walkSpeed = 2.45 * Math.min(1, inputMag);
        freePosRef.current.addScaledVector(moveDir, walkSpeed * dt);
        garden.clampFarmerPosition(freePosRef.current);

        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
        freeYawRef.current = lerpAngle(freeYawRef.current, targetYaw, 0.2);

        farmer.root.position.copy(freePosRef.current);
        farmer.root.rotation.y = freeYawRef.current;
        farmer.body.visible = true;

        walkPhaseRef.current += dt * 11.5 * Math.min(1, inputMag);
        farmer.applyWalkGait(Math.min(1, inputMag), walkPhaseRef.current);

        farmer.scanCone.visible = false;
        farmer.scanBeam.visible = false;
        farmer.scanBrackets.visible = false;
        farmer.updatePhoneScreen('standby', 0);

        setCaptionSafe('Berjalan bebas · Tekan [E] dekat daun');
        syncScanHudSafe(nowTime, 'idle', 0, null);

        // Smoothly follow behind farmer unless user dragged camera manually
        desiredTarget.set(
          freePosRef.current.x,
          1.05,
          freePosRef.current.z
        );
        desiredCamPos.set(
          freePosRef.current.x - moveDir.x * 2.5 + camRight.x * 0.5,
          2.2,
          freePosRef.current.z - moveDir.z * 2.5 + camRight.z * 0.5
        );
      } else if (
        modeRef.current === 'free' &&
        !hasCurveSliderTargetRef.current
      ) {
        // Standing idle in free-roam mode
        phoneLiftRef.current = THREE.MathUtils.lerp(phoneLiftRef.current, 0, 0.16);
        povBlendRef.current = THREE.MathUtils.lerp(povBlendRef.current, 0, 0.14);

        farmer.root.position.copy(freePosRef.current);
        farmer.root.rotation.y = freeYawRef.current;
        farmer.body.visible = true;
        farmer.resetIdlePose(0.2);
        farmer.scanCone.visible = false;
        farmer.scanBeam.visible = false;
        farmer.scanBrackets.visible = false;
        farmer.updatePhoneScreen('standby', 0);

        setCaptionSafe('Berdiri · WASD / Analog atau Klik daun');
        syncScanHudSafe(nowTime, 'idle', 0, null);

        desiredTarget.set(
          freePosRef.current.x,
          1.05,
          freePosRef.current.z
        );
        const forwardX = Math.sin(freeYawRef.current);
        const forwardZ = Math.cos(freeYawRef.current);
        desiredCamPos.set(
          freePosRef.current.x - forwardX * 2.8,
          2.25,
          freePosRef.current.z - forwardZ * 2.8
        );
      } else {
        // Curve-guided walking (Auto tour, Horizontal Scroll, Slider, or Click-to-Plant)
        const diffT = shortestWrappedDelta(currentTRef.current, targetTRef.current);
        const isMoving = Math.abs(diffT) > 0.0035;
        const curveSpeed = 0.14;

        if (isMoving) {
          const step =
            Math.sign(diffT) * Math.min(Math.abs(diffT), curveSpeed * dt);
          currentTRef.current = wrapT(currentTRef.current + step);
          scanTimerRef.current = 0;
        }

        garden.trailCurve.getPointAt(currentTRef.current, posOnTrail);
        garden.trailCurve.getTangentAt(currentTRef.current, tangentOnTrail);
        freePosRef.current.copy(posOnTrail);
        farmer.root.position.copy(posOnTrail);

        const stationIdx = selectedStationIdxRef.current;
        const targetStation =
          stationIdx !== null ? garden.stations[stationIdx] ?? null : null;

        if (isMoving || !targetStation) {
          phoneLiftRef.current = THREE.MathUtils.lerp(phoneLiftRef.current, 0, 0.16);
          povBlendRef.current = THREE.MathUtils.lerp(povBlendRef.current, 0, 0.14);

          const walkDir = diffT >= 0 ? 1 : -1;
          const yaw = Math.atan2(
            tangentOnTrail.x * walkDir,
            tangentOnTrail.z * walkDir
          );
          freeYawRef.current = lerpAngle(freeYawRef.current, yaw, 0.16);
          farmer.root.rotation.y = freeYawRef.current;
          farmer.body.visible = true;

          if (isMoving) {
            walkPhaseRef.current += dt * 10.5;
            farmer.applyWalkGait(0.95, walkPhaseRef.current);
          } else {
            farmer.resetIdlePose(0.2);
          }

          farmer.scanCone.visible = false;
          farmer.scanBeam.visible = false;
          farmer.scanBrackets.visible = false;
          farmer.updatePhoneScreen('standby', 0);

          setCaptionSafe(
            isMoving && targetStation
              ? `Menuju ${targetStation.diseaseClass}...`
              : 'Keliling kebun · Klik daun'
          );
          syncScanHudSafe(nowTime, 'idle', 0, null);

          outwardVec
            .set(posOnTrail.x, 0, posOnTrail.z)
            .normalize()
            .multiplyScalar(isPortrait ? 3.2 : 2.6);
          desiredCamPos.set(
            posOnTrail.x + outwardVec.x - tangentOnTrail.x * 1.8,
            isPortrait ? 2.45 : 2.25,
            posOnTrail.z + outwardVec.z - tangentOnTrail.z * 1.8
          );
          desiredTarget.set(posOnTrail.x * 0.55, 0.95, posOnTrail.z * 0.55);
        } else {
          // Arrived at plant station: raise smartphone realistically -> switch into Phone POV
          scanTimerRef.current += dt;
          const leafPos = targetStation.leafWorldPos;
          toLeafVec.copy(leafPos).sub(posOnTrail).setY(0).normalize();
          const faceYaw = Math.atan2(toLeafVec.x, toLeafVec.z);
          freeYawRef.current = lerpAngle(freeYawRef.current, faceYaw, 0.16);
          farmer.root.rotation.y = freeYawRef.current;

          leafAimVec.copy(leafPos).sub(posOnTrail);
          const horizDist = Math.max(0.45, Math.hypot(leafAimVec.x, leafAimVec.z));
          const aimTiltRad = Math.atan2(leafPos.y - 1.24, horizDist);

          // Stage 1 (0..0.68s): lift arm & phone from hip up to eye/leaf level
          const raiseTarget = Math.min(1, scanTimerRef.current / 0.68);
          phoneLiftRef.current = THREE.MathUtils.lerp(
            phoneLiftRef.current,
            raiseTarget,
            0.18
          );
          farmer.applyScanRaisePose(phoneLiftRef.current, elapsed, aimTiltRad);
          farmer.root.updateMatrixWorld(true);

          // Stage 2 (>=0.62s): sweep cleanly into the raised phone's camera POV
          const wantPhonePov =
            povModeRef.current === 'phone' && scanTimerRef.current >= 0.62;
          povBlendRef.current = THREE.MathUtils.lerp(
            povBlendRef.current,
            wantPhonePov ? 1 : 0,
            wantPhonePov ? 0.14 : 0.14
          );
          farmer.body.visible = povBlendRef.current < 0.58;

          farmer.scanBeam.position.x = leafPos.x;
          farmer.scanBeam.position.z = leafPos.z;
          farmer.scanBrackets.position.set(
            leafPos.x,
            leafPos.y - 0.02,
            leafPos.z
          );

          const isRaising = scanTimerRef.current < 0.7;
          const scanProgress = THREE.MathUtils.clamp(
            (scanTimerRef.current - 0.7) / 2.4,
            0,
            1
          );
          const showBeamCone = povBlendRef.current < 0.42;

          if (isRaising) {
            setCaptionSafe(`Mengangkat HP · ${targetStation.diseaseClass}`);
            farmer.scanCone.visible = showBeamCone && phoneLiftRef.current > 0.55;
            farmer.scanBeam.visible = false;
            farmer.scanBrackets.visible = true;
            farmer.scanBrackets.rotation.y = elapsed * 0.9;
            farmer.updatePhoneScreen(
              'scanning',
              0.08,
              targetStation.diseaseClass
            );
            syncScanHudSafe(
              nowTime,
              'raising',
              raiseTarget,
              targetStation.diseaseClass
            );
          } else if (scanProgress < 1) {
            setCaptionSafe(
              povModeRef.current === 'phone'
                ? `POV Handphone · Memindai ${targetStation.diseaseClass}...`
                : `Memindai ${targetStation.diseaseClass}...`
            );
            farmer.scanCone.visible = showBeamCone;
            farmer.scanBeam.visible = true;
            farmer.scanBrackets.visible = true;
            farmer.scanBeam.position.y =
              leafPos.y + 0.03 + Math.sin(scanProgress * Math.PI * 3) * 0.1;
            farmer.scanBrackets.rotation.y = elapsed * 1.2;
            farmer.updatePhoneScreen(
              'scanning',
              scanProgress,
              targetStation.diseaseClass
            );
            syncScanHudSafe(
              nowTime,
              'scanning',
              scanProgress,
              targetStation.diseaseClass
            );
          } else {
            setCaptionSafe(`${targetStation.diseaseClass} · Referensi Botani`);
            farmer.scanCone.visible = false;
            farmer.scanBeam.visible = false;
            farmer.scanBrackets.visible = true;
            farmer.scanBrackets.rotation.y = elapsed * 0.4;
            farmer.updatePhoneScreen('complete', 1, targetStation.diseaseClass);
            syncScanHudSafe(
              nowTime,
              'complete',
              1,
              targetStation.diseaseClass
            );

            if (scanOpenedForIdxRef.current !== targetStation.index) {
              scanOpenedForIdxRef.current = targetStation.index;
              setInfoCardOpen(true);
            }

            if (isInteractingPhoneRef.current) {
              scanTimerRef.current = Math.min(scanTimerRef.current, 4.2);
            }

            if (
              modeRef.current === 'auto' &&
              !isInteractingPhoneRef.current &&
              scanTimerRef.current > 8.2
            ) {
              const nextIdx = (targetStation.index + 1) % garden.stations.length;
              const nextStation = garden.stations[nextIdx];
              if (nextStation) {
                selectedStationIdxRef.current = nextIdx;
                targetTRef.current = nextStation.curveT;
                scanTimerRef.current = 0;
                scanOpenedForIdxRef.current = null;
                setInfoCardOpen(false);
              }
            }
          }

          phoneSide.set(toLeafVec.z, 0, -toLeafVec.x);
          shoulderCamPos
            .copy(posOnTrail)
            .addScaledVector(toLeafVec, -0.58)
            .addScaledVector(phoneSide, 0.56);
          shoulderCamPos.y = 1.46;

          // Optical camera sits cleanly ahead of the raised phone lens targeting the 3D leaf
          farmer.phoneCameraLens.getWorldPosition(lensWorldPos);
          phoneCamPos.copy(lensWorldPos).addScaledVector(toLeafVec, 0.22);
          phoneCamPos.x += Math.sin(elapsed * 1.9) * 0.004;
          phoneCamPos.y += 0.02 + Math.cos(elapsed * 1.5) * 0.003;

          desiredCamPos.lerpVectors(
            shoulderCamPos,
            phoneCamPos,
            povBlendRef.current
          );
          desiredTarget.set(leafPos.x, leafPos.y + 0.015, leafPos.z);
          desiredFov = THREE.MathUtils.lerp(baseFov, phoneFov, povBlendRef.current);
        }
      }

      // Check proximity to nearest plant station for "Tekan [E] / Tap Scan" prompt
      let closestIdx: number | null = null;
      let closestDist = 1.55;
      garden.stations.forEach((st) => {
        const d = freePosRef.current.distanceTo(st.walkStopPos);
        if (d < closestDist) {
          closestDist = d;
          closestIdx = st.index;
        }
      });
      if (modeRef.current !== 'free') closestIdx = null;
      if (closestIdx !== lastNearby) {
        lastNearby = closestIdx;
        setNearbyStationIdx(closestIdx);
      }

      const activePovLerp = povBlendRef.current > 0.15;
      const effectiveFov = userOrbitingRef.current ? baseFov : desiredFov;
      if (Math.abs(camera.fov - effectiveFov) > 0.04) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, effectiveFov, 0.12);
        camera.updateProjectionMatrix();
      }
      controls.minDistance = userOrbitingRef.current
        ? 1.15
        : THREE.MathUtils.lerp(1.15, 0.42, povBlendRef.current);

      if (!userOrbitingRef.current) {
        camera.position.lerp(
          desiredCamPos,
          activePovLerp ? 0.14 : hasDirectControl ? 0.07 : 0.05
        );
        controls.target.lerp(
          desiredTarget,
          activePovLerp ? 0.18 : hasDirectControl ? 0.12 : 0.06
        );
      }

      controls.update();
      renderer.render(scene, camera);
    };

    const animate = () => {
      if (!isRunning) return;
      frameId = requestAnimationFrame(animate);
      stepSimulation();
    };

    const syncLoop = () => {
      const shouldRun =
        activeRef.current && inViewport && !document.hidden;
      if (shouldRun && !isRunning) {
        isRunning = true;
        clock.getDelta();
        frameId = requestAnimationFrame(animate);
      } else if (!shouldRun && isRunning) {
        isRunning = false;
        cancelAnimationFrame(frameId);
      }
    };
    syncLoopRef.current = syncLoop;

    // Render 1 initial warm-up frame so shaders & initial buffer are ready without continuous GPU load
    stepSimulation();

    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
        syncLoop();
      },
      { threshold: 0.01 }
    );
    io.observe(container);

    const onVisibilityChange = () => syncLoop();
    document.addEventListener('visibilitychange', onVisibilityChange);

    syncLoop();

    return () => {
      isRunning = false;
      syncLoopRef.current = null;
      cancelAnimationFrame(frameId);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      controls.removeEventListener('start', onControlStart);
      gsap.killTweensOf(skyMixState);
      controls.dispose();
      envTarget.dispose();
      garden.dispose();
      farmer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [selectStation]);

  if (webglUnsupported) {
    return (
      <div
        className={cn(
          'relative w-full overflow-hidden bg-[#F6F7F4]',
          inlineFullscreen
            ? 'h-full rounded-none'
            : 'h-[370px] sm:h-[450px] rounded-[18px]',
          className
        )}
      >
        <img
          src="/images/tomato-greenhouse-hd.jpg"
          alt="Kebun tomat PANENPULSE"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const nearbyStationClass =
    nearbyStationIdx !== null
      ? TOMATO_DISEASE_CLASSES[nearbyStationIdx] ?? null
      : null;

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-[#F1F3EE] transition-all duration-200',
        isFullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen rounded-none'
          : inlineFullscreen
            ? 'h-full w-full rounded-none'
            : 'h-[390px] sm:h-[470px] w-full rounded-[18px]',
        !isFullscreen && className
      )}
    >
      <div
        ref={mountRef}
        className={cn(
          'h-full w-full',
          hoveredStation !== null
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
        )}
        aria-label="Dunia 3D interaktif kebun tomat PANENPULSE"
      />

      <PhoneScanViewfinderHUD
        state={scanHud}
        resultOpen={infoCardOpen}
        onCloseResult={() => setInfoCardOpen(false)}
        onNextPlant={handleNextPlant}
        onInteractChange={(interacting) => {
          isInteractingPhoneRef.current = interacting;
        }}
      />

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex items-start justify-between gap-2 sm:top-5 sm:left-5 sm:right-5">
        <div className="pointer-events-auto flex min-w-0 flex-1 flex-col gap-2">
          <div className="inline-flex w-fit max-w-full items-center gap-2 rounded-full border border-white/65 bg-white/90 px-3.5 py-1.5 text-xs font-medium text-[#18231D] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_rgba(16,36,26,0.1)] backdrop-blur-sm">
            <span className="truncate">{phaseCaption}</span>
          </div>

          {weather && (
            <button
              type="button"
              onClick={toggleAtmosphere}
              title="Ganti suasana Cerah / Cuaca Nyata Open-Meteo"
              className="inline-flex w-fit max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border border-white/60 bg-white/90 px-3 py-1 text-[11px] sm:text-xs font-medium text-[#5E6D64] hover:text-[#18231D] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_6px_16px_rgba(16,36,26,0.08)] backdrop-blur-sm cursor-pointer"
            >
              {atmosphere === 'live-weather' ? (
                <CloudRain className="h-3.5 w-3.5 shrink-0 text-[#5588C8]" />
              ) : (
                <Sun className="h-3.5 w-3.5 shrink-0 text-[#D99A35]" />
              )}
              <span className="truncate">
                {atmosphere === 'live-weather'
                  ? `${weather.current.temperatureC}°C · ${weather.current.conditionLabel}`
                  : 'Mode Cahaya Cerah'}
              </span>
            </button>
          )}
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            {scanHud.phase !== 'idle' && (
              <button
                type="button"
                onClick={togglePovMode}
                title="Ganti POV Handphone / Kamera Eksternal [V]"
                aria-label="Ganti POV Pemindaian"
                className={cn(
                  'inline-flex h-8.5 items-center gap-1.5 rounded-full border px-2.5 sm:px-3 text-xs font-medium cursor-pointer transition-all backdrop-blur-sm shadow-[0_6px_18px_rgba(16,36,26,0.1)]',
                  povMode === 'phone'
                    ? 'border-[#27A666]/60 bg-[#174C38]/92 text-white'
                    : 'border-white/65 bg-white/90 text-[#18231D]'
                )}
              >
                {povMode === 'phone' ? (
                  <Smartphone className="h-3.5 w-3.5 text-[#B8E986]" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-[#174C38]" />
                )}
                <span className="hidden sm:inline">
                  {povMode === 'phone' ? 'POV HP' : 'Lihat Petani'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAnalog((prev) => !prev)}
              title="Tampilkan / Sembunyikan Analog 3D"
              aria-label="Toggle Analog Kontrol"
              className={cn(
                'inline-flex h-8.5 items-center gap-1.5 rounded-full border px-2.5 sm:px-3 text-xs font-medium cursor-pointer transition-all backdrop-blur-sm shadow-[0_6px_18px_rgba(16,36,26,0.1)]',
                showAnalog
                  ? 'border-[#27A666]/60 bg-[#174C38]/92 text-white'
                  : 'border-white/65 bg-white/90 text-[#18231D]'
              )}
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Analog</span>
            </button>

            {continueHref && !isFullscreen && (
              <a
                href={continueHref}
                className="inline-flex h-8.5 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/25 bg-[#10241A]/92 px-3 text-xs font-medium text-white hover:bg-[#174C38] transition-colors backdrop-blur-sm shadow-[0_6px_18px_rgba(16,36,26,0.18)]"
              >
                <span className="hidden sm:inline">Lanjut Gulir</span>
                <span className="sm:hidden">Lanjut</span>
                <ArrowDown className="h-3.5 w-3.5 text-[#B8E986]" />
              </a>
            )}

            {allowFullscreen && (
              <button
                type="button"
                onClick={() => setIsFullscreen((prev) => !prev)}
                className="inline-flex h-8.5 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/25 bg-[#10241A]/92 px-3 text-xs font-medium text-white hover:bg-[#174C38] transition-colors cursor-pointer backdrop-blur-sm shadow-[0_6px_18px_rgba(16,36,26,0.18)]"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>Tutup</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Layar Penuh 3D</span>
                    <span className="sm:hidden">Full</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Proximity Action Prompt when walking near a plant */}
      <AnimatePresence>
        {nearbyStationIdx !== null && nearbyStationClass && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="absolute left-1/2 top-20 z-20 -translate-x-1/2 sm:top-16"
          >
            <button
              type="button"
              onClick={() => selectStation(nearbyStationIdx)}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#174C38] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(23,76,56,0.32)] hover:bg-[#103B2D] cursor-pointer"
            >
              <ScanLine className="h-3.5 w-3.5 text-[#B8E986]" />
              <span>Pindai {nearbyStationClass} [E]</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Virtual Analog Joystick */}
      <AnimatePresence>
        {showAnalog && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.16 }}
            className="absolute bottom-18 left-3 z-20 sm:bottom-20 sm:left-5"
          >
            <VirtualAnalogStick
              onChange={(vec) => {
                analogVecRef.current = vec;
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Interactive Dock */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex items-center justify-center sm:justify-start sm:bottom-5 sm:left-5 sm:right-5">
        <div className="pointer-events-auto inline-flex rounded-full border border-white/65 bg-white/90 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_28px_rgba(16,36,26,0.14)] backdrop-blur-sm">
          <button
            type="button"
            onClick={() => handleModeSwitch('auto')}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${mode === 'auto'
              ? 'bg-[#18231D] text-white shadow-xs'
              : 'text-[#5E6D64] hover:text-[#18231D]'
              }`}
          >
            Tur Otomatis
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('free')}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${mode === 'free'
              ? 'bg-[#18231D] text-white shadow-xs'
              : 'text-[#5E6D64] hover:text-[#18231D]'
              }`}
          >
            Jalan Bebas<span className="hidden sm:inline"> (WASD)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
