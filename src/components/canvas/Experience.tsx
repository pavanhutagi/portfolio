"use client";

import { Suspense, useEffect, useLayoutEffect, useRef } from "react";

import { Environment, Grid, Lightformer, Sky } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { ACESFilmicToneMapping, ShaderMaterial } from "three";
import type { Sky as SkyImpl } from "three-stdlib";

import { useAppStore } from "@/store/use-app-store";

import { Avatar } from "./Avatar";
import { NightSky } from "./Celestial";
import { Player } from "./Player";
import { BLOOM_LAYER, SceneEffects } from "./SceneEffects";
import { Track } from "./Track";
import { ViewportSizer } from "./ViewportSizer";
import { useDeckTextures } from "./deck-textures";

type ExperienceProps = {
  onLockChange?: (locked: boolean) => void;
};

const PLATFORM = 100;
const THICKNESS = 2.4;

/** Shared sky position. Day paints the sun here; night puts the moon on the same sightline. */
const CELESTIAL = [26, 32, -96] as [number, number, number];

const worldByTheme = {
  dark: {
    hemiSky: "#1e2c44",
    hemiGround: "#14110e",
    ground: "#5c656e",
    side: "#2a3038",
    cell: "#6d7886",
    section: "#9aabbc",
    trim: "#efe6d4",
    trimIntensity: 0.55,
    body: CELESTIAL,
    turbidity: 2,
    rayleigh: 1,
    mie: 0.002,
    dirIntensity: 0.55,
    dirColor: "#c9d4ea",
    ambient: 0.035,
    hemi: 0.16,
    bg: "#101820",
    fogNear: 70,
    fogFar: 420,
    exposure: 0.62,
    env: 0.28,
  },
  light: {
    hemiSky: "#d7e7ff",
    hemiGround: "#efe8dc",
    ground: "#e7e2d8",
    side: "#c9c2b6",
    cell: "#b3babf",
    section: "#7e888f",
    trim: "#d9d3c6",
    trimIntensity: 0.04,
    body: CELESTIAL,
    turbidity: 3.1,
    rayleigh: 1.35,
    mie: 0.004,
    dirIntensity: 1.65,
    dirColor: "#fff3dd",
    ambient: 0.12,
    hemi: 0.48,
    bg: "#c5d8ee",
    fogNear: 160,
    fogFar: 640,
    exposure: 1.0,
    env: 0.62,
  },
} as const;

function GradedSky({
  sun,
  turbidity,
  rayleigh,
  mie,
  gain,
}: {
  sun: [number, number, number];
  turbidity: number;
  rayleigh: number;
  mie: number;
  gain: number;
}) {
  const ref = useRef<SkyImpl>(null);
  const source = useRef<string | null>(null);

  useLayoutEffect(() => {
    const material = ref.current?.material;
    if (!(material instanceof ShaderMaterial)) return;
    if (!source.current) source.current = material.fragmentShader;
    material.fragmentShader = source.current
      .replace(
        "vec3 Lin = pow( vSunE * ( ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaM ) ) * ( 1.0 - Fex ), vec3( 1.5 ) );",
        "vec3 Lin = pow( vSunE * ( ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaM ) ) * ( 1.0 - Fex ), vec3( 1.5 ) ) * 0.42;"
      )
      .replace(
        "vec3 retColor = pow( texColor, vec3( 1.0 / ( 1.2 + ( 1.2 * vSunfade ) ) ) );",
        `vec3 graded = pow( texColor, vec3( 1.0 / ( 1.2 + ( 1.2 * vSunfade ) ) ) );
        vec3 retColor = graded / (vec3(1.0) + graded) * ${gain.toFixed(3)};`
      );
    material.needsUpdate = true;
  }, [gain]);

  return (
    <Sky
      ref={ref}
      sunPosition={sun}
      turbidity={turbidity}
      rayleigh={rayleigh}
      mieCoefficient={mie}
      mieDirectionalG={0.8}
    />
  );
}

function FilmLook({ exposure }: { exposure: number }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMapping = ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
  }, [gl, exposure]);
  return null;
}

/** Walkable deck. Light theme is daylight; dark theme is a moonlit night. */
export function Experience({ onLockChange }: ExperienceProps) {
  const theme = useAppStore((s) => s.theme);
  const night = theme === "dark";
  const w = worldByTheme[theme];
  const deck = useDeckTextures();
  const half = PLATFORM / 2;
  const ledY = 0.08;
  const sideLedY = -THICKNESS * 0.45;

  return (
    <>
      <ViewportSizer />
      <FilmLook exposure={w.exposure} />
      <color attach="background" args={[w.bg]} />
      <fog attach="fog" args={[w.bg, w.fogNear, w.fogFar]} />

      <hemisphereLight args={[w.hemiSky, w.hemiGround, w.hemi]} />
      <ambientLight intensity={w.ambient} />
      <directionalLight position={w.body} intensity={w.dirIntensity} color={w.dirColor} />
      <directionalLight
        position={[0, -30, 20]}
        intensity={night ? 0.03 : 0.12}
        color={night ? "#8aa0c0" : "#f3efe6"}
      />

      {night ? (
        <NightSky moon={w.body} />
      ) : (
        <>
          <GradedSky
            sun={w.body}
            turbidity={w.turbidity}
            rayleigh={w.rayleigh}
            mie={w.mie}
            gain={1.15}
          />
        </>
      )}

      <Suspense fallback={null}>
        <Environment frames={1} resolution={256} environmentIntensity={w.env}>
          <Lightformer
            form="rect"
            intensity={night ? 0.22 : 1.4}
            color={w.dirColor}
            position={w.body}
            scale={night ? [8, 8, 1] : [12, 12, 1]}
          />
          <Lightformer
            form="rect"
            intensity={night ? 0.12 : 1.15}
            color={night ? "#1c2a44" : "#d7e7ff"}
            position={[0, 40, 70]}
            scale={[80, 28, 1]}
          />
          <Lightformer
            form="rect"
            intensity={night ? 0.05 : 0.35}
            color={night ? "#12161c" : "#f4efe6"}
            position={[0, -30, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[60, 60, 1]}
          />
        </Environment>
      </Suspense>

      {/* Thick slab. Top face sits at y = 0 so the walker stays on it. */}
      <mesh position={[0, -THICKNESS / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[PLATFORM, THICKNESS, PLATFORM]} />
        <meshPhysicalMaterial
          map={deck?.map}
          roughnessMap={deck?.roughnessMap}
          normalMap={deck?.normalMap}
          normalScale={[0.28, 0.28]}
          color={w.ground}
          metalness={night ? 0.06 : 0.18}
          roughness={night ? 1 : 0.92}
          clearcoat={night ? 0.02 : 0.05}
          clearcoatRoughness={0.6}
          envMapIntensity={night ? 0.1 : 0.28}
        />
      </mesh>
      <mesh position={[0, -THICKNESS - 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[PLATFORM - 0.2, PLATFORM - 0.2]} />
        <meshPhysicalMaterial
          color={w.side}
          roughness={0.72}
          metalness={0.4}
          envMapIntensity={0.4}
        />
      </mesh>

      <Grid
        args={[PLATFORM, PLATFORM]}
        cellSize={2}
        cellThickness={0.6}
        cellColor={w.cell}
        sectionSize={10}
        sectionThickness={1.05}
        sectionColor={w.section}
        fadeDistance={78}
        fadeStrength={1}
        infiniteGrid={false}
        position={[0, 0.02, 0]}
      />

      {/* Illuminated rim. */}
      {(
        [
          [0, ledY, half],
          [0, ledY, -half],
        ] as const
      ).map((pos, i) => (
        <mesh
          key={`led-z-${i}`}
          position={pos}
          onUpdate={(mesh) => mesh.layers.enable(BLOOM_LAYER)}
        >
          <boxGeometry args={[PLATFORM + 0.15, 0.14, 0.14]} />
          <meshStandardMaterial
            color={w.trim}
            emissive={w.trim}
            emissiveIntensity={w.trimIntensity}
            toneMapped
          />
        </mesh>
      ))}
      {(
        [
          [half, ledY, 0],
          [-half, ledY, 0],
        ] as const
      ).map((pos, i) => (
        <mesh
          key={`led-x-${i}`}
          position={pos}
          onUpdate={(mesh) => mesh.layers.enable(BLOOM_LAYER)}
        >
          <boxGeometry args={[0.14, 0.14, PLATFORM + 0.15]} />
          <meshStandardMaterial
            color={w.trim}
            emissive={w.trim}
            emissiveIntensity={w.trimIntensity}
            toneMapped
          />
        </mesh>
      ))}
      {(
        [
          [0, sideLedY, half],
          [0, sideLedY, -half],
        ] as const
      ).map((pos, i) => (
        <mesh
          key={`led-side-z-${i}`}
          position={pos}
          onUpdate={(mesh) => mesh.layers.enable(BLOOM_LAYER)}
        >
          <boxGeometry args={[PLATFORM + 0.2, 0.1, 0.1]} />
          <meshStandardMaterial
            color={w.trim}
            emissive={w.trim}
            emissiveIntensity={w.trimIntensity * 0.65}
            toneMapped
          />
        </mesh>
      ))}
      {(
        [
          [half, sideLedY, 0],
          [-half, sideLedY, 0],
        ] as const
      ).map((pos, i) => (
        <mesh
          key={`led-side-x-${i}`}
          position={pos}
          onUpdate={(mesh) => mesh.layers.enable(BLOOM_LAYER)}
        >
          <boxGeometry args={[0.1, 0.1, PLATFORM + 0.2]} />
          <meshStandardMaterial
            color={w.trim}
            emissive={w.trim}
            emissiveIntensity={w.trimIntensity * 0.65}
            toneMapped
          />
        </mesh>
      ))}

      <SceneEffects night={night} />
      <Player onLockChange={onLockChange} />
      <Track night={night} />
      <Avatar />
    </>
  );
}
