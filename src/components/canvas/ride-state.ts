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

/** Pedal in bike-local space. Angle 0 is the bottom of the stroke. */
export function pedalPoint(angle: number, side: 1 | -1) {
  return {
    x: CRANK_X + Math.sin(angle) * CRANK,
    y: CRANK_Y - Math.cos(angle) * CRANK,
    z: side * 0.12,
  };
}
