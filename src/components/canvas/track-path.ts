/**
 * Irregular loop docked on the far lip of the deck and floating past it.
 * Knot 0 sits on the platform; the rest of the spline hangs in open space.
 */

export const HALF_WIDTH = 3.15;

/** Rail centerline, meters to the side of the racing line. */
export const RAIL_OFFSET = HALF_WIDTH + 0.28;

/**
 * Deck-side opening in the rail, centered on the parked bike.
 * One gate is both the way onto the loop and the way back off.
 */
export const GATE_HALF_LENGTH = 2.05;

/** Negative pose-right faces the deck at the dock. */
export const GATE_SIDE = -1;

const BARRIER_CLEARANCE = 0.38;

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

type Sample = { d: number; x: number; z: number; seg: number; t: number };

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
  const u = Math.min(1, Math.max(0, (d - a.d) / span));
  // Chord tangents snap at every sample. Stay on the spline so heading turns continuously.
  let seg = a.seg;
  let t = a.t + u / STEPS;
  if (t >= 1) {
    seg = (seg + 1) % KNOTS.length;
    t -= 1;
  }
  return curveAt(seg, t);
}

/** Deck interior, or the track ribbon inside the rails. */
export function canWalk(x: number, z: number): boolean {
  if (Math.abs(x) <= PLATFORM_HALF && Math.abs(z) <= PLATFORM_HALF) return true;
  const reach = RAIL_OFFSET - BARRIER_CLEARANCE;
  const reachSq = reach * reach;
  for (let i = 0; i < samples.length; i += 2) {
    const dx = x - samples[i].x;
    const dz = z - samples[i].z;
    if (dx * dx + dz * dz <= reachSq) return true;
  }
  return false;
}

type Barrier = { x0: number; z0: number; x1: number; z1: number };

const barriers: Barrier[] = buildBarriers();

/**
 * True when this step would pass through the rail. The dock gate is open.
 * A step that only moves away from a rail already being touched is allowed.
 */
export function barrierBlocks(x0: number, z0: number, x1: number, z1: number): boolean {
  if (!nearTrack(x0, z0) && !nearTrack(x1, z1)) return false;
  const d1 = barrierDistance(x1, z1);
  if (d1 >= BARRIER_CLEARANCE) return false;
  const d0 = barrierDistance(x0, z0);
  if (d0 < BARRIER_CLEARANCE) return d1 < d0 - 0.001;
  return true;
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
  const n = KNOTS.length;
  const out: Sample[] = [];
  let d = 0;
  let prev: [number, number] | null = null;
  for (let seg = 0; seg < n; seg++) {
    for (let s = 0; s < STEPS; s++) {
      const t = s / STEPS;
      const p = pointOn(seg, t);
      if (prev) d += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      out.push({ d, x: p[0], z: p[1], seg, t });
      prev = p;
    }
  }
  const first = out[0];
  d += Math.hypot(first.x - prev![0], first.z - prev![1]);
  out.push({ d, x: first.x, z: first.z, seg: 0, t: 0 });
  return out;
}

function pointOn(seg: number, t: number): [number, number] {
  const n = KNOTS.length;
  const p0 = KNOTS[(seg - 1 + n) % n];
  const p1 = KNOTS[seg];
  const p2 = KNOTS[(seg + 1) % n];
  const p3 = KNOTS[(seg + 2) % n];
  return [catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)];
}

function curveAt(seg: number, t: number): TrackPose {
  const n = KNOTS.length;
  const p0 = KNOTS[(seg - 1 + n) % n];
  const p1 = KNOTS[seg];
  const p2 = KNOTS[(seg + 1) % n];
  const p3 = KNOTS[(seg + 2) % n];
  const x = catmull(p0[0], p1[0], p2[0], p3[0], t);
  const z = catmull(p0[1], p1[1], p2[1], p3[1], t);
  let tx = catmullDeriv(p0[0], p1[0], p2[0], p3[0], t);
  let tz = catmullDeriv(p0[1], p1[1], p2[1], p3[1], t);
  const len = Math.hypot(tx, tz) || 1;
  tx /= len;
  tz /= len;
  return { x, z, tx, tz, rx: tz, rz: -tx };
}

function nearTrack(x: number, z: number) {
  return x > -48 && x < 42 && z < -38 && z > -114;
}

function buildBarriers(): Barrier[] {
  const step = 0.75;
  const segs: Barrier[] = [];

  for (const side of [-1, 1]) {
    const distances: number[] = [];
    if (side === GATE_SIDE) {
      for (let d = GATE_HALF_LENGTH; d < TRACK_LENGTH - GATE_HALF_LENGTH; d += step) {
        distances.push(d);
      }
      distances.push(TRACK_LENGTH - GATE_HALF_LENGTH);
    } else {
      for (let d = 0; d < TRACK_LENGTH; d += step) distances.push(d);
      distances.push(TRACK_LENGTH);
    }

    for (let i = 1; i < distances.length; i++) {
      const a = poseAt(distances[i - 1]);
      const b = poseAt(distances[i]);
      segs.push({
        x0: a.x + a.rx * side * RAIL_OFFSET,
        z0: a.z + a.rz * side * RAIL_OFFSET,
        x1: b.x + b.rx * side * RAIL_OFFSET,
        z1: b.z + b.rz * side * RAIL_OFFSET,
      });
    }
  }

  return segs;
}

function barrierDistance(x: number, z: number) {
  let best = Infinity;
  for (let i = 0; i < barriers.length; i++) {
    const seg = barriers[i];
    const vx = seg.x1 - seg.x0;
    const vz = seg.z1 - seg.z0;
    const len2 = vx * vx + vz * vz || 1;
    let t = ((x - seg.x0) * vx + (z - seg.z0) * vz) / len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const dx = x - (seg.x0 + vx * t);
    const dz = z - (seg.z0 + vz * t);
    const dist = Math.hypot(dx, dz);
    if (dist < best) best = dist;
  }
  return best;
}

function catmullDeriv(p0: number, p1: number, p2: number, p3: number, t: number) {
  return (
    0.5 *
    ((-p0 + p2) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t * t)
  );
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
