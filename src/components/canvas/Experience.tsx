"use client";

import { Grid, Sky } from "@react-three/drei";

import { useAppStore } from "@/store/use-app-store";

import { Player } from "./Player";
import { ViewportSizer } from "./ViewportSizer";

type ExperienceProps = {
  onLockChange?: (locked: boolean) => void;
};

const worldByTheme = {
  dark: {
    hemiSky: "#9eb6d4",
    hemiGround: "#1c1a16",
    ground: "#0b0f14",
    cell: "#2f6f6a",
    section: "#6ef0e8",
    sun: [10, 18, 8] as [number, number, number],
    turbidity: 6,
    rayleigh: 1.1,
    dirIntensity: 1.15,
  },
  light: {
    hemiSky: "#d7e8ff",
    hemiGround: "#b8a88a",
    ground: "#c5ced6",
    cell: "#7a9099",
    section: "#0f6e6a",
    sun: [12, 22, 8] as [number, number, number],
    turbidity: 3.5,
    rayleigh: 1.6,
    dirIntensity: 1.25,
  },
} as const;

/** Minimal open test world — ground, sky, light — plus the first-person walker. */
export function Experience({ onLockChange }: ExperienceProps) {
  const theme = useAppStore((s) => s.theme);
  const w = worldByTheme[theme];

  return (
    <>
      <ViewportSizer />
      <color attach="background" args={["#0a1520"]} />

      <hemisphereLight args={[w.hemiSky, w.hemiGround, 0.9]} />
      <directionalLight position={w.sun} intensity={w.dirIntensity} />
      <ambientLight intensity={0.35} />

      <Sky
        sunPosition={w.sun}
        turbidity={w.turbidity}
        rayleigh={w.rayleigh}
        mieCoefficient={0.004}
      />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color={w.ground} roughness={1} metalness={0} />
      </mesh>

      <Grid
        args={[100, 100]}
        cellSize={1}
        cellThickness={0.85}
        cellColor={w.cell}
        sectionSize={5}
        sectionThickness={1.4}
        sectionColor={w.section}
        fadeDistance={70}
        fadeStrength={0.85}
        infiniteGrid={false}
        position={[0, 0.02, 0]}
      />

      <Player onLockChange={onLockChange} />
    </>
  );
}
