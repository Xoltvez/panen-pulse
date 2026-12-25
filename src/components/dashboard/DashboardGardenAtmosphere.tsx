import { useEffect, useRef } from 'react';
import type { GardenTimePeriod, GardenWeatherMood } from './gardenTimePeriod';
import './dashboardAtmosphere.css';

interface DashboardGardenAtmosphereProps {
  period: GardenTimePeriod;
  weather: GardenWeatherMood;
  windSpeedKmh?: number;
}

interface Palette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  celestialCore: string;
  celestialGlow: string;
  mountainFar: string;
  mountainMid: string;
  mountainNear: string;
  mountainRim: string;
  hillBack: string;
  hillMid: string;
  hillFront: string;
  ghFrame: string;
  ghGlassTop: string;
  ghGlassBottom: string;
  ghLampGlow: string;
  windmillColor: string;
  cloudHighlight: string;
  cloudBody: string;
  cloudShadow: string;
  cloudAlpha: number;
  stem: string;
  leafLight: string;
  leafMain: string;
  leafDark: string;
  blossom: string;
  tomatoTop: string;
  tomatoMain: string;
  tomatoDeep: string;
  bird: string;
  mist: string;
  scrimA: string;
  scrimB: string;
}

function getScenePalette(
  period: GardenTimePeriod,
  weather: GardenWeatherMood
): Palette {
  const isStorm = weather === 'petir';
  const isRain = weather === 'hujan';

  if (isStorm) {
    return {
      skyTop: '#03050A',
      skyMid: '#0B1320',
      skyHorizon: '#14262B',
      celestialCore: '#CBD5E1',
      celestialGlow: 'rgba(147, 197, 253, 0.22)',
      mountainFar: '#0C1722',
      mountainMid: '#0A1A1E',
      mountainNear: '#081818',
      mountainRim: 'rgba(147, 197, 253, 0.28)',
      hillBack: '#0D2721',
      hillMid: '#09201B',
      hillFront: '#061612',
      ghFrame: 'rgba(148, 194, 184, 0.44)',
      ghGlassTop: 'rgba(148, 163, 184, 0.14)',
      ghGlassBottom: 'rgba(15, 23, 42, 0.34)',
      ghLampGlow: 'rgba(251, 191, 36, 0.56)',
      windmillColor: '#1F3B36',
      cloudHighlight: '#475569',
      cloudBody: '#1E293B',
      cloudShadow: '#090E17',
      cloudAlpha: 0.88,
      stem: '#174B34',
      leafLight: '#2E7D57',
      leafMain: '#1E5C3F',
      leafDark: '#0D3122',
      blossom: '#CA8A04',
      tomatoTop: '#F87171',
      tomatoMain: '#B91C1C',
      tomatoDeep: '#5C1111',
      bird: '#64748B',
      mist: 'rgba(148, 163, 184, 0.22)',
      scrimA: 'rgba(3, 7, 12, 0.78)',
      scrimB: 'rgba(6, 15, 22, 0.36)',
    };
  }

  if (isRain) {
    return {
      skyTop: '#162736',
      skyMid: '#24414F',
      skyHorizon: '#3B6163',
      celestialCore: '#E2E8F0',
      celestialGlow: 'rgba(203, 213, 225, 0.28)',
      mountainFar: '#1E3C42',
      mountainMid: '#183635',
      mountainNear: '#142E2A',
      mountainRim: 'rgba(186, 230, 253, 0.18)',
      hillBack: '#1B493A',
      hillMid: '#133B2E',
      hillFront: '#0C2B21',
      ghFrame: 'rgba(203, 232, 220, 0.52)',
      ghGlassTop: 'rgba(224, 242, 254, 0.24)',
      ghGlassBottom: 'rgba(20, 48, 42, 0.28)',
      ghLampGlow: 'rgba(253, 224, 71, 0.52)',
      windmillColor: '#2B564A',
      cloudHighlight: '#94A3B8',
      cloudBody: '#475569',
      cloudShadow: '#1E293B',
      cloudAlpha: 0.78,
      stem: '#1E6140',
      leafLight: '#3EA36B',
      leafMain: '#27784C',
      leafDark: '#13462C',
      blossom: '#EAB308',
      tomatoTop: '#FCA5A5',
      tomatoMain: '#DC2626',
      tomatoDeep: '#7F1D1D',
      bird: '#CBD5E1',
      mist: 'rgba(203, 229, 232, 0.26)',
      scrimA: 'rgba(14, 28, 36, 0.74)',
      scrimB: 'rgba(18, 42, 46, 0.34)',
    };
  }

  if (period === 'malam') {
    return {
      skyTop: '#050F1E',
      skyMid: '#0C2338',
      skyHorizon: '#174046',
      celestialCore: '#F8FAFC',
      celestialGlow: 'rgba(186, 230, 253, 0.55)',
      mountainFar: '#102C3D',
      mountainMid: '#0E2E33',
      mountainNear: '#0C2A27',
      mountainRim: 'rgba(186, 230, 253, 0.22)',
      hillBack: '#144234',
      hillMid: '#0E3327',
      hillFront: '#08231B',
      ghFrame: 'rgba(167, 224, 206, 0.54)',
      ghGlassTop: 'rgba(186, 230, 253, 0.16)',
      ghGlassBottom: 'rgba(12, 36, 32, 0.25)',
      ghLampGlow: 'rgba(253, 224, 71, 0.58)',
      windmillColor: '#2A594B',
      cloudHighlight: '#BAE6FD',
      cloudBody: '#4B7191',
      cloudShadow: '#1E3A54',
      cloudAlpha: 0.3,
      stem: '#246D4A',
      leafLight: '#4ADE80',
      leafMain: '#2A8858',
      leafDark: '#154B33',
      blossom: '#FDE047',
      tomatoTop: '#FCA5A5',
      tomatoMain: '#E04438',
      tomatoDeep: '#7F1D1D',
      bird: '#CBE3F4',
      mist: 'rgba(148, 215, 206, 0.18)',
      scrimA: 'rgba(5, 14, 24, 0.74)',
      scrimB: 'rgba(8, 25, 34, 0.3)',
    };
  }

  if (period === 'sore') {
    return {
      skyTop: '#1E2749',
      skyMid: '#B8473C',
      skyHorizon: '#FDBA5C',
      celestialCore: '#FFFBEB',
      celestialGlow: 'rgba(251, 146, 60, 0.85)',
      mountainFar: '#7C3943',
      mountainMid: '#583037',
      mountainNear: '#3D2929',
      mountainRim: 'rgba(253, 186, 116, 0.55)',
      hillBack: '#465F33',
      hillMid: '#2B4E2D',
      hillFront: '#1A3822',
      ghFrame: 'rgba(254, 215, 170, 0.68)',
      ghGlassTop: 'rgba(254, 215, 170, 0.34)',
      ghGlassBottom: 'rgba(124, 45, 18, 0.2)',
      ghLampGlow: 'rgba(251, 146, 60, 0.52)',
      windmillColor: '#4A2C22',
      cloudHighlight: '#FFF3D6',
      cloudBody: '#FB923C',
      cloudShadow: '#9A3412',
      cloudAlpha: 0.56,
      stem: '#346E40',
      leafLight: '#B4D96C',
      leafMain: '#4F9144',
      leafDark: '#234E2E',
      blossom: '#FDE047',
      tomatoTop: '#FED7AA',
      tomatoMain: '#F04E32',
      tomatoDeep: '#9A2517',
      bird: '#36130B',
      mist: 'rgba(254, 215, 170, 0.24)',
      scrimA: 'rgba(40, 18, 22, 0.66)',
      scrimB: 'rgba(88, 32, 26, 0.24)',
    };
  }

  if (period === 'pagi') {
    return {
      skyTop: '#6EC8C7',
      skyMid: '#C2EEDB',
      skyHorizon: '#FFF1C9',
      celestialCore: '#FFFDF2',
      celestialGlow: 'rgba(253, 224, 71, 0.72)',
      mountainFar: '#71B49C',
      mountainMid: '#519D7D',
      mountainNear: '#3B8662',
      mountainRim: 'rgba(255, 250, 214, 0.55)',
      hillBack: '#60BD77',
      hillMid: '#379958',
      hillFront: '#217342',
      ghFrame: 'rgba(255, 255, 255, 0.85)',
      ghGlassTop: 'rgba(255, 255, 255, 0.54)',
      ghGlassBottom: 'rgba(187, 247, 208, 0.24)',
      ghLampGlow: 'rgba(254, 240, 138, 0.34)',
      windmillColor: '#2E6C52',
      cloudHighlight: '#FFFFFF',
      cloudBody: '#FEFCE8',
      cloudShadow: '#CBE8DC',
      cloudAlpha: 0.84,
      stem: '#287D49',
      leafLight: '#86EF8F',
      leafMain: '#3FAE5F',
      leafDark: '#1F6D3D',
      blossom: '#FACC15',
      tomatoTop: '#FECACA',
      tomatoMain: '#EF4434',
      tomatoDeep: '#B91C1C',
      bird: '#194533',
      mist: 'rgba(255, 255, 255, 0.42)',
      scrimA: 'rgba(244, 250, 236, 0.84)',
      scrimB: 'rgba(244, 250, 236, 0.3)',
    };
  }

  // Siang
  return {
    skyTop: '#3BA9E6',
    skyMid: '#8AD9F5',
    skyHorizon: '#E2F7EC',
    celestialCore: '#FFFFFF',
    celestialGlow: 'rgba(254, 240, 138, 0.75)',
    mountainFar: '#5EA696',
    mountainMid: '#409172',
    mountainNear: '#2E7D5C',
    mountainRim: 'rgba(255, 255, 255, 0.4)',
    hillBack: '#53B76E',
    hillMid: '#2E9153',
    hillFront: '#1A6B3E',
    ghFrame: 'rgba(255, 255, 255, 0.9)',
    ghGlassTop: 'rgba(255, 255, 255, 0.6)',
    ghGlassBottom: 'rgba(186, 230, 253, 0.22)',
    ghLampGlow: 'rgba(255, 255, 255, 0.25)',
    windmillColor: '#266149',
    cloudHighlight: '#FFFFFF',
    cloudBody: '#F8FAFC',
    cloudShadow: '#CBDCE6',
    cloudAlpha: 0.9,
    stem: '#237644',
    leafLight: '#7CE884',
    leafMain: '#36A85A',
    leafDark: '#1A6839',
    blossom: '#FACC15',
    tomatoTop: '#FECACA',
    tomatoMain: '#F04438',
    tomatoDeep: '#B42318',
    bird: '#153C2D',
    mist: 'rgba(255, 255, 255, 0.24)',
    scrimA: 'rgba(239, 249, 240, 0.8)',
    scrimB: 'rgba(239, 249, 240, 0.28)',
  };
}

interface CloudActor {
  x: number;
  y: number;
  scale: number;
  speed: number;
  layer: number;
  puffSeed: number;
}

interface BirdActor {
  x: number;
  baseY: number;
  speed: number;
  scale: number;
  phase: number;
  wingFreq: number;
  bobAmp: number;
}

interface FireflyActor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  blinkFreq: number;
  hue: number;
}

interface ButterflyActor {
  anchorX: number;
  anchorY: number;
  phase: number;
  speed: number;
  radiusX: number;
  radiusY: number;
  colorA: string;
  colorB: string;
  scale: number;
}

interface StarActor {
  x: number;
  y: number;
  r: number;
  phase: number;
  freq: number;
}

interface ShootingStar {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  cooldown: number;
}

interface LightningSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

interface LightningBolt {
  active: boolean;
  segments: LightningSegment[];
  originX: number;
  life: number;
  maxLife: number;
  cooldown: number;
  flashAlpha: number;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
  layer: number;
}

interface RainSplash {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface LeafParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  phase: number;
}

interface PlantDef {
  xRatio: number;
  yOffset: number;
  scale: number;
  phase: number;
  hasBlossom: boolean;
  tomatoes: Array<{ dx: number; dy: number; r: number; amber?: boolean }>;
}

const PLANTS: PlantDef[] = [
  {
    xRatio: 0.42,
    yOffset: 10,
    scale: 0.74,
    phase: 0.2,
    hasBlossom: true,
    tomatoes: [
      { dx: -14, dy: -46, r: 7 },
      { dx: 15, dy: -66, r: 6.5 },
      { dx: 11, dy: -28, r: 5.5, amber: true },
    ],
  },
  {
    xRatio: 0.52,
    yOffset: 14,
    scale: 0.94,
    phase: 1.35,
    hasBlossom: true,
    tomatoes: [
      { dx: -17, dy: -52, r: 8.2 },
      { dx: 18, dy: -72, r: 7.4 },
      { dx: -12, dy: -90, r: 6.2 },
      { dx: 12, dy: -32, r: 6.2, amber: true },
    ],
  },
  {
    xRatio: 0.63,
    yOffset: 10,
    scale: 1.1,
    phase: 2.6,
    hasBlossom: true,
    tomatoes: [
      { dx: -19, dy: -56, r: 8.8 },
      { dx: 20, dy: -76, r: 8 },
      { dx: -13, dy: -96, r: 6.8 },
      { dx: 15, dy: -36, r: 7, amber: true },
    ],
  },
  {
    xRatio: 0.73,
    yOffset: 15,
    scale: 0.96,
    phase: 3.9,
    hasBlossom: false,
    tomatoes: [
      { dx: -16, dy: -50, r: 7.8 },
      { dx: 16, dy: -68, r: 7.2 },
      { dx: 10, dy: -30, r: 6, amber: true },
    ],
  },
  {
    xRatio: 0.89,
    yOffset: 12,
    scale: 1.02,
    phase: 5.05,
    hasBlossom: true,
    tomatoes: [
      { dx: -16, dy: -54, r: 8.2 },
      { dx: 17, dy: -72, r: 7.4 },
      { dx: -11, dy: -88, r: 6.2 },
    ],
  },
];

function buildForkedLightning(
  startX: number,
  startY: number,
  endY: number
): LightningSegment[] {
  const segments: LightningSegment[] = [];

  const subdivide = (
    x: number,
    y: number,
    targetY: number,
    width: number,
    drift: number,
    depth: number
  ) => {
    let cx = x;
    let cy = y;
    const steps = depth === 0 ? 11 : 6;
    const stepY = (targetY - y) / steps;

    for (let i = 0; i < steps; i++) {
      const nx = cx + (Math.random() - 0.48) * drift;
      const ny = cy + stepY * (0.85 + Math.random() * 0.35);
      segments.push({ x1: cx, y1: cy, x2: nx, y2: ny, width });

      // Spawn dramatic secondary forks
      if (depth < 2 && i > 1 && i < steps - 1 && Math.random() < (depth === 0 ? 0.42 : 0.25)) {
        const branchDir = Math.random() < 0.5 ? -1 : 1;
        subdivide(
          nx,
          ny,
          ny + (targetY - ny) * (0.42 + Math.random() * 0.35),
          width * 0.55,
          drift * 0.75 + branchDir * 14,
          depth + 1
        );
      }

      cx = nx;
      cy = ny;
    }
  };

  subdivide(startX, startY, endY, 3.0, 34, 0);
  return segments;
}

/**
 * Cinema-grade 60fps HTML5 Canvas living tomato estate panorama.
 * Features luxury multi-layered clouds, highland mountains, spinning hilltop windmill,
 * illuminated glass conservatory, elastic wind-bending tomato plants with blossoms & glossy fruit,
 * birds/owls, butterflies, shooting stars, fireflies, splash rain, and dramatic forked lightning.
 */
export function DashboardGardenAtmosphere({
  period,
  weather,
  windSpeedKmh = 8,
}: DashboardGardenAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -1000,
    y: -1000,
    active: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = getScenePalette(period, weather);
    const isStorm = weather === 'petir';
    const isRain = weather === 'hujan' || isStorm;
    const isNight = period === 'malam' || isStorm;
    const isCloudy = weather === 'berawan' || isRain;
    const isFoggy = weather === 'kabut' || period === 'pagi' || period === 'malam' || isRain;
    const windPower = Math.max(0.8, Math.min(2.8, (windSpeedKmh || 8) / 8));

    let width = 960;
    let height = 270;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(300, rect.width || 960);
      height = Math.max(190, rect.height || 270);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const parentEl = canvas.parentElement;
    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
    };
    const onLeave = () => {
      pointerRef.current.active = false;
    };
    parentEl?.addEventListener('mousemove', onMove, { passive: true });
    parentEl?.addEventListener('mouseleave', onLeave, { passive: true });

    // Procedural world actors
    const cloudCount = isStorm ? 9 : isCloudy ? 7 : 5;
    const clouds: CloudActor[] = Array.from({ length: cloudCount }, (_, i) => ({
      x: (i / cloudCount) * 1.25 - 0.14,
      y: (isStorm ? 0.06 : 0.09) + (i % 3) * 0.095 + ((i * 17) % 9) * 0.004,
      scale: (isStorm ? 0.82 : 0.62) + (i % 3) * 0.28,
      speed: (0.014 + (i % 3) * 0.008) * windPower,
      layer: i % 2,
      puffSeed: i * 1.7,
    }));

    const birdCount = isRain ? 0 : period === 'malam' ? 2 : period === 'sore' ? 7 : 6;
    const birds: BirdActor[] = Array.from({ length: birdCount }, (_, i) => ({
      x: (i / Math.max(1, birdCount)) * 1.18 - 0.1,
      baseY: 0.12 + (i % 4) * 0.072,
      speed: period === 'malam' ? 0.044 + i * 0.012 : 0.056 + (i % 3) * 0.018,
      scale: period === 'malam' ? 1.0 + i * 0.22 : 0.64 + (i % 3) * 0.22,
      phase: i * 1.25,
      wingFreq: period === 'malam' ? 4.3 + i * 0.3 : 7.6 + (i % 3) * 1.3,
      bobAmp: 0.024 + (i % 2) * 0.014,
    }));

    const stars: StarActor[] = Array.from({ length: 54 }, (_, i) => ({
      x: ((i * 89 + 11) % 100) / 100,
      y: ((i * 47 + 5) % 52) / 100,
      r: 0.7 + ((i * 29) % 16) / 10,
      phase: i * 0.68,
      freq: 1.5 + (i % 6) * 0.5,
    }));

    const shootingStar: ShootingStar = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.85,
      cooldown: 0.9,
    };

    const lightning: LightningBolt = {
      active: false,
      segments: [],
      originX: 0.62,
      life: 0,
      maxLife: 0.58,
      cooldown: 0.65,
      flashAlpha: 0,
    };

    const fireflyCount = period === 'malam' && !isRain ? 26 : 0;
    const fireflies: FireflyActor[] = Array.from(
      { length: fireflyCount },
      (_, i) => ({
        x: 0.1 + ((i * 37) % 84) / 100,
        y: 0.22 + ((i * 31) % 68) / 100,
        vx: ((i % 2 === 0 ? 1 : -1) * (10 + (i % 5) * 4.5)) / 1000,
        vy: ((i % 3 === 0 ? -1 : 1) * (8 + (i % 4) * 3.5)) / 1000,
        radius: 2.1 + (i % 4) * 0.9,
        phase: i * 0.9,
        blinkFreq: 1.7 + (i % 5) * 0.45,
        hue: i % 3 === 0 ? 52 : 84,
      })
    );

    const butterflyCount =
      !isNight && !isRain && (period === 'pagi' || period === 'siang') ? 3 : 0;
    const butterflies: ButterflyActor[] = Array.from(
      { length: butterflyCount },
      (_, i) => ({
        anchorX: 0.46 + i * 0.13,
        anchorY: 0.55 - (i % 2) * 0.13,
        phase: i * 2.2,
        speed: 1.0 + i * 0.28,
        radiusX: 48 + i * 14,
        radiusY: 24 + (i % 2) * 12,
        colorA: i === 0 ? '#FDE047' : i === 1 ? '#FB923C' : '#FEF08A',
        colorB: i === 0 ? '#F59E0B' : i === 1 ? '#FACC15' : '#86EFAC',
        scale: 0.88 + (i % 2) * 0.2,
      })
    );

    const rainCount = isStorm ? 125 : isRain ? 78 : 0;
    const raindrops: RainDrop[] = Array.from({ length: rainCount }, (_, i) => {
      const layer = i % 3;
      return {
        x: ((i * 41) % 115) / 100,
        y: ((i * 59) % 100) / 100,
        len: layer === 2 ? 22 : layer === 1 ? 15 : 10,
        speed: layer === 2 ? 1.35 : layer === 1 ? 0.98 : 0.72,
        alpha: layer === 2 ? 0.62 : layer === 1 ? 0.4 : 0.24,
        layer,
      };
    });
    const splashes: RainSplash[] = [];

    const leafCount = isStorm ? 12 : isRain ? 6 : 7;
    const leaves: LeafParticle[] = Array.from({ length: leafCount }, (_, i) => ({
      x: 0.2 + ((i * 23) % 75) / 100,
      y: ((i * 19) % 90) / 100,
      vx: (0.024 + (i % 3) * 0.014) * windPower,
      vy: 0.042 + (i % 4) * 0.016,
      rot: i * 1.1,
      vrot: (i % 2 === 0 ? 1 : -1) * (1.4 + (i % 3) * 0.65) * windPower,
      size: 5 + (i % 3) * 2.2,
      phase: i * 1.6,
    }));

    const grassCount = 88;
    const grassBlades = Array.from({ length: grassCount }, (_, i) => ({
      xRatio: i / (grassCount - 1),
      h: 12 + ((i * 29) % 20),
      lean: (((i * 17) % 10) - 5) * 0.55,
      phase: i * 0.36,
      thick: 1.15 + (i % 3) * 0.42,
      tint: i % 3,
    }));

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const drawVolumetricCloud = (
      cx: number,
      cy: number,
      s: number,
      lightningBoost: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);

      // Soft bottom cloud shadow
      ctx.beginPath();
      ctx.arc(-36, 9, 17, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(-10, -6, 26, Math.PI * 1.0, Math.PI * 1.98);
      ctx.arc(22, -2, 22, Math.PI * 1.1, Math.PI * 1.98);
      ctx.arc(46, 9, 15, Math.PI * 1.35, Math.PI * 0.5);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, -32, 0, 24);
      grad.addColorStop(
        0,
        lightningBoost > 0.2 ? '#E0F2FE' : palette.cloudHighlight
      );
      grad.addColorStop(0.55, palette.cloudBody);
      grad.addColorStop(1, palette.cloudShadow);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle rim highlight along top crown
      ctx.strokeStyle =
        lightningBoost > 0.2
          ? `rgba(224, 242, 254, ${Math.min(0.85, lightningBoost)})`
          : 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-10, -6, 25, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();

      ctx.restore();
    };

    const drawWindmill = (wx: number, wy: number, s: number, t: number) => {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.scale(s, s);

      // Tapered rustic wooden tower
      ctx.strokeStyle = palette.windmillColor;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(-2.5, -42);
      ctx.lineTo(2.5, -42);
      ctx.lineTo(7, 0);
      ctx.stroke();

      // Cross struts
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-5.5, -14);
      ctx.lineTo(4.2, -26);
      ctx.moveTo(5.5, -14);
      ctx.lineTo(-4.2, -26);
      ctx.moveTo(-4, -27);
      ctx.lineTo(3, -38);
      ctx.stroke();

      // Spinning turbine blades (speed driven by real/demo wind!)
      ctx.save();
      ctx.translate(0, -43);
      ctx.rotate(t * 1.45 * windPower);
      for (let b = 0; b < 4; b++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = palette.windmillColor;
        ctx.beginPath();
        ctx.moveTo(0, -1);
        ctx.lineTo(18, -3.6);
        ctx.lineTo(19, 1.4);
        ctx.lineTo(0, 1.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = palette.ghFrame;
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    };

    const drawLuxuryGreenhouse = (
      gx: number,
      gy: number,
      s: number,
      t: number,
      lampFlicker: number
    ) => {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(s, s);

      // Rear conservatory wing
      ctx.beginPath();
      ctx.moveTo(126, 0);
      ctx.lineTo(126, -34);
      ctx.bezierCurveTo(126, -56, 148, -66, 178, -66);
      ctx.bezierCurveTo(208, -66, 226, -56, 226, -34);
      ctx.lineTo(226, 0);
      ctx.closePath();
      const wingGrad = ctx.createLinearGradient(0, -66, 0, 0);
      wingGrad.addColorStop(0, palette.ghGlassTop);
      wingGrad.addColorStop(1, palette.ghGlassBottom);
      ctx.fillStyle = wingGrad;
      ctx.fill();
      ctx.strokeStyle = palette.ghFrame;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Main luxury arched conservatory dome
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -46);
      ctx.bezierCurveTo(0, -78, 30, -94, 72, -94);
      ctx.bezierCurveTo(114, -94, 144, -78, 144, -46);
      ctx.lineTo(144, 0);
      ctx.closePath();

      const glassGrad = ctx.createLinearGradient(0, -94, 0, 0);
      glassGrad.addColorStop(0, palette.ghGlassTop);
      glassGrad.addColorStop(1, palette.ghGlassBottom);
      ctx.fillStyle = glassGrad;
      ctx.fill();

      // Clip interior details neatly inside the glasshouse
      ctx.save();
      ctx.clip();

      // Subtle silhouette hydroponic rows inside glasshouse
      ctx.fillStyle = isNight ? 'rgba(20, 62, 44, 0.55)' : 'rgba(34, 110, 66, 0.25)';
      for (let r = 0; r < 4; r++) {
        const rx = 20 + r * 30;
        ctx.beginPath();
        ctx.ellipse(rx, -12, 10, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm interior grow-lamps glow (pulses softly; flickers slightly on lightning!)
      const lampPulse = (0.8 + Math.sin(t * 2.1) * 0.2) * lampFlicker;
      const warmGlow = ctx.createRadialGradient(72, -24, 10, 72, -32, 86);
      warmGlow.addColorStop(0, palette.ghLampGlow);
      warmGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.save();
      ctx.globalAlpha = lampPulse;
      ctx.fillStyle = warmGlow;
      ctx.fillRect(0, -96, 144, 96);
      ctx.restore();

      // Hanging pendant Edison grow-bulbs (visible in Sore, Malam, Hujan, Petir)
      if (isNight || period === 'sore' || isRain) {
        const bulbs = [38, 72, 106];
        for (const bx of bulbs) {
          ctx.beginPath();
          ctx.moveTo(bx, -82);
          ctx.lineTo(bx, -58);
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.52)';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.save();
          ctx.globalAlpha = lampPulse;
          const bGlow = ctx.createRadialGradient(bx, -55, 1, bx, -55, 22);
          bGlow.addColorStop(0, 'rgba(255, 252, 224, 0.98)');
          bGlow.addColorStop(0.35, 'rgba(253, 224, 71, 0.5)');
          bGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = bGlow;
          ctx.beginPath();
          ctx.arc(bx, -55, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Diagonal glass specular sheen
      const sheen = ctx.createLinearGradient(16, -90, 95, -20);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.16)');
      sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, -96, 144, 96);

      ctx.restore();

      // Crisp architectural conservatory ribs & top roof vent cap
      ctx.strokeStyle = palette.ghFrame;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Top vent cupola
      ctx.beginPath();
      ctx.moveTo(58, -93);
      ctx.lineTo(62, -101);
      ctx.lineTo(82, -101);
      ctx.lineTo(86, -93);
      ctx.strokeStyle = palette.ghFrame;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Vertical & horizontal glass mullions
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(36, -86);
      ctx.lineTo(36, 0);
      ctx.moveTo(72, -94);
      ctx.lineTo(72, 0);
      ctx.moveTo(108, -86);
      ctx.lineTo(108, 0);
      ctx.moveTo(2, -48);
      ctx.lineTo(142, -48);
      ctx.moveTo(2, -24);
      ctx.lineTo(142, -24);
      ctx.stroke();

      ctx.restore();
    };

    const drawBotanicalTomatoPlant = (plant: PlantDef, t: number) => {
      const px = plant.xRatio * width;
      const py = height + plant.yOffset;
      const s = plant.scale * (width < 600 ? 0.78 : 1);

      // Multi-harmonic elastic wind sway (more dramatic in Hujan/Petir!) + cursor push
      const swayBase =
        (Math.sin(t * 1.55 * windPower + plant.phase) * 0.075 +
          Math.sin(t * 3.1 * windPower + plant.phase * 1.6) * 0.032) *
        windPower;
      let bend = swayBase;

      if (pointerRef.current.active) {
        const dx = px - pointerRef.current.x;
        if (Math.abs(dx) < 140) {
          const proximity = 1 - Math.abs(dx) / 140;
          bend += Math.sign(dx || 1) * proximity * 0.16;
        }
      }

      const tipX = Math.sin(bend) * 76;

      ctx.save();
      ctx.translate(px, py);
      ctx.scale(s, s);

      // Tapered bamboo trellis stake
      ctx.save();
      ctx.rotate(bend * 0.28);
      const stakeGrad = ctx.createLinearGradient(-3, 0, 3, 0);
      stakeGrad.addColorStop(0, isNight ? '#3A2E20' : '#6B4F32');
      stakeGrad.addColorStop(1, isNight ? '#524231' : '#96724A');
      ctx.fillStyle = stakeGrad;
      ctx.beginPath();
      ctx.roundRect(-2.4, -126, 4.8, 132, 2.4);
      ctx.fill();
      ctx.restore();

      // Flexible elastic cubic-bezier main stem
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(tipX * 0.18, -36, tipX * 0.56, -80, tipX, -122);
      ctx.strokeStyle = palette.stem;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Helper to evaluate point along bent stem
      const stemXAt = (u: number) => tipX * u * u;

      // Compound botanical tomato leaf fans (3-leaflet clusters!)
      const leafNodes = [
        { u: 0.26, y: -32, dir: -1, size: 1.0, dark: true },
        { u: 0.38, y: -48, dir: 1, size: 1.12, dark: false },
        { u: 0.54, y: -68, dir: -1, size: 1.15, dark: false },
        { u: 0.68, y: -84, dir: 1, size: 0.98, dark: true },
        { u: 0.82, y: -102, dir: -1, size: 0.86, dark: false },
        { u: 0.93, y: -115, dir: 1, size: 0.74, dark: false },
      ];

      for (let i = 0; i < leafNodes.length; i++) {
        const node = leafNodes[i];
        if (!node) continue;
        const sx = stemXAt(node.u);
        const flutter =
          Math.sin(t * 3.4 * windPower + plant.phase + i * 0.85) *
          (0.11 * windPower);

        ctx.save();
        ctx.translate(sx, node.y);
        ctx.rotate(bend * node.u * 0.7 + flutter * node.dir);
        ctx.scale(node.dir * node.size, node.size);

        // Draw 3-leaflet botanical cluster
        const drawLeaflet = (
          ox: number,
          oy: number,
          len: number,
          ang: number,
          fill: string
        ) => {
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(len * 0.5, -len * 0.36, len, -len * 0.08);
          ctx.quadraticCurveTo(len * 0.5, len * 0.28, 0, 2);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();

          // Central leaf vein highlight
          ctx.beginPath();
          ctx.moveTo(1, 0.5);
          ctx.quadraticCurveTo(len * 0.48, -len * 0.08, len * 0.84, -len * 0.06);
          ctx.strokeStyle = palette.leafLight;
          ctx.globalAlpha = isNight ? 0.34 : 0.48;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        };

        const mainFill = node.dark ? palette.leafDark : palette.leafMain;
        const tipFill = node.dark ? palette.leafMain : palette.leafLight;
        drawLeaflet(0, 0, 22, -0.42, mainFill);
        drawLeaflet(8, -2, 26, -0.05, tipFill);
        drawLeaflet(4, 3, 19, 0.36, palette.leafDark);
        ctx.restore();
      }

      // Delicate yellow tomato blossom on upper branch
      if (plant.hasBlossom) {
        const bx = stemXAt(0.86) + 12;
        const by = -105;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(t * 0.4 + plant.phase);
        ctx.fillStyle = palette.blossom;
        for (let p = 0; p < 5; p++) {
          ctx.rotate((Math.PI * 2) / 5);
          ctx.beginPath();
          ctx.ellipse(3.5, 0, 3.2, 1.3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.arc(0, 0, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Glossy 3D-shaded hanging tomatoes gently swinging like pendulums
      for (let i = 0; i < plant.tomatoes.length; i++) {
        const tom = plant.tomatoes[i];
        if (!tom) continue;
        const u = Math.min(1, Math.abs(tom.dy) / 122);
        const pendulum =
          Math.sin(t * 2.6 * windPower + plant.phase + i * 1.1) *
          (2.2 * windPower);
        const tx = stemXAt(u) + tom.dx + pendulum;
        const ty = tom.dy;

        // Tiny stem twig holding the fruit
        ctx.strokeStyle = palette.stem;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(stemXAt(u), ty - tom.r - 4);
        ctx.lineTo(tx, ty - tom.r);
        ctx.stroke();

        // 3D radial tomato fruit body
        const tGrad = ctx.createRadialGradient(
          tx - tom.r * 0.34,
          ty - tom.r * 0.36,
          1,
          tx,
          ty,
          tom.r
        );
        tGrad.addColorStop(0, tom.amber ? '#FEF08A' : palette.tomatoTop);
        tGrad.addColorStop(0.32, tom.amber ? '#F97316' : palette.tomatoMain);
        tGrad.addColorStop(1, tom.amber ? '#9A3412' : palette.tomatoDeep);
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.arc(tx, ty, tom.r, 0, Math.PI * 2);
        ctx.fill();

        // Curved crisp specular gloss reflection
        ctx.beginPath();
        ctx.ellipse(
          tx - tom.r * 0.32,
          ty - tom.r * 0.34,
          tom.r * 0.3,
          tom.r * 0.16,
          -0.48,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fill();

        // Star calyx crown
        ctx.fillStyle = palette.leafDark;
        ctx.beginPath();
        ctx.moveTo(tx - 3.6, ty - tom.r + 1.2);
        ctx.lineTo(tx, ty - tom.r - 2.8);
        ctx.lineTo(tx + 3.6, ty - tom.r + 1.2);
        ctx.lineTo(tx, ty - tom.r + 0.2);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    };

    const drawBird = (b: BirdActor, t: number) => {
      const bx = b.x * width;
      const by = (b.baseY + Math.sin(t * 1.9 + b.phase) * b.bobAmp) * height;
      const flap = Math.sin(t * b.wingFreq + b.phase);
      const wingTipY = -9 * flap - 2;
      const wingCtrlY = -5 * flap - 4.5;

      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(b.scale, b.scale);

      ctx.strokeStyle = palette.bird;
      ctx.lineWidth = period === 'malam' ? 2.5 : 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-16, wingTipY);
      ctx.quadraticCurveTo(-7.5, wingCtrlY, 0, 1);
      ctx.quadraticCurveTo(7.5, wingCtrlY, 16, wingTipY);
      ctx.stroke();

      ctx.fillStyle = palette.bird;
      ctx.beginPath();
      ctx.ellipse(0, 1.4, 3.2, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawButterfly = (bf: ButterflyActor, t: number) => {
      const cx =
        bf.anchorX * width +
        Math.sin(t * bf.speed + bf.phase) * bf.radiusX +
        Math.cos(t * bf.speed * 0.55 + bf.phase) * 18;
      const cy =
        bf.anchorY * height +
        Math.cos(t * bf.speed * 1.3 + bf.phase) * bf.radiusY;
      const flap = 0.25 + Math.abs(Math.sin(t * 12 + bf.phase)) * 0.75;
      const heading = Math.cos(t * bf.speed + bf.phase) * 0.3;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(heading);
      ctx.scale(bf.scale, bf.scale);

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side * flap, 1);
        ctx.fillStyle = bf.colorA;
        ctx.beginPath();
        ctx.ellipse(7.5, -3.2, 8.2, 5.4, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = bf.colorB;
        ctx.beginPath();
        ctx.ellipse(5.5, 4.2, 5.6, 4.1, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = '#2A221B';
      ctx.beginPath();
      ctx.ellipse(0, 0, 1.2, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!document.hidden) {
        elapsed += dt;
      }
      const t = elapsed;

      // Update dramatic forked lightning engine in Petir mode
      let lightningPower = 0;
      if (isStorm) {
        if (!lightning.active) {
          lightning.cooldown -= dt;
          if (lightning.cooldown <= 0) {
            lightning.active = true;
            lightning.originX = width * (0.42 + Math.random() * 0.38);
            lightning.segments = buildForkedLightning(
              lightning.originX,
              height * 0.04,
              height * (0.58 + Math.random() * 0.16)
            );
            lightning.life = 0;
            lightning.maxLife = 0.56;
            lightning.flashAlpha = 0.85;
          }
        } else {
          lightning.life += dt;
          const p = lightning.life / lightning.maxLife;
          if (p >= 1) {
            lightning.active = false;
            lightning.cooldown = 1.9 + Math.random() * 2.2;
            lightning.flashAlpha = 0;
          } else {
            // Realistic horror double-flicker discharge curve
            const flicker =
              p < 0.18
                ? 1
                : p < 0.32
                  ? 0.22
                  : p < 0.52
                    ? 0.92
                    : Math.max(0, 1 - (p - 0.52) / 0.48);
            lightningPower = flicker;
            lightning.flashAlpha = flicker * 0.65;
          }
        }
      }

      // Subtle horror lamp flicker inside greenhouse during lightning strike
      const lampFlicker =
        isStorm && lightningPower > 0.35
          ? 0.42 + Math.random() * 0.58
          : 1;

      // 1. Atmospheric Sky Dome
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, palette.skyTop);
      skyGrad.addColorStop(0.56, palette.skyMid);
      skyGrad.addColorStop(1, palette.skyHorizon);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Eerie electric violet-blue sky glow behind storm clouds during lightning
      if (lightningPower > 0.05) {
        const sFlash = ctx.createRadialGradient(
          lightning.originX,
          height * 0.15,
          10,
          lightning.originX,
          height * 0.25,
          width * 0.6
        );
        sFlash.addColorStop(
          0,
          `rgba(196, 226, 255, ${(lightningPower * 0.62).toFixed(2)})`
        );
        sFlash.addColorStop(
          0.45,
          `rgba(129, 140, 248, ${(lightningPower * 0.28).toFixed(2)})`
        );
        sFlash.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = sFlash;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Celestial Layer (Stars + Shooting Stars + Moon OR Sun + Volumetric God Rays)
      if (period === 'malam' && !isStorm) {
        for (const st of stars) {
          const twinkle =
            0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * st.freq + st.phase));
          ctx.fillStyle = `rgba(248, 250, 252, ${twinkle.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Periodic Shooting Star
        if (!shootingStar.active) {
          shootingStar.cooldown -= dt;
          if (shootingStar.cooldown <= 0) {
            shootingStar.active = true;
            shootingStar.x = width * (0.34 + Math.random() * 0.42);
            shootingStar.y = height * (0.05 + Math.random() * 0.15);
            shootingStar.vx = 270 + Math.random() * 140;
            shootingStar.vy = 66 + Math.random() * 42;
            shootingStar.life = 0;
            shootingStar.maxLife = 0.78 + Math.random() * 0.3;
          }
        } else {
          shootingStar.life += dt;
          shootingStar.x += shootingStar.vx * dt;
          shootingStar.y += shootingStar.vy * dt;
          const prog = shootingStar.life / shootingStar.maxLife;
          if (prog >= 1) {
            shootingStar.active = false;
            shootingStar.cooldown = 2.4 + Math.random() * 2.5;
          } else {
            const alpha = Math.sin(prog * Math.PI);
            const norm = Math.hypot(shootingStar.vx, shootingStar.vy) || 1;
            const tx = shootingStar.x - (shootingStar.vx / norm) * 64;
            const ty = shootingStar.y - (shootingStar.vy / norm) * 64;
            const sGrad = ctx.createLinearGradient(
              shootingStar.x,
              shootingStar.y,
              tx,
              ty
            );
            sGrad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.96).toFixed(2)})`);
            sGrad.addColorStop(0.35, `rgba(186, 230, 253, ${(alpha * 0.58).toFixed(2)})`);
            sGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
            ctx.strokeStyle = sGrad;
            ctx.lineWidth = 2.1;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(shootingStar.x, shootingStar.y);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          }
        }

        // Luminous Crescent Moon + Soft Breathing Lunar Aura
        const mx = width * (width < 600 ? 0.78 : 0.58);
        const my = height * 0.21 + Math.sin(t * 0.9) * 3;
        const mAura = ctx.createRadialGradient(
          mx,
          my,
          8,
          mx,
          my,
          82 + Math.sin(t * 1.4) * 7
        );
        mAura.addColorStop(0, 'rgba(224, 242, 254, 0.44)');
        mAura.addColorStop(0.45, 'rgba(125, 211, 252, 0.14)');
        mAura.addColorStop(1, 'rgba(125, 211, 252, 0)');
        ctx.fillStyle = mAura;
        ctx.beginPath();
        ctx.arc(mx, my, 88, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(mx, my);
        ctx.fillStyle = '#F8FAFC';
        ctx.shadowColor = 'rgba(224, 242, 254, 0.78)';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0.42 * Math.PI, 1.58 * Math.PI, false);
        ctx.quadraticCurveTo(
          -5,
          0,
          Math.cos(0.42 * Math.PI) * 17,
          Math.sin(0.42 * Math.PI) * 17
        );
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (!isRain) {
        // Morning / Midday / Golden-Hour Setting Sun + Rotating Volumetric God Rays
        const sx =
          width * (period === 'pagi' ? 0.54 : period === 'siang' ? 0.58 : 0.62);
        const sy =
          height * (period === 'pagi' ? 0.27 : period === 'siang' ? 0.18 : 0.52);
        const pulse = 1 + Math.sin(t * 1.35) * 0.06;

        // Rotating volumetric sunbeams
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(t * 0.045);
        for (let r = 0; r < 8; r++) {
          ctx.rotate(Math.PI / 4);
          const rGrad = ctx.createLinearGradient(0, 0, 0, 220);
          rGrad.addColorStop(
            0,
            period === 'sore'
              ? 'rgba(254, 215, 170, 0.24)'
              : 'rgba(255, 252, 224, 0.22)'
          );
          rGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = rGrad;
          ctx.beginPath();
          ctx.moveTo(-8, 0);
          ctx.lineTo(8, 0);
          ctx.lineTo(38, 220);
          ctx.lineTo(-38, 220);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        const sunR = (period === 'sore' ? 140 : 112) * pulse;
        const sGlow = ctx.createRadialGradient(sx, sy, 6, sx, sy, sunR);
        sGlow.addColorStop(0, palette.celestialCore);
        sGlow.addColorStop(0.28, palette.celestialGlow);
        sGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sGlow;
        ctx.beginPath();
        ctx.arc(sx, sy, sunR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette.celestialCore;
        ctx.beginPath();
        ctx.arc(sx, sy, period === 'sore' ? 27 : 19, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Back Layer Volumetric Clouds
      ctx.save();
      ctx.globalAlpha = palette.cloudAlpha * 0.74;
      for (const c of clouds) {
        c.x += c.speed * dt;
        if (c.x > 1.2) c.x = -0.24;
        if (c.layer === 0) {
          drawVolumetricCloud(
            c.x * width,
            c.y * height,
            c.scale * 0.88,
            lightningPower
          );
        }
      }
      ctx.restore();

      // 4. Dramatic Forked Lightning Bolt (Petir Horror Mode — strikes behind mountain ridge!)
      if (isStorm && lightning.active && lightningPower > 0.05) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Electric plasma outer glow
        ctx.strokeStyle = `rgba(147, 197, 253, ${(lightningPower * 0.65).toFixed(2)})`;
        ctx.shadowColor = '#60A5FA';
        ctx.shadowBlur = 22;
        for (const seg of lightning.segments) {
          ctx.lineWidth = seg.width * 2.4;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
        }

        // White-hot inner lightning core
        ctx.strokeStyle = `rgba(255, 255, 255, ${(lightningPower * 0.98).toFixed(2)})`;
        ctx.shadowColor = '#FFFFFF';
        ctx.shadowBlur = 10;
        for (const seg of lightning.segments) {
          ctx.lineWidth = seg.width * 0.85;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Three-Plane Highland Mountain Range with Rim Lighting
      ctx.fillStyle = palette.mountainFar;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.68);
      ctx.quadraticCurveTo(width * 0.14, height * 0.42, width * 0.3, height * 0.56);
      ctx.quadraticCurveTo(width * 0.5, height * 0.42, width * 0.72, height * 0.55);
      ctx.quadraticCurveTo(width * 0.88, height * 0.42, width, height * 0.52);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Mid mountain + subtle rim-light crest (illuminates dramatically on lightning & sunset!)
      ctx.beginPath();
      ctx.moveTo(0, height * 0.74);
      ctx.quadraticCurveTo(width * 0.22, height * 0.55, width * 0.45, height * 0.65);
      ctx.quadraticCurveTo(width * 0.72, height * 0.54, width, height * 0.64);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fillStyle = palette.mountainMid;
      ctx.fill();

      ctx.strokeStyle =
        lightningPower > 0.25
          ? `rgba(224, 242, 254, ${(lightningPower * 0.7).toFixed(2)})`
          : palette.mountainRim;
      ctx.lineWidth = lightningPower > 0.25 ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.74);
      ctx.quadraticCurveTo(width * 0.22, height * 0.55, width * 0.45, height * 0.65);
      ctx.quadraticCurveTo(width * 0.72, height * 0.54, width, height * 0.64);
      ctx.stroke();

      // 6. Rolling Valley Mist Ribbons
      if (isFoggy) {
        ctx.save();
        for (let m = 0; m < 2; m++) {
          const mx = ((t * (18 + m * 10) + m * 380) % (width + 480)) - 240;
          const my = height * (0.64 + m * 0.08);
          const mGrad = ctx.createRadialGradient(mx, my, 12, mx, my, 220);
          mGrad.addColorStop(0, palette.mist);
          mGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = mGrad;
          ctx.beginPath();
          ctx.ellipse(mx, my, 230, 44, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 7. Front Layer Volumetric Clouds
      ctx.save();
      ctx.globalAlpha = palette.cloudAlpha;
      for (const c of clouds) {
        if (c.layer === 1) {
          drawVolumetricCloud(
            c.x * width,
            c.y * height,
            c.scale,
            lightningPower
          );
        }
      }
      ctx.restore();

      // 8. Gliding Birds / Night Owls
      for (const b of birds) {
        b.x += b.speed * dt;
        if (b.x > 1.12) {
          b.x = -0.1;
          b.baseY = 0.11 + Math.random() * 0.22;
        }
        drawBird(b, t);
      }

      // 9. Back Garden Hill + Spinning Hilltop Windmill + Luxury Glass Conservatory
      ctx.fillStyle = palette.hillBack;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.78);
      ctx.quadraticCurveTo(width * 0.28, height * 0.64, width * 0.58, height * 0.72);
      ctx.quadraticCurveTo(width * 0.82, height * 0.64, width, height * 0.7);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Rustic hilltop windmill spinning with real-time wind speed
      const wmX = width * (width < 600 ? 0.86 : 0.665);
      const wmY = height * 0.675;
      drawWindmill(wmX, wmY, width < 600 ? 0.72 : 0.96, t);

      // Luxury Arched Glasshouse Conservatory
      const ghScale = width < 600 ? 0.72 : 1;
      const ghX = width * (width < 600 ? 0.42 : 0.47);
      const ghY = height * 0.77;
      drawLuxuryGreenhouse(ghX, ghY, ghScale, t, lampFlicker);

      // 10. Midground Terraced Plantation Hill
      ctx.fillStyle = palette.hillMid;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.84);
      ctx.quadraticCurveTo(width * 0.34, height * 0.72, width * 0.68, height * 0.8);
      ctx.quadraticCurveTo(width * 0.86, height * 0.75, width, height * 0.78);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // 11. Elastic Botanical Tomato Plants with Blossoms & Glossy Fruit
      for (const plant of PLANTS) {
        if (width < 600 && plant.xRatio > 0.84) continue;
        drawBotanicalTomatoPlant(plant, t);
      }

      // 12. Foreground Garden Bank + Multi-Tone Wave-Swaying Grass Meadow
      ctx.fillStyle = palette.hillFront;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.92);
      ctx.quadraticCurveTo(width * 0.35, height * 0.86, width * 0.68, height * 0.91);
      ctx.quadraticCurveTo(width * 0.88, height * 0.87, width, height * 0.9);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      ctx.lineCap = 'round';
      for (const gb of grassBlades) {
        const gx = gb.xRatio * width;
        const gy = height + 2;
        const wave =
          Math.sin(t * 2.2 * windPower + gb.xRatio * 9 + gb.phase) *
          (6.8 * windPower);
        ctx.strokeStyle =
          gb.tint === 0
            ? palette.leafDark
            : gb.tint === 1
              ? palette.leafMain
              : palette.leafLight;
        ctx.globalAlpha = gb.tint === 2 ? 0.48 : 0.82;
        ctx.lineWidth = gb.thick;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(
          gx + gb.lean + wave * 0.45,
          gy - gb.h * 0.55,
          gx + gb.lean * 2 + wave,
          gy - gb.h
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 13. Fluttering Garden Butterflies (Pagi & Siang)
      for (const bf of butterflies) {
        drawButterfly(bf, t);
      }

      // 14. Wind-Carried Drifting Leaves
      for (const lf of leaves) {
        lf.x += (lf.vx + Math.sin(t * 1.8 + lf.phase) * 0.018) * dt;
        lf.y += lf.vy * dt;
        lf.rot += lf.vrot * dt;
        if (lf.y > 1.06 || lf.x > 1.08) {
          lf.x = 0.16 + Math.random() * 0.72;
          lf.y = -0.06;
        }
        ctx.save();
        ctx.translate(lf.x * width, lf.y * height);
        ctx.rotate(lf.rot);
        ctx.fillStyle =
          period === 'sore'
            ? 'rgba(234, 88, 12, 0.76)'
            : isNight
              ? 'rgba(52, 211, 153, 0.48)'
              : 'rgba(34, 197, 94, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, lf.size, lf.size * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 15. Enchanted Nocturnal Fireflies (Kunang-kunang)
      if (fireflies.length > 0) {
        for (const ff of fireflies) {
          ff.x += (ff.vx + Math.sin(t * 1.15 + ff.phase) * 0.015) * dt;
          ff.y += (ff.vy + Math.cos(t * 1.45 + ff.phase) * 0.017) * dt;
          if (ff.x < 0.05) ff.x = 0.95;
          if (ff.x > 0.96) ff.x = 0.06;
          if (ff.y < 0.15) ff.y = 0.88;
          if (ff.y > 0.92) ff.y = 0.18;

          const glow =
            0.22 + 0.78 * (0.5 + 0.5 * Math.sin(t * ff.blinkFreq + ff.phase));
          const fx = ff.x * width;
          const fy = ff.y * height;

          const halo = ctx.createRadialGradient(
            fx,
            fy,
            0.5,
            fx,
            fy,
            ff.radius * 5.6
          );
          halo.addColorStop(
            0,
            `hsla(${ff.hue}, 96%, 86%, ${(glow * 0.96).toFixed(2)})`
          );
          halo.addColorStop(
            0.35,
            `hsla(${ff.hue}, 88%, 62%, ${(glow * 0.48).toFixed(2)})`
          );
          halo.addColorStop(1, `hsla(${ff.hue}, 88%, 55%, 0)`);
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(fx, fy, ff.radius * 5.6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(255, 255, 232, ${(glow * 0.98).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, ff.radius * 0.78, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 16. Multi-Depth Cinematic Rain + Splash Crowns + Full-Screen Horror Flash
      if (isRain) {
        ctx.strokeStyle = isStorm
          ? 'rgba(203, 229, 255, 0.7)'
          : 'rgba(224, 242, 254, 0.62)';
        ctx.lineCap = 'round';
        for (const r of raindrops) {
          r.y += r.speed * dt * (isStorm ? 1.75 : 1.4);
          r.x -= r.speed * dt * (isStorm ? 0.36 : 0.24) * windPower;
          if (r.y > 0.94) {
            if (splashes.length < 26 && Math.random() < 0.42) {
              splashes.push({
                x: r.x * width,
                y: height * (0.86 + Math.random() * 0.1),
                life: 0,
                maxLife: 0.34,
              });
            }
            r.y = -0.06;
            r.x = Math.random() * 1.25;
          }
          const rx = r.x * width;
          const ry = r.y * height;
          ctx.globalAlpha = r.alpha;
          ctx.lineWidth = r.layer === 2 ? 1.55 : r.layer === 1 ? 1.15 : 0.8;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - r.len * (isStorm ? 0.3 : 0.22), ry + r.len);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        for (let i = splashes.length - 1; i >= 0; i--) {
          const sp = splashes[i];
          if (!sp) continue;
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            splashes.splice(i, 1);
            continue;
          }
          const p = sp.life / sp.maxLife;
          ctx.strokeStyle = `rgba(224, 242, 254, ${((1 - p) * 0.6).toFixed(2)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y, 2 + p * 9, 1 + p * 2.8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (isStorm && lightning.flashAlpha > 0.02) {
          ctx.fillStyle = `rgba(224, 242, 254, ${(lightning.flashAlpha * 0.32).toFixed(2)})`;
          ctx.fillRect(0, 0, width, height);
        }
      }

      // 17. Smooth Left Readability Atmospheric Scrim
      const scrim = ctx.createLinearGradient(0, 0, width * 0.66, 0);
      scrim.addColorStop(0, palette.scrimA);
      scrim.addColorStop(0.52, palette.scrimB);
      scrim.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, width, height);

      rafId = window.requestAnimationFrame(renderFrame);
    };

    // Render first frame synchronously for instant zero-flicker mode switches
    renderFrame(performance.now());

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      parentEl?.removeEventListener('mousemove', onMove);
      parentEl?.removeEventListener('mouseleave', onLeave);
    };
  }, [period, weather, windSpeedKmh]);

  return (
    <div className="ga-root" aria-hidden="true">
      <canvas ref={canvasRef} className="ga-canvas" />
    </div>
  );
}
