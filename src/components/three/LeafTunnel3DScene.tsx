import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  CloudRain,
  Eye,
  MousePointer2,
  ScanLine,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { buildFirstPersonPhoneRig } from './buildFirstPersonPhoneRig';
import {
  buildLeafTunnel,
  PHONE_ONLY_LAYER,
  shortDiseaseLabel,
  TUNNEL_Z_ENTRANCE,
  type TunnelWeatherMode,
} from './buildLeafTunnel';
import {
  createTunnelAmbientAudio,
  type TunnelAmbientAudioController,
} from './tunnelAmbientAudio';
import {
  buildLeafTunnelTour,
  createTourSampleState,
  sampleLeafTunnelTour,
  smoothstep,
  type LeafTunnelTour,
} from './leafTunnelTour';
import { DiseaseLeafIllustration } from '@/components/ui/DiseaseLeafIllustration';
import { DISEASE_GUIDES } from '@/data/diseases';
import { TOMATO_DISEASE_CLASSES } from '@/types/domain';
import { cn } from '@/lib/utils';

type HudMode = 'intro' | 'travel' | 'station' | 'outro';

interface HudState {
  mode: HudMode;
  station: number | null;
  passed: number;
}

interface WeatherPreset {
  bg: THREE.Color;
  fog: THREE.Color;
  fogNear: number;
  fogFar: number;
  skyTint: THREE.Color;
  cloudTint: THREE.Color;
  cloudEmissive: THREE.Color;
  cloudEmissiveIntensity: number;
  farCloudOpacity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  envIntensity: number;
  exposure: number;
  shaftOpacity: number;
  shaftColor: THREE.Color;
  dustOpacity: number;
  dustColor: THREE.Color;
  glintOpacity: number;
  glintColor: THREE.Color;
  wind: number;
  rain: number;
  wetness: number;
  lampColor: THREE.Color;
  reflSky: THREE.Color;
  sunDiscOpacity: number;
  sunVisualY: number;
  sunHaloColor: THREE.Color;
  mountainNear: THREE.Color;
  mountainFar: THREE.Color;
}

const WEATHER_PRESETS: Record<TunnelWeatherMode, WeatherPreset> = {
  cerah: {
    bg: new THREE.Color('#BFE3FA'),
    fog: new THREE.Color('#C8E5F8'),
    fogNear: 58,
    fogFar: 195,
    skyTint: new THREE.Color('#FFFFFF'),
    cloudTint: new THREE.Color('#FFFFFF'),
    cloudEmissive: new THREE.Color('#EAF4FC'),
    cloudEmissiveIntensity: 0.58,
    farCloudOpacity: 0.42,
    sunColor: new THREE.Color('#FFF0D2'),
    sunIntensity: 1.82,
    sunPos: new THREE.Vector3(5.5, 11.5, 5.2),
    hemiSky: new THREE.Color('#EAF7FF'),
    hemiGround: new THREE.Color('#4C6B42'),
    hemiIntensity: 1.3,
    rimColor: new THREE.Color('#D9EFD6'),
    rimIntensity: 0.48,
    envIntensity: 0.48,
    exposure: 1.07,
    shaftOpacity: 1.0,
    shaftColor: new THREE.Color('#FFF3CF'),
    dustOpacity: 0.78,
    dustColor: new THREE.Color('#FFFDF0'),
    glintOpacity: 0.82,
    glintColor: new THREE.Color('#FFF9DF'),
    wind: 1.05,
    rain: 0,
    wetness: 0,
    lampColor: new THREE.Color('#FFF8E6'),
    reflSky: new THREE.Color('#9FD2F2'),
    sunDiscOpacity: 0.96,
    sunVisualY: 23,
    sunHaloColor: new THREE.Color('#FFEFC2'),
    mountainNear: new THREE.Color('#66997A'),
    mountainFar: new THREE.Color('#8FB3BC'),
  },
  senja: {
    bg: new THREE.Color('#F2BE8B'),
    fog: new THREE.Color('#EDB88A'),
    fogNear: 44,
    fogFar: 165,
    skyTint: new THREE.Color('#F5B98A'),
    cloudTint: new THREE.Color('#FFD3A8'),
    cloudEmissive: new THREE.Color('#F2A56B'),
    cloudEmissiveIntensity: 0.54,
    farCloudOpacity: 0.48,
    sunColor: new THREE.Color('#FFAE64'),
    sunIntensity: 2.05,
    sunPos: new THREE.Vector3(9.5, 5.2, -3.5),
    hemiSky: new THREE.Color('#FFD7AD'),
    hemiGround: new THREE.Color('#4A3F32'),
    hemiIntensity: 1.08,
    rimColor: new THREE.Color('#F7A96D'),
    rimIntensity: 0.62,
    envIntensity: 0.44,
    exposure: 1.03,
    shaftOpacity: 1.48,
    shaftColor: new THREE.Color('#FFCB88'),
    dustOpacity: 0.9,
    dustColor: new THREE.Color('#FFE4B2'),
    glintOpacity: 0.96,
    glintColor: new THREE.Color('#FFE3A3'),
    wind: 0.9,
    rain: 0,
    wetness: 0.08,
    lampColor: new THREE.Color('#FFE4A8'),
    reflSky: new THREE.Color('#F5B880'),
    sunDiscOpacity: 1.0,
    sunVisualY: 11.5,
    sunHaloColor: new THREE.Color('#FFB26B'),
    mountainNear: new THREE.Color('#7A6C5D'),
    mountainFar: new THREE.Color('#BA8E7B'),
  },
  hujan: {
    bg: new THREE.Color('#78909C'),
    fog: new THREE.Color('#7D95A1'),
    fogNear: 28,
    fogFar: 135,
    skyTint: new THREE.Color('#7A8F9B'),
    cloudTint: new THREE.Color('#8DA0AA'),
    cloudEmissive: new THREE.Color('#526470'),
    cloudEmissiveIntensity: 0.36,
    farCloudOpacity: 0.64,
    sunColor: new THREE.Color('#C6DAE8'),
    sunIntensity: 0.74,
    sunPos: new THREE.Vector3(4.0, 12.0, 4.0),
    hemiSky: new THREE.Color('#A7C0CF'),
    hemiGround: new THREE.Color('#2E4634'),
    hemiIntensity: 1.04,
    rimColor: new THREE.Color('#92B4C8'),
    rimIntensity: 0.54,
    envIntensity: 0.76,
    exposure: 0.96,
    shaftOpacity: 0.0,
    shaftColor: new THREE.Color('#C8DEEA'),
    dustOpacity: 0.36,
    dustColor: new THREE.Color('#D8EEFF'),
    glintOpacity: 0.56,
    glintColor: new THREE.Color('#DDF4FF'),
    wind: 1.85,
    rain: 0.88,
    wetness: 1.0,
    lampColor: new THREE.Color('#FFE6A8'),
    reflSky: new THREE.Color('#8CB6CE'),
    sunDiscOpacity: 0.0,
    sunVisualY: 22,
    sunHaloColor: new THREE.Color('#B5CCD8'),
    mountainNear: new THREE.Color('#47625A'),
    mountainFar: new THREE.Color('#637A84'),
  },
  petir: {
    bg: new THREE.Color('#445664'),
    fog: new THREE.Color('#4B5E6C'),
    fogNear: 22,
    fogFar: 118,
    skyTint: new THREE.Color('#4B5D6B'),
    cloudTint: new THREE.Color('#5E707D'),
    cloudEmissive: new THREE.Color('#2D3B46'),
    cloudEmissiveIntensity: 0.28,
    farCloudOpacity: 0.74,
    sunColor: new THREE.Color('#9CB5C9'),
    sunIntensity: 0.44,
    sunPos: new THREE.Vector3(3.5, 11.5, 3.0),
    hemiSky: new THREE.Color('#7892A6'),
    hemiGround: new THREE.Color('#1F3326'),
    hemiIntensity: 0.88,
    rimColor: new THREE.Color('#769AB2'),
    rimIntensity: 0.5,
    envIntensity: 0.82,
    exposure: 0.93,
    shaftOpacity: 0.0,
    shaftColor: new THREE.Color('#B5D6F2'),
    dustOpacity: 0.28,
    dustColor: new THREE.Color('#CDE8FF'),
    glintOpacity: 0.64,
    glintColor: new THREE.Color('#CFEAFF'),
    wind: 2.65,
    rain: 1.0,
    wetness: 1.0,
    lampColor: new THREE.Color('#FFE099'),
    reflSky: new THREE.Color('#6D93AD'),
    sunDiscOpacity: 0.0,
    sunVisualY: 22,
    sunHaloColor: new THREE.Color('#7FA0B8'),
    mountainNear: new THREE.Color('#2C3F3C'),
    mountainFar: new THREE.Color('#3C4F5C'),
  },
};

const WEATHER_OPTIONS: Array<{
  id: TunnelWeatherMode;
  label: string;
  icon: typeof Sun;
}> = [
  { id: 'cerah', label: 'Cerah', icon: Sun },
  { id: 'senja', label: 'Senja', icon: Sunset },
  { id: 'hujan', label: 'Hujan', icon: CloudRain },
  { id: 'petir', label: 'Petir', icon: CloudLightning },
];

const SEVERITY_CHIP = {
  healthy: { label: 'Sehat', className: 'bg-[#E6F5EC] text-[#1F7A50]' },
  warning: { label: 'Perlu Waspada', className: 'bg-[#FBF0D9] text-[#94651A]' },
  danger: { label: 'Risiko Tinggi', className: 'bg-[#FBE5E4] text-[#B0413E]' },
} as const;

/** Dwell sub-phases (fractions of each station's dwell segment). */
const PHASE = {
  scanStart: 0.04,
  scanEnd: 0.56,
  flipStart: 0.58,
  flipEnd: 0.86,
} as const;

function stepLabel(local: number): string {
  if (local < PHASE.flipStart) return 'Amati sisi atas daun';
  if (local < PHASE.flipEnd) return 'Balik daun perlahan';
  return 'Periksa sisi bawah daun';
}

/** Viewmodel poses in normalised screen space: [ndcX, ndcY, distance from eye]. */
const PHONE_POSE = {
  desktop: { raised: [0.36, -0.4, 0.46], lowered: [0.5, -0.74, 0.42] },
  compact: { raised: [0.3, 0.03, 0.46], lowered: [0.36, -0.8, 0.44] },
} as const;

function isCompactViewport(w: number, h: number) {
  return w < 768 || w / Math.max(1, h) < 0.8;
}

function fovForAspect(aspect: number) {
  if (aspect < 0.8) return 64;
  if (aspect < 1.2) return 56;
  return 48;
}

export function LeafTunnel3DScene({
  progressRef,
  active = true,
  activeSignalRef,
  activeControllerRef,
  skipHref = '#jelajahi',
  onSeekProgress,
  className,
}: {
  /** Scroll progress through the tunnel, 0..1, written by the host page. */
  progressRef: MutableRefObject<number>;
  active?: boolean;
  /**
   * Shared "should render" flag owned by the host page. Read whenever the loop syncs, so a
   * signal raised before this lazy chunk finished loading is never missed.
   */
  activeSignalRef?: MutableRefObject<boolean>;
  activeControllerRef?: MutableRefObject<((active: boolean) => void) | null>;
  skipHref?: string;
  /** Asks the host page to scroll so the tunnel reaches this progress (0..1). */
  onSeekProgress?: (progress: number) => void;
  className?: string;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const scanFillRef = useRef<HTMLDivElement>(null);
  const outroVeilRef = useRef<HTMLDivElement>(null);
  const scanStepRef = useRef<HTMLSpanElement>(null);
  const activeRef = useRef(activeSignalRef ? activeSignalRef.current : active);
  const syncLoopRef = useRef<(() => void) | null>(null);
  const [hud, setHud] = useState<HudState>({ mode: 'intro', station: null, passed: 0 });
  const [weather, setWeather] = useState<TunnelWeatherMode>('cerah');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const weatherRef = useRef<TunnelWeatherMode>('cerah');
  const soundEnabledRef = useRef(true);
  const audioRef = useRef<TunnelAmbientAudioController | null>(null);
  const stormTriggerRef = useRef(false);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const dwellRangesRef = useRef<Array<[number, number]>>([]);

  useEffect(() => {
    const audio = createTunnelAmbientAudio();
    audio.setEnabled(true);
    audio.setWeather(weatherRef.current);
    audioRef.current = audio;

    // Seamless gesture unlock so scrolling/tapping/clicking anywhere auto-starts audio without extra button clicks
    const unlock = () => {
      audio.unlockFromGesture();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('wheel', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('wheel', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEnabledRef.current = next;
      audioRef.current?.setWeather(weatherRef.current);
      audioRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const handleWeatherChange = useCallback((next: TunnelWeatherMode) => {
    setWeather(next);
    weatherRef.current = next;
    audioRef.current?.setWeather(next);
    audioRef.current?.unlockFromGesture();
    if (next === 'petir') {
      stormTriggerRef.current = true;
    }
  }, []);

  // Jump to a station: land just after its dwell starts, so the camera arrives smoothly at the leaf.
  const seekStation = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(TOMATO_DISEASE_CLASSES.length - 1, index));
      const range = dwellRangesRef.current[clamped];
      if (!range || !onSeekProgress) return;
      onSeekProgress(range[0] + (range[1] - range[0]) * 0.14);
    },
    [onSeekProgress]
  );

  // Easy keyboard Left/Right navigation between the 6 inspection stations while tunnel is active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeRef.current || !onSeekProgress) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = hud.station !== null ? hud.station + 1 : 0;
        if (next < TOMATO_DISEASE_CLASSES.length) seekStation(next);
        else onSeekProgress(0.96);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (hud.mode === 'outro') seekStation(TOMATO_DISEASE_CLASSES.length - 1);
        else if (hud.station !== null && hud.station > 0) seekStation(hud.station - 1);
        else onSeekProgress(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.mode, hud.station, onSeekProgress, seekStation]);

  useEffect(() => {
    activeRef.current = activeSignalRef ? activeSignalRef.current : active;
    syncLoopRef.current?.();
  }, [active, activeSignalRef]);

  useEffect(() => {
    if (!activeControllerRef) return;
    activeControllerRef.current = (next: boolean) => {
      activeRef.current = next;
      syncLoopRef.current?.();
    };
    return () => {
      activeControllerRef.current = null;
    };
  }, [activeControllerRef]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Only pause the living 3D world if explicitly requested via data-reduce-motion="true".
    // Never freeze birds, wind, clouds, windmills, or rain just because Windows OS turned off window animations.
    const pauseWorld = document.documentElement.dataset.reduceMotion === 'true';
    const reducedMotion =
      pauseWorld ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let compact = isCompactViewport(container.clientWidth, container.clientHeight);

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnsupported(true);
    }

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#BFE3FA');
    scene.background = skyColor;
    scene.fog = new THREE.Fog(skyColor, 58, 195);

    const camera = new THREE.PerspectiveCamera(
      fovForAspect(container.clientWidth / Math.max(1, container.clientHeight)),
      container.clientWidth / Math.max(1, container.clientHeight),
      0.05,
      300
    );

    // Balanced crisp native HiDPI (capped at 1.5x desktop / 1.25x mobile, never over-supersampling 1x GPUs)
    const maxPixelRatio = () => Math.min(window.devicePixelRatio || 1, compact ? 1.25 : 1.5);
    const minPixelRatio = () => Math.min(window.devicePixelRatio || 1, 0.9);
    let pixelRatio = maxPixelRatio();

    let envTarget: THREE.WebGLRenderTarget | null = null;
    if (renderer) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(container.clientWidth, Math.max(1, container.clientHeight), false);
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.appendChild(renderer.domElement);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.44;
      roomEnv.dispose();
      pmrem.dispose();
    }

    const maxAnisotropy = renderer
      ? Math.min(16, renderer.capabilities.getMaxAnisotropy())
      : 8;

    const hemi = new THREE.HemisphereLight(0xeaf7ff, 0x4c6b42, 1.3);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff0d2, 1.82);
    sun.position.set(5.5, 11.5, 5.2);
    scene.add(sun);
    const rimFill = new THREE.DirectionalLight(0xd9efd6, 0.48);
    rimFill.position.set(-6, 4.5, -4);
    scene.add(rimFill);
    const focusLight = new THREE.PointLight(0xf0ffd8, 0, 4.2, 2);
    scene.add(focusLight);
    const lightningLight = new THREE.DirectionalLight(0xd2ebff, 0);
    lightningLight.position.set(-4, 14, -18);
    scene.add(lightningLight);

    const tunnel = buildLeafTunnel({ compact, maxAnisotropy });
    scene.add(tunnel.group);
    const { atmosphere } = tunnel;
    const splashDummy = new THREE.Object3D();
    const mistDummy = new THREE.Object3D();
    const leafDummy = new THREE.Object3D();
    const whiteColor = new THREE.Color('#FFFFFF');
    const wetAisleColor = new THREE.Color('#7C8986');
    const wetFloorColor = new THREE.Color('#707D77');
    const wetSoilColor = new THREE.Color('#6F6358');
    const fogRef = scene.fog as THREE.Fog;
    let curShaftOpacity = WEATHER_PRESETS.cerah.shaftOpacity;
    let curEnvIntensity = WEATHER_PRESETS.cerah.envIntensity;
    let curExposure = WEATHER_PRESETS.cerah.exposure;
    let cloudYaw = 0;
    let lightningTimer = 1.6;
    let lightningIntensity = 0;
    let activeBoltIdx = 0;
    let lightningSubPulse = 0;
    let prevSoundStation: number | null = null;
    let prevPhoneSweep = 0;
    let prevScanCompletedFor: number | null = null;
    let prevFlipPlayedFor: number | null = null;

    // Interactive subtle pointer parallax look-around (works seamlessly while scrolling or paused)
    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      if (pauseWorld || compact) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerTarget.x = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
      pointerTarget.y = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
    };
    const onPointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    // First-person hands + phone live in an overlay scene rendered after a depth clear,
    // so they never clip into the plants and never appear in the phone's own camera feed.
    const viewScene = new THREE.Scene();
    if (envTarget) {
      viewScene.environment = envTarget.texture;
      viewScene.environmentIntensity = 0.5;
    }
    viewScene.add(new THREE.HemisphereLight(0xf6fbf2, 0x55674c, 1.25));
    const viewKey = new THREE.DirectionalLight(0xfff1dc, 1.6);
    viewScene.add(viewKey, viewKey.target);
    const rig = buildFirstPersonPhoneRig({
      compact,
      maxAnisotropy,
      msaaSamples: 0,
    });
    rig.phoneCam.layers.enable(PHONE_ONLY_LAYER);
    viewScene.add(rig.root);
    const { stations } = tunnel;
    const lastIdx = stations.length - 1;

    const makeTour = (): LeafTunnelTour =>
      buildLeafTunnelTour(
        stations.map((s) => ({ anchor: s.anchor, side: s.side, z: s.z })),
        { compact, zEntrance: TUNNEL_Z_ENTRANCE, zExit: tunnel.zExit }
      );
    let tour = makeTour();
    dwellRangesRef.current = tour.dwellRanges;

    const sample = createTourSampleState(stations.length);
    const camPos = new THREE.Vector3();
    const lookAt = new THREE.Vector3();
    const tmpVec = new THREE.Vector3();

    const rigLocalPos = new THREE.Vector3();
    const rigLocalEuler = new THREE.Euler();
    const rigLocalQuat = new THREE.Quaternion();
    const phoneAim = new THREE.Vector3();
    const camForward = new THREE.Vector3();
    let raise = 0;
    let phoneSide = 1;
    let walkPhase = 0;
    let frameCount = 0;

    // Fast bi-directional FPS governor: keeps frame rate locked smooth ~60fps without stutter,
    // stepping down quickly under GPU load and recovering smoothly when headroom returns.
    let emaMs = 16.6;
    let slowFrames = 0;
    let fastFrames = 0;
    let perfDegraded = false;
    const governQuality = (ms: number) => {
      if (!renderer || ms <= 0 || ms > 180) return;
      emaMs = emaMs * 0.88 + ms * 0.12;
      if (emaMs > 22) {
        slowFrames++;
        fastFrames = 0;
      } else if (emaMs < 13.5) {
        fastFrames++;
        slowFrames = Math.max(0, slowFrames - 2);
      } else {
        slowFrames = Math.max(0, slowFrames - 1);
      }
      const floor = minPixelRatio();
      if (slowFrames > 20) {
        perfDegraded = true;
        if (pixelRatio > floor) {
          pixelRatio = Math.max(floor, Number((pixelRatio - 0.15).toFixed(2)));
          renderer.setPixelRatio(pixelRatio);
        }
        slowFrames = 0;
      } else if (fastFrames > 90) {
        perfDegraded = false;
        const ceil = maxPixelRatio();
        if (pixelRatio < ceil) {
          pixelRatio = Math.min(ceil, Number((pixelRatio + 0.12).toFixed(2)));
          renderer.setPixelRatio(pixelRatio);
        }
        fastFrames = 0;
      }
    };

    let midSmoothed = progressRef.current;
    let smoothed = progressRef.current;
    let lastHud: HudState = { mode: 'intro', station: null, passed: 0 };
    let lastStep = '';
    let lastStepEl: HTMLSpanElement | null = null;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastVeil = -1;

    const updateHud = (p: number) => {
      const introEnd = tour.dwellRanges[0]![0] * 0.55;
      const lastDwellEnd = tour.dwellRanges[lastIdx]![1];
      const outroStart = lastDwellEnd + (1 - lastDwellEnd) * 0.24;
      let mode: HudMode = 'travel';
      let station: number | null = null;
      if (p < introEnd) mode = 'intro';
      else if (p > outroStart) mode = 'outro';
      else if (
        sample.station !== null &&
        sample.focus > (sample.kind === 'leave' ? 0.7 : 0.45)
      ) {
        mode = 'station';
        station = sample.station;
      }
      const passed = sample.stationLocal.filter((v) => v >= 0.98).length;

      // White veil over the last plants so the closing card reads cleanly and the page
      // hands off seamlessly to the white section below.
      const veil = smoothstep(
        lastDwellEnd + (1 - lastDwellEnd) * 0.08,
        lastDwellEnd + (1 - lastDwellEnd) * 0.6,
        p
      );
      if (outroVeilRef.current && Math.abs(veil - lastVeil) > 0.002) {
        lastVeil = veil;
        outroVeilRef.current.style.opacity = veil.toFixed(3);
        outroVeilRef.current.style.visibility = veil > 0.001 ? 'visible' : 'hidden';
      }

      if (
        mode !== lastHud.mode ||
        station !== lastHud.station ||
        passed !== lastHud.passed
      ) {
        lastHud = { mode, station, passed };
        setHud(lastHud);
      }

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
      }
      if (station !== null) {
        const local = sample.stationLocal[station] ?? 0;
        if (scanFillRef.current) {
          scanFillRef.current.style.transform = `scaleX(${local.toFixed(4)})`;
        }
        const label = stepLabel(local);
        const stepEl = scanStepRef.current;
        if (stepEl && (label !== lastStep || stepEl !== lastStepEl)) {
          lastStep = label;
          lastStepEl = stepEl;
          stepEl.textContent = label;
        }
      } else {
        lastStep = '';
      }
    };

    const frame = (now: number) => {
      const rawMs = now - lastTime;
      const dt = Math.min(0.033, Math.max(0.001, rawMs / 1000));
      lastTime = now;
      if (activeRef.current) governQuality(rawMs);
      elapsed += dt;

      // Double-stage critically damped scroll smoothing turns chunky mouse-wheel ticks into silky motion
      const target = Math.min(1, Math.max(0, progressRef.current));
      const prevSmoothed = smoothed;
      if (reducedMotion) {
        midSmoothed = target;
        smoothed += (target - smoothed) * (1 - Math.exp(-dt * 16));
      } else {
        const k = 1 - Math.exp(-dt * 10.5);
        midSmoothed += (target - midSmoothed) * k;
        smoothed += (midSmoothed - smoothed) * k;
      }
      if (Math.abs(target - smoothed) < 1e-5 && Math.abs(target - midSmoothed) < 1e-5) {
        midSmoothed = target;
        smoothed = target;
      }
      const walk = dt > 0 ? Math.min(1, (Math.abs(smoothed - prevSmoothed) / dt) * 20) : 0;

      sampleLeafTunnelTour(tour, smoothed, camPos, lookAt, sample);
      updateHud(smoothed);

      if (!renderer) return;

      // Interactive pointer parallax gaze (gentle head-look without breaking scroll tour)
      const ptrK = 1 - Math.exp(-dt * 4.5);
      pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * ptrK;
      pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * ptrK;

      camera.position.copy(camPos);
      if (!reducedMotion) {
        camera.position.y += Math.sin(elapsed * 1.1) * 0.008 - pointerSmooth.y * 0.045;
        camera.position.x += Math.sin(elapsed * 0.7) * 0.006 + pointerSmooth.x * 0.085;
      }
      tmpVec.copy(lookAt);
      if (!reducedMotion) {
        tmpVec.x += pointerSmooth.x * 0.34;
        tmpVec.y -= pointerSmooth.y * 0.18;
      }
      camera.lookAt(tmpVec);
      camera.updateMatrixWorld();

      stations.forEach((s, i) => {
        const local = sample.stationLocal[i] ?? 0;
        const focus = sample.station === i ? sample.focus : 0;

        s.padMat.opacity = 0.1 + focus * 0.4;

        // Symptom markers render on the phone-only layer: they show up on the phone screen
        // while scanning, never directly on the leaf the player sees.
        const markerVis =
          smoothstep(0.14, 0.24, local) * (1 - smoothstep(0.52, 0.58, local)) * focus;
        const pulse = reducedMotion ? 1 : 0.7 + 0.3 * Math.sin(elapsed * 4);
        s.markerMat.opacity = markerVis * pulse;
        s.markers.forEach((m, mi) => {
          m.scale.setScalar(reducedMotion ? 1 : 1 + 0.16 * Math.sin(elapsed * 4 + mi));
        });

        s.flipper.rotation.x = smoothstep(PHASE.flipStart, PHASE.flipEnd, local) * Math.PI;
        // Specimen leaves breathe gently in the same breeze as the rows.
        s.swayer.rotation.z = 0.1 + (reducedMotion ? 0 : Math.sin(elapsed * 0.9 + i) * 0.025);
        s.swayer.rotation.y = reducedMotion ? 0 : Math.sin(elapsed * 1.3 + i * 1.7) * 0.035;
        s.swayer.rotation.x = reducedMotion ? 0 : Math.sin(elapsed * 1.7 + i) * 0.03;
      });

      const focused = sample.station !== null ? stations[sample.station] : undefined;
      if (focused) {
        tmpVec.copy(focused.normal).multiplyScalar(0.7).add(focused.anchor);
        tmpVec.y += 0.3;
        focusLight.position.copy(tmpVec);
        focusLight.intensity = sample.focus * 1.7;
      } else {
        focusLight.intensity = 0;
      }

      // ---------- Cinematic weather, wind gusts, clouds, birds, sunbeams, wet reflections & storm lightning ----------
      const preset = WEATHER_PRESETS[weatherRef.current];
      const lerpK = 1 - Math.exp(-dt * 2.8);

      // Storm lightning flash generator (multi-pulse authentic flash + synchronized rolling thunder in Petir mode)
      if (weatherRef.current === 'petir' && !pauseWorld) {
        if (stormTriggerRef.current) {
          stormTriggerRef.current = false;
          lightningTimer = 0.35;
        }
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningIntensity = 1.0;
          lightningSubPulse = 0.22;
          activeBoltIdx = (activeBoltIdx + 1 + Math.floor(Math.random() * 2)) % atmosphere.lightningBolts.length;
          lightningTimer = 3.2 + Math.random() * 2.8;
          audioRef.current?.triggerThunder();
        } else if (lightningSubPulse > 0) {
          lightningSubPulse -= dt;
          if (lightningSubPulse <= 0 && lightningIntensity < 0.45) {
            lightningIntensity = 0.78;
          }
        }
      } else {
        lightningSubPulse = 0;
      }
      lightningIntensity = Math.max(0, lightningIntensity - dt * 5.2);
      atmosphere.lightningFlash.value = lightningIntensity;

      atmosphere.lightningBolts.forEach((b, bi) => {
        const boltAmt = bi === activeBoltIdx ? lightningIntensity : 0;
        b.coreMat.opacity = boltAmt > 0.04 ? Math.min(1, boltAmt * 1.15) : 0;
        b.haloMat.opacity = boltAmt > 0.04 ? Math.min(0.68, boltAmt * 0.72) : 0;
      });
      lightningLight.intensity = lightningIntensity * 4.8;

      // Smooth atmospheric lighting, sky dome, clouds & fog interpolation
      skyColor.lerp(preset.bg, lerpK);
      fogRef.color.lerp(preset.fog, lerpK);
      fogRef.near += (preset.fogNear - fogRef.near) * lerpK;
      fogRef.far += (preset.fogFar - fogRef.far) * lerpK;
      atmosphere.skyMat.color.lerp(preset.skyTint, lerpK);
      atmosphere.cloudLobeMat.color.lerp(preset.cloudTint, lerpK);
      atmosphere.cloudLobeMat.emissive.lerp(preset.cloudEmissive, lerpK);
      atmosphere.cloudLobeMat.emissiveIntensity +=
        (preset.cloudEmissiveIntensity + lightningIntensity * 0.65 - atmosphere.cloudLobeMat.emissiveIntensity) *
        Math.min(1, lerpK * 2.2);
      atmosphere.farCloudMat.color.lerp(preset.cloudTint, lerpK);
      atmosphere.farCloudMat.opacity += (preset.farCloudOpacity - atmosphere.farCloudMat.opacity) * lerpK;

      // Radiant open-sky sun & layered highland mountain silhouettes
      atmosphere.sunVisualGroup.position.y += (preset.sunVisualY - atmosphere.sunVisualGroup.position.y) * lerpK;
      atmosphere.sunVisualGroup.lookAt(camera.position);
      atmosphere.sunDiscMat.opacity += (preset.sunDiscOpacity - atmosphere.sunDiscMat.opacity) * lerpK;
      atmosphere.sunHaloMat.opacity += (preset.sunDiscOpacity * 0.85 - atmosphere.sunHaloMat.opacity) * lerpK;
      atmosphere.sunHaloMat.color.lerp(preset.sunHaloColor, lerpK);
      atmosphere.sunVisualGroup.visible = atmosphere.sunDiscMat.opacity > 0.02;
      atmosphere.mountainNearMat.color.lerp(preset.mountainNear, lerpK);
      atmosphere.mountainFarMat.color.lerp(preset.mountainFar, lerpK);

      sun.color.lerp(preset.sunColor, lerpK);
      sun.intensity += (preset.sunIntensity - sun.intensity) * lerpK;
      sun.position.lerp(preset.sunPos, lerpK);
      hemi.color.lerp(preset.hemiSky, lerpK);
      hemi.groundColor.lerp(preset.hemiGround, lerpK);
      hemi.intensity += (preset.hemiIntensity + lightningIntensity * 1.4 - hemi.intensity) * Math.min(1, lerpK * 2.5);
      rimFill.color.lerp(preset.rimColor, lerpK);
      rimFill.intensity += (preset.rimIntensity - rimFill.intensity) * lerpK;
      curEnvIntensity += (preset.envIntensity - curEnvIntensity) * lerpK;
      scene.environmentIntensity = curEnvIntensity + lightningIntensity * 0.85;
      curExposure += (preset.exposure - curExposure) * lerpK;
      renderer.toneMappingExposure = curExposure + lightningIntensity * 0.24;

      // Dynamic wind gusts + rain + wetness PBR transition (always live unless explicitly paused)
      const gustPulse = pauseWorld ? 1 : 1 + 0.18 * Math.sin(elapsed * 0.85) + 0.1 * Math.sin(elapsed * 2.1);
      atmosphere.windStrength.value += (preset.wind * gustPulse - atmosphere.windStrength.value) * lerpK;
      atmosphere.rainOpacity.value += (preset.rain - atmosphere.rainOpacity.value) * lerpK;
      atmosphere.wetness.value += (preset.wetness - atmosphere.wetness.value) * lerpK;
      const wet = atmosphere.wetness.value;

      // Wet ground, soil, walkway stone & greenhouse polycarbonate glossy reflection response
      atmosphere.aisleMat.roughness = 0.86 - wet * 0.66;
      atmosphere.aisleMat.metalness = 0.04 + wet * 0.2;
      atmosphere.aisleMat.envMapIntensity = 1.0 + wet * 1.5;
      atmosphere.aisleMat.color.copy(whiteColor).lerp(wetAisleColor, wet * 0.55);

      atmosphere.floorMat.roughness = 0.96 - wet * 0.58;
      atmosphere.floorMat.envMapIntensity = 1.0 + wet * 1.1;
      atmosphere.floorMat.color.copy(whiteColor).lerp(wetFloorColor, wet * 0.5);

      atmosphere.soilMat.roughness = 0.96 - wet * 0.44;
      atmosphere.soilMat.color.copy(whiteColor).lerp(wetSoilColor, wet * 0.42);

      atmosphere.mulchMat.roughness = 0.42 - wet * 0.3;
      atmosphere.mulchMat.envMapIntensity = 1.0 + wet * 1.4;

      atmosphere.skinMat.roughness = 0.12 - wet * 0.08;
      atmosphere.skinMat.opacity = 0.075 + wet * 0.075;
      atmosphere.skinMat.envMapIntensity = 1.0 + wet * 1.6;

      atmosphere.lampMat.color.lerp(preset.lampColor, lerpK);
      atmosphere.puddleMat.opacity = wet * 0.72;
      (atmosphere.reflectionMat.uniforms.uSkyColor!.value as THREE.Color).lerp(preset.reflSky, lerpK);
      (atmosphere.reflectionMat.uniforms.uLampColor!.value as THREE.Color).lerp(preset.lampColor, lerpK);

      // Dust bokeh & specular light glints ("kilatan cahaya")
      atmosphere.dustMat.color.lerp(preset.dustColor, lerpK);
      atmosphere.dustMat.opacity += (preset.dustOpacity - atmosphere.dustMat.opacity) * lerpK;
      atmosphere.glintMat.color.lerp(preset.glintColor, lerpK);
      atmosphere.glintMat.opacity += (preset.glintOpacity - atmosphere.glintMat.opacity) * lerpK;

      // Volumetric sunbeams / god rays breathing gently through the glass arches
      curShaftOpacity += (preset.shaftOpacity - curShaftOpacity) * lerpK;
      atmosphere.sunShafts.forEach((shaft) => {
        const shimmer = pauseWorld ? 1 : 0.78 + 0.22 * Math.sin(elapsed * 0.75 + shaft.phase);
        shaft.mat.color.lerp(preset.shaftColor, lerpK);
        shaft.mat.opacity = shaft.baseOpacity * curShaftOpacity * shimmer;
        shaft.mesh.visible = shaft.mat.opacity > 0.004;
      });

      // Raindrop splash ripples expanding organically across the wet walkway puddles
      atmosphere.splashMat.opacity = wet * 0.58;
      atmosphere.splashMesh.visible = wet > 0.03;
      if (wet > 0.03) {
        for (let si = 0; si < atmosphere.splashSpecs.length; si++) {
          const sp = atmosphere.splashSpecs[si]!;
          const t = (elapsed * sp.speed + sp.phase) % 1;
          const sc = (0.14 + t * 0.86) * sp.maxScale * (1 - Math.max(0, (t - 0.82) / 0.18));
          splashDummy.position.set(sp.x, 0.016, sp.z);
          splashDummy.rotation.set(0, sp.phase * 6.28, 0);
          splashDummy.scale.setScalar(Math.max(0.001, sc));
          splashDummy.updateMatrix();
          atmosphere.splashMesh.setMatrixAt(si, splashDummy.matrix);
        }
        atmosphere.splashMesh.instanceMatrix.needsUpdate = true;
      }

      // Sculpted 2-joint articulated 3D highland birds: fluid flapping + smooth soaring thermal glides
      const birdSpeedMul = weatherRef.current === 'petir' ? 1.48 : weatherRef.current === 'hujan' ? 1.24 : 1.0;
      atmosphere.birds.forEach((b, bi) => {
        const ang = (pauseWorld ? 0 : elapsed * b.speed * birdSpeedMul) + b.phase;
        const nx = b.baseX + Math.cos(ang) * b.rx;
        const nz = b.baseZ + Math.sin(ang) * b.rz;
        const climbSlope = Math.cos(ang * 1.5 + bi) * 0.65;
        const ny = b.baseY + Math.sin(ang * 1.5 + bi) * 0.65 + (wet > 0.5 ? 1.5 : 0);
        const dx = -Math.sin(ang) * b.rx;
        const dz = Math.cos(ang) * b.rz;

        b.group.position.set(nx, ny, nz);
        // Smooth aerodynamic yaw + gentle pitch into climb/descent + banked turn roll
        b.group.rotation.set(
          -climbSlope * 0.14,
          Math.atan2(dx, dz),
          -Math.cos(ang) * 0.28
        );

        // Smooth blend between active wingbeats (flapBlend ~ 1) and long graceful glides (flapBlend ~ 0)
        const rawCycle = 0.5 + 0.5 * Math.sin(elapsed * 0.42 + b.glidePhase);
        const flapBlend = pauseWorld
          ? 0
          : Math.min(1, Math.max(0, (rawCycle - 0.32) / 0.28));
        const smoothFlap = flapBlend * flapBlend * (3 - 2 * flapBlend);

        const p = elapsed * b.flapSpeed + b.phase * 3.0;
        // Asymmetric real-bird wingbeat: stronger downstroke + phase-lagged outer primary wingtip fold
        const innerWave = Math.sin(p) + 0.22 * Math.sin(2 * p);
        const outerWave = Math.sin(p - 0.85) + 0.18 * Math.sin(2 * (p - 0.85));

        const glideInner = 0.16; // gentle soaring dihedral
        const glideOuter = -0.07; // relaxed primary feather arch
        const innerAngle = glideInner * (1 - smoothFlap) + (innerWave * 0.48 + 0.08) * smoothFlap;
        const outerAngle = glideOuter * (1 - smoothFlap) + (outerWave * 0.58 - 0.12) * smoothFlap;
        const wingTwist = Math.cos(p) * 0.14 * smoothFlap;

        b.leftInner.rotation.z = -innerAngle;
        b.leftInner.rotation.x = wingTwist;
        b.leftOuter.rotation.z = -outerAngle;

        b.rightInner.rotation.z = innerAngle;
        b.rightInner.rotation.x = wingTwist;
        b.rightOuter.rotation.z = outerAngle;

        // Subtle counter-phase body lift on downstroke + stabilizing tail pitch
        b.bodyGroup.position.y = -innerWave * 0.038 * smoothFlap;
        b.tail.rotation.x = 0.06 - climbSlope * 0.18 + innerWave * 0.06 * smoothFlap;
      });

      // Living exterior & interior world animations (NEVER frozen by OS reduced-motion!)
      if (!pauseWorld) {
        const windSpd = atmosphere.windStrength.value;
        // Living exterior world: hillside wind turbines spinning briskly with live wind strength
        atmosphere.windmills.forEach((wm) => {
          wm.rotor.rotation.z -= dt * (1.85 + windSpd * 1.45) * wm.speedMul;
        });

        // Living exterior world: autonomous 3D agricultural patrol drone flying right past the clear side arches
        const droneT = elapsed * 0.34;
        const dX = Math.sin(droneT) * 5.6;
        const dZ = -22 + Math.cos(droneT * 0.65) * 19.5;
        const dY = (wet > 0.5 ? 5.2 : 3.75) + Math.sin(elapsed * 1.9) * 0.36;
        const dVx = Math.cos(droneT) * 5.6;
        const dVz = -Math.sin(droneT * 0.65) * 12.6;
        atmosphere.drone.group.position.set(dX, dY, dZ);
        atmosphere.drone.group.rotation.set(
          0.09,
          Math.atan2(dVx, dVz),
          -Math.cos(droneT) * 0.18
        );
        atmosphere.drone.rotors.forEach((r, ri) => {
          r.rotation.y += dt * (ri % 2 === 0 ? 38 : -38);
        });
        const beaconOn = Math.sin(elapsed * 5.5) > -0.15;
        atmosphere.drone.beaconMat.color.setHex(beaconOn ? 0x6bf593 : 0x1e5c35);
        atmosphere.drone.beamMat.opacity = (1 - wet * 0.35) * (0.14 + 0.06 * Math.sin(elapsed * 3.4));

        // Living exterior world: tumbling sunlit wind-blown leaves drifting outside the glasshouse walls
        for (let li = 0; li < atmosphere.windLeafSpecs.length; li++) {
          const lf = atmosphere.windLeafSpecs[li]!;
          const driftT = elapsed * (0.65 + windSpd * 0.45);
          const spanY = 5.8;
          const ly = ((lf.y - driftT * lf.speedY) % spanY + spanY) % spanY + 0.3;
          const lx = lf.x + Math.sin(driftT * lf.speedX + lf.phase) * 1.45;
          const lz = lf.z + Math.cos(driftT * 0.55 + lf.phase) * 2.2;
          leafDummy.position.set(lx, ly, lz);
          leafDummy.rotation.set(
            elapsed * lf.spin + lf.phase,
            elapsed * lf.spin * 0.7 + lf.phase,
            Math.sin(elapsed * 2.2 + lf.phase) * 0.9
          );
          leafDummy.scale.setScalar(lf.scale);
          leafDummy.updateMatrix();
          atmosphere.windLeaves.setMatrixAt(li, leafDummy.matrix);
        }
        atmosphere.windLeaves.instanceMatrix.needsUpdate = true;

        // Living exterior world: oscillating agricultural sprinklers on outdoor raised beds
        const sprinklerDry = Math.max(0, 1 - wet * 1.6);
        atmosphere.sprinklers.forEach((sp) => {
          sp.head.rotation.y = Math.sin(elapsed * 0.85 + sp.phase) * 1.45;
          sp.sprayMat.opacity = sprinklerDry * (0.26 + 0.08 * Math.sin(elapsed * 6.5 + sp.phase));
          sp.head.visible = true;
        });

        // Living interior world: painted swallowtail & monarch 3D butterflies (organic flower-to-flower flutter)
        const dryFactor = Math.max(0, 1 - wet * 2.2);
        atmosphere.butterflies.forEach((bf) => {
          bf.group.visible = dryFactor > 0.05;
          if (!bf.group.visible) return;
          // Smooth speed modulation so butterflies occasionally hover near blossoms before darting onward
          const hoverSlow = 0.32 * Math.sin(elapsed * 0.55 + bf.phase * 1.7);
          const bt = elapsed * bf.speed + hoverSlow + bf.phase;
          const flapWave = Math.sin(elapsed * bf.flapSpeed + bf.phase * 4.0);
          const bx = bf.baseX + Math.sin(bt) * bf.ampX + Math.sin(bt * 2.3) * 0.08;
          const by = bf.baseY + Math.sin(bt * 1.6 + 0.6) * bf.ampY - flapWave * 0.014;
          const bz = bf.baseZ + Math.cos(bt * 0.72) * bf.ampZ;
          const bVx = Math.cos(bt) * bf.ampX * bf.speed;
          const bVz = -Math.sin(bt * 0.72) * bf.ampZ * bf.speed * 0.72;
          bf.group.position.set(bx, by, bz);
          bf.group.rotation.set(0.16, Math.atan2(bVx, bVz), Math.sin(bt * 2.1) * 0.14);
          // Natural asymmetric butterfly wingbeat (opens wide then closes nearly upright)
          const bFlap = flapWave * 0.88 + 0.16;
          bf.leftWing.rotation.z = -bFlap;
          bf.rightWing.rotation.z = bFlap;
        });

        // Living interior world: fuzzy 3D pollinator bumblebees hovering around tomato blossoms
        atmosphere.bees.forEach((bee) => {
          bee.group.visible = dryFactor > 0.08;
          if (!bee.group.visible) return;
          const t = elapsed * bee.speed + bee.phase;
          const bx = bee.baseX + Math.sin(t * 1.3) * 0.16 + Math.sin(t * 3.1) * 0.03;
          const by = bee.baseY + Math.sin(t * 2.1 + 0.5) * 0.09;
          const bz = bee.baseZ + Math.cos(t * 0.9) * 0.34;
          const bVx = Math.cos(t * 1.3) * 0.16;
          const bVz = -Math.sin(t * 0.9) * 0.34;
          bee.group.position.set(bx, by, bz);
          bee.group.rotation.set(0.08, Math.atan2(bVx, bVz), Math.sin(t * 2.5) * 0.1);
          const buzz = Math.sin(elapsed * 46 + bee.phase * 5.0) * 0.65;
          bee.leftWing.rotation.z = -buzz - 0.12;
          bee.rightWing.rotation.z = buzz + 0.12;
        });

        // Living interior world: periodic cooling mist plumes drifting down from overhead brass nozzles
        const mistActive = Math.max(0, 1 - wet * 1.5);
        atmosphere.mistMat.opacity = mistActive * 0.24;
        atmosphere.mistMesh.visible = mistActive > 0.04;
        if (atmosphere.mistMesh.visible) {
          for (let mi = 0; mi < atmosphere.mistSpecs.length; mi++) {
            const ms = atmosphere.mistSpecs[mi]!;
            const mt = (elapsed * ms.speed + ms.phase) % 1;
            const sc = (0.25 + mt * 1.15) * (1 - Math.max(0, (mt - 0.75) / 0.25));
            mistDummy.position.set(
              ms.x + Math.sin(elapsed * 0.8 + ms.phase * 6) * 0.14 * mt,
              ms.y - mt * 0.85,
              ms.z
            );
            mistDummy.lookAt(camera.position);
            mistDummy.scale.setScalar(Math.max(0.001, sc));
            mistDummy.updateMatrix();
            atmosphere.mistMesh.setMatrixAt(mi, mistDummy.matrix);
          }
          atmosphere.mistMesh.instanceMatrix.needsUpdate = true;
        }

        // Live heartbeat pulse on greenhouse IoT microclimate sensor LEDs
        const ledPulse = 0.5 + 0.5 * Math.sin(elapsed * 3.4);
        atmosphere.sensorLedMat.color.setRGB(
          0.18 + ledPulse * 0.25,
          0.55 + ledPulse * 0.42,
          0.28 + ledPulse * 0.26
        );
      }

      if (!pauseWorld) {
        const windSpeed = atmosphere.windStrength.value;
        tunnel.windTime.value = elapsed;
        cloudYaw += dt * (0.032 + windSpeed * 0.018);
        tunnel.clouds.rotation.y = cloudYaw;
        tunnel.clouds.position.x = Math.sin(elapsed * 0.14) * (3.6 + windSpeed * 0.9);

        // Specimen leaves also react subtly to stronger storm breezes
        stations.forEach((s, i) => {
          const wAmp = Math.min(2.2, 0.75 + windSpeed * 0.45);
          s.swayer.rotation.z = 0.1 + Math.sin(elapsed * (0.95 + windSpeed * 0.2) + i) * 0.025 * wAmp;
          s.swayer.rotation.y = Math.sin(elapsed * 1.35 + i * 1.7) * 0.035 * wAmp;
          s.swayer.rotation.x = Math.sin(elapsed * 1.75 + i) * 0.03 * wAmp;
        });
      }

      // ---------- First-person hands & phone ----------
      const focusedStation = sample.station !== null ? stations[sample.station] : undefined;
      const raiseTarget =
        lastHud.mode === 'station' ? smoothstep(0.35, 0.9, sample.focus) : 0;
      raise += (raiseTarget - raise) * (1 - Math.exp(-dt * 5));
      const sideTarget = compact ? 1 : (focusedStation && raiseTarget > 0 ? focusedStation.side : 1);
      phoneSide += (sideTarget - phoneSide) * (1 - Math.exp(-dt * 4));
      if (!reducedMotion) walkPhase += dt * (2 + 8 * walk);

      const pose = compact ? PHONE_POSE.compact : PHONE_POSE.desktop;
      const lerpN = (a: number, b: number) => a + (b - a) * raise;
      const ndcX = lerpN(pose.lowered[0], pose.raised[0] * (compact ? 1 : phoneSide));
      const ndcY = lerpN(pose.lowered[1], pose.raised[1]);
      const dist = lerpN(pose.lowered[2], pose.raised[2]);
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const tanH = tanV * camera.aspect;
      const bob = reducedMotion ? 0 : 0.35 + walk;
      rigLocalPos.set(
        ndcX * dist * tanH + Math.sin(walkPhase) * 0.004 * bob,
        ndcY * dist * tanV + Math.abs(Math.sin(walkPhase)) * 0.006 * bob - 0.003 * bob,
        -dist
      );
      const sideSign = Math.sign(ndcX) || 1;
      rigLocalEuler.set(
        lerpN(-0.95, -0.14),
        lerpN(-0.2, -sideSign * 0.12),
        lerpN(0.14, sideSign * 0.03) + Math.sin(walkPhase) * 0.02 * bob
      );
      rigLocalQuat.setFromEuler(rigLocalEuler);
      rig.root.position.copy(rigLocalPos).applyMatrix4(camera.matrixWorld);
      rig.root.quaternion.copy(camera.quaternion).multiply(rigLocalQuat);
      // One hand while walking, second hand joins once the phone is raised to scan.
      rig.setGrip(smoothstep(0.45, 0.95, raise));
      rig.root.updateMatrixWorld(true);

      tmpVec.set(0.7, 1.4, 0.9).applyMatrix4(camera.matrixWorld);
      viewKey.position.copy(tmpVec);
      viewKey.target.position.copy(rig.root.position);
      viewKey.target.updateMatrixWorld();

      // Phone preview camera: from the rear lens toward the leaf (or straight ahead while walking)
      rig.lens.getWorldPosition(rig.phoneCam.position);
      camera.getWorldDirection(camForward);
      phoneAim.copy(camera.position).addScaledVector(camForward, 6);
      if (focusedStation) phoneAim.lerp(focusedStation.anchor, raise);
      rig.phoneCam.lookAt(phoneAim);

      const phoneLocal =
        lastHud.station !== null ? (sample.stationLocal[lastHud.station] ?? 0) : 0;
      if (lastHud.mode === 'station' && lastHud.station !== null) {
        const cls = TOMATO_DISEASE_CLASSES[lastHud.station]!;
        rig.setUi(
          'inspect',
          `Titik ${String(lastHud.station + 1).padStart(2, '0')} · ${shortDiseaseLabel(cls)}`,
          stepLabel(phoneLocal)
        );
      } else {
        rig.setUi(
          'standby',
          lastHud.mode === 'outro' ? 'Inspeksi selesai' : 'Arahkan ke daun',
          lastHud.mode === 'intro'
            ? 'Masuk ke lorong'
            : lastHud.mode === 'outro'
              ? '6 dari 6 titik diperiksa'
              : 'Menuju titik berikutnya'
        );
      }
      const phoneScanFade =
        lastHud.mode === 'station'
          ? smoothstep(PHASE.scanStart, PHASE.scanStart + 0.06, phoneLocal) *
            (1 - smoothstep(PHASE.scanEnd - 0.06, PHASE.scanEnd, phoneLocal)) *
            raise
          : 0;
      const phoneSweep = (elapsed * 0.9) % 1;
      const [scanTop, scanBottom] = rig.scanRange;
      rig.scanLine.position.y = scanTop + (scanBottom - scanTop) * phoneSweep;
      rig.scanLineMat.opacity = phoneScanFade * 0.95;

      // Synchronized smartphone scanning audio (focus lock, optical scan beam sweep, scan confirm, leaf flip)
      if (lastHud.mode === 'station' && lastHud.station !== null) {
        if (prevSoundStation !== lastHud.station) {
          prevSoundStation = lastHud.station;
          prevScanCompletedFor = null;
          prevFlipPlayedFor = null;
          audioRef.current?.triggerPhoneFocus();
        }
        if (phoneScanFade > 0.25 && phoneSweep < prevPhoneSweep) {
          audioRef.current?.triggerScanSweep();
        }
        if (phoneLocal >= PHASE.scanEnd && prevScanCompletedFor !== lastHud.station) {
          prevScanCompletedFor = lastHud.station;
          audioRef.current?.triggerScanComplete();
        }
        if (phoneLocal >= PHASE.flipStart && prevFlipPlayedFor !== lastHud.station) {
          prevFlipPlayedFor = lastHud.station;
          audioRef.current?.triggerLeafFlip();
        }
      } else {
        prevSoundStation = null;
      }
      prevPhoneSweep = phoneSweep;

      frameCount++;
      // Render phone live viewfinder at smooth 30fps while inspecting (2 frames) and 15fps while walking (4 frames)
      // so the main 3D scene + scroll stay locked at silky 60fps even on laptop integrated GPUs.
      const phoneEvery =
        raise > 0.08
          ? compact || perfDegraded
            ? 3
            : 2
          : compact || perfDegraded
            ? 6
            : 4;
      if (frameCount === 1 || frameCount % phoneEvery === 0) {
        renderer.setRenderTarget(rig.renderTarget);
        renderer.render(scene, rig.phoneCam);
        renderer.setRenderTarget(null);
      }

      renderer.render(scene, camera);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(viewScene, camera);
      renderer.autoClear = true;
    };

    const loop = (now: number) => {
      rafId = 0;
      if (!activeRef.current) return;
      frame(now);
      rafId = requestAnimationFrame(loop);
    };

    const syncLoop = () => {
      if (activeSignalRef) activeRef.current = activeSignalRef.current;
      const shouldPlay = ready && activeRef.current && !document.hidden;
      if (shouldPlay && rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      } else if (!shouldPlay && rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      audioRef.current?.setActive(shouldPlay);
    };
    syncLoopRef.current = syncLoop;
    document.addEventListener('visibilitychange', syncLoop);

    // Failsafe visibility guard: if the tunnel mounts while already visible in viewport, start live loop immediately
    const visibilityGuard =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (entry && entry.isIntersecting && entry.intersectionRatio > 0.15) {
                if (activeSignalRef && !activeSignalRef.current) {
                  // Only wake if parent hasn't scrolled past the tunnel
                  if (progressRef.current < 0.99 && progressRef.current > 0.01) {
                    activeSignalRef.current = true;
                  }
                }
                syncLoop();
              }
            },
            { threshold: [0.15] }
          )
        : null;
    visibilityGuard?.observe(container);

    // Compile every shader variant (eye view, phone render target, hands overlay) off the
    // critical path first, so the first frames of the walk don't hitch on program linking.
    let ready = false;
    let disposed = false;
    const start = () => {
      if (disposed) return;
      ready = true;
      lastTime = performance.now();
      // Paint one frame immediately so the tunnel mouth is ready behind the hero fade.
      frame(lastTime);
      syncLoop();
    };
    if (renderer) {
      const r = renderer;
      const warmUp = async () => {
        r.setRenderTarget(rig.renderTarget);
        const phonePass = r.compileAsync(scene, rig.phoneCam);
        r.setRenderTarget(null);
        await Promise.all([
          phonePass,
          r.compileAsync(scene, camera),
          r.compileAsync(viewScene, camera),
        ]);
      };
      warmUp()
        .catch(() => undefined)
        .finally(start);
    } else {
      start();
    }

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.fov = fovForAspect(camera.aspect);
      camera.updateProjectionMatrix();
      const nextCompact = isCompactViewport(w, h);
      if (nextCompact !== compact) {
        compact = nextCompact;
        tour = makeTour();
        dwellRangesRef.current = tour.dwellRanges;
      }
      pixelRatio = Math.min(Math.max(pixelRatio, minPixelRatio()), maxPixelRatio());
      renderer?.setPixelRatio(pixelRatio);
      renderer?.setSize(w, h, false);
      if (ready && !activeRef.current) frame(performance.now());
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      rafId = 0;
      syncLoopRef.current = null;
      document.removeEventListener('visibilitychange', syncLoop);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      visibilityGuard?.disconnect();
      resizeObserver.disconnect();
      tunnel.dispose();
      rig.dispose();
      envTarget?.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      }
    };
  }, [progressRef, activeSignalRef]);

  const stationClass = hud.station !== null ? TOMATO_DISEASE_CLASSES[hud.station] : null;
  const guide = stationClass ? DISEASE_GUIDES[stationClass] : null;
  // Even stations sit on the left wall, so the card docks on the right (and vice versa).
  const cardOnRight = hud.station !== null && hud.station % 2 === 0;

  return (
    <div className={cn('relative h-full w-full overflow-hidden bg-[#E8EFE4]', className)}>
      <div ref={mountRef} className="absolute inset-0" />

      {webglUnsupported && (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#F7FAF5_0%,#DCE7D6_70%)]" />
      )}

      {/* Outro veil: fades the tunnel to white behind the closing card */}
      <div
        ref={outroVeilRef}
        aria-hidden="true"
        style={{ opacity: 0, visibility: 'hidden' }}
        className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.9)_0%,rgba(255,255,255,0.78)_45%,rgba(243,244,241,0.6)_100%)]"
      >
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-[#F3F4F1]" />
      </div>

      {/* Legibility veils — subtle & adaptive to weather mood */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b to-transparent transition-colors duration-500',
          weather === 'petir' || weather === 'hujan'
            ? 'from-[#14232B]/40 via-[#14232B]/12'
            : 'from-[#F3F4F1]/60 via-[#F3F4F1]/18'
        )}
      />
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t to-transparent transition-colors duration-500',
          weather === 'petir' || weather === 'hujan'
            ? 'from-[#122026]/30'
            : 'from-[#F3F4F1]/28'
        )}
      />

      {/* Header: title, station stepper (desktop + mobile arrows), overall progress, skip */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 px-3 pt-3.5 sm:px-6 sm:pt-5 lg:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-3">
          <div className="inline-flex shrink-0 items-center gap-1.5 sm:gap-2 whitespace-nowrap rounded-full border border-[#DDE5D8] bg-white/95 px-3 py-1.5 sm:px-3.5 sm:py-2 shadow-[0_6px_20px_-8px_rgba(20,38,28,0.22)]">
            <ScanLine className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#1D9A5C]" />
            <span className="text-xs font-semibold text-[#174C38]">
              <span className="sm:hidden">Lorong 3D</span>
              <span className="hidden sm:inline">Lorong Inspeksi Daun</span>
            </span>
          </div>

          {/* Desktop interactive stepper with Prev/Next quick navigation */}
          <div className="pointer-events-auto hidden md:flex items-center gap-1 rounded-full border border-[#DDE5D8] bg-white/95 p-1 shadow-[0_6px_20px_-8px_rgba(20,38,28,0.22)]">
            <button
              type="button"
              onClick={() => {
                if (hud.mode === 'outro') seekStation(TOMATO_DISEASE_CLASSES.length - 1);
                else if (hud.station !== null && hud.station > 0) seekStation(hud.station - 1);
                else onSeekProgress?.(0);
              }}
              disabled={hud.mode === 'intro'}
              aria-label="Titik sebelumnya"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[#174C38] transition-colors hover:bg-[#EEF3EA] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <ol aria-label="Titik inspeksi" className="flex items-center gap-0.5">
              {TOMATO_DISEASE_CLASSES.map((cls, i) => {
                const isCurrent = hud.mode === 'station' && hud.station === i;
                const isDone = i < hud.passed;
                return (
                  <li key={cls}>
                    <button
                      type="button"
                      onClick={() => seekStation(i)}
                      aria-current={isCurrent ? 'step' : undefined}
                      aria-label={`Menuju titik ${i + 1}: ${shortDiseaseLabel(cls)}`}
                      className={cn(
                        'flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D9A5C]/50',
                        isCurrent
                          ? 'bg-[#174C38] text-white'
                          : isDone
                            ? 'text-[#174C38] hover:bg-[#EEF3EA]'
                            : 'text-[#87948B] hover:bg-[#EEF3EA] hover:text-[#174C38]'
                      )}
                    >
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full transition-colors duration-200',
                          isCurrent ? 'bg-[#B8E986]' : isDone ? 'bg-[#1D9A5C]' : 'bg-[#CBD3C7]'
                        )}
                      />
                      <span className="hidden xl:inline">{shortDiseaseLabel(cls)}</span>
                      <span className="xl:hidden tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <button
              type="button"
              onClick={() => {
                const next = hud.station !== null ? hud.station + 1 : 0;
                if (next < TOMATO_DISEASE_CLASSES.length) seekStation(next);
                else onSeekProgress?.(0.96);
              }}
              disabled={hud.mode === 'outro'}
              aria-label="Titik berikutnya"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[#174C38] transition-colors hover:bg-[#EEF3EA] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Mobile compact Prev / Next quick-jump pill */}
          <div className="pointer-events-auto flex md:hidden items-center gap-1 rounded-full border border-[#DDE5D8] bg-white/95 px-1.5 py-1 shadow-[0_6px_20px_-8px_rgba(20,38,28,0.22)]">
            <button
              type="button"
              onClick={() => {
                if (hud.mode === 'outro') seekStation(TOMATO_DISEASE_CLASSES.length - 1);
                else if (hud.station !== null && hud.station > 0) seekStation(hud.station - 1);
                else onSeekProgress?.(0);
              }}
              disabled={hud.mode === 'intro'}
              aria-label="Titik sebelumnya"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#174C38] active:bg-[#EEF3EA] disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-1 text-[11px] font-semibold tabular-nums text-[#174C38]">
              {hud.station !== null
                ? `${String(hud.station + 1).padStart(2, '0')}/06`
                : hud.mode === 'outro'
                  ? '06/06'
                  : '00/06'}
            </span>
            <button
              type="button"
              onClick={() => {
                const next = hud.station !== null ? hud.station + 1 : 0;
                if (next < TOMATO_DISEASE_CLASSES.length) seekStation(next);
                else onSeekProgress?.(0.96);
              }}
              disabled={hud.mode === 'outro'}
              aria-label="Titik berikutnya"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#174C38] active:bg-[#EEF3EA] disabled:opacity-35"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <a
            href={skipHref}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#DDE5D8] bg-white/95 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-[#18231D] shadow-[0_6px_20px_-8px_rgba(20,38,28,0.22)] transition-colors hover:bg-white"
          >
            <span className="hidden sm:inline">Lewati Lorong</span>
            <span className="sm:hidden">Lewati</span>
            <ArrowDown className="h-3.5 w-3.5 text-[#174C38]" />
          </a>
        </div>
        <div className="mx-auto mt-2.5 sm:mt-3 h-[3px] max-w-7xl overflow-hidden rounded-full bg-white/75">
          <div
            ref={progressFillRef}
            style={{ transform: 'scaleX(0)' }}
            className="h-full w-full origin-left will-change-transform rounded-full bg-gradient-to-r from-[#174C38] via-[#1D9A5C] to-[#B8E986]"
          />
        </div>

        {/* Cinematic Atmosphere & Weather Switcher + Live Procedural Nature Audio Toggle */}
        <div className="mx-auto mt-2.5 flex max-w-7xl items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleToggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Matikan suara alam' : 'Aktifkan suara alam'}
            className={cn(
              'pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold shadow-[0_8px_24px_-10px_rgba(16,36,28,0.28)] backdrop-blur-md transition-all duration-200',
              soundEnabled
                ? 'border-[#174C38] bg-[#174C38] text-white'
                : 'border-[#DDE5D8]/90 bg-white/92 text-[#3D4E45] hover:bg-white hover:text-[#174C38]'
            )}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[#B8E986]" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-[#66766D]" />
            )}
            <span className="hidden sm:inline">
              {soundEnabled ? 'Suara Aktif' : 'Suara Bisu'}
            </span>
          </button>

          <div
            role="group"
            aria-label="Simulasi suasana cuaca lorong 3D"
            className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full border border-[#DDE5D8]/90 bg-white/90 p-1 shadow-[0_8px_24px_-10px_rgba(16,36,28,0.28)] backdrop-blur-md"
          >
            {WEATHER_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = weather === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleWeatherChange(opt.id)}
                  aria-pressed={isSelected}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D9A5C]/50',
                    isSelected
                      ? 'bg-[#174C38] text-white shadow-sm'
                      : 'text-[#4B5B53] hover:bg-[#EEF3EA] hover:text-[#174C38]'
                  )}
                >
                  <Icon
                    className={cn(
                      'h-3.5 w-3.5',
                      isSelected ? 'text-[#B8E986]' : 'text-[#5E6E65]'
                    )}
                  />
                  <span className={cn(isSelected ? 'inline' : 'hidden sm:inline')}>
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {hud.mode === 'intro' && (
          <motion.div
            key="intro"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-4 pb-6 sm:px-6 sm:pb-10 lg:px-8"
          >
            <div className="mx-auto max-w-7xl">
              <div className="pointer-events-auto max-w-md rounded-[24px] border border-[#E1E9DC] bg-white/96 p-6 shadow-[0_18px_46px_-14px_rgba(20,38,28,0.26)] sm:p-7">
                <h2 className="font-display text-2xl font-semibold leading-tight tracking-tight text-[#18231D] sm:text-[28px]">
                  Susuri lorong kebun, periksa daun satu per satu.
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#5E6D64]">
                  Kamera berhenti di 6 titik inspeksi untuk menunjukkan ciri visual
                  tiap kondisi daun tomat, dari sisi atas hingga sisi bawah daun.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => seekStation(0)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#174C38] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#103B2D]"
                  >
                    Mulai Susuri Lorong
                    <ChevronRight className="h-3.5 w-3.5 text-[#B8E986]" />
                  </button>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E6D64]">
                    <MousePointer2 className="h-3.5 w-3.5 text-[#1D9A5C]" />
                    atau gulir perlahan
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {hud.mode === 'station' && guide && stationClass && hud.station !== null && (
          <motion.div
            key={`station-${hud.station}`}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-3 pb-4 sm:px-6 sm:pb-8 lg:px-8"
          >
            <div
              className={cn(
                'mx-auto flex max-w-7xl',
                cardOnRight ? 'md:justify-end' : 'md:justify-start'
              )}
            >
              <article className="pointer-events-auto w-full rounded-[24px] border border-[#E1E9DC] bg-white/96 p-5 shadow-[0_22px_54px_-16px_rgba(20,38,28,0.28)] md:max-w-[380px] sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#718078]">
                    Titik {String(hud.station + 1).padStart(2, '0')} / 06
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[11px] font-semibold',
                      SEVERITY_CHIP[guide.severity].className
                    )}
                  >
                    {SEVERITY_CHIP[guide.severity].label}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <DiseaseLeafIllustration disease={stationClass} size="md" />
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold leading-snug text-[#18231D]">
                      {guide.indonesianName}
                    </h3>
                    <p className="truncate text-xs italic text-[#718078]">
                      {guide.scientificName.split('(')[0]?.trim()}
                    </p>
                  </div>
                </div>

                <ul className="mt-3.5 space-y-2 text-[13px] leading-relaxed text-[#3E4D44]">
                  {guide.visualSymptoms.slice(0, 2).map((symptom, si) => (
                    <li
                      key={symptom}
                      className={cn('flex gap-2', si > 0 && 'hidden sm:flex')}
                    >
                      <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D9A5C]" />
                      <span>{symptom}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 rounded-2xl bg-[#F3F6F0] px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#174C38]">
                      <Eye className="h-3.5 w-3.5" />
                      <span ref={scanStepRef}>Amati sisi atas daun</span>
                    </span>
                    <Link
                      to="/diseases"
                      className="inline-flex items-center gap-1 font-semibold text-[#5E6D64] transition-colors hover:text-[#174C38]"
                    >
                      Panduan
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#DCE5D8]">
                    <div
                      ref={scanFillRef}
                      style={{ transform: 'scaleX(0)' }}
                      className="h-full w-full origin-left will-change-transform rounded-full bg-[#1D9A5C]"
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      hud.station !== null && hud.station > 0
                        ? seekStation(hud.station - 1)
                        : onSeekProgress?.(0)
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#DCE5D8] bg-[#F7FAF5] px-3 py-1.5 text-[11px] font-semibold text-[#174C38] transition-colors hover:bg-[#EAF2E6]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = (hud.station ?? 0) + 1;
                      if (next < TOMATO_DISEASE_CLASSES.length) seekStation(next);
                      else onSeekProgress?.(0.96);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#174C38] px-3.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#103B2D]"
                  >
                    {(hud.station ?? 0) < TOMATO_DISEASE_CLASSES.length - 1
                      ? 'Titik Berikutnya'
                      : 'Selesai'}
                    <ChevronRight className="h-3.5 w-3.5 text-[#B8E986]" />
                  </button>
                </div>
              </article>
            </div>
          </motion.div>
        )}

        {hud.mode === 'outro' && (
          <motion.div
            key="outro"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-4"
          >
            <div className="pointer-events-auto w-full max-w-lg rounded-[28px] border border-[#E1E9DC] bg-white/96 p-7 text-center shadow-[0_24px_60px_-18px_rgba(20,38,28,0.28)] sm:p-9">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1D9A5C]">
                Inspeksi selesai · 6 dari 6 titik
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold leading-tight tracking-tight text-[#18231D] sm:text-3xl">
                Sekarang giliran daun di kebun Anda.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5E6D64] sm:text-base">
                Foto satu helai daun tomat untuk skrining awal langsung di perangkat,
                lalu bandingkan dengan panduan gejala.
              </p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  to="/diagnosis"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#174C38] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#103B2D]"
                >
                  Mulai Diagnosis
                  <ArrowUpRight className="h-4 w-4 text-[#B8E986]" />
                </Link>
                <a
                  href={skipHref}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[#D4DDD0] bg-white px-7 text-sm font-semibold text-[#18231D] transition-colors hover:bg-[#F3F6F0]"
                >
                  Lanjut Jelajahi
                  <ArrowDown className="h-4 w-4 text-[#174C38]" />
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
