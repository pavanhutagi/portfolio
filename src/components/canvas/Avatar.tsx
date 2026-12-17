"use client";

import { useEffect, useMemo, useRef } from "react";

import { useFrame, useThree } from "@react-three/fiber";
import { Euler, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import type { Group, Mesh } from "three";

import { useAppStore } from "@/store/use-app-store";

import { crankAngle, pedalPoint, rideState } from "./ride-state";
import { bodyYaw, poseAt } from "./track-path";

const _y = new Vector3(0, 1, 0);
const _a = new Vector3();
const _b = new Vector3();
const _dir = new Vector3();
const _bend = new Vector3();
const _euler = new Euler(0, 0, 0, "YXZ");
const _quat = new Quaternion();

const kneeL = new Vector3();
const kneeR = new Vector3();
const elbowL = new Vector3();
const elbowR = new Vector3();

/**
 * First-person body. The mesh faces the bike (or your walk) and never
 * inherits head pitch, so looking around does not swing the bars or the hands.
 */
export function Avatar() {
  const camera = useThree((s) => s.camera);
  const rig = useRef<Group>(null);
  const limbs = useRef<Record<string, Mesh | null>>({});
  const walk = useRef(0);
  const prev = useRef({ x: 0, z: 0, ready: false });

  const mats = useMemo(
    () => ({
      skin: new MeshStandardMaterial({ color: "#c9956e", roughness: 0.62 }),
      jacket: new MeshStandardMaterial({ color: "#2c343c", roughness: 0.78 }),
      pants: new MeshStandardMaterial({ color: "#1a1f26", roughness: 0.8 }),
      shoe: new MeshStandardMaterial({ color: "#14171b", roughness: 0.7 }),
    }),
    []
  );

  useFrame((_, delta) => {
    const group = rig.current;
    if (!group) return;
    const dt = Math.min(delta, 0.05);
    const onBike = useAppStore.getState().riding;

    if (onBike) {
      const p = poseAt(rideState.progress);
      const tx = p.tx * rideState.nose;
      const tz = p.tz * rideState.nose;
      group.position.set(
        p.x + p.rx * rideState.offset,
        0.04 + rideState.bob,
        p.z + p.rz * rideState.offset
      );
      group.rotation.set(0, bodyYaw(tx, tz), 0);
      poseRide(limbs.current, crankAngle(rideState.distance));
      return;
    }

    if (!prev.current.ready) {
      prev.current.x = camera.position.x;
      prev.current.z = camera.position.z;
      prev.current.ready = true;
    }
    const dx = camera.position.x - prev.current.x;
    const dz = camera.position.z - prev.current.z;
    prev.current.x = camera.position.x;
    prev.current.z = camera.position.z;
    const step = Math.hypot(dx, dz);
    if (step > 0.0008) walk.current += step;

    _euler.setFromQuaternion(camera.quaternion, "YXZ");
    const tx = -Math.sin(_euler.y);
    const tz = -Math.cos(_euler.y);
    group.position.set(camera.position.x, 0, camera.position.z);
    group.rotation.set(0, bodyYaw(tx, tz), 0);

    const moving = step / dt > 0.35;
    poseWalk(limbs.current, moving ? walk.current * 2.3 : 0, moving);
  }, 1);

  useEffect(() => {
    const created = mats;
    return () => {
      created.skin.dispose();
      created.jacket.dispose();
      created.pants.dispose();
      created.shoe.dispose();
    };
  }, [mats]);

  const bind = (key: string) => (mesh: Mesh | null) => {
    limbs.current[key] = mesh;
  };

  return (
    <group ref={rig} frustumCulled={false}>
      <mesh ref={bind("hips")}>
        <boxGeometry args={[1, 1, 1]} />
        <primitive object={mats.pants} attach="material" />
      </mesh>
      <mesh ref={bind("chest")}>
        <boxGeometry args={[1, 1, 1]} />
        <primitive object={mats.jacket} attach="material" />
      </mesh>
      <Limb meshRef={bind("thighL")} material={mats.pants} radius={0.07} />
      <Limb meshRef={bind("shinL")} material={mats.pants} radius={0.055} />
      <Limb meshRef={bind("thighR")} material={mats.pants} radius={0.07} />
      <Limb meshRef={bind("shinR")} material={mats.pants} radius={0.055} />
      <Limb meshRef={bind("armL")} material={mats.jacket} radius={0.048} />
      <Limb meshRef={bind("foreL")} material={mats.skin} radius={0.04} />
      <Limb meshRef={bind("armR")} material={mats.jacket} radius={0.048} />
      <Limb meshRef={bind("foreR")} material={mats.skin} radius={0.04} />
      <mesh ref={bind("handL")}>
        <boxGeometry args={[1, 1, 1]} />
        <primitive object={mats.skin} attach="material" />
      </mesh>
      <mesh ref={bind("handR")}>
        <boxGeometry args={[1, 1, 1]} />
        <primitive object={mats.skin} attach="material" />
      </mesh>
      <mesh ref={bind("footL")}>
        <boxGeometry args={[1, 1, 1]} />
        <primitive object={mats.shoe} attach="material" />
      </mesh>
      <mesh ref={bind("footR")}>
        <boxGeometry args={[1, 1, 1]} />
        <primitive object={mats.shoe} attach="material" />
      </mesh>
    </group>
  );
}

function Limb({
  material,
  radius,
  meshRef,
}: {
  material: MeshStandardMaterial;
  radius: number;
  meshRef: (mesh: Mesh | null) => void;
}) {
  return (
    <mesh ref={meshRef}>
      <cylinderGeometry args={[radius, radius * 0.86, 1, 8]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

function poseRide(m: Record<string, Mesh | null>, angle: number) {
  const left = pedalPoint(angle, 1);
  const right = pedalPoint(angle + Math.PI, -1);
  const hips: [number, number, number] = [0.06, 0.88, 0];
  const hipL: [number, number, number] = [0.06, 0.88, 0.09];
  const hipR: [number, number, number] = [0.06, 0.88, -0.09];
  const shoulderL: [number, number, number] = [0.14, 1.34, 0.17];
  const shoulderR: [number, number, number] = [0.14, 1.34, -0.17];
  const gripL: [number, number, number] = [0.5, 1.12, 0.2];
  const gripR: [number, number, number] = [0.5, 1.12, -0.2];
  const footL: [number, number, number] = [left.x + 0.02, left.y + 0.04, left.z];
  const footR: [number, number, number] = [right.x + 0.02, right.y + 0.04, right.z];

  setBox(m.hips, hips, [0.2, 0.14, 0.26], -0.35);
  setBox(m.chest, [0.1, 1.08, 0], [0.16, 0.24, 0.24], -0.35);

  bend(hipL, footL, 0.42, 0.4, 1, 0.35, 0, kneeL);
  bend(hipR, footR, 0.42, 0.4, 1, 0.35, 0, kneeR);
  limb(m.thighL, hipL, kneeL);
  limb(m.shinL, kneeL, footL);
  limb(m.thighR, hipR, kneeR);
  limb(m.shinR, kneeR, footR);
  setBox(m.footL, footL, [0.2, 0.05, 0.08], -angle * 0.25);
  setBox(m.footR, footR, [0.2, 0.05, 0.08], -(angle + Math.PI) * 0.25);

  bend(shoulderL, gripL, 0.26, 0.24, 0.15, 0.2, 1, elbowL);
  bend(shoulderR, gripR, 0.26, 0.24, 0.15, 0.2, -1, elbowR);
  limb(m.armL, shoulderL, elbowL);
  limb(m.foreL, elbowL, gripL);
  limb(m.armR, shoulderR, elbowR);
  limb(m.foreR, elbowR, gripR);
  setBox(m.handL, gripL, [0.09, 0.05, 0.07], 0);
  setBox(m.handR, gripR, [0.09, 0.05, 0.07], 0);
}

function poseWalk(m: Record<string, Mesh | null>, phase: number, moving: boolean) {
  const s = moving ? Math.sin(phase) : 0;
  const hipL: [number, number, number] = [0, 0.92, 0.1];
  const hipR: [number, number, number] = [0, 0.92, -0.1];
  const footL: [number, number, number] = [s * 0.32, 0.06 + Math.max(0, s) * 0.16, 0.1];
  const footR: [number, number, number] = [-s * 0.32, 0.06 + Math.max(0, -s) * 0.16, -0.1];
  const shoulderL: [number, number, number] = [0.04, 1.44, 0.16];
  const shoulderR: [number, number, number] = [0.04, 1.44, -0.16];
  const handL: [number, number, number] = [0.36, 1.34 - s * 0.08, 0.24];
  const handR: [number, number, number] = [0.36, 1.34 + s * 0.08, -0.24];

  setBox(m.hips, [0, 0.94, 0], [0.2, 0.16, 0.28], 0);
  setBox(m.chest, [0.04, 1.22, 0], [0.18, 0.36, 0.3], 0);

  bend(hipL, footL, 0.44, 0.42, 1, 0.2, 0, kneeL);
  bend(hipR, footR, 0.44, 0.42, 1, 0.2, 0, kneeR);
  limb(m.thighL, hipL, kneeL);
  limb(m.shinL, kneeL, footL);
  limb(m.thighR, hipR, kneeR);
  limb(m.shinR, kneeR, footR);
  setBox(m.footL, footL, [0.2, 0.05, 0.08], 0);
  setBox(m.footR, footR, [0.2, 0.05, 0.08], 0);

  bend(shoulderL, handL, 0.24, 0.22, 0.2, 0.1, 1, elbowL);
  bend(shoulderR, handR, 0.24, 0.22, 0.2, 0.1, -1, elbowR);
  limb(m.armL, shoulderL, elbowL);
  limb(m.foreL, elbowL, handL);
  limb(m.armR, shoulderR, elbowR);
  limb(m.foreR, elbowR, handR);
  setBox(m.handL, handL, [0.08, 0.05, 0.06], 0);
  setBox(m.handR, handR, [0.08, 0.05, 0.06], 0);
}

function bend(
  a: [number, number, number],
  b: [number, number, number],
  lenA: number,
  lenB: number,
  bx: number,
  by: number,
  bz: number,
  out: Vector3
) {
  _a.set(a[0], a[1], a[2]);
  _b.set(b[0], b[1], b[2]);
  _dir.subVectors(_b, _a);
  const raw = _dir.length() || 0.001;
  const dist = Math.min(Math.max(raw, Math.abs(lenA - lenB) + 0.001), lenA + lenB - 0.001);
  _dir.multiplyScalar(1 / raw);
  const along = (lenA * lenA - lenB * lenB + dist * dist) / (2 * dist);
  const height = Math.sqrt(Math.max(lenA * lenA - along * along, 0));
  _bend.set(bx, by, bz);
  _bend.addScaledVector(_dir, -_bend.dot(_dir));
  if (_bend.lengthSq() < 1e-8) _bend.set(0, 1, 0);
  _bend.normalize();
  out.copy(_a).addScaledVector(_dir, along).addScaledVector(_bend, height);
}

function limb(
  mesh: Mesh | null | undefined,
  a: [number, number, number] | Vector3,
  b: [number, number, number] | Vector3
) {
  if (!mesh) return;
  const ax = a instanceof Vector3 ? a.x : a[0];
  const ay = a instanceof Vector3 ? a.y : a[1];
  const az = a instanceof Vector3 ? a.z : a[2];
  const bx = b instanceof Vector3 ? b.x : b[0];
  const by = b instanceof Vector3 ? b.y : b[1];
  const bz = b instanceof Vector3 ? b.z : b[2];
  _a.set(ax, ay, az);
  _b.set(bx, by, bz);
  _dir.subVectors(_b, _a);
  const len = Math.max(_dir.length(), 0.001);
  _dir.multiplyScalar(1 / len);
  mesh.position.copy(_a).add(_b).multiplyScalar(0.5);
  _quat.setFromUnitVectors(_y, _dir);
  mesh.quaternion.copy(_quat);
  mesh.scale.set(1, len, 1);
}

function setBox(
  mesh: Mesh | null | undefined,
  pos: [number, number, number],
  scale: [number, number, number],
  tilt: number
) {
  if (!mesh) return;
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.rotation.set(0, 0, tilt);
}
