"use client";

import { useCallback, useEffect, useState } from "react";

import { KeyboardControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";

import { HudOverlay } from "@/components/hud/HudOverlay";
import { useAppStore } from "@/store/use-app-store";

import { Experience } from "./Experience";
import { EYE_HEIGHT, movementKeyMap } from "./Player";

function hasWebGL(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

export function Scene() {
  const [webglReady, setWebglReady] = useState(true);
  const [locked, setLocked] = useState(false);
  const riding = useAppStore((s) => s.riding);
  const nearBike = useAppStore((s) => s.nearBike);
  const onLockChange = useCallback((next: boolean) => setLocked(next), []);

  useEffect(() => {
    setWebglReady(hasWebGL());
  }, []);

  if (!webglReady) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <p className="font-[family-name:var(--font-geist-mono)] text-sm text-white/70">
          WebGL is unavailable in this browser.
        </p>
      </div>
    );
  }

  return (
    <div id="fps-canvas" className="relative h-full w-full">
      <KeyboardControls map={movementKeyMap}>
        <div className="absolute inset-0">
          <Canvas
            style={{ width: "100%", height: "100%" }}
            camera={{ position: [0, EYE_HEIGHT, 8], fov: 70, near: 0.1, far: 1100 }}
            dpr={[1, 1.5]}
            gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
            onCreated={({ gl }) => {
              gl.setClearColor("#0a1520", 1);
            }}
          >
            <Experience onLockChange={onLockChange} />
          </Canvas>
        </div>
      </KeyboardControls>

      <HudOverlay interactive={!locked} />

      <p className="hud-mode-hint">
        {riding
          ? "Ride mode — WASD · E to hop off"
          : nearBike
            ? "Hop on the bike — E"
            : locked
              ? "Walk mode — Esc for cursor"
              : "Cursor mode — click world to walk · track gate on the far edge"}
      </p>
    </div>
  );
}
