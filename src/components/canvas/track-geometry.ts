import { BufferAttribute, BufferGeometry } from "three";

import {
  GATE_HALF_LENGTH,
  GATE_SIDE,
  HALF_WIDTH,
  MOUNT_DISTANCE,
  RAIL_OFFSET,
  TRACK_LENGTH,
  poseAt,
} from "./track-path";

const SAMPLES = 280;
const ASPHALT_Y = 0.04;
const PAINT_Y = 0.058;
const CURB_TOP = 0.13;

export type TrackGeometries = {
  asphalt: BufferGeometry;
  paint: BufferGeometry;
  curb: BufferGeometry;
  fence: BufferGeometry;
  skirt: BufferGeometry;
};

export function buildTrackGeometries(): TrackGeometries {
  const edge = HALF_WIDTH - 0.16;
  const edgeInner = HALF_WIDTH - 0.38;
  const curbOuter = HALF_WIDTH + 0.42;

  const gate: [number, number] = [GATE_HALF_LENGTH, TRACK_LENGTH - GATE_HALF_LENGTH];
  const asphalt = ribbon(-HALF_WIDTH, HALF_WIDTH, ASPHALT_Y);
  const paint = merge([
    ribbon(-edge, -edgeInner, PAINT_Y),
    ribbon(edgeInner, edge, PAINT_Y),
    dashes(),
    startLine(),
  ]);
  const curb = merge([
    ribbon(HALF_WIDTH, curbOuter, CURB_TOP),
    ribbon(-curbOuter, -HALF_WIDTH, CURB_TOP, gate),
    wall(HALF_WIDTH, ASPHALT_Y, CURB_TOP),
    wall(curbOuter, ASPHALT_Y, CURB_TOP),
    wall(-HALF_WIDTH, ASPHALT_Y, CURB_TOP, gate),
    wall(-curbOuter, ASPHALT_Y, CURB_TOP, gate),
  ]);
  const rail = RAIL_OFFSET;
  const fence = merge([
    railBar(rail),
    railBar(GATE_SIDE * rail, gate),
    ...posts(rail),
    ...posts(GATE_SIDE * rail),
    ...gatePosts(),
  ]);

  const lip = HALF_WIDTH + 0.35;
  const skirt = merge([
    ribbon(-lip, lip, -0.48),
    wall(lip, -0.48, ASPHALT_Y),
    wall(GATE_SIDE * lip, -0.48, ASPHALT_Y, gate),
  ]);

  return { asphalt, paint, curb, fence, skirt };
}

const RAIL_LOW = 0.64;
const RAIL_HIGH = 0.78;

/** Thin top bar so the oval reads above the horizon from the spawn view. */
function railBar(offset: number, span?: [number, number]) {
  return merge([
    ribbon(offset - 0.035, offset + 0.035, RAIL_HIGH, span),
    wall(offset - 0.035, RAIL_LOW, RAIL_HIGH, span),
    wall(offset + 0.035, RAIL_LOW, RAIL_HIGH, span),
  ]);
}

/** Posts that frame the deck-side opening. */
function gatePosts() {
  return [-1, 1].map((sign) => {
    const p = poseAt(sign * GATE_HALF_LENGTH);
    return postBox(
      p.x + p.rx * GATE_SIDE * RAIL_OFFSET,
      p.z + p.rz * GATE_SIDE * RAIL_OFFSET,
      p.tx,
      p.tz,
      1.2,
      0.055
    );
  });
}

function posts(offset: number) {
  const spacing = 8;
  const onGateSide = offset * GATE_SIDE > 0;
  const boxes: BufferGeometry[] = [];
  for (let d = 4; d < TRACK_LENGTH - 1; d += spacing) {
    if (onGateSide && gapToMount(d) <= GATE_HALF_LENGTH) continue;
    const p = poseAt(d);
    boxes.push(postBox(p.x + p.rx * offset, p.z + p.rz * offset, p.tx, p.tz));
  }
  return boxes;
}

function postBox(
  x: number,
  z: number,
  tx: number,
  tz: number,
  height = RAIL_HIGH,
  half = 0.04
) {
  const hx = half;
  const hz = half;
  const y0 = ASPHALT_Y;
  const y1 = height;
  // Along-track and right axes, so posts stay square as the oval turns.
  const rx = tz;
  const rz = -tx;
  const corners = [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz],
  ].map(([ax, az]) => [x + tx * ax + rx * az, z + tz * ax + rz * az] as const);

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const push = (px: number, py: number, pz: number, nx: number, ny: number, nz: number) => {
    positions.push(px, py, pz);
    normals.push(nx, ny, nz);
  };

  for (let i = 0; i < 4; i++) {
    const [x0, z0] = corners[i];
    const [x1, z1] = corners[(i + 1) % 4];
    const nx = z0 - z1;
    const nz = x1 - x0;
    const len = Math.hypot(nx, nz) || 1;
    const base = positions.length / 3;
    push(x0, y0, z0, nx / len, 0, nz / len);
    push(x1, y0, z1, nx / len, 0, nz / len);
    push(x1, y1, z1, nx / len, 0, nz / len);
    push(x0, y1, z0, nx / len, 0, nz / len);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const cap = positions.length / 3;
  corners.forEach(([cx, cz]) => push(cx, y1, cz, 0, 1, 0));
  indices.push(cap, cap + 1, cap + 2, cap, cap + 2, cap + 3);

  return geoFrom(new Float32Array(positions), new Float32Array(normals), new Uint32Array(indices));
}

function sample(i: number) {
  return poseAt((i / SAMPLES) * TRACK_LENGTH);
}

function geoFrom(positions: Float32Array, normals: Float32Array, indices: Uint32Array) {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(positions, 3));
  geo.setAttribute("normal", new BufferAttribute(normals, 3));
  geo.setIndex(new BufferAttribute(indices, 1));
  return geo;
}

/** Flat strip. offsetA/offsetB are meters along the pose right vector. */
function ribbon(offsetA: number, offsetB: number, y: number, span?: [number, number]) {
  const count = spanCount(span);
  const positions = new Float32Array((count + 1) * 6);
  const normals = new Float32Array((count + 1) * 6);
  const indices = new Uint32Array(count * 6);

  for (let i = 0; i <= count; i++) {
    const p = span ? poseAt(span[0] + ((span[1] - span[0]) * i) / count) : sample(i);
    const base = i * 6;
    positions[base] = p.x + p.rx * offsetA;
    positions[base + 1] = y;
    positions[base + 2] = p.z + p.rz * offsetA;
    positions[base + 3] = p.x + p.rx * offsetB;
    positions[base + 4] = y;
    positions[base + 5] = p.z + p.rz * offsetB;
    normals[base + 1] = 1;
    normals[base + 4] = 1;
  }

  for (let i = 0; i < count; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const t = i * 6;
    indices[t] = a;
    indices[t + 1] = b;
    indices[t + 2] = c;
    indices[t + 3] = b;
    indices[t + 4] = d;
    indices[t + 5] = c;
  }

  return geoFrom(positions, normals, indices);
}

function spanCount(span?: [number, number]) {
  if (!span) return SAMPLES;
  const length = span[1] - span[0];
  return Math.max(2, Math.round((length / TRACK_LENGTH) * SAMPLES));
}

/** Vertical curb face at a fixed offset from the centerline. */
function wall(offset: number, y0: number, y1: number, span?: [number, number]) {
  const count = spanCount(span);
  const positions = new Float32Array((count + 1) * 6);
  const normals = new Float32Array((count + 1) * 6);
  const indices = new Uint32Array(count * 6);

  for (let i = 0; i <= count; i++) {
    const p = span ? poseAt(span[0] + ((span[1] - span[0]) * i) / count) : sample(i);
    const x = p.x + p.rx * offset;
    const z = p.z + p.rz * offset;
    const base = i * 6;
    positions[base] = x;
    positions[base + 1] = y0;
    positions[base + 2] = z;
    positions[base + 3] = x;
    positions[base + 4] = y1;
    positions[base + 5] = z;
    normals[base] = p.rx;
    normals[base + 2] = p.rz;
    normals[base + 3] = p.rx;
    normals[base + 5] = p.rz;
  }

  for (let i = 0; i < count; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const t = i * 6;
    indices[t] = a;
    indices[t + 1] = c;
    indices[t + 2] = b;
    indices[t + 3] = b;
    indices[t + 4] = c;
    indices[t + 5] = d;
  }

  return geoFrom(positions, normals, indices);
}

function gapToMount(distance: number) {
  const gap = Math.abs(distance - MOUNT_DISTANCE);
  return Math.min(gap, TRACK_LENGTH - gap);
}

function dashes() {
  const dash = 1.8;
  const period = 3.6;
  const spans: Array<[number, number]> = [];
  for (let d = 0.4; d + dash < TRACK_LENGTH; d += period) {
    if (gapToMount(d) < 1.6) continue;
    spans.push([d, d + dash]);
  }
  return quads(spans, 0.09, PAINT_Y);
}

function startLine() {
  return quads([[MOUNT_DISTANCE - 0.28, MOUNT_DISTANCE + 0.28]], HALF_WIDTH - 0.5, PAINT_Y + 0.004);
}

function quads(spans: Array<[number, number]>, halfAcross: number, y: number) {
  const positions = new Float32Array(spans.length * 12);
  const normals = new Float32Array(spans.length * 12);
  const indices = new Uint32Array(spans.length * 6);

  spans.forEach(([d0, d1], i) => {
    const a = poseAt(d0);
    const b = poseAt(d1);
    const base = i * 12;
    const corners = [
      [a, -halfAcross],
      [a, halfAcross],
      [b, -halfAcross],
      [b, halfAcross],
    ] as const;
    corners.forEach((corner, k) => {
      const [p, side] = corner;
      const o = base + k * 3;
      positions[o] = p.x + p.rx * side;
      positions[o + 1] = y;
      positions[o + 2] = p.z + p.rz * side;
      normals[o + 1] = 1;
    });
    const v = i * 4;
    const t = i * 6;
    indices[t] = v;
    indices[t + 1] = v + 1;
    indices[t + 2] = v + 2;
    indices[t + 3] = v + 1;
    indices[t + 4] = v + 3;
    indices[t + 5] = v + 2;
  });

  return geoFrom(positions, normals, indices);
}

function merge(parts: BufferGeometry[]) {
  let vertCount = 0;
  let indexCount = 0;
  for (const part of parts) {
    vertCount += part.getAttribute("position").count;
    indexCount += part.getIndex()?.count ?? 0;
  }

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices = new Uint32Array(indexCount);
  let vertex = 0;
  let index = 0;

  for (const part of parts) {
    const position = part.getAttribute("position").array as Float32Array;
    const normal = part.getAttribute("normal").array as Float32Array;
    const partIndex = part.getIndex()!.array as Uint32Array;
    positions.set(position, vertex * 3);
    normals.set(normal, vertex * 3);
    for (let k = 0; k < partIndex.length; k++) indices[index + k] = partIndex[k] + vertex;
    index += partIndex.length;
    vertex += position.length / 3;
    part.dispose();
  }

  return geoFrom(positions, normals, indices);
}
