"use client";

import { useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";

import { useKeyboardControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { DoubleSide, Euler, PerspectiveCamera, Quaternion, Vector3 } from "three";
import type { Group } from "three";

import { useAppStore } from "@/store/use-app-store";

import { EYE_HEIGHT } from "./Player";
import type { MovementKey } from "./Player";
import { CRANK, CRANK_X, CRANK_Y, rideState } from "./ride-state";
import { buildTrackGeometries } from "./track-geometry";
import {
  HALF_WIDTH,
  MOUNT_DISTANCE,
  TRACK_LENGTH,
  bodyYaw,
  canWalk,
  headingYaw,
  poseAt,
} from "./track-path";

const RIDE_EYE = 1.5;
const MAX_SPEED = 15;
const MAX_REVERSE = 5;
const ACCEL = 7;
const BRAKE = 14;
const DRAG = 1.25;
const STEER_RATE = 4.2;
const MAX_LANE = HALF_WIDTH - 0.85;
const WHEEL_RADIUS = 0.34;

const _euler = new Euler(0, 0, 0, "YXZ");
const _up = new Vector3(0, 1, 0);

type TrackProps = {
  night: boolean;
};

/**
 * Floating loop off the far edge. Walk up to the bike and press E.
 * W / S throttle, A / D move across the lane. The head can look around;
 * the bars and the body stay with the bike.
 */
export function Track({ night }: TrackProps) {
  const riding = useAppStore((s) => s.riding);
  const geos = useMemo(() => buildTrackGeometries(), []);

  useEffect(() => {
    return () => {
      geos.asphalt.dispose();
      geos.paint.dispose();
      geos.curb.dispose();
      geos.fence.dispose();
      geos.skirt.dispose();
    };
  }, [geos]);

  return (
    <group name="edge-track">
      <mesh geometry={geos.asphalt} receiveShadow>
        <meshStandardMaterial
          color={night ? "#3a4148" : "#454b51"}
          roughness={0.94}
          metalness={0.04}
        />
      </mesh>
      <mesh geometry={geos.paint}>
        <meshStandardMaterial
          color={night ? "#ece7dc" : "#f4f1ea"}
          emissive={night ? "#d9d3c6" : "#000000"}
          emissiveIntensity={night ? 0.16 : 0}
          roughness={0.55}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
      <mesh geometry={geos.curb}>
        <meshStandardMaterial
          color={night ? "#7a746c" : "#b7b0a4"}
          roughness={0.82}
          metalness={0.04}
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={geos.skirt}>
        <meshStandardMaterial
          color={night ? "#2a3038" : "#c9c2b6"}
          roughness={0.84}
          metalness={0.12}
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={geos.fence}>
        <meshStandardMaterial
          color={night ? "#e4ddd2" : "#f3efe6"}
          emissive={night ? "#d9d0c2" : "#000000"}
          emissiveIntensity={night ? 0.22 : 0}
          roughness={0.55}
          metalness={0.08}
          side={DoubleSide}
        />
      </mesh>

      <StartLamps night={night} />
      <BikeAnchor night={night} spinning={riding} />
      <RideController />
    </group>
  );
}

function StartLamps({ night }: { night: boolean }) {
  const p = poseAt(MOUNT_DISTANCE);
  const posts = [-1, 1].map((side) => {
    const reach = HALF_WIDTH + 0.7;
    return {
      x: p.x + p.rx * side * reach,
      z: p.z + p.rz * side * reach,
    };
  });

  return (
    <>
      {posts.map((post) => (
        <group key={`${post.x.toFixed(2)}-${post.z.toFixed(2)}`} position={[post.x, 0.04, post.z]}>
          <mesh position={[0, 0.62, 0]}>
            <boxGeometry args={[0.08, 1.24, 0.08]} />
            <meshStandardMaterial color={night ? "#cfc6b8" : "#d5cec2"} roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.28, 0]}>
            <boxGeometry args={[0.16, 0.06, 0.16]} />
            <meshStandardMaterial
              color="#fff4e2"
              emissive={night ? "#ffd7a1" : "#ffe7c4"}
              emissiveIntensity={night ? 0.45 : 0.18}
              roughness={0.4}
            />
          </mesh>
        </group>
      ))}
    </>
  );
}

function RideController() {
  const camera = useThree((s) => s.camera);
  const [, getKeys] = useKeyboardControls<MovementKey>();
  const prevYaw = useRef(0);
  const wasRiding = useRef(false);
  const near = useRef(false);

  useEffect(() => {
    return () => {
      useAppStore.getState().setNearBike(false);
      useAppStore.getState().setRiding(false);
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const { riding, setNearBike } = useAppStore.getState();

    if (!riding) {
      if (wasRiding.current) {
        const p = poseAt(rideState.progress);
        rideState.speed = 0;
        const side = 1.4;
        let x = p.x + p.rx * side;
        let z = p.z + p.rz * side;
        if (!canWalk(x, z)) {
          x = p.x;
          z = p.z;
        }
        camera.position.set(x, EYE_HEIGHT, z);
        if (camera instanceof PerspectiveCamera) {
          camera.fov = 70;
          camera.updateProjectionMatrix();
        }
        wasRiding.current = false;
      }

      const mount = poseAt(rideState.progress);
      const dx = camera.position.x - (mount.x + mount.rx * rideState.offset);
      const dz = camera.position.z - (mount.z + mount.rz * rideState.offset);
      const nextNear = dx * dx + dz * dz < 2.6 * 2.6;
      if (nextNear !== near.current) {
        near.current = nextNear;
        setNearBike(nextNear);
      }
      return;
    }

    if (near.current) {
      near.current = false;
      setNearBike(false);
    }

    const keys = getKeys();
    if (keys.forward) rideState.speed += ACCEL * dt;
    else if (keys.backward) rideState.speed -= BRAKE * dt;
    else {
      const drag = DRAG * dt;
      if (Math.abs(rideState.speed) <= drag) rideState.speed = 0;
      else rideState.speed -= Math.sign(rideState.speed) * drag;
    }
    rideState.speed = Math.max(-MAX_REVERSE, Math.min(MAX_SPEED, rideState.speed));

    if (rideState.speed > 0.35) rideState.nose = 1;
    else if (rideState.speed < -0.35) rideState.nose = -1;

    const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    rideState.offset += steer * rideState.nose * STEER_RATE * dt;
    rideState.offset = Math.max(-MAX_LANE, Math.min(MAX_LANE, rideState.offset));

    rideState.progress += rideState.speed * dt;
    rideState.progress = ((rideState.progress % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
    rideState.distance += Math.abs(rideState.speed) * dt;

    const p = poseAt(rideState.progress);
    const tx = p.tx * rideState.nose;
    const tz = p.tz * rideState.nose;
    const bob =
      Math.sin(rideState.distance * 2.6) * 0.008 * Math.min(Math.abs(rideState.speed) / 6, 1);
    rideState.bob = bob;

    camera.position.set(
      p.x + p.rx * rideState.offset + tx * 0.02,
      RIDE_EYE + bob,
      p.z + p.rz * rideState.offset + tz * 0.1
    );

    const yaw = headingYaw(tx, tz);
    if (!wasRiding.current) {
      _euler.set(-0.36, yaw, 0);
      camera.quaternion.setFromEuler(_euler);
      camera.up.copy(_up);
      prevYaw.current = yaw;
      wasRiding.current = true;
    } else {
      let dy = yaw - prevYaw.current;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      prevYaw.current = yaw;
      _euler.setFromQuaternion(camera.quaternion, "YXZ");
      _euler.y += dy;
      _euler.z = 0;
      camera.quaternion.setFromEuler(_euler);
    }

    if (camera instanceof PerspectiveCamera) {
      const fov = 70 + (Math.abs(rideState.speed) / MAX_SPEED) * 4;
      if (Math.abs(camera.fov - fov) > 0.05) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}

function BikeAnchor({ night, spinning }: { night: boolean; spinning: boolean }) {
  const ref = useRef<Group>(null);
  const crank = useRef<Group>(null);

  useFrame(() => {
    const group = ref.current;
    if (!group) return;
    const p = poseAt(rideState.progress);
    const tx = p.tx * rideState.nose;
    const tz = p.tz * rideState.nose;
    group.position.set(
      p.x + p.rx * rideState.offset,
      0.04 + rideState.bob,
      p.z + p.rz * rideState.offset
    );
    group.rotation.set(0, bodyYaw(tx, tz), 0);
    if (crank.current) crank.current.rotation.z = spinning ? rideState.distance / CRANK : 0;
  }, 1);

  return (
    <group ref={ref}>
      <BikeModel night={night} crank={crank} />
    </group>
  );
}

function BikeModel({ night, crank }: { night: boolean; crank: RefObject<Group | null> }) {
  return (
    <group>
      <group position={[-0.46, 0.38, 0]}>
        <Wheel />
      </group>
      <group position={[0.64, 0.38, 0]}>
        <Wheel />
      </group>
      {STRUTS.map((strut) => (
        <mesh
          key={strut.key}
          position={strut.position}
          quaternion={[
            strut.quaternion.x,
            strut.quaternion.y,
            strut.quaternion.z,
            strut.quaternion.w,
          ]}
        >
          <cylinderGeometry args={[strut.radius, strut.radius, strut.length, 8]} />
          <meshStandardMaterial color="#c5ced6" metalness={0.7} roughness={0.34} />
        </mesh>
      ))}
      <group ref={crank} position={[CRANK_X, CRANK_Y, 0]}>
        <mesh>
          <cylinderGeometry args={[0.012, 0.012, CRANK * 2, 6]} />
          <meshStandardMaterial color="#9aa3ab" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, -CRANK, 0.12]}>
          <boxGeometry args={[0.1, 0.02, 0.045]} />
          <meshStandardMaterial color="#2a241f" roughness={0.6} />
        </mesh>
        <mesh position={[0, CRANK, -0.12]}>
          <boxGeometry args={[0.1, 0.02, 0.045]} />
          <meshStandardMaterial color="#2a241f" roughness={0.6} />
        </mesh>
      </group>
      <mesh position={[-0.22, 0.96, 0]}>
        <boxGeometry args={[0.26, 0.05, 0.11]} />
        <meshStandardMaterial color="#2c241f" roughness={0.72} />
      </mesh>
      <mesh position={[0.7, 0.5, 0]}>
        <boxGeometry args={[0.06, 0.05, 0.05]} />
        <meshStandardMaterial
          color="#fff1d6"
          emissive="#ffd9a4"
          emissiveIntensity={night ? 0.55 : 0.15}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[-0.58, 0.52, 0]}>
        <boxGeometry args={[0.05, 0.045, 0.07]} />
        <meshStandardMaterial
          color="#ff5a42"
          emissive="#ff3b2a"
          emissiveIntensity={night ? 0.7 : 0.25}
          roughness={0.4}
        />
      </mesh>
    </group>
  );
}

function Wheel() {
  return (
    <group>
      <mesh>
        <torusGeometry args={[WHEEL_RADIUS, 0.036, 10, 28]} />
        <meshStandardMaterial color="#16181c" roughness={0.72} />
      </mesh>
      <mesh>
        <torusGeometry args={[0.27, 0.01, 8, 24]} />
        <meshStandardMaterial color="#b7c0c8" metalness={0.8} roughness={0.28} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.06, 12]} />
        <meshStandardMaterial color="#9aa3ab" metalness={0.75} roughness={0.3} />
      </mesh>
    </group>
  );
}

function placedStrut(
  key: string,
  a: [number, number, number],
  b: [number, number, number],
  radius: number
) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const length = Math.hypot(dx, dy, dz);
  const quaternion = new Quaternion().setFromUnitVectors(
    _up,
    new Vector3(dx / length, dy / length, dz / length)
  );
  return {
    key,
    position: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] as [number, number, number],
    quaternion,
    length,
    radius,
  };
}

const STRUTS = [
  placedStrut("fork", [0.64, 0.38, 0], [0.42, 1.0, 0], 0.02),
  placedStrut("top", [0.42, 1.0, 0], [-0.16, 0.92, 0], 0.02),
  placedStrut("seat", [-0.16, 0.92, 0], [0.02, 0.3, 0], 0.02),
  placedStrut("down", [0.42, 1.0, 0], [0.02, 0.3, 0], 0.02),
  placedStrut("chain-l", [0.02, 0.3, 0.03], [-0.46, 0.38, 0.03], 0.014),
  placedStrut("chain-r", [0.02, 0.3, -0.03], [-0.46, 0.38, -0.03], 0.014),
  placedStrut("stay-l", [-0.16, 0.92, 0.025], [-0.46, 0.42, 0.04], 0.012),
  placedStrut("stay-r", [-0.16, 0.92, -0.025], [-0.46, 0.42, -0.04], 0.012),
  placedStrut("stem", [0.42, 1.02, 0], [0.5, 1.1, 0], 0.016),
  placedStrut("bar", [0.5, 1.1, -0.24], [0.5, 1.1, 0.24], 0.016),
];
