import * as THREE from 'three';

/**
 * Scroll-driven camera choreography for the Leaf Inspection Tunnel.
 *
 * Scroll progress (0..1) is mapped onto a chain of camera keyframes:
 * entrance -> [approach leaf -> dwell at leaf -> leave] x N -> exit light.
 * Every derived value is a pure function of progress, so scrolling back
 * reverses the whole sequence deterministically.
 */

export type TourSegmentKind = 'intro' | 'approach' | 'dwell' | 'leave' | 'outro';

export interface TourStationInput {
  anchor: THREE.Vector3;
  side: 1 | -1;
  z: number;
}

interface TourKey {
  u: number;
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

interface TourSegment {
  kind: TourSegmentKind;
  station: number | null;
}

export interface LeafTunnelTour {
  keys: TourKey[];
  segments: TourSegment[];
  /** Normalized [start, end] progress of each station's dwell segment. */
  dwellRanges: Array<[number, number]>;
}

export interface TourSampleState {
  kind: TourSegmentKind;
  /** Station currently being approached, inspected or left (null in intro/outro). */
  station: number | null;
  /** 0..1 how strongly the camera is framing the current station. */
  focus: number;
  /** Per-station dwell progress (0 before the dwell, 1 after it). */
  stationLocal: number[];
}

const UNITS = {
  intro: 1.6,
  dwell: 1.0,
  leave: 0.6,
  approach: 0.6,
  outroNear: 0.7,
  /** Ease to a stop among the last plants (the walk ends inside the rows, not at the exit). */
  outroSettle: 0.6,
  /** Camera rests there while the white veil and the closing card come up. */
  outroHold: 0.5,
} as const;

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function buildLeafTunnelTour(
  stations: TourStationInput[],
  opts: { compact: boolean; zEntrance: number; zExit: number }
): LeafTunnelTour {
  const { compact, zEntrance, zExit } = opts;
  const keys: TourKey[] = [];
  const segments: TourSegment[] = [];
  let u = 0;

  const eyeY = compact ? 1.5 : 1.58;
  // Compact (portrait) screens stand further back and frame the leaf in the upper half,
  // leaving room for the info card at the bottom of the viewport.
  const approachBack = compact ? 2.9 : 2.55;
  const dwellBack = compact ? 2.05 : 1.6;
  const dwellLateral = compact ? 0.1 : 0.2;

  const lookAtLeaf = (s: TourStationInput) =>
    new THREE.Vector3(
      s.anchor.x + (compact ? -s.side * 0.12 : -s.side * 0.3),
      s.anchor.y + (compact ? -0.34 : -0.02),
      s.anchor.z - 0.15
    );

  keys.push({
    u,
    pos: new THREE.Vector3(0, 1.72, zEntrance + 3.6),
    look: new THREE.Vector3(0, 1.5, zEntrance - 6),
  });

  stations.forEach((s, i) => {
    const look = lookAtLeaf(s);

    u += i === 0 ? UNITS.intro : UNITS.approach;
    segments.push({ kind: i === 0 ? 'intro' : 'approach', station: i });
    keys.push({
      u,
      pos: new THREE.Vector3(s.side * 0.1, eyeY, s.z + approachBack),
      look: look.clone(),
    });

    u += UNITS.dwell;
    segments.push({ kind: 'dwell', station: i });
    keys.push({
      u,
      pos: new THREE.Vector3(s.side * dwellLateral, eyeY - 0.06, s.z + dwellBack),
      look: look.clone(),
    });

    const next = stations[i + 1];
    if (next) {
      u += UNITS.leave;
      segments.push({ kind: 'leave', station: i });
      const midZ = (s.z + dwellBack + next.z + approachBack) / 2;
      keys.push({
        u,
        pos: new THREE.Vector3(0, eyeY + 0.06, midZ),
        look: new THREE.Vector3(0, 1.45, midZ - 6),
      });
    }
  });

  const last = stations[stations.length - 1];
  const lastZ = last ? last.z : zEntrance;

  // Final stretch: stop a few metres past the last station so tomato rows still frame the view.
  const endLook = new THREE.Vector3(0, 1.58, Math.max(zExit - 2, lastZ - 10));
  u += UNITS.outroNear;
  segments.push({ kind: 'leave', station: stations.length - 1 });
  keys.push({ u, pos: new THREE.Vector3(0, 1.66, lastZ - 2.2), look: endLook.clone() });

  u += UNITS.outroSettle;
  segments.push({ kind: 'outro', station: null });
  keys.push({ u, pos: new THREE.Vector3(0, 1.7, lastZ - 2.9), look: endLook.clone() });

  u += UNITS.outroHold;
  segments.push({ kind: 'outro', station: null });
  keys.push({ u, pos: new THREE.Vector3(0, 1.7, lastZ - 3.1), look: endLook.clone() });

  const total = u;
  keys.forEach((k) => {
    k.u /= total;
  });

  const dwellRanges: Array<[number, number]> = [];
  segments.forEach((seg, k) => {
    if (seg.kind === 'dwell') {
      dwellRanges.push([keys[k]!.u, keys[k + 1]!.u]);
    }
  });

  return { keys, segments, dwellRanges };
}

function catmullRom(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  t: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const t2 = t * t;
  const t3 = t2 * t;
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 *
    (2 * b +
      (-a + c) * t +
      (2 * a - 5 * b + 4 * c - d) * t2 +
      (-a + 3 * b - 3 * c + d) * t3);
  out.set(f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y), monotoneHermite(p0.z, p1.z, p2.z, p3.z, t));
  return out;
}

/**
 * Catmull-Rom tangents limited with the Fritsch-Carlson rule, so the value never overshoots
 * or reverses inside a segment. Used for the walking axis: the camera must only move forward,
 * even where key spacing changes sharply (first leaf, final slow-down).
 */
function monotoneHermite(a: number, b: number, c: number, d: number, t: number): number {
  const delta = c - b;
  if (Math.abs(delta) < 1e-9) return b;
  const limit = (m: number) => {
    if (m * delta <= 0) return 0;
    return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(delta));
  };
  const m1 = limit((c - a) / 2);
  const m2 = limit((d - b) / 2);
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * b +
    (t3 - 2 * t2 + t) * m1 +
    (-2 * t3 + 3 * t2) * c +
    (t3 - t2) * m2
  );
}

export function createTourSampleState(stationCount: number): TourSampleState {
  return {
    kind: 'intro',
    station: null,
    focus: 0,
    stationLocal: new Array<number>(stationCount).fill(0),
  };
}

export function sampleLeafTunnelTour(
  tour: LeafTunnelTour,
  progress: number,
  outPos: THREE.Vector3,
  outLook: THREE.Vector3,
  out: TourSampleState
): TourSampleState {
  const { keys, segments, dwellRanges } = tour;
  const p = Math.min(1, Math.max(0, progress));

  let k = segments.length - 1;
  for (let i = 0; i < segments.length; i++) {
    if (p <= keys[i + 1]!.u) {
      k = i;
      break;
    }
  }

  const a = keys[k]!;
  const b = keys[k + 1]!;
  const span = Math.max(1e-6, b.u - a.u);
  const t = Math.min(1, Math.max(0, (p - a.u) / span));

  const p0 = keys[Math.max(0, k - 1)]!.pos;
  const p3 = keys[Math.min(keys.length - 1, k + 2)]!.pos;
  catmullRom(p0, a.pos, b.pos, p3, t, outPos);
  outLook.lerpVectors(a.look, b.look, smoothstep(0, 1, t));

  const seg = segments[k]!;
  out.kind = seg.kind;
  out.station = seg.station;
  switch (seg.kind) {
    case 'intro':
    case 'approach':
      out.focus = smoothstep(0.15, 1, t);
      break;
    case 'dwell':
      out.focus = 1;
      break;
    case 'leave':
      out.focus = 1 - smoothstep(0, 0.75, t);
      break;
    default:
      out.focus = 0;
  }

  dwellRanges.forEach(([start, end], i) => {
    out.stationLocal[i] = Math.min(1, Math.max(0, (p - start) / (end - start)));
  });

  return out;
}
