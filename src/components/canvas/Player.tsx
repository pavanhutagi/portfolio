"use client";

import { useEffect, useRef } from "react";

import { PointerLockControls, useKeyboardControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import type { PointerLockControls as PointerLockControlsImpl } from "three-stdlib";

import { useAppStore } from "@/store/use-app-store";

import { barrierBlocks, canWalk } from "./track-path";

/** Eye height in meters — camera Y is locked here so the visitor never falls. */
export const EYE_HEIGHT = 1.6;

/** Walking speed in meters per second. */
const MOVE_SPEED = 5;

/**
 * Drei binds click→lock to `document` unless `selector` is set. Use a
 * non-matching selector so we can attach lock only to the WebGL canvas.
 */
const DISABLE_DREI_CLICK_LOCK = "[data-fps-lock-disabled]";

type PlayerProps = {
  onLockChange?: (locked: boolean) => void;
};

/**
 * First-person walker: pointer-lock look + WASD/arrow movement on a flat ground.
 *
 * Enter walk: click the 3D canvas (HUD buttons never lock).
 * Exit walk: Esc (browser releases pointer lock — Esc cannot *enter* lock).
 */
export function Player({ onLockChange }: PlayerProps) {
  const controlsRef = useRef<PointerLockControlsImpl>(null);
  const { camera, gl } = useThree();
  const [, getKeys] = useKeyboardControls<MovementKey>();

  const front = useRef(new Vector3());
  const side = useRef(new Vector3());
  const wish = useRef(new Vector3());

  useEffect(() => {
    camera.position.set(0, EYE_HEIGHT, 8);
    camera.rotation.set(0, 0, 0);
  }, [camera]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const onLock = () => onLockChange?.(true);
    const onUnlock = () => onLockChange?.(false);

    controls.addEventListener("lock", onLock);
    controls.addEventListener("unlock", onUnlock);
    return () => {
      controls.removeEventListener("lock", onLock);
      controls.removeEventListener("unlock", onUnlock);
    };
  }, [onLockChange]);

  // Only the WebGL canvas enters walk mode — never HUD icon clicks.
  useEffect(() => {
    const canvas = gl.domElement;

    const onCanvasClick = () => {
      const controls = controlsRef.current;
      if (!controls || controls.isLocked) return;
      controls.lock();
    };

    canvas.addEventListener("click", onCanvasClick);
    return () => canvas.removeEventListener("click", onCanvasClick);
  }, [gl]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code !== "KeyE") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      const { riding, nearBike, setRiding } = useAppStore.getState();
      if (!riding && !nearBike) return;
      event.preventDefault();
      if (!riding) controlsRef.current?.lock();
      setRiding(!riding);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useFrame((_, delta) => {
    if (useAppStore.getState().riding) return;

    const controls = controlsRef.current;
    if (!controls?.isLocked) return;

    const { forward, backward, left, right } = getKeys();
    if (!(forward || backward || left || right)) {
      camera.position.y = EYE_HEIGHT;
      return;
    }

    camera.getWorldDirection(front.current);
    front.current.y = 0;
    front.current.normalize();

    side.current.crossVectors(front.current, camera.up).normalize();

    wish.current.set(0, 0, 0);
    if (forward) wish.current.add(front.current);
    if (backward) wish.current.sub(front.current);
    if (left) wish.current.sub(side.current);
    if (right) wish.current.add(side.current);

    if (wish.current.lengthSq() > 0) {
      wish.current.normalize().multiplyScalar(MOVE_SPEED * Math.min(delta, 0.05));
      const ox = camera.position.x;
      const oz = camera.position.z;
      const nx = ox + wish.current.x;
      const nz = oz + wish.current.z;
      if (canWalk(nx, nz) && !barrierBlocks(ox, oz, nx, nz)) {
        camera.position.x = nx;
        camera.position.z = nz;
      } else if (canWalk(nx, oz) && !barrierBlocks(ox, oz, nx, oz)) {
        camera.position.x = nx;
      } else if (canWalk(ox, nz) && !barrierBlocks(ox, oz, ox, nz)) {
        camera.position.z = nz;
      }
    }

    camera.position.y = EYE_HEIGHT;
  });

  return <PointerLockControls ref={controlsRef} selector={DISABLE_DREI_CLICK_LOCK} />;
}

export type MovementKey = "forward" | "backward" | "left" | "right";

export const movementKeyMap: { name: MovementKey; keys: string[] }[] = [
  { name: "forward", keys: ["ArrowUp", "KeyW", "w", "W"] },
  { name: "backward", keys: ["ArrowDown", "KeyS", "s", "S"] },
  { name: "left", keys: ["ArrowLeft", "KeyA", "a", "A"] },
  { name: "right", keys: ["ArrowRight", "KeyD", "d", "D"] },
];
