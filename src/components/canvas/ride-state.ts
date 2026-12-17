import { MOUNT_DISTANCE } from "./track-path";

/** Shared by the track, the rider, and the walk clamp. Not React state. */
export const rideState = {
  progress: MOUNT_DISTANCE,
  offset: 0,
  speed: 0,
  nose: 1,
  distance: 0,
  bob: 0,
};

export const CRANK = 0.17;
export const CRANK_X = 0.08;
export const CRANK_Y = 0.36;

/** Wheel radius matches the bike. Gear keeps pedal cadence in a readable range. */
const WHEEL_RADIUS = 0.34;
const WHEEL_TURNS_PER_CRANK = 2.4;
export const CRANK_RADIANS_PER_METER = 1 / (WHEEL_RADIUS * WHEEL_TURNS_PER_CRANK);

export function crankAngle(distance: number) {
  return distance * CRANK_RADIANS_PER_METER;
}

/** Pedal in bike-local space. Angle 0 is the bottom of the stroke. */
export function pedalPoint(angle: number, side: 1 | -1) {
  return {
    x: CRANK_X + Math.sin(angle) * CRANK,
    y: CRANK_Y - Math.cos(angle) * CRANK,
    z: side * 0.12,
  };
}
