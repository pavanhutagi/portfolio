/**
 * Irregular loop docked on the far lip of the deck and floating past it.
 * Knot 0 sits on the platform; the rest of the spline hangs in open space.
 */

export const HALF_WIDTH = 3.15;

const KNOTS: Array<[number, number]> = [
  [-2, -46.4],
  [14, -50.5],
  [28, -62],
  [30, -80],
  [12, -96],
  [-12, -104],
  [-32, -94],
  [-40, -76],
  [-28, -60],
  [-12, -52],
];

const PLATFORM_HALF = 49;
const STEPS = 28;

type Sample = { d: number; x: number; z: number };

const samples: Sample[] = buildSamples();

export const TRACK_LENGTH = samples[samples.length - 1].d;

/** On the deck lip, where the floating loop begins. */
export const MOUNT_DISTANCE = 0;

export type TrackPose = {
  x: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
};

export function poseAt(distance: number): TrackPose {
  let d = distance % TRACK_LENGTH;
  if (d < 0) d += TRACK_LENGTH;

  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].d <= d) lo = mid;
    else hi = mid;
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = b.d - a.d || 1;
  const t = (d - a.d) / span;
  const x = a.x + (b.x - a.x) * t;
  const z = a.z + (b.z - a.z) * t;
  let tx = b.x - a.x;
  let tz = b.z - a.z;
  const len = Math.hypot(tx, tz) || 1;
  tx /= len;
  tz /= len;

  return { x, z, tx, tz, rx: tz, rz: -tx };
}

/** Deck interior, or the floating track ribbon. */
export function canWalk(x: number, z: number): boolean {
  if (Math.abs(x) <= PLATFORM_HALF && Math.abs(z) <= PLATFORM_HALF) return true;
  const reach = HALF_WIDTH + 0.85;
  const reachSq = reach * reach;
  for (let i = 0; i < samples.length; i += 2) {
    const dx = x - samples[i].x;
    const dz = z - samples[i].z;
    if (dx * dx + dz * dz <= reachSq) return true;
  }
  return false;
}

/** Camera yaw (YXZ) that looks along a tangent in the XZ plane. */
export function headingYaw(tx: number, tz: number): number {
  return Math.atan2(-tx, -tz);
}

/** Body yaw so a mesh's local +X matches a tangent. */
export function bodyYaw(tx: number, tz: number): number {
  return Math.atan2(-tz, tx);
}

function buildSamples(): Sample[] {
  const raw: Array<[number, number]> = [];
  const n = KNOTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = KNOTS[(i - 1 + n) % n];
    const p1 = KNOTS[i];
    const p2 = KNOTS[(i + 1) % n];
    const p3 = KNOTS[(i + 2) % n];
    for (let s = 0; s < STEPS; s++) {
      const t = s / STEPS;
      raw.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)]);
    }
  }

  const out: Sample[] = [{ d: 0, x: raw[0][0], z: raw[0][1] }];
  let d = 0;
  for (let i = 1; i < raw.length; i++) {
    d += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    out.push({ d, x: raw[i][0], z: raw[i][1] });
  }
  d += Math.hypot(raw[0][0] - raw[raw.length - 1][0], raw[0][1] - raw[raw.length - 1][1]);
  out.push({ d, x: raw[0][0], z: raw[0][1] });
  return out;
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}
